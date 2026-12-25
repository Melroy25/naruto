import { isOpen, toScreen, assignHands } from './hands.js';

const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const $ = id => document.getElementById(id);
const stage = $('stage');
const pen = stage.getContext('2d');
const camera = $('camera');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// width: how wide the effect video is, in palm lengths. lift: how far it floats from the
// knuckles towards the fingertips. glow: the light it throws on the room.
const POWERS = {
  Right: { video: $('rasengan'), name: $('rasenganName'), width: 12, lift: 0.8, glow: '70, 200, 255', line: '#7fe9ff' },
  Left: { video: $('chidori'), name: $('chidoriName'), width: 16, lift: -0.4, glow: '80, 105, 255', line: '#9fb0ff' },
};
for (const power of Object.values(POWERS)) {
  Object.assign(power, { x: 0, y: 0, palm: 100, charge: 0, open: false, seen: false, points: null, full: false });
}

let reader = null;
let bones = [];
let sparks = [];
let shake = 0;
let clashAt = -Infinity;
let ring = null;
let lastFrame = -1;
let lastTime = performance.now();
let lastHandTime = 0;

const playing = () => document.body.dataset.phase === 'play';

function resize() {
  const density = Math.min(devicePixelRatio, 1.5); // sharper than this costs phones too much
  stage.width = Math.round(innerWidth * density);
  stage.height = Math.round(innerHeight * density);
}
addEventListener('resize', resize);
resize();

function readHands(now) {
  if (camera.currentTime === lastFrame || !camera.videoWidth) return;
  lastFrame = camera.currentTime;
  const found = reader.detectForVideo(camera, now);
  const size = { width: camera.videoWidth, height: camera.videoHeight };
  const hands = found.landmarks.map(points => points.map(p => toScreen(p, size, stage)));
  const sides = assignHands(found.handedness.map(h => h[0].categoryName), hands.map(p => p[9].x));

  for (const power of Object.values(POWERS)) power.seen = power.open = false;
  hands.forEach((points, i) => {
    const power = POWERS[sides[i]];
    const [wrist, knuckle] = [points[0], points[9]];
    // The palm looks shorter when it tilts, so its width is used as a second measure.
    const palm = Math.max(Math.hypot(knuckle.x - wrist.x, knuckle.y - wrist.y), 1.3 * Math.hypot(points[5].x - points[17].x, points[5].y - points[17].y));
    const target = { x: knuckle.x + (knuckle.x - wrist.x) * power.lift, y: knuckle.y + (knuckle.y - wrist.y) * power.lift, palm };
    const follow = power.charge > 0.05 ? 0.55 : 1;
    for (const key in target) power[key] += (target[key] - power[key]) * follow;
    power.points = points;
    power.seen = true;
    power.open = isOpen(found.worldLandmarks[i]);
    lastHandTime = now;
  });
}

function updatePower(power, dt) {
  if (power.open && power.charge === 0) {
    power.video.currentTime = 0;
    power.video.play().catch(() => {});
  }
  power.charge = Math.min(1, Math.max(0, power.charge + (power.open ? dt / 0.7 : -dt / 0.25)));
  const full = power.charge === 1;
  if (full && !power.full) shake = 1;
  if (power.charge === 0 && playing()) power.video.pause();
  power.full = full;
  power.name.classList.toggle('on', full);

  if (power.charge > 0.2 && sparks.length < 160 && !calm.matches) {
    for (let i = 0; i < 2; i++) {
      const angle = Math.random() * Math.PI * 2;
      sparks.push({ power, angle, life: 1, away: power === POWERS.Right ? 1.8 + Math.random() * 1.6 : 0.6, speed: 3 + Math.random() * 4 });
    }
  }
}

function drawCamera() {
  const scale = Math.max(stage.width / camera.videoWidth, stage.height / camera.videoHeight);
  pen.save();
  pen.translate(stage.width / 2, stage.height / 2);
  pen.scale(-scale, scale);
  pen.drawImage(camera, -camera.videoWidth / 2, -camera.videoHeight / 2);
  pen.restore();
}

function drawBones(power) {
  const strength = power.seen ? 1 - power.charge * 0.75 : 0;
  if (!strength || !playing()) return;
  pen.globalAlpha = strength;
  pen.strokeStyle = power.line;
  pen.lineWidth = Math.max(1.5, power.palm / 45);
  pen.lineCap = 'round';
  pen.beginPath();
  for (const { start, end } of bones) {
    pen.moveTo(power.points[start].x, power.points[start].y);
    pen.lineTo(power.points[end].x, power.points[end].y);
  }
  pen.stroke();
  pen.globalAlpha = 1;
}

function drawGlow(power) {
  const reach = power.palm * (playing() ? 6 : 9);
  const light = pen.createRadialGradient(power.x, power.y, 0, power.x, power.y, reach);
  const flicker = calm.matches ? 1 : 0.85 + Math.random() * 0.15;
  light.addColorStop(0, `rgba(${power.glow}, ${(playing() ? 0.3 : 0.5) * power.charge * flicker})`);
  light.addColorStop(1, `rgba(${power.glow}, 0)`);
  pen.fillStyle = light;
  pen.fillRect(power.x - reach, power.y - reach, reach * 2, reach * 2);
}

function drawEffect(power) {
  const { video } = power;
  if (video.readyState < 2) return;
  // The limit keeps a hand held close to a phone from filling the whole screen with light.
  const width = Math.min(power.width * power.palm, 1.1 * Math.max(stage.width, stage.height)) * (0.4 + 0.6 * power.charge);
  const height = width * video.videoHeight / video.videoWidth;
  pen.globalAlpha = power.charge;
  pen.drawImage(video, power.x - width / 2, power.y - height * 0.48, width, height);
  pen.globalAlpha = 1;
}

