/* 明珠宇宙 · 首页
   首屏群像、阵容查看器、核心拆解、宇宙档案、掉落榜、节拍。
   角色文案全部来自 config.js，改那里两页同步。 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOXES, CORES, WORLDS, SITE, PERSON } from './config.js';
import { makeModel } from './models.js';
import { fontsReady } from './fonts.js';
import { Sound } from './audio.js';

const gsap = window.gsap;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const D = (s) => (REDUCE ? 0.001 : s);
const HUE = { listen: '#35c4f5', eat: '#ffbf4d', speak: '#ff7480', ssr: '#3fd6a0' };
const isSSR = (d) => d.rarity === 'SSR';
const no = (d) => String(BOXES.indexOf(d) + 1).padStart(2, '0');
const byId = (id) => BOXES.find((b) => b.id === id);
const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
const clamp = THREE.MathUtils.clamp;

/* ---------- 3D 公用 ---------- */
const SHADE = new THREE.MeshBasicMaterial({ color: 0x05070c, fog: false });
/* 隐藏款只露剪影：实体刷黑，半透明件和贴图牌子藏起来，避免剧透 */
function makeFigure(def) {
  return makeModel(def, { silhouette: isSSR(def) ? SHADE : null });
}
function freeFigure(f) { f.dispose(); }
function makeRenderer(canvas, opts = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, ...opts });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.12;
  r.setClearColor(0, 0);
  return r;
}
function dress(r, scene, env = 0.5) {
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = env;
  pm.dispose();
  const key = new THREE.DirectionalLight(0xfff4e4, 2.3); key.position.set(-2.2, 3.6, 5);
  const a = new THREE.PointLight(0xffb84a, 26, 12, 1.6); a.position.set(2.6, 2.4, -1.4);
  const b = new THREE.PointLight(0x35c8ff, 34, 12, 1.6); b.position.set(-2.6, 2.2, -1.6);
  scene.add(key, a, b, new THREE.HemisphereLight(0xa8b8ff, 0x1a1f55, 0.9));
}
function whileVisible(el, set) { new IntersectionObserver(([e]) => set(e.isIntersecting), { rootMargin: '80px' }).observe(el); }
function fit(canvas, r, cam, after) {
  const go = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.setSize(w, h, false);
    cam.aspect = w / h;
    after?.(w, h);
    cam.updateProjectionMatrix();
  };
  new ResizeObserver(go).observe(canvas); go();
}

