const VERSION = '0.10.22-rc.20250304';
const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + VERSION + '/wasm';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const EDGES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];

export class DesktopHands {
  constructor(video, canvas, preview, onLoss) {
    Object.assign(this, {video, canvas, preview, onLoss});
    this.context = canvas.getContext('2d');
    this.generation = 0;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost.');
    const generation = ++this.generation;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: {width: {ideal: 640}, height: {ideal: 480}, facingMode: 'user'},
    });
    if (generation !== this.generation) {
      stream.getTracks().forEach(track => track.stop());
      return false;
    }
    this.stream = stream;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => {
        if (generation !== this.generation) return;
        this.stop();
        this.onLoss('Camera disconnected. Select Start Camera to reconnect.');
      });
    }
    this.video.srcObject = stream;
    await this.video.play();
    if (generation !== this.generation) return false;
    const {FilesetResolver, HandLandmarker} = await import('@mediapipe/tasks-vision');
    if (generation !== this.generation) return false;
    const files = await FilesetResolver.forVisionTasks(WASM);
    if (generation !== this.generation) return false;
    const detector = await HandLandmarker.createFromOptions(files, {
      baseOptions: {modelAssetPath: MODEL}, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55,
    });
    if (generation !== this.generation) {
      detector.close();
      return false;
    }
    this.detector = detector;
    this.preview.classList.add('active');
    return true;
  }

  stop() {
    this.generation++;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video.pause();
    this.video.srcObject = null;
    this.detector?.close();
    this.detector = null;
    this.sample = [];
    this.videoTime = -1;
    this.lastFrame = -Infinity;
    this.preview.classList.remove('active');
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  read(now) {
    if (!this.detector || this.video.readyState < 2 || !this.stream.active ||
        this.stream.getVideoTracks().some(track => track.muted)) {
      this.clearSample();
      return [];
    }
    if (this.video.currentTime !== this.videoTime) {
      this.videoTime = this.video.currentTime;
      this.lastFrame = now;
      const result = this.detector.detectForVideo(this.video, now);
      const labels = result.worldLandmarks.map((_, i) => result.handedness[i]?.[0]?.categoryName);
      this.sample = result.worldLandmarks.map((p, i) => ({
        id: labels[i] && labels.indexOf(labels[i]) === labels.lastIndexOf(labels[i]) ? labels[i] : 'hand-' + i,
        wrist: p[0], palm: p[9], thumb: p[4], tips: {forward: p[8], left: p[16], right: p[20]},
      }));
      this.draw(result.landmarks);
    }
    if (now - this.lastFrame > 180) this.clearSample();
    return this.sample;
  }

  clearSample() {
    if (this.sample?.length) this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.sample = [];
  }

  draw(hands) {
    const {canvas, context: ctx, video} = this;
    if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth;
    if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight;
    const {width, height} = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = '#78ffcd';
    ctx.fillStyle = '#ffc391';
    ctx.lineWidth = 2;
    for (const p of hands) {
      ctx.beginPath();
      for (const [a, b] of EDGES) {
        ctx.moveTo(p[a].x * width, p[a].y * height);
        ctx.lineTo(p[b].x * width, p[b].y * height);
      }
      ctx.stroke();
      for (const point of p) {
        ctx.beginPath();
        ctx.arc(point.x * width, point.y * height, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
