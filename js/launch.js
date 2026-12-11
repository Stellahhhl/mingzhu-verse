/* ==========================================================================
   明珠宇宙 · 发布页
   一个固定在背后的 Three.js 画布 + GSAP ScrollTrigger。
   所有 3D 状态都放在对象 S 里，滚动时间线只改 S，渲染循环每帧读取 S。
   ========================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOXES, CORES } from './config.js';
import { makeModel } from './models.js';
import { setFigureAccent, canvasTexture } from './figure.js';

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
setFigureAccent(0xff1f3d);

const RED = 0xff1f3d, CYAN = 0x27f0ff, AMBER = 0xffad4d;
const CJK = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => innerWidth <= 760;

/* ---------- 场景状态（时间线只改这里） ---------- */
const S = {
  offY: -0.47, offX: 0, camD: 1.2,         // 镜头
  boxRotY: -0.55, boxRotX: 0.1, boxY: 0,      // 盒子
  explode: 0, boxAlpha: 1,
  fig: 0, figRot: 0, turn: 0,                 // 手办；turn 0→1 为换宇宙转台
  base: 0, warm: 0,                           // 底座 / 暖色
};

/* ---------- 渲染器 ---------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, narrow() ? 1.75 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(-3, 5, 6);
const rimR = new THREE.PointLight(RED, 40, 18, 1.6);
rimR.position.set(-3.2, 2.6, -2.6);
const rimC = new THREE.PointLight(CYAN, 18, 18, 1.6);
rimC.position.set(3.4, 2.2, -2.4);
const under = new THREE.PointLight(RED, 6, 6, 2);
under.position.set(0, 0.1, 1.6);
scene.add(key, rimR, rimC, under, new THREE.HemisphereLight(0x8890a8, 0x120608, 0.5));

/* ---------- 盒子：六块面板 + 发光棱线 + 爆炸图连线 ---------- */
const BOX = { w: 1.6, h: 2.45, d: 1.55, t: 0.035 };

function barcode(g, x, y, w, h, color) {
  g.fillStyle = color;
  let cx = x, k = 0;
  while (cx < x + w) { const bw = [1, 2, 3, 1, 4, 2][(k * 7 + 3) % 6]; if (k % 2 === 0) g.fillRect(cx, y, bw, h); cx += bw + 1; k++; }
}
function gridBg(g, W, H) {
  g.fillStyle = '#0c0c12'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1;
  for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
  for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
}
function artFront(W, H) {
  return canvasTexture(W, H, (g) => {
    gridBg(g, W, H);
    const m = 34;
    g.fillStyle = '#e9e6e8'; g.font = `700 20px ${MONO}`; g.textBaseline = 'top';
    g.fillText('MZ // VERSE', m, m);
    g.textAlign = 'right'; g.fillStyle = '#ff1f3d'; g.fillText('S.01 + S.02', W - m, m); g.textAlign = 'left';
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(m, m + 34, W - 2 * m, 1);
    // 大问号块（切角）
    const qx = m, qy = 150, qs = 190;
    g.fillStyle = '#ff1f3d';
    g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + qs, qy); g.lineTo(qx + qs, qy + qs - 26); g.lineTo(qx + qs - 26, qy + qs); g.lineTo(qx, qy + qs); g.closePath(); g.fill();
    g.fillStyle = '#0c0c12'; g.font = `800 150px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', qx + qs / 2, qy + qs / 2 + 6);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#27f0ff'; g.fillRect(qx + qs + 8, qy, 6, qs);
    // 标题
    g.fillStyle = '#ffffff'; g.font = `900 92px ${CJK}`;
    g.fillText('明珠', m, 470); g.fillText('宇宙', m, 570);
    g.fillStyle = '#ff1f3d'; g.font = `700 22px ${MONO}`;
    g.fillText('PERSONA BLIND BOX', m, 616);
    g.fillStyle = 'rgba(233,230,232,0.6)'; g.font = `500 19px ${CJK}`;
    g.fillText('同一个她，换一个宇宙，照样发光。', m, 654);
    // 底部红条
    const by = H - 120;
    g.fillStyle = '#ff1f3d'; g.fillRect(m, by, W - 2 * m, 86);
    g.fillStyle = '#0c0c12'; g.font = `800 26px ${MONO}`; g.fillText('SEALED', m + 18, by + 40);
    g.font = `500 15px ${MONO}`; g.fillText('LOT 001 · SSR 10%', m + 18, by + 66);
    barcode(g, W - m - 170, by + 16, 152, 54, '#0c0c12');
  });
}
function artSide(W, H) {
  return canvasTexture(W, H, (g) => {
    gridBg(g, W, H);
    g.save(); g.translate(W / 2 + 26, H / 2); g.rotate(Math.PI / 2);
    g.fillStyle = '#ff1f3d'; g.font = `900 84px ${CJK}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('明珠宇宙', 0, 0);
    g.restore();
    g.fillStyle = 'rgba(233,230,232,0.55)'; g.font = `700 18px ${MONO}`; g.textBaseline = 'top';
    g.fillText('MZ-001', 30, 30); g.fillText('8 FIGURES', 30, H - 52);
    g.fillStyle = '#ff1f3d'; g.fillRect(30, 64, 60, 4);
  });
}
function artTop(W, H) {
  return canvasTexture(W, H, (g) => {
    gridBg(g, W, H);
    g.strokeStyle = '#ff1f3d'; g.lineWidth = 3;
    g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.3, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ff1f3d'; g.font = `800 64px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MZ', W / 2, H / 2 + 2);
  });
}