/* ---------- 首屏群像 ---------- */
function initHero() {
  const canvas = $('#heroGl'), tag = $('#p1'), name = $('#p1name');
  const r = makeRenderer(canvas);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2c46ff, 5.6, 13);
  dress(r, scene);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  // 宽屏时左半边留给标题，后排全部站到主角身后和右侧
  const WIDE = [[-1.12, -2.5], [1.15, -2.5], [2.3, -2.7], [-0.62, -5.4], [2.3, -5.4], [3.5, -5.4]];
  const NARROW = [[-3.35, -2.2], [-2.15, -1.8], [-1.1, -2.5], [1.1, -2.5], [2.15, -1.8], [3.35, -2.2]];
  let SLOTS = innerWidth > 820 ? WIDE : NARROW;
  const HERO = [0, 0.9];
  const regs = BOXES.filter((b) => !isSSR(b));
  const cast = [...regs, byId('cyber-ssr')].map(makeFigure);
  cast.forEach((f, i) => {
    f.slot = i - 1;                       // -1 是主角位
    const [x, z] = i ? SLOTS[i - 1] : HERO;
    f.root.position.set(x, 0, z);
    f.root.rotation.y = i ? -x * 0.09 : 0;
    scene.add(f.root);
  });
  // 后排只站人，道具留给走到前面的那一个
  const props = (f, on) => f.root.children.forEach((o) => { if (o.name !== 'body') o.visible = on; });
  cast.forEach((f, i) => props(f, i === 0));
  // 首屏人多，悬浮小屏会挡字挡脸，这里不显示
  cast.forEach((f) => f.root.traverse((o) => { if (o.userData.draw) o.visible = false; }));
  let lead = cast[0], W = 1, H = 1, live = true, busy = false, px = 0;
  fit(canvas, r, cam, (w, h) => {
    W = w; H = h;
    const wide = w > 820;
    cam.position.set(0, 1.25, wide ? 5.15 : 5.9);
    cam.lookAt(0, wide ? 1.04 : 0.97, 0);
    cam.setViewOffset(w, h, wide ? -w * 0.165 : 0, 0, w, h);
    const next = wide ? WIDE : NARROW;
    if (next !== SLOTS) { SLOTS = next; cast.forEach((f) => { if (f.slot >= 0) f.root.position.set(SLOTS[f.slot][0], 0, SLOTS[f.slot][1]); }); }
  });
  whileVisible(canvas, (v) => { live = v; });
  addEventListener('pointermove', (e) => { px = e.clientX / innerWidth - 0.5; }, { passive: true });

  const stageOf = (next) => {
    if (busy || !next || next === lead) return;
    busy = true;
    hush();
    const prev = lead, s = next.slot;
    next.slot = -1; prev.slot = s; lead = next;
    const move = (f, [x, z], ry) => {
      gsap.to(f.root.position, { x, z, duration: D(0.65), ease: 'power2.inOut' });
      gsap.to(f.root.rotation, { y: ry, duration: D(0.65) });
      gsap.to(f.root.position, { y: 0.42, duration: D(0.32), yoyo: true, repeat: 1, ease: 'power2.out' });
    };
    move(prev, SLOTS[s], -SLOTS[s][0] * 0.09);
    move(next, HERO, 0);
    props(prev, false); gsap.delayedCall(D(0.35), () => props(next, true));
    name.textContent = isSSR(next.def) ? '隐藏款 · ？？？' : `${next.def.name} · #${no(next.def)}`;
    gsap.delayedCall(D(0.7), () => { busy = false; });
  };
  $('#shuffle').addEventListener('click', () => stageOf(cast[(regs.indexOf(lead.def) + 1) % regs.length]));
  toStage = (id) => stageOf(cast.find((f) => f.def.id === id) || cast.find((f) => isSSR(f.def)));

  /* 身上的声波点：点一下，听她说这一款的台词 */
  const dot = $('#vdot'), say = $('#vsay');
  const lines = (d) => (isSSR(d) ? [] : d.hotspots.filter((h) => h.voice));
  let turn = 0, sayT = 0;
  const hush = () => { clearTimeout(sayT); say.hidden = true; snd.stopVoice(); turn = 0; };
  dot.addEventListener('click', async () => {
    const list = lines(lead.def), h = list[turn++ % list.length], who = lead;
    if (!h) return;
    snd.unlock();
    say.textContent = h.line; say.hidden = false;
    clearTimeout(sayT); sayT = setTimeout(() => { say.hidden = true; }, 9000);
    const r = await snd.speak(h.line, h.voice);
    if (r && who === lead) { clearTimeout(sayT); sayT = setTimeout(() => { say.hidden = true; }, r.lead + r.main + 900); }
  });

  const v = new THREE.Vector3();
  return (t, dt) => {
    if (!live) return;
    const h0 = lines(lead.def)[0];
    dot.hidden = busy || !h0;
    if (h0) { v.set(0.5, 0.62, 0.3).applyMatrix4(lead.root.matrixWorld).project(cam); dot.style.transform = `translate(${clamp((v.x * 0.5 + 0.5) * W, 30, W - 30)}px, ${(0.5 - v.y * 0.5) * H}px)`; }
    cast.forEach((f, i) => { f.tick(t + i * 1.7, dt); f.root.scale.y = 1 + beat * 0.035; });
    if (!busy) lead.root.rotation.y += (px * 0.9 - lead.root.rotation.y) * 0.07;
    r.render(scene, cam);
    v.set(lead.root.position.x - 0.5, 1.5, lead.root.position.z).project(cam);
    const x = clamp((v.x * 0.5 + 0.5) * W - tag.offsetWidth, 28, W - tag.offsetWidth - 16);
    tag.style.transform = `translate(${x}px, ${clamp((0.5 - v.y * 0.5) * H, 28, H)}px)`;
  };
}

