/* 明珠宇宙 · 首页
   首屏（安静的她，身后是拆开的四个她）、四层反差查看器、和你有关的四句、节拍。
   角色文案全部来自 config.js，改那里两页同步。 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOXES, PERSON } from './config.js';
import { loadModel } from './model.js';
import { makeEgg } from './eggs.js';
import { fontsReady } from './fonts.js';
import { Sound } from './audio.js';
import { phrases } from './util.js';

const gsap = window.gsap;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const D = (s) => (REDUCE ? 0.001 : s);
const no = (d) => String(BOXES.indexOf(d) + 1);
const press = (list, on) => list.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));
const clamp = THREE.MathUtils.clamp;

/* ---------- 3D 公用 ---------- */
/* 一个角色：先站一张立绘（face/盒子id-full.webp），需要时再换成能转的 3D 模型。
   一次只放一两个模型，手机不会卡。 */
const FULL = { w: 2.2446, h: 2.8058, y: 1.25 };      // 立绘的取景范围，和模型一样高
const pics = new THREE.TextureLoader();
const faceOf = (id, kind = '-full') => `assets/img/face/${id}${kind}.webp?v=37`;
function makeActor(def, self = false) {
  const root = new THREE.Group();
  const map = pics.load(faceOf(self ? 'mingzhu' : def.id)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(FULL.w, FULL.h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  plane.position.y = FULL.y;
  root.add(plane);
  const strip = (o) => o.traverse((m) => { m.geometry?.dispose(); if (m.material) { m.material.map?.dispose?.(); m.material.dispose(); } });
  let want = false, model = null, eggs = [];
  const f = {
    root, def, self,
    load() {
      if (want) return; want = true;
      loadModel(self ? PERSON : def).then((m) => {
        if (!want || model) { strip(m.root); return; }
        model = m;
        if (!self) eggs = def.hotspots.filter((h) => h.prop).map((h) => makeEgg(h.prop));
        eggs.forEach((e) => m.root.add(e.root));
        root.add(m.root); plane.visible = false;
      }).catch((err) => { want = false; console.warn('模型没取到，先用立绘', def.id, err); });
    },
    drop() { want = false; if (!model) return; root.remove(model.root); strip(model.root); model = null; eggs = []; plane.visible = true; },
    free() { f.drop(); strip(plane); },
    tick(t, dt) { if (!model) return; model.tick(t, dt); eggs.forEach((e) => e.tick(t)); model.root.scale.y = 1 + Math.sin(t * 1.9) * 0.006; },
  };
  return f;
}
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
  const WIDE = [[-0.52, -2.5], [1.15, -2.5], [2.3, -2.9], [3.5, -4.6]];
  const NARROW = [[-1.95, -2.2], [-1.05, -2.9], [1.05, -2.9], [1.95, -2.2]];
  let SLOTS = innerWidth > 820 ? WIDE : NARROW;
  const HERO = [0, 0.9];
  // 最前面是安静的她本人；四个内核站后排，走到前面才换成 3D
  const cast = [makeActor(BOXES[0], true), ...BOXES.map((d) => makeActor(d))];
  cast.forEach((f, i) => {
    f.slot = i - 1;                       // -1 是主角位
    const [x, z] = i ? SLOTS[i - 1] : HERO;
    f.root.position.set(x, 0, z);
    scene.add(f.root);
  });
  cast[0].load();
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
    prev.drop(); next.load();
    move(prev, SLOTS[s], 0);
    move(next, HERO, 0);
    name.textContent = next.self ? '表面：安静' : `内核：${next.def.core}`;
    gsap.delayedCall(D(0.7), () => { busy = false; });
  };
  $('#shuffle').addEventListener('click', () => stageOf(cast[(cast.indexOf(lead) + 1) % cast.length]));

  /* 身上的声波点：点一下，听她说这一层的台词 */
  const dot = $('#vdot'), say = $('#vsay');
  const QUIET = [{ line: '……（前三分钟，她基本不说话）' }];          // 表面的她不出声
  const lines = (f) => (f.self ? QUIET : f.def.hotspots.filter((h) => h.voice));
  let turn = 0, sayT = 0, speechId = 0;
  const hush = () => { speechId++; clearTimeout(sayT); say.hidden = true; snd.stopVoice(); turn = 0; };
  dot.addEventListener('click', async () => {
    const list = lines(lead), h = list[turn++ % list.length], who = lead;
    if (!h) return;
    snd.unlock();
    const id = ++speechId;
    clearTimeout(sayT);
    say.hidden = false;
    say.textContent = h.parts?.[0].text || h.line;
    if (!h.voice) {
      sayT = setTimeout(() => { say.hidden = true; }, 2600);
      return;
    }
    const r = await snd.speak(h.line, h.voice);
    if (!r || who !== lead || id !== speechId) return;
    const parts = h.parts || [{ text: h.line, from: 0, ms: r.main || 3500, ai: h.ai }];
    function showPart(index) {
      const part = parts[index], next = parts[index + 1];
      const label = r.voiced ? (part.ai ? 'AI 复刻' : '本人原声') : '';
      say.textContent = label ? label + '　' + part.text : part.text;
      sayT = next
        ? setTimeout(() => showPart(index + 1), next.from - part.from)
        : setTimeout(() => { say.hidden = true; }, part.ms + 900);
    }
    showPart(0);
  });

  const v = new THREE.Vector3();
  return (t, dt) => {
    if (!live) return;
    const h0 = lines(lead)[0];
    dot.hidden = busy || !h0;
    if (h0) { v.set(0.5, 0.62, 0.3).applyMatrix4(lead.root.matrixWorld).project(cam); dot.style.transform = `translate(${clamp((v.x * 0.5 + 0.5) * W, 30, W - 30)}px, ${(0.5 - v.y * 0.5) * H}px)`; }
    cast.forEach((f, i) => { f.tick(t + i * 1.7, dt); f.root.scale.y = 1 + beat * 0.035; });
    if (!busy) lead.root.rotation.y += (px * 0.9 + Math.sin(t * 0.5) * 0.12 - lead.root.rotation.y) * 0.07;
    r.render(scene, cam);
    v.set(lead.root.position.x - 0.5, 1.82, lead.root.position.z).project(cam);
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
  let cur = null, live = false, spin = 0, drag = null, wfit = 1;
  // 画布比圆盘高 140px（上 60 下 80），镜头按圆盘区域取景
  fit(canvas, r, cam, (w, h) => { wfit = Math.max(h / (h - 140), 1.02 / cam.aspect); cam.setViewOffset(w, h, 0, 10, w, h); });
  whileVisible(canvas, (v) => { live = v; if (v) cur?.load(); });      // 滚到这里才下载模型

  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag === null) return; spin = (e.clientX - drag) * 0.011; rig.rotation.y += spin; drag = e.clientX; });
  ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { drag = null; }));

  let side = 'face';
  const sides = $$('.seg [data-side]');
  // 表面永远是安静的她本人，内核才是这一层的她
  function show(def, to) {
    const self = to === 'face';
    if (cur && cur.def === def && cur.self === self) return;
    picked = def; side = to;
    if (cur) { rig.remove(cur.root); cur.free(); }
    cur = makeActor(def, self);
    rig.add(cur.root);
    if (live) cur.load();
    rig.rotation.y = -0.2; spin = 0;
    gsap.fromTo(cur.root.scale, { x: 0.7, y: 0.7, z: 0.7 }, { x: 1, y: 1, z: 1, duration: D(0.45), ease: 'back.out(2)' });
    press(sides, sides.find((b) => b.dataset.side === to));
    $('.pk-view').dataset.side = to;
    $('.pk-view').style.setProperty('--dc', def.hue);
    $('#pkNo').textContent = no(def);
    $('#pkWhen').textContent = def.when;
    $('#pkSide').textContent = self ? '包装上写着' : '拆开以后';
    $('#pkName').textContent = self ? def.surface : def.core;
    $('#pkStory').textContent = self ? `${def.when}的时候，你大概会这么以为。点“内核”，看看是不是。` : def.story;
    $$('.tile').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.id === def.id)));
    if (!self) { const t = $(`.tile[data-id="${def.id}"]`); $('img', t).src = faceOf(def.id, ''); $('.nm', t).innerHTML = `<s>${def.surface}</s>${def.core}`; }
  }
  sides.forEach((b) => b.addEventListener('click', () => show(picked, b.dataset.side)));
  return {
    select: (def) => show(def, 'face'),
    tick(t, dt) {
      if (!live || !cur) return;
      cur.tick(t, dt);
      if (drag === null) { rig.rotation.y += spin; spin *= 0.94; }
      cam.position.set(0, view.y + 0.2, view.d * wfit);
      cam.lookAt(0, view.y, 0);
      r.render(scene, cam);
    },
  };
}