const boxGroup = new THREE.Group();
scene.add(boxGroup);
const panels = [];
const boxMats = [];
let edgeMat, wireMat;
function buildBox() {
  const { w, h, d, t } = BOX;
  const px = 512;
  const surf = (map) => { const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.34, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.15, transparent: true }); boxMats.push(m); return m; };
  const plain = new THREE.MeshPhysicalMaterial({ color: 0x0b0b10, roughness: 0.45, clearcoat: 1, transparent: true });
  boxMats.push(plain);
  const front = surf(artFront(px, Math.round(px * h / w)));
  const side = surf(artSide(px, Math.round(px * h / d)));
  const top = surf(artTop(px, Math.round(px * d / w)));
  const mk = (size, pos, face, mat, dir, spin) => {
    const mats = Array(6).fill(plain);
    if (face >= 0) mats[face] = mat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mats);
    mesh.position.set(...pos);
    mesh.userData = { home: mesh.position.clone(), dir: new THREE.Vector3(...dir).normalize(), spin: new THREE.Vector3(...spin) };
    boxGroup.add(mesh);
    panels.push(mesh);
  };
  // 爆炸方向尽量往两侧和上方走，避免挡住正中的手办
  mk([w, h, t], [0, h / 2, d / 2 - t / 2], 4, front, [1.15, 0.42, 0.55], [0, -0.7, 0.18]);
  mk([w, h, t], [0, h / 2, -d / 2 + t / 2], 5, side, [-0.55, 0.55, -1.3], [0, 0.6, -0.12]);
  mk([t, h, d - 2 * t], [-w / 2 + t / 2, h / 2, 0], 1, side, [-0.7, 0.2, -0.9], [0, 0.5, 0.1]);
  mk([t, h, d - 2 * t], [w / 2 - t / 2, h / 2, 0], 0, side, [1.25, 0.05, -0.4], [0, -0.4, -0.1]);
  mk([w, t, d], [0, h - t / 2, 0], 2, top, [0.15, 1.3, -0.1], [-0.5, 0.3, 0]);
  mk([w, t, d], [0, t / 2, 0], -1, null, [0, -0.25, 0], [0, 0, 0]);

  edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(RED).multiplyScalar(1.6), transparent: true, opacity: 0.9, toneMapped: false });
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.012, h + 0.012, d + 0.012)), edgeMat);
  edges.position.y = h / 2;
  boxGroup.add(edges);
  boxGroup.userData.edges = edges;

  // 爆炸图的虚线：从盒心连到每块面板
  wireMat = new THREE.LineDashedMaterial({ color: RED, dashSize: 0.06, gapSize: 0.05, transparent: true, opacity: 0, toneMapped: false });
  const geo = new THREE.BufferGeometry().setFromPoints(panels.flatMap(() => [new THREE.Vector3(), new THREE.Vector3()]));
  const wires = new THREE.LineSegments(geo, wireMat);
  boxGroup.add(wires);
  boxGroup.userData.wires = wires;
}

