import * as THREE from 'three';
import {config} from './config.mjs';
import {buildScene} from './scene.mjs';
import {Gestures} from './gestures.mjs';
import {DesktopHands} from './camera.mjs';
import {readXRHands} from './xr-hands.mjs';

const el = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id, node]));
const {scene, canStand} = buildScene();
const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local');
renderer.xr.setFramebufferScaleFactor(0.9);
renderer.domElement.setAttribute('aria-hidden', 'true');
el.view.append(renderer.domElement);

const rig = new THREE.Group();
const camera = new THREE.PerspectiveCamera(65, 1, .035, 100);
rig.add(camera);
scene.add(rig);
const gestures = new Gestures();
const keys = new Set();
let session = null;
let entering = false;
let supported = false;
let xrStatus = 'Checking…';
let floorSpace = false;
let calibrated = false;
let cameraState = 'idle';
let cameraAttempt = 0;
let cameraMessage = 'Start Camera for desktop hand tracking, or explore with the keyboard.';
let xrMessage = '';
let previousTime = null;
let statusTime = null;
let frames = 0;
let walkSpeed = config.walkSpeed;
let turnSpeed = config.turnSpeed;

function clearInput() {
  gestures.reset();
  keys.clear();
  previousTime = null;
}
function resetPosition() {
  clearInput();
  rig.position.fromArray(config.spawn);
  rig.rotation.set(0, 0, 0);
  camera.position.set(0, config.eyeHeight, 0);
  camera.quaternion.identity();
}
resetPosition();

function controls() {
  el.vr.disabled = entering || (!supported && !session);
  el.vr.textContent = session ? 'Exit VR' : 'Enter VR';
  el.start.disabled = entering || !!session || cameraState !== 'idle';
  el.stop.disabled = cameraState === 'idle';
  el.reset.disabled = entering || !!session;
  el.xr.textContent = entering ? 'Starting…' : session ? 'Immersive VR' : xrStatus;
}

function tell(message) {
  if (el.message.textContent !== message) el.message.textContent = message;
}

const desktop = new DesktopHands(el.video, el.landmarks, el.preview, message => stopCamera(message));
function stopCamera(message = 'Camera stopped. Keyboard controls are available.') {
  cameraAttempt++;
  desktop.stop();
  cameraState = 'idle';
  cameraMessage = message;
  clearInput();
  controls();
  if (!session) tell(message);
}

el.start.addEventListener('click', async () => {
  const attempt = ++cameraAttempt;
  cameraState = 'starting';
  cameraMessage = 'Waiting for camera permission and loading the hand model…';
  tell(cameraMessage);
  controls();
  try {
    const started = await desktop.start();
    if (attempt !== cameraAttempt || !started) return;
    cameraState = 'running';
    cameraMessage = 'Camera active. Hold either hand where the camera can see your fingertips.';
    tell(cameraMessage);
    controls();
  } catch (error) {
    if (attempt !== cameraAttempt) return;
    const messages = {
      NotAllowedError: 'Camera permission was denied. Allow camera access in the browser site settings and try again.',
      NotFoundError: 'No webcam was found. Connect one or use the keyboard.',
      NotReadableError: 'The webcam could not start. Close other apps using it and try again.',
    };
    stopCamera(messages[error.name] ?? ('Camera tracking could not start. ' + error.message));
  }
});
el.stop.addEventListener('click', () => stopCamera());
el.reset.addEventListener('click', resetPosition);
el.scale.textContent = '1:' + config.modelScale;
document.querySelector('.caption span').textContent = el.scale.textContent;
el.walk.value = walkSpeed;
el.turn.value = turnSpeed;
function updateSpeeds() {
  walkSpeed = Number(el.walk.value);
  turnSpeed = Number(el.turn.value);
  el['walk-value'].value = walkSpeed.toFixed(2) + ' m/s';
  el['turn-value'].value = turnSpeed + '°/s';
}
el.walk.addEventListener('input', updateSpeeds);
el.turn.addEventListener('input', updateSpeeds);
updateSpeeds();