/* ---------- 01 查看器 ---------- */
function initViewer() {
  const canvas = $('#viewGl');
  const r = makeRenderer(canvas);
  const scene = new THREE.Scene();
  dress(r, scene);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
  const rig = new THREE.Group(); scene.add(rig);
  const view = { y: 0.94, d: 5.2 };
  let cur = null, live = false, spin = 0, drag = null, dancing = false, wfit = 1;
  // 画布比圆盘高 140px（上 60 下 80），镜头按圆盘区域取景
  fit(canvas, r, cam, (w, h) => { wfit = Math.max(h / (h - 140), 1.02 / cam.aspect); cam.setViewOffset(w, h, 0, 10, w, h); });
  whileVisible(canvas, (v) => { live = v; });

  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag === null) return; spin = (e.clientX - drag) * 0.011; rig.rotation.y += spin; drag = e.clientX; });
  ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { drag = null; }));

  const cams = $$('[data-cam]');
  cams.forEach((b) => b.addEventListener('click', () => {
    press(cams, b);
    gsap.to(view, { ...(b.dataset.cam === 'close' ? { y: 1.3, d: 2.9 } : { y: 0.94, d: 5.2 }), duration: D(0.6), ease: 'power3.inOut' });
  }));
  const danceBtn = $('[data-move="dance"]');
  const stopDance = () => { dancing = false; danceBtn.setAttribute('aria-pressed', 'false'); rig.rotation.z = 0; rig.position.set(0, 0, 0); };
  $$('[data-move]').forEach((b) => b.addEventListener('click', () => {
    const m = b.dataset.move;
    if (m === 'dance') { if (dancing) stopDance(); else { dancing = true; danceBtn.setAttribute('aria-pressed', 'true'); } return; }
    stopDance();
    gsap.killTweensOf([rig.position, rig.rotation, rig.scale]);
    rig.position.y = 0; rig.rotation.x = 0; rig.scale.set(1, 1, 1);
    if (m === 'hop') {
      gsap.timeline()
        .to(rig.scale, { y: 0.86, x: 1.06, z: 1.06, duration: D(0.12) })
        .to(rig.scale, { y: 1.05, x: 0.98, z: 0.98, duration: D(0.12) })
        .to(rig.position, { y: 0.34, duration: D(0.24), ease: 'power2.out', yoyo: true, repeat: 1 }, '<')
        .to(rig.scale, { y: 1, x: 1, z: 1, duration: D(0.3), ease: 'back.out(3)' });
    }
    if (m === 'spin') { spin = 0; gsap.to(rig.rotation, { y: rig.rotation.y + Math.PI * 2, duration: D(0.9), ease: 'power2.inOut' }); }
    if (m === 'nod') gsap.to(rig.rotation, { x: 0.16, duration: D(0.18), yoyo: true, repeat: 3, ease: 'sine.inOut' });
  }));

  function select(def) {
    if (cur?.def === def) return;
    picked = def;
    const ssr = isSSR(def), hue = HUE[def.core];
    if (cur) { rig.remove(cur.root); freeFigure(cur); }
    cur = makeFigure(def);
    rig.add(cur.root);
    rig.rotation.y = -0.25; spin = 0;
    gsap.fromTo(cur.root.scale, { x: 0.7, y: 0.7, z: 0.7 }, { x: 1, y: 1, z: 1, duration: D(0.45), ease: 'back.out(2)' });
    $('#pkNo').textContent = no(def);
    $('#pkCode').textContent = WORLDS[def.world].code;
    $('#pkRare').textContent = ssr ? '隐藏款' : '常规款';
    $('#pkName').textContent = ssr ? '？？？' : def.name;
    $('#pkEn').textContent = ssr ? 'SECRET EDITION' : def.nameEn;
    $('#pkCore b').textContent = ssr ? '已加密' : CORES[def.core].name;
    $('#pkDossier').textContent = ssr ? `拆到才揭晓。盒子里的动静：${def.hint}` : def.dossier;
    $('.pk-view').style.setProperty('--dc', hue);
    $$('.tile').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.id === def.id)));
  }
  return {
    select,
    tick(t, dt) {
      if (!live || !cur) return;
      cur.tick(t, dt);
      if (drag === null) { rig.rotation.y += spin; spin *= 0.94; }
      if (dancing) { const p = t * 7.2; rig.position.y = Math.abs(Math.sin(p)) * 0.13; rig.rotation.z = Math.sin(p) * 0.09; rig.position.x = Math.sin(p) * 0.07; }
      cam.position.set(0, view.y + 0.2, view.d * wfit);
      cam.lookAt(0, view.y, 0);
      r.render(scene, cam);
    },
  };
}