/* ---------- 底座 ---------- */
const base = new THREE.Group();
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(RED).multiplyScalar(1.5), toneMapped: false, transparent: true });
{
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.12, 0.09, 96), new THREE.MeshPhysicalMaterial({ color: 0x0d0d13, roughness: 0.3, metalness: 0.4, clearcoat: 1, transparent: true }));
  disc.position.y = -0.045;
  base.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.012, 8, 160), ringMat);
  ring.rotation.x = Math.PI / 2;
  base.add(ring);
  const ticks = new THREE.Group();
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, i % 4 ? 0.06 : 0.14), ringMat);
    const a = (i / 48) * Math.PI * 2;
    m.position.set(Math.sin(a) * 1.24, 0, Math.cos(a) * 1.24);
    m.rotation.y = a;
    ticks.add(m);
  }
  base.add(ticks);
  base.userData.ticks = ticks;
  base.userData.disc = disc;
}
scene.add(base);

/* ---------- 手办：同一颗「会倾听」核心的两个宇宙 ---------- */
const defCyber = BOXES.find((b) => b.id === 'cyber-listen');
const defReal = BOXES.find((b) => b.id === 'y2036-listen');
const figCyber = makeModel(defCyber);
const figReal = makeModel(defReal);
const figPivot = new THREE.Group();
figPivot.add(figCyber.root, figReal.root);
figReal.root.visible = false;
scene.add(figPivot);

// 标注锚点（手办本地坐标；手办高约 2，脚底在 0）
const ANCHORS = {
  glasses: new THREE.Vector3(0.16, 1.27, 0.44),
  tail: new THREE.Vector3(0, 0.95, -0.42),
  listen: new THREE.Vector3(0.45, 1.27, 0),
  eat: new THREE.Vector3(0, 0.72, 0.3),
  speak: new THREE.Vector3(0, 1.12, 0.43),
  ssr: new THREE.Vector3(0, 1.76, 0),
};

/* ---------- 标注卡（DOM） ---------- */
const CALLOUTS = [
  { id: 'glasses', std: true, k: 'STD-01 // 标配件', n: '银框方眼镜', d: '全系标配，八款都戴着。', side: 'R', y: 0.34 },
  { id: 'tail', std: true, k: 'STD-02 // 标配件', n: '低马尾', d: '换宇宙也不换发型。', side: 'R', y: 0.6 },
  { id: 'ssr', k: `C-${CORES.ssr.index} // 隐藏核心`, n: '▓▓▓▓▓', d: '已加密。拆到隐藏款才解锁。', side: 'R', y: 0.16, locked: true },
  { id: 'listen', k: `C-${CORES.listen.index} // 人格核心`, n: CORES.listen.name, d: '你说的每一句，她都记得。', side: 'R', y: 0.33 },
  { id: 'speak', k: `C-${CORES.speak.index} // 人格核心`, n: CORES.speak.name, d: '升级中。主动和她打招呼，可以加速。', side: 'R', y: 0.5 },
  { id: 'eat', k: `C-${CORES.eat.index} // 人格核心`, n: CORES.eat.name, d: '0.1 秒入睡，从不挑食。', side: 'R', y: 0.67 },
];
const coLayer = $('#callouts');
const svg = $('#leaders');
const SVGNS = 'http://www.w3.org/2000/svg';
for (const c of CALLOUTS) {
  const el = document.createElement('div');
  el.className = `co${c.std ? ' std' : ''}${c.locked ? ' locked' : ''}`;
  el.innerHTML = `<div class="co-k">${c.k}</div><div class="co-n">${c.n}</div><div class="co-d">${c.d}</div>`;
  coLayer.appendChild(el);
  const line = document.createElementNS(SVGNS, 'line');
  const dot = document.createElementNS(SVGNS, 'circle');
  dot.setAttribute('r', '4');
  const pulse = document.createElementNS(SVGNS, 'circle');
  pulse.setAttribute('class', 'pulse');
  svg.append(line, pulse, dot);
  c.el = el; c.line = line; c.dot = dot; c.pulse = pulse; c.nameEl = el.querySelector('.co-n');
  if (c.std) { line.style.stroke = 'var(--cyan)'; dot.style.stroke = 'var(--cyan)'; pulse.style.stroke = 'var(--cyan)'; }
}