// Rasengan sparks spiral in to the ball. Chidori sparks shoot out from it.
function drawSparks(dt) {
  sparks = sparks.filter(s => (s.life -= dt * 1.6) > 0 && s.power.charge > 0);
  pen.lineCap = 'round';
  for (const s of sparks) {
    const { power } = s;
    const spin = power === POWERS.Right;
    const before = { x: power.x + Math.cos(s.angle) * s.away * power.palm, y: power.y + Math.sin(s.angle) * s.away * power.palm };
    s.away = spin ? s.away * (1 - dt * 3) : s.away + s.speed * dt;
    s.angle += spin ? dt * s.speed : (Math.random() - 0.5) * 0.25;
    pen.globalAlpha = s.life * power.charge;
    pen.strokeStyle = power.line;
    pen.lineWidth = Math.max(1, power.palm / 50) * s.life;
    pen.beginPath();
    pen.moveTo(before.x, before.y);
    pen.lineTo(power.x + Math.cos(s.angle) * s.away * power.palm, power.y + Math.sin(s.angle) * s.away * power.palm);
    pen.stroke();
  }
  pen.globalAlpha = 1;
}

function checkClash(now) {
  const { Right: a, Left: b } = POWERS;
  if (!playing() || !a.full || !b.full || now - clashAt < 2500) return;
  if (Math.hypot(a.x - b.x, a.y - b.y) > 2 * (a.palm + b.palm)) return;
  clashAt = now;
  shake = 2;
  ring = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, age: 0 };
  $('flash').classList.remove('on');
  void $('flash').offsetWidth; // restarts the animation
  $('flash').classList.add('on');
}

function drawRing(dt) {
  if (!ring) return;
  ring.age += dt / 0.8;
  if (ring.age >= 1) { ring = null; return; }
  pen.globalAlpha = 1 - ring.age;
  pen.strokeStyle = '#fff';
  pen.lineWidth = 40 * (1 - ring.age);
  pen.beginPath();
  pen.arc(ring.x, ring.y, Math.max(stage.width, stage.height) * ring.age, 0, Math.PI * 2);
  pen.stroke();
  pen.globalAlpha = 1;
}

// On the start screen the two powers hover either side of the text.
function placeForIntro() {
  const wide = innerWidth > 700;
  const spots = wide ? { Right: [0.85, 0.5], Left: [0.15, 0.5] } : { Right: [0.72, 0.86], Left: [0.28, 0.13] };
  for (const [side, power] of Object.entries(POWERS)) {
    power.x = stage.width * spots[side][0];
    power.y = stage.height * spots[side][1];
    power.palm = wide ? stage.width * 0.045 : stage.width * 0.11;
    power.charge = 1;
    if (power.video.paused) power.video.play().catch(() => {});
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const powers = Object.values(POWERS);

  if (playing()) {
    readHands(now);
    powers.forEach(p => updatePower(p, dt));
    checkClash(now);
    const hint = now - lastHandTime > 2000 ? 'Hold an open hand up to the camera' : '';
    if ($('hint').textContent !== hint) $('hint').textContent = hint;
  } else {
    placeForIntro();
  }

  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalCompositeOperation = 'source-over';
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, stage.width, stage.height);

  shake = Math.max(0, shake - dt * 2.5);
  if (shake && !calm.matches) pen.translate((Math.random() - 0.5) * 26 * shake, (Math.random() - 0.5) * 26 * shake);

  if (playing() && camera.videoWidth) {
    drawCamera();
    pen.fillStyle = `rgba(2, 4, 14, ${0.2 + 0.35 * Math.max(...powers.map(p => p.charge))})`;
    pen.fillRect(-60, -60, stage.width + 120, stage.height + 120);
  }

  pen.globalCompositeOperation = 'screen';
  powers.forEach(drawBones);
  for (const power of powers) {
    if (!power.charge) continue;
    drawGlow(power);
    drawEffect(power);
  }
  drawSparks(dt);
  drawRing(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

async function loadReader() {
  const { FilesetResolver, HandLandmarker } = await import(`${LIB}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
  const make = delegate => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO',
    numHands: 2,
  });
  bones = HandLandmarker.HAND_CONNECTIONS;
  return make('GPU').catch(() => make('CPU'));
}

function showIntro(message) {
  camera.srcObject?.getTracks().forEach(t => t.stop());
  camera.srcObject = null;
  document.body.dataset.phase = 'intro';
  for (const power of Object.values(POWERS)) power.name.classList.remove('on');
  $('message').textContent = message;
  $('start').textContent = 'Open camera';
  $('start').disabled = false;
}

const PROBLEMS = {
  NotAllowedError: 'The camera is blocked. Allow it in your browser settings, then try again.',
  NotFoundError: 'No camera was found. Plug one in, then try again.',
  NotReadableError: 'Another app is using the camera. Close it, then try again.',
};

$('start').onclick = async () => {
  $('start').disabled = true;
  $('start').textContent = 'Getting ready';
  try {
    if (!navigator.mediaDevices) throw new DOMException('', 'NotFoundError');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } });
    stream.getVideoTracks()[0].onended = () => showIntro('The camera was disconnected. Open it again to carry on.');
    camera.srcObject = stream;
    await camera.play();
    reader ??= await loadReader();
    for (const power of Object.values(POWERS)) power.charge = 0;
    sparks = [];
    lastHandTime = performance.now();
    document.body.dataset.phase = 'play';
  } catch (error) {
    console.error(error);
    showIntro(PROBLEMS[error.name] ?? 'The hand reader did not load. Check your connection, then try again.');
  }
};

$('photo').onclick = () => stage.toBlob(blob => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'naruto-hand-powers.jpg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}, 'image/jpeg', 0.92);