/* ---------- 立绘：离屏渲染一次，全站复用 ---------- */
const ANCHORS = { ssr: [0, 1.72, 0], listen: [0, 1.15, 0.41], speak: [-0.11, 0.24, 0.1], eat: [0, 0.62, 0.3] };
async function shoot() {
  const c = document.createElement('canvas');
  const r = makeRenderer(c, { preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  const scene = new THREE.Scene();
  dress(r, scene);
  const cam = new THREE.PerspectiveCamera(24, 0.8, 0.1, 40);
  const out = {}; let pts = {};
  for (const def of BOXES) {
    const f = makeFigure(def);
    await f.ready;
    f.tick(1.2, 0.2);
    f.root.rotation.y = -0.25;
    scene.add(f.root);
    r.setSize(560, 700, false);
    const body = new THREE.Box3().setFromObject(f.root).getSize(new THREE.Vector3());
    const d = clamp(Math.max(body.y / 0.9, body.x / 0.72), 2.1, 2.75) / (2 * Math.tan(THREE.MathUtils.degToRad(12)));
    cam.position.set(0, 1.1, d); cam.lookAt(0, 0.98, 0);
    r.render(scene, cam);
    out[def.id] = c.toDataURL('image/png');
    if (def.id === 'cyber-listen') {
      // 拆解图只要本体：收起道具，四颗核心才指得清楚
      f.root.children.forEach((o) => { if (o.name !== 'body') o.visible = false; });
      r.setSize(880, 1100, false);
      cam.position.set(0, 1.0, 4.75); cam.lookAt(0, 0.9, 0);
      r.render(scene, cam);
      out.core = c.toDataURL('image/png');
      f.root.updateMatrixWorld(true);
      pts = Object.fromEntries(Object.entries(ANCHORS).map(([k, p]) => {
        const v = new THREE.Vector3(...p).applyMatrix4(f.root.matrixWorld).project(cam);
        return [k, [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5]];
      }));
    }
    scene.remove(f.root); freeFigure(f);
    await new Promise((res) => setTimeout(res, 0));
  }
  r.dispose(); r.forceContextLoss();
  return { out, pts };
}

/* ---------- 阵容格子 ---------- */
function initTiles(viewer) {
  const box = $('#tiles');
  BOXES.forEach((def) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tile'; b.dataset.id = def.id;
    b.style.setProperty('--tc', HUE[def.core]);
    b.innerHTML = `<span class="im"></span><span class="no">${isSSR(def) ? '隐藏' : '#' + no(def)}</span><span class="nm">${isSSR(def) ? '？？？' : def.name}</span>`;
    b.addEventListener('click', () => {
      viewer.select(def);
      if (innerWidth <= 820) $('#tiles').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' });
    });
    box.append(b);
  });
  const fs = $$('[data-f]');
  fs.forEach((b) => b.addEventListener('click', () => {
    press(fs, b);
    let n = 0;
    $$('.tile').forEach((t) => {
      const def = byId(t.dataset.id), f = b.dataset.f;
      const show = f === 'all' || f === def.world || (f === 'ssr' && isSSR(def));
      t.hidden = !show; n += show;
    });
    $('#fCount').textContent = `${n} / ${BOXES.length} 款`;
  }));
  viewer.select(BOXES[0]);
}

$('#toStage').addEventListener('click', () => {
  scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' });
  setTimeout(() => toStage(picked.id), REDUCE ? 0 : 450);
});

/* ---------- 02 核心标注 ---------- */
const CORE_TXT = { listen: '前 3 分钟高冷，预热完就停不下来。', eat: '23:00 准时断电。万事好商量，除了折耳根。', speak: '跳远 1.2 米，体育满分。全靠橘子撑着。', ssr: '拆到隐藏款才解锁。' };
const CO_POS = { ssr: ['l', 0.07], speak: ['l', 0.56], listen: ['r', 0.16], eat: ['r', 0.62] };
function initCores(pts) {
  const box = $('#callouts'), svg = $('#lead'), scr = $('#scr'), fig = $('#scrFig');
  const cards = ['listen', 'eat', 'speak', 'ssr'].map((k) => {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'co'; el.dataset.k = k; el.style.setProperty('--cc', HUE[k]);
    el.innerHTML = `<small>${CORES[k].index}</small><b>${k === 'ssr' ? '已加密' : CORES[k].name}</b><p>${CORE_TXT[k]}</p>`;
    box.append(el);
    return { k, el };
  });
  // 点卡片或她身上的圆点，右边换成这颗核心的说明
  let on = 'listen';
  const pick = (k) => {
    on = k;
    const c = CORES[k], pair = BOXES.filter((b) => b.core === k);
    cards.forEach((x) => x.el.setAttribute('aria-pressed', String(x.k === k)));
    $$('g', svg).forEach((g) => g.classList.toggle('on', g.dataset.k === k));
    $('#coNow').style.setProperty('--cc', HUE[k]);
    $('#coNow').innerHTML = k === 'ssr' ? `<h3>已加密</h3><p>${c.reality.spec}</p><p class="q">只有拆到隐藏款，才知道她叫什么。</p>`
      : `<h3>${c.name}</h3><p>${c.reality.spec}</p><p class="q">${WORLDS.cyber.name}：${pair[0].name}<br>2036：${pair[1].name}</p>`;
  };
  box.addEventListener('click', (e) => { const b = e.target.closest('.co'); if (b) pick(b.dataset.k); });
  svg.addEventListener('click', (e) => { const g = e.target.closest('g'); if (g) pick(g.dataset.k); });
  const draw = () => {
    const s = scr.getBoundingClientRect(), f = fig.getBoundingClientRect(), phone = innerWidth <= 820;
    svg.innerHTML = cards.map(({ k, el }) => {
      const p = pts[k]; if (!p) return '';
      const x = f.left - s.left + p[0] * f.width, y = f.top - s.top + p[1] * f.height;
      el.style.cssText = `--cc:${HUE[k]}`;
      const dot = `<circle class="hit" cx="${x}" cy="${y}" r="26"/><circle cx="${x}" cy="${y}" r="8"/>`;
      if (phone) return `<g data-k="${k}" style="--cc:${HUE[k]}">${dot}</g>`;
      const [side, top] = CO_POS[k];
      el.style[side === 'l' ? 'left' : 'right'] = '3%'; el.style.top = `${top * 100}%`;
      const c = el.getBoundingClientRect();
      const ex = (side === 'l' ? c.right : c.left) - s.left, ey = c.top - s.top + 30;
      const mx = ex + (x - ex) * 0.35;
      return `<g data-k="${k}" style="--cc:${HUE[k]}"><path d="M${ex} ${ey}H${mx}L${x} ${y}"/>${dot}</g>`;
    }).join('');
    pick(on);
  };
  new ResizeObserver(draw).observe(scr); draw();
}

/* ---------- 03 宇宙档案 ---------- */
/* 第三本的几格：都是她自己讲过、别处已经用到的真事，这里只换个讲法 */
const FILM = [
  ['熄灯以后', '初中，悄悄吐槽学校，宿管推门进来。停宿 30 天。'],
  ['跑完的橘子', '每天五六公里。没退队，因为食堂会送一个橘子。'],
  ['一张丢了的虾', '画过一只很像齐白石的小虾，画纸后来找不到了。'],
  ['维港，手语', '和两个韩国小姐姐互拍照片，英语都很塑料，全靠比划。'],
];
function initBook(img) {
  const cover = $('#cover'), page = $('#page');
  const books = [
    { w: WORLDS.cyber, img: 'cyber-listen', bk: '#35c4f5', bt: '#0d1233' },
    { w: WORLDS.y2036, img: 'y2036-listen', bk: '#ffbf4d', bt: '#0d1233' },
    { film: true, img: 'y2036-eat', bk: '#c9b891', bt: '#0d1233', w: { series: '03', name: '旧日胶片', code: '筹备中', headline: '还没冲洗出来的她', tagline: '没有超能力，只有真实发生过的小事。先放几格出来。' } },
  ];
  let i = 0, busy = false;
  const fill = () => {
    const b = books[i], w = b.w;
    cover.className = `cover${b.film ? ' film' : ''}`;
    cover.style.setProperty('--bk', b.bk); cover.style.setProperty('--bt', b.bt);
    cover.innerHTML = `${img[b.img] ? `<img src="${img[b.img]}" alt="">` : ''}<span class="t">${w.name}</span><span class="s"><span>第 ${Number(w.series)} 季</span><span>${w.code}</span></span>`;
    const rows = b.film ? FILM.map(([t, s], n) => `<li class="fr"><span>${String(n + 1).padStart(2, '0')}</span><div><b>${t}</b>${s}</div></li>`)
      : BOXES.filter((d) => d.world === w.id).map((d) => `<li><span>${no(d)}</span>${isSSR(d) ? '？？？' : d.name}<em>${isSSR(d) ? '隐藏款' : CORES[d.core].name}</em></li>`);
    page.innerHTML = `<h3>${w.headline}</h3><p>${w.tagline}</p><ol>${rows.join('')}</ol>`;
    $('#pgN').textContent = `${i + 1} / ${books.length}`;
  };
  const turn = (n) => {
    if (busy) return; busy = true;
    const half = innerWidth <= 820 ? { opacity: 0 } : { rotateY: -90 * n };
    gsap.to(page, { ...half, duration: D(0.26), ease: 'power2.in', onComplete() {
      i = (i + n + books.length) % books.length; fill();
      gsap.fromTo(page, innerWidth <= 820 ? { opacity: 0 } : { rotateY: 90 * n }, { rotateY: 0, opacity: 1, duration: D(0.34), ease: 'power2.out', clearProps: 'transform,opacity', onComplete: () => { busy = false; } });
    } });
  };
  $('#pgPrev').addEventListener('click', () => turn(-1));
  $('#pgNext').addEventListener('click', () => turn(1));
  fill();
}

/* ---------- 04 掉落榜：概率由 config 的 ssrRate 算出 ---------- */
function initBoard() {
  const tabs = $$('[data-b]');
  const fill = (world) => {
    const list = BOXES.filter((b) => b.world === world), regs = list.filter((b) => !isSSR(b)).length;
    $('#board').innerHTML = list.map((d) => {
      const p = Math.round((isSSR(d) ? SITE.ssrRate : (1 - SITE.ssrRate) / regs) * 100);
      return `<li class="${isSSR(d) ? 's' : ''}" style="--r:${p}%;--rc:${HUE[d.core]}"><span>${no(d)}</span>${isSSR(d) ? '隐藏款 ？？？' : d.name}<em>${p}%</em><u></u></li>`;
    }).join('');
  };
  tabs.forEach((b) => b.addEventListener('click', () => { press(tabs, b); fill(b.dataset.b); }));
  fill('cyber');
}

/* ---------- 声音：和拆盒页共用 audio.js ---------- */
let beat = 0;
const snd = new Sound();
const AU = { sfx: false, music: false };
let picked = BOXES[0], toStage = () => {};
function setMusic(on) {
  if (on) snd.unlock();
  AU.music = on;
  snd.music(on ? 'stage' : null);
  $$('[data-music]').forEach((b) => {
    b.setAttribute('aria-pressed', String(on));
    if (b.classList.contains('btn')) b.firstElementChild.textContent = on ? '关声音' : '开声音';
  });
}
let asked = false, noteT = 0;
function note(text) { const n = $('#note'); n.textContent = text; n.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => n.classList.remove('on'), 2000); }