/* ---------- 尺寸与镜头 ---------- */
let W = 1, H = 1;
const TARGET = new THREE.Vector3(0, 1.18, 0);
function layout() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}
function baseDistance() {
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const fitH = BOX.h / (narrow() ? 0.5 : 0.62) / (2 * t);
  const fitW = 2.7 / (2 * t * camera.aspect);
  return Math.max(fitH, fitW);
}

/* ---------- 每帧 ---------- */
const v = new THREE.Vector3();
const clock = new THREE.Clock();
let running = true;
let tdVisible = false;
let lastYear = 2077;
const yearEl = $('#srNum');
function loop() {
  requestAnimationFrame(loop);
  if (running) frame();
}
function frame(fixedDt) {
  const dt = fixedDt ?? Math.min(clock.getDelta(), 1 / 20);
  const t = clock.elapsedTime;

  // 盒子
  boxGroup.rotation.y = S.boxRotY + Math.sin(t * 0.5) * 0.04 * (1 - S.explode);
  boxGroup.rotation.x = S.boxRotX * (1 - S.explode);
  boxGroup.position.y = S.boxY + Math.sin(t * 1.1) * 0.04 * (1 - Math.min(1, S.explode));
  boxGroup.visible = S.boxAlpha > 0.01;
  const e = S.explode;
  const wpos = boxGroup.userData.wires.geometry.attributes.position;
  panels.forEach((p, i) => {
    const { home, dir, spin } = p.userData;
    p.position.copy(home).addScaledVector(dir, e * 1.35);
    p.rotation.set(spin.x * e, spin.y * e, spin.z * e);
    wpos.setXYZ(i * 2, 0, BOX.h / 2, 0);
    wpos.setXYZ(i * 2 + 1, p.position.x, p.position.y, p.position.z);
  });
  wpos.needsUpdate = true;
  boxGroup.userData.wires.computeLineDistances();
  for (const m of boxMats) m.opacity = S.boxAlpha;
  edgeMat.opacity = 0.9 * S.boxAlpha * (1 - Math.min(1, e * 3));
  wireMat.opacity = 0.75 * S.boxAlpha * Math.min(1, e * 2);

  // 手办与转台
  const show = S.fig > 0.001;
  figPivot.visible = show;
  const s = 0.86 + 0.14 * S.fig;
  figPivot.scale.setScalar(s);
  figPivot.position.y = (1 - S.fig) * -0.25;
  const half = Math.PI / 2;
  const useReal = S.turn >= 0.5;
  figCyber.root.visible = !useReal;
  figReal.root.visible = useReal;
  const turnRot = useReal ? -(1 - S.turn) * 2 * half : S.turn * 2 * half;
  figPivot.rotation.y = S.figRot + turnRot + Math.sin(t * 0.4) * 0.05;
  if (show) (useReal ? figReal : figCyber).tick(t, dt);

  // 底座、暖色
  base.visible = S.base > 0.01;
  base.scale.setScalar(0.6 + 0.4 * S.base);
  base.userData.disc.material.opacity = S.base;
  ringMat.opacity = S.base;
  base.userData.ticks.rotation.y = t * 0.15;
  const ringCol = new THREE.Color(RED).lerp(new THREE.Color(AMBER), S.warm).multiplyScalar(1.5);
  ringMat.color.copy(ringCol);
  rimR.color.setHex(RED).lerp(new THREE.Color(AMBER), S.warm);
  under.color.copy(rimR.color);
  key.color.setHex(0xffffff).lerp(new THREE.Color(0xffe6c8), S.warm);

  // 镜头
  const d = baseDistance() * S.camD;
  camera.position.set(Math.sin(t * 0.2) * 0.08, TARGET.y + d * 0.14, d);
  camera.lookAt(TARGET);
  camera.setViewOffset(W, H, -S.offX * W, S.offY * H, W, H);
  camera.updateMatrixWorld();

  renderer.render(scene, camera);
  if (tdVisible) placeCallouts(t);
  const year = Math.round(2077 - 41 * Math.min(1, Math.max(0, (S.turn - 0.25) * 2)));
  if (year !== lastYear) { lastYear = year; yearEl.textContent = year; }
}