/* ---------- 四层：先都印着同一张安静的脸，看过内核的换成里面的她 ---------- */
function initTiles(viewer) {
  const box = $('#tiles');
  BOXES.forEach((def) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tile'; b.dataset.id = def.id;
    b.style.setProperty('--tc', def.hue);
    b.innerHTML = `<span class="im"><img src="${faceOf('mingzhu', '')}" alt="" loading="lazy"></span><span class="no">${def.when}</span><span class="nm">${def.surface}</span>`;
    b.addEventListener('click', () => {
      viewer.select(def);
      if (innerWidth <= 820) $('#tiles').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' });
    });
    box.append(b);
  });
  viewer.select(BOXES[0]);
}

/* ---------- 和你有关的四句 ---------- */
function initEcho() {
  $('#echo').innerHTML = BOXES.map((d) => `<div class="mt" style="--tc:${d.hue}"><img src="${faceOf(d.id)}" alt="" loading="lazy"><b>${phrases(d.echo)}</b><span>她：表面${d.surface}，内核${d.core}</span></div>`).join('');
}

/* ---------- 声音：和拆盒页共用 audio.js ---------- */
let beat = 0;
const snd = new Sound();
const AU = { sfx: false, music: false };
let picked = BOXES[0];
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

/* 封面二维码：点一下铺满屏幕，后排也扫得到；点任意处收起 */
function initQr() {
  const big = $('#qrBig');
  $('#qrBtn').addEventListener('click', () => big.showModal());
  big.addEventListener('click', () => big.close());
}
function initUi() {
  initQr();
  $$('[data-music]').forEach((b) => b.addEventListener('click', () => { asked = true; setMusic(!AU.music); if (AU.music) note('声音已打开，标题会跟着节拍动'); }));
  // 第一次真的动手玩，就顺手把声音打开；自己关掉以后不再自作主张
  $$('#shuffle,#vdot,#endSay,.seg [data-side],.hero-btns .amber').forEach((b) => b.addEventListener('click', () => { if (asked || AU.music) return; asked = true; setMusic(true); note('声音已打开，标题会跟着节拍动'); }));
  $('#endSay').addEventListener('click', async (e) => {
    const b = e.currentTarget, s = $('span', b);
    snd.unlock(); b.classList.add('on');
    const r = await snd.speak(PERSON.bye, PERSON.voice);
    setTimeout(() => { b.classList.remove('on'); s.textContent = '再听一遍'; }, r ? r.main : 0);
  });
  $('#sfxBtn').addEventListener('click', (e) => {
    AU.sfx = !AU.sfx;
    if (AU.sfx) snd.unlock();
    e.currentTarget.setAttribute('aria-pressed', String(AU.sfx));
    $('b', e.currentTarget).textContent = AU.sfx ? '开' : '关';
  });
  document.addEventListener('click', (e) => { if (AU.sfx && e.target.closest('a,button')) e.target.closest('#shuffle,.seg button') ? snd.toggle() : snd.tick(); });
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
  initEcho();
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

}
fontsReady().then(boot);

/* 手机：首屏按钮划走以后，拆盒按钮固定在底部 */
new IntersectionObserver(([e]) => document.body.classList.toggle('cta', !e.isIntersecting && e.boundingClientRect.top < 0)).observe($('.hero-btns'));