/* 说明书试读：四页里放出三页，隐藏款那页留给拆到的人 */
function initManual() {
  const dlg = $('#man'), tabs = $('#manTabs');
  tabs.innerHTML = Object.entries(CORES).map(([k, c]) => `<button type="button" data-k="${k}">${k === 'ssr' ? '已加密' : c.name}</button>`).join('');
  const show = (k) => {
    const r = CORES[k].reality, lock = k === 'ssr';
    $$('button', tabs).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    $('#manBody').innerHTML = [['规格', r.spec], ['适用', r.use], ['注意', r.warn]].map(([t, d]) => `<div><dt>${t}</dt><dd>${lock ? '<i>拆到隐藏款后可见</i>' : d}</dd></div>`).join('');
  };
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.k); });
  $('#manBtn').addEventListener('click', () => { const k = $('.co[aria-pressed="true"]')?.dataset.k; show(k || 'listen'); dlg.showModal(); });
  $('.man-x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}
function initUi() {
  $$('[data-music]').forEach((b) => b.addEventListener('click', () => { asked = true; setMusic(!AU.music); if (AU.music) note('声音已打开，标题会跟着节拍动'); }));
  // 第一次真的动手玩，就顺手把声音打开；自己关掉以后不再自作主张
  $$('#shuffle,#vdot,#endSay,[data-move],.hero-btns .amber').forEach((b) => b.addEventListener('click', () => { if (asked || AU.music) return; asked = true; setMusic(true); note('声音已打开，标题会跟着节拍动'); }));
  $('#endSay').addEventListener('click', async (e) => {
    const b = e.currentTarget, s = $('span', b);
    snd.unlock(); b.classList.add('on');
    const r = await snd.speak('以后的事我们以后再聊，明珠周刊祝您周末愉快。', PERSON.voice);
    setTimeout(() => { b.classList.remove('on'); s.textContent = '再听一遍'; }, r ? r.main : 0);
  });
  initManual();
  $('#sfxBtn').addEventListener('click', (e) => {
    AU.sfx = !AU.sfx;
    if (AU.sfx) snd.unlock();
    e.currentTarget.setAttribute('aria-pressed', String(AU.sfx));
    $('b', e.currentTarget).textContent = AU.sfx ? '开' : '关';
  });
  document.addEventListener('click', (e) => { if (AU.sfx && e.target.closest('a,button')) e.target.closest('#pgPrev,#pgNext,#shuffle') ? snd.toggle() : snd.tick(); });
  document.addEventListener('pointerover', (e) => {
    const b = e.target.closest('a,button');
    if (AU.sfx && e.pointerType === 'mouse' && b && !b.contains(e.relatedTarget)) snd.hover();
  });

  $('#promoX').addEventListener('click', () => { $('#promo').classList.add('off'); document.body.classList.add('no-promo'); });
  const nav = $('#nav'), menu = $('#menuBtn');
  const toggle = (on) => { nav.classList.toggle('open', on); menu.setAttribute('aria-expanded', String(on)); menu.textContent = on ? '关闭' : '菜单'; };
  menu.addEventListener('click', () => toggle(!nav.classList.contains('open')));
  nav.addEventListener('click', () => toggle(false));

  const links = new Map($$('.nav a').map((a) => [a.hash.slice(1), a]));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) links.forEach((a, id) => a.classList.toggle('on', id === e.target.id));
    else links.get(e.target.id)?.classList.remove('on');
  }), { rootMargin: '-45% 0px -54% 0px' });
  links.forEach((_, id) => io.observe(document.getElementById(id)));

  $$('[data-marq]').forEach((el) => {
    const one = el.dataset.marq.split('|').map((s) => `<span class="${/^[\x20-\x7e]+$/.test(s) ? 'lat' : ''}">${s}</span>`).join('');
    el.innerHTML = one.repeat(6);
  });
}