/* 把 3D 锚点投到屏幕上，标注卡停在两侧固定的栏位，用细线连过去 */
function placeCallouts(t) {
  const mobile = narrow();
  figPivot.updateMatrixWorld();
  let figX = 0;
  v.set(0, 1.1, 0).applyMatrix4(figPivot.matrixWorld).project(camera);
  figX = (v.x * 0.5 + 0.5) * W;
  for (const c of CALLOUTS) {
    const op = +c.el.style.opacity || 0;
    const on = op > 0.01;
    c.line.style.opacity = c.dot.style.opacity = c.pulse.style.opacity = op;
    if (!on) continue;
    v.copy(ANCHORS[c.id]).applyMatrix4(figPivot.matrixWorld).project(camera);
    const ax = (v.x * 0.5 + 0.5) * W;
    const ay = (-v.y * 0.5 + 0.5) * H;
    const cw = c.el.offsetWidth, ch = c.el.offsetHeight;
    const gap = mobile ? W * 0.06 : Math.min(W * 0.17, 250);
    let x = c.side === 'L' ? figX - gap - cw : figX + gap;
    if (mobile) x = W - cw - 10;
    const y = H * (mobile ? 0.3 + c.y * 0.6 : c.y) - ch / 2;
    c.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    const ex = c.side === 'L' ? x + cw : x;
    const ey = y + ch / 2;
    c.line.setAttribute('x1', ex); c.line.setAttribute('y1', ey);
    c.line.setAttribute('x2', ax); c.line.setAttribute('y2', ay);
    c.dot.setAttribute('cx', ax); c.dot.setAttribute('cy', ay);
    c.pulse.setAttribute('cx', ax); c.pulse.setAttribute('cy', ay);
    const k = (t * 0.8 + c.y) % 1;
    c.pulse.setAttribute('r', (4 + k * 14).toFixed(1));
    c.pulse.style.opacity = op * (1 - k);
    if (c.locked) {
      const pool = '▓▒░#%&@01';
      let s = '';
      for (let i = 0; i < 5; i++) s += pool[(Math.floor(t * 14) * (i + 3) + i * 7) % pool.length];
      c.nameEl.textContent = s;
    }
  }
}

/* ---------- 滚动时间线 ---------- */
const steps = [...document.querySelectorAll('#tdSteps .step')];
let curStep = -1;
function setStep(i) {
  if (i === curStep) return;
  curStep = i;
  steps.forEach((s, k) => s.classList.toggle('on', k === i));
  $('#tdNum').textContent = String(i + 1).padStart(2, '0');
}
const co = (id) => CALLOUTS.find((c) => c.id === id).el;