const keyMap = {KeyW: 'forward', ArrowUp: 'forward', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right'};
window.addEventListener('keydown', event => {
  if (session || entering || !keyMap[event.code] || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest?.('button, input, textarea, select, [contenteditable]')) return;
  event.preventDefault();
  keys.add(event.code);
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', clearInput);

async function checkXR() {
  try {
    supported = !!(await navigator.xr?.isSessionSupported('immersive-vr'));
    xrStatus = supported ? 'Ready' : 'Immersive VR unavailable';
  } catch {
    xrStatus = 'VR support check blocked';
  }
  controls();
}
void checkXR();

function resize() {
  if (renderer.xr.isPresenting) return;
  const {clientWidth: width, clientHeight: height} = el.view;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
const observer = new ResizeObserver(resize);
observer.observe(el.view);
resize();

function finishXR(ended) {
  if (session !== ended) return;
  session = null;
  entering = false;
  resetPosition();
  cameraMessage = 'VR ended. Select Start Camera to return to webcam tracking.';
  tell(cameraMessage);
  controls();
  requestAnimationFrame(() => {
    resize();
    camera.updateProjectionMatrix();
  });
}

el.vr.addEventListener('click', async () => {
  if (session) {
    try { await session.end(); }
    catch (error) { tell('Could not end VR. ' + error.message); }
    return;
  }
  entering = true;
  stopCamera('Opening VR…');
  let requested;
  try {
    requested = await navigator.xr.requestSession('immersive-vr', {
      optionalFeatures: ['local-floor', 'hand-tracking'],
    });
    session = requested;
    floorSpace = false;
    calibrated = false;
    resetPosition();
    // Three.js takes ownership of the camera pose during presentation.
    requested.addEventListener('end', () => finishXR(requested), {once: true});
    requested.addEventListener('visibilitychange', clearInput);
    requested.addEventListener('inputsourceschange', clearInput);
    let floor = null;
    try { floor = await requested.requestReferenceSpace('local-floor'); }
    catch { /* Local space uses first-viewer calibration below. */ }
    if (session !== requested) return;
    await renderer.xr.setSession(requested);
    if (session !== requested) return;
    if (floor) {
      renderer.xr.setReferenceSpace(floor);
      floorSpace = true;
    }
    xrMessage = floorSpace ? 'VR active · floor aligned.' : 'VR active · estimated floor from initial eye height.';
    entering = false;
    controls();
  } catch (error) {
    if (requested && session === requested) {
      try { await requested.end(); } catch { finishXR(requested); }
    }
    entering = false;
    cameraMessage = 'Could not start VR. Open this HTTPS page directly in a compatible headset browser. ' + error.message;
    tell(cameraMessage);
    controls();
  }
});

const localHead = new THREE.Vector3();
const headOffset = new THREE.Vector3();
const turnedOffset = new THREE.Vector3();
const heading = new THREE.Vector3(0, 0, -1);
const forward = new THREE.Vector3();
const localRotation = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const names = {forward: 'Walk forward', left: 'Turn left', right: 'Turn right'};
const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.009, 8, 6),
  new THREE.MeshBasicMaterial({color: '#ffd0a1'}), 12);
dots.frustumCulled = false;
dots.count = 0;
rig.add(dots);
const jointMatrix = new THREE.Matrix4();

function showHands(hands) {
  let count = 0;
  for (const hand of hands.slice(0, 2)) {
    for (const p of [hand.wrist, hand.palm, hand.thumb, ...Object.values(hand.tips)]) {
      if (p) dots.setMatrixAt(count++, jointMatrix.makeTranslation(p.x, p.y, p.z));
    }
  }
  dots.count = count;
  if (count) dots.instanceMatrix.needsUpdate = true;
}

function move(action, dt) {
  headOffset.copy(localHead).applyAxisAngle(up, rig.rotation.y);
  if (action === 'left' || action === 'right') {
    const turn = THREE.MathUtils.degToRad(turnSpeed) * dt * (action === 'left' ? 1 : -1);
    turnedOffset.copy(headOffset).applyAxisAngle(up, turn);
    rig.rotation.y += turn;
    rig.position.x += headOffset.x - turnedOffset.x;
    rig.position.z += headOffset.z - turnedOffset.z;
  }
  if (action !== 'forward') return;
  forward.copy(heading).applyQuaternion(localRotation).applyAxisAngle(up, rig.rotation.y);
  forward.y = 0;
  if (forward.lengthSq() < 0.0001) return;
  forward.normalize().multiplyScalar(walkSpeed * dt);
  const x = rig.position.x + headOffset.x;
  const z = rig.position.z + headOffset.z;
  if (canStand(x + forward.x, z)) rig.position.x += forward.x;
  if (canStand(rig.position.x + headOffset.x, z + forward.z)) rig.position.z += forward.z;
}

renderer.setAnimationLoop((now, frame) => {
  const dt = previousTime === null ? 0 : THREE.MathUtils.clamp((now - previousTime) / 1000, 0, .05);
  previousTime = now;
  let hands = [];
  let trackingReady = false;
  if (frame && session && !entering && session.visibilityState === 'visible') {
    const space = renderer.xr.getReferenceSpace();
    const pose = space && frame.getViewerPose(space);
    if (pose) {
      const {position, orientation} = pose.transform;
      localHead.copy(position);
      localRotation.copy(orientation);
      if (!calibrated) {
        if (!floorSpace) rig.position.y = config.eyeHeight - position.y;
        calibrated = true;
      }
      hands = readXRHands(frame, space);
      trackingReady = true;
    }
  } else if (!session && !entering && !document.hidden) {
    localHead.set(0, 0, 0);
    localRotation.copy(camera.quaternion);
    trackingReady = true;
    try { hands = desktop.read(now); }
    catch (error) { stopCamera('Hand tracking stopped. ' + error.message); }
  }

  const {tracked, action} = gestures.update(hands);
  const keyboard = ['left', 'right', 'forward'].find(input => [...keys].some(key => keyMap[key] === input));
  const active = action ?? (!session && keyboard ? keyboard : null);
  if (active && trackingReady) move(active, dt);
  showHands(frame ? hands : []);
  renderer.render(scene, camera);

  const handCount = String(tracked);
  const gestureLabel = active && trackingReady ? names[active] : 'Idle';
  if (el.hands.textContent !== handCount) el.hands.textContent = handCount;
  if (el.gesture.textContent !== gestureLabel) el.gesture.textContent = gestureLabel;
  if (session && !entering) tell(tracked ? xrMessage :
    'No tracked hands. Enable hand tracking in Quest settings, put down controllers, and raise your hands.');
  else if (!entering) tell(cameraMessage);
  if (statusTime === null || now < statusTime) { statusTime = now; frames = 0; }
  frames++;
  if (now - statusTime >= 500) {
    el.fps.textContent = Math.round(frames * 1000 / (now - statusTime)) + ' FPS';
    statusTime = now;
    frames = 0;
  }
});

window.addEventListener('pagehide', event => {
  stopCamera();
  session?.end().catch(() => {});
  if (event.persisted) return;
  observer.disconnect();
  renderer.setAnimationLoop(null);
  const resources = new Set();
  scene.traverse(object => {
    if (object.geometry) resources.add(object.geometry);
    if (object.material) {
      if (object.material.map) resources.add(object.material.map);
      resources.add(object.material);
    }
    if (object.isInstancedMesh) resources.add(object);
  });
  for (const resource of resources) resource.dispose();
  renderer.dispose();
});