/* ---------- 启动 ---------- */
const attempt = (label, fn) => { try { return fn(); } catch (err) { console.error(`${label} 初始化失败`, err); return null; } };
async function boot() {
  initUi();
  initBoard();
  const heroTick = attempt('首屏', initHero);
  const viewer = attempt('查看器', initViewer) || { select() {}, tick() {} };
  initTiles(viewer);

  let last = performance.now(), T = 0;
  const frame = (dt) => {
    T += REDUCE ? 0 : dt;
    beat = AU.music && !REDUCE ? snd.beat() : 0;
    document.documentElement.style.setProperty('--beat', beat.toFixed(3));
    heroTick?.(T, dt); viewer.tick(T, dt);
  };
  const loop = (now) => { requestAnimationFrame(loop); frame(Math.min(0.05, (now - last) / 1000)); last = now; };
  requestAnimationFrame(loop);
  if (new URLSearchParams(location.search).has('debug')) window.__site = { snd, step: (n = 1) => { while (n--) { gsap.ticker.tick(); frame(1 / 60); } } };

  const { out, pts } = await shoot().catch((err) => { console.error('立绘渲染失败', err); return { out: {}, pts: {} }; });
  $$('.tile').forEach((t) => { if (out[t.dataset.id]) $('.im', t).innerHTML = `<img src="${out[t.dataset.id]}" alt="">`; });
  $$('[data-img]').forEach((m) => { m.style.setProperty('--tc', HUE[byId(m.dataset.img).core]); if (out[m.dataset.img]) m.insertAdjacentHTML('afterbegin', `<img src="${out[m.dataset.img]}" alt="">`); });
  if (out.core) $('#coreImg').src = out.core;
  initCores(pts);
  initBook(out);
}
fontsReady().then(boot);

/* 手机：首屏按钮划走以后，拆盒按钮固定在底部 */
new IntersectionObserver(([e]) => document.body.classList.toggle('cta', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('.hero-btns'));