function buildScroll() {
  const mobile = narrow();
  const offX = mobile ? 0 : 0.11;
  const offYPin = mobile ? 0.04 : -0.02;

  // HERO → 盒子从画面底部升到正中
  gsap.timeline({ scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: 1 } })
    .to(S, { offY: offYPin, offX, camD: 1, boxRotY: 0.42, boxRotX: 0.06, ease: 'none' }, 0)
    .to('.hero-in', { y: -80, autoAlpha: 0, ease: 'none' }, 0)
    .to('.fx-glow', { opacity: 0.55, ease: 'none' }, 0);

  // 01 拆解：钉住 4 屏
  const td = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '#teardown', start: 'top top', end: () => `+=${innerHeight * 4}`, pin: '#teardown .pin', scrub: 1,
      onToggle: (self) => { tdVisible = self.isActive; },
      onUpdate: (self) => {
        const p = self.progress;
        setStep(p < 0.12 ? 0 : p < 0.34 ? 1 : p < 0.5 ? 2 : 3);
        $('#tdBar').style.transform = `scaleX(${p})`;
      },
    },
  });
  td.to(S, { boxRotY: Math.PI * 0.22, duration: 1 }, 0)
    .to(S, { explode: 1, duration: 2, ease: 'power2.inOut' }, 1)
    .to(S, { fig: 1, duration: 1.4, ease: 'power2.out' }, 1.6)
    .to(S, { camD: 1.12, duration: 2 }, 1)
    .to(S, { explode: 1.7, boxAlpha: 0, duration: 1.4, ease: 'power1.in' }, 3)
    .to(S, { camD: mobile ? 1.02 : 0.8, figRot: -0.8, offX: mobile ? -0.2 : offX, duration: 1.4, ease: 'power2.inOut' }, 3.2)
    .to([co('glasses'), co('tail')], { autoAlpha: 1, duration: 0.5, stagger: 0.35 }, 3.6)
    .to([co('glasses'), co('tail')], { autoAlpha: 0, duration: 0.4 }, 5)
    .to(S, { figRot: 0, duration: 1, ease: 'power2.inOut' }, 5)
    .to(co('listen'), { autoAlpha: 1, duration: 0.5 }, 5.6)
    .to(co('speak'), { autoAlpha: 1, duration: 0.5 }, 6.3)
    .to(co('eat'), { autoAlpha: 1, duration: 0.5 }, 7)
    .to(co('ssr'), { autoAlpha: 1, duration: 0.5 }, 7.7)
    .to({}, { duration: 1.6 }, 8.2)
    .to(CALLOUTS.filter((c) => !c.std).map((c) => c.el), { autoAlpha: 0, duration: 0.6 }, 9.4)
    .to(S, { offX, duration: 0.6, ease: 'power2.inOut' }, 9.4);

  // 02 系列：同一颗核心，在转台上换宇宙
  const cards = document.querySelectorAll('.sc');
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '#series', start: 'top top', end: () => `+=${innerHeight * 2.6}`, pin: '#series .pin', scrub: 1,
      onUpdate: (self) => {
        $('#srBar').style.transform = `scaleX(${self.progress})`;
      },
    },
  })
    .to(S, { base: 1, camD: mobile ? 0.96 : 0.92, duration: 1, ease: 'power2.out' }, 0)
    .to(S, { turn: 1, duration: 3, ease: 'power2.inOut' }, 1.2)
    .to(S, { warm: 1, duration: 1.6 }, 1.9)
    .to('.series-glow', { opacity: 1, duration: 1.6 }, 1.9)
    .to('.fx-glow', { opacity: 0.25, duration: 1.6 }, 1.9)
    .to(cards[0], { autoAlpha: 0, y: -16, duration: 0.6 }, 2.2)
    .fromTo(cards[1], { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 2.7)
    .to({}, { duration: 1 }, 4.2);

  // 阵容区盖住画布后，停掉 3D 渲染
  ScrollTrigger.create({
    trigger: '#lineup', start: 'top top', end: 'bottom bottom',
    onEnter: () => { running = false; canvas.style.visibility = 'hidden'; },
    onLeaveBack: () => { running = true; clock.getDelta(); canvas.style.visibility = 'visible'; },
  });

  // 导航高亮
  for (const id of ['teardown', 'series', 'lineup', 'spec']) {
    const a = document.querySelector(`.links a[href="#${id}"]`);
    ScrollTrigger.create({ trigger: `#${id}`, start: 'top 40%', end: 'bottom 40%', onToggle: (self) => a.classList.toggle('active', self.isActive) });
  }
}

/* 减少动态效果：不钉住、不滑动，直接给出拆开后的状态 */
function buildStatic() {
  Object.assign(S, { offY: 0, offX: narrow() ? 0 : 0.11, camD: 0.86, explode: 1.7, boxAlpha: 0, fig: 1 });
  steps.forEach((s) => s.classList.add('on'));
  document.body.classList.add('reduce');
}

/* ---------- 阵容卡：离屏渲染 8 张手办立绘 ---------- */
async function renderPortraits() {
  const c = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(480, 600, false);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.setClearColor(0, 0);
  const sc = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  sc.environmentIntensity = 0.4;
  const k = new THREE.DirectionalLight(0xffffff, 1.8); k.position.set(-2, 4, 5);
  const r1 = new THREE.PointLight(RED, 30, 12, 1.6); r1.position.set(-2.6, 2.4, -2);
  const r2 = new THREE.PointLight(CYAN, 14, 12, 1.6); r2.position.set(2.6, 2, -2);
  sc.add(k, r1, r2, new THREE.HemisphereLight(0x8890a8, 0x120608, 0.6));
  const cam = new THREE.PerspectiveCamera(26, 480 / 600, 0.1, 50);
  const out = {};
  for (const def of BOXES) {
    const f = makeModel(def);
    await f.ready;
    if (!f.root.children.length) { f.dispose(); continue; }
    f.tick(1.2, 0);
    sc.add(f.root);
    const warm = def.world === 'y2036';
    r1.color.setHex(warm ? AMBER : RED);
    const box = new THREE.Box3().setFromObject(f.root);
    const size = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    const dist = Math.max(size.y / 0.86, size.x / 0.78 / cam.aspect) / (2 * Math.tan(THREE.MathUtils.degToRad(13)));
    cam.position.set(ctr.x + dist * 0.18, ctr.y + dist * 0.08, ctr.z + dist);
    cam.lookAt(ctr.x, ctr.y - size.y * 0.02, ctr.z);
    f.root.rotation.y = -0.28;
    r.render(sc, cam);
    out[def.id] = c.toDataURL('image/png');
    sc.remove(f.root);
    f.dispose();
    await new Promise((res) => setTimeout(res, 0));
  }
  pm.dispose();
  r.dispose();
  r.forceContextLoss();
  return out;
}

