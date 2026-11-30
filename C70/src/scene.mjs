import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {config, toModel} from './config.mjs';

export async function addModel(modelRoot, url) {
  const {scene} = await new GLTFLoader().loadAsync(url);
  modelRoot.add(scene);
  return scene;
}

export function buildScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#aec8bb');
  scene.fog = new THREE.FogExp2('#aec8bb', 0.025);
  scene.add(new THREE.HemisphereLight('#fff2d5', '#70867a', 2.05));
  const sun = new THREE.DirectionalLight('#ffe3c0', 2.1);
  sun.position.set(-8, 15, 6);
  scene.add(sun);

  const modelRoot = new THREE.Group();
  modelRoot.name = '1:70 source geometry';
  modelRoot.scale.setScalar(config.modelScale);
  scene.add(modelRoot);
  const solid = [];
  const materials = new Map();
  const unitBox = new THREE.BoxGeometry();
  function box(x, y, z, width, height, depth, color, blocks = false) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({color, roughness: 0.94}));
    const mesh = new THREE.Mesh(unitBox, materials.get(color));
    mesh.position.set(...[x, y, z].map(toModel));
    mesh.scale.set(...[width, height, depth].map(toModel));
    modelRoot.add(mesh);
    if (blocks) solid.push([x - width / 2, x + width / 2, z - depth / 2, z + depth / 2]);
  }

  function sign(title, detail, x, y, z, width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#233c36';
    ctx.fillRect(0, 0, 768, 256);
    ctx.fillStyle = '#ffc391';
    ctx.fillRect(36, 38, 7, 180);
    ctx.font = '700 62px system-ui';
    ctx.fillText(title, 72, 124);
    ctx.fillStyle = '#fff1d9';
    ctx.font = '28px monospace';
    detail.split('\n').forEach((line, i) => ctx.fillText(line, 76, 174 + 36 * i));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(toModel(width), toModel(height)),
      new THREE.MeshBasicMaterial({map: texture}));
    mesh.position.set(...[x,y,z].map(toModel));
    modelRoot.add(mesh);
  }

  box(0, -0.11, 0, 40, 0.2, 40, '#b4a995');
  const grid = new THREE.GridHelper(toModel(40), 40, '#8c826e', '#9d927e');
  modelRoot.add(grid);
  box(-4.45, 1.56, -1, 6.7, 3.12, .42, '#dcba94', true);
  box(4.45, 1.56, -1, 6.7, 3.12, .42, '#dec19f', true);
  box(0, 2.8, -1, 2.2, .64, .42, '#dcba94');
  box(-1.17, 1.24, -1, .14, 2.48, .52, '#ad6346', true);
  box(1.17, 1.24, -1, .14, 2.48, .52, '#ad6346', true);
  box(0, 2.47, -1, 2.48, .13, .52, '#ad6346');
  box(-7.75, .78, -5.25, .28, 1.56, 8.5, '#829687', true);
  box(7.75, .78, -5.25, .28, 1.56, 8.5, '#829687', true);
  box(0, 1.2, -9.5, 15.7, 2.4, .3, '#9cae9d', true);
  box(-3.2, .38, -4.4, 2.2, .76, 1.6, '#a76d55', true);
  box(3.5, .25, -6.25, 2.8, .5, 1.6, '#bf927b', true);
  box(-5.8, .32, 3.9, 1.8, .64, 1.8, '#ad806b', true);
  box(4.1, .5, 3.1, 1, 1, 1, '#6f8f82', true);
  box(5.4, config.eyeHeight / 2, 3.1, .13, config.eyeHeight, .13, '#b55037', true);
  for (let z = -8; z <= 8; z++) box(0, .006, z, .09, .012, .54, '#ebdfba');
  sign('COURTYARD 70', 'NORTH / THROUGH THE PORTAL', -3.32, 1.85, -.785, 3.9, 1.3);
  sign('Scale references', config.eyeHeight.toFixed(2) + ' m post  /  1 m cube', 4.05, 1.85, -.785, 3.7, 1.23);
  sign('Quest hand controls', 'INDEX / WALK    RING / LEFT    PINKY / RIGHT\nNO JOINT DOTS? ENABLE HAND TRACKING', -3.32, .85, -.782, 3.1, .88);
  sign('NORTH COURT', '1 METER BETWEEN GRID LINES', 0, 1.54, -9.34, 4.2, 1.4);

  function canStand(x, z) {
    const radius = .22;
    return Math.abs(x) < 19 && Math.abs(z) < 19 && solid.every(
      ([left, right, minZ, maxZ]) => x + radius < left || x - radius > right || z + radius < minZ || z - radius > maxZ
    );
  }
  return {scene, modelRoot, canStand};
}