function fillRoles(imgs) {
  const coreName = (id) => CORES[id].name;
  const make = (def, i) => {
    const ssr = def.rarity === 'SSR';
    const y36 = def.world === 'y2036';
    const el = document.createElement('article');
    el.className = `role${y36 ? ' y36' : ''}${ssr ? ' ssr' : ''}`;
    const no = String(i + 1).padStart(2, '0');
    el.innerHTML = `
      <div class="fig">
        <span class="id">BOX_${no}${ssr ? ' · SSR' : ''}</span>
        ${imgs[def.id] ? `<img src="${imgs[def.id]}" alt="${ssr ? '隐藏款剪影' : def.name + '手办'}" loading="lazy">` : ''}
        ${ssr ? '<span class="qm" aria-hidden="true">?</span>' : ''}
      </div>
      <div class="body">
        <span class="en">${ssr ? 'SECRET EDITION' : def.nameEn}</span>
        <h3>${ssr ? '隐藏款 · ???' : def.name}</h3>
        <p class="d">${ssr ? '拆到的那一刻才揭晓。整季只有十分之一的机会。' : def.dossier}</p>
        <div class="stat"><span>${ssr ? '掉落概率' : '人格核心'}</span><b>${ssr ? '10%' : coreName(def.core)}</b></div>
      </div>`;
    return el;
  };
  const a = BOXES.filter((b) => b.world === 'cyber');
  const b = BOXES.filter((b) => b.world === 'y2036');
  $('#roles1').replaceChildren(...a.map(make));
  $('#roles2').replaceChildren(...b.map((d, i) => make(d, i + 4)));
}

/* ---------- 属性面板 ---------- */
const ATTRS = [['倾听', '9'], ['共情', '9'], ['食量', '9'], ['入睡', '10'], ['表达', '6↑', 'up'], ['慢热', '8'], ['抽象', '10'], ['靠谱', '9'], ['社恐', '4↓', 'up'], ['发光', '∞']];
$('#cells').innerHTML = ATTRS.map(([n, val, cls]) => `<div class="cell"><span class="nm">${n}</span><span class="vl ${cls || ''}">${val}</span></div>`).join('');

/* ---------- 时钟 ---------- */
const clockEl = $('#clock');
const tickClock = () => { const d = new Date(); clockEl.textContent = `MZ ${[d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':')}`; };
tickClock();
setInterval(tickClock, 1000);

/* ---------- 启动 ---------- */
async function boot() {
  try { await document.fonts.load(`900 92px ${CJK}`, '明珠宇宙同一个她换'); await document.fonts.load(`700 20px ${MONO}`, 'MZ VERSE'); } catch { /* 字体失败就用系统字体 */ }
  buildBox();
  layout();
  addEventListener('resize', () => { layout(); });
  requestAnimationFrame(loop);

  if (!reduce) {
    gsap.from('[data-enter]', { y: 26, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.09, delay: 0.1 });
    gsap.from(S, { offY: -0.8, boxRotY: -1.6, duration: 1.8, ease: 'expo.out', delay: 0.2 });
    buildScroll();
  } else {
    buildStatic();
    tdVisible = true;
    CALLOUTS.forEach((c) => { c.el.style.visibility = 'visible'; c.el.style.opacity = c.std ? 0 : 1; });
  }

  const imgs = await renderPortraits().catch((err) => { console.warn('立绘渲染失败', err); return {}; });
  fillRoles(imgs);
  ScrollTrigger.refresh();
}
boot();

/* 调试用：后台标签页里按固定步长推进 */
window.__launch = { S, step: (n = 1) => { for (let i = 0; i < n; i++) { gsap.ticker.tick(); frame(1 / 60); } } };
