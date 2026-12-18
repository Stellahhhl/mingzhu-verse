/* 流程编排：第一印象 → 货架（四种包装）→ 摇盒 → 拆盒 → 看内核、听她说 → 完整的她 → 轮到访客 */
import { AUDIO, VOICE, PERSON, BOXES, UGC, SYS } from './config.js';
import { Stage } from './stage.js';
import { Sound } from './audio.js';
import { makePoster } from './poster.js';
import { AvatarView, readTraits, TRAITS, OPTIONS, LOOK0 } from './avatar.js';
import { wait, isTouch, phrases } from './util.js';
import { setFigureAccent } from './figure.js';
import { loadArt } from './portraits.js';
import { fontsReady } from './fonts.js';
import { EGG_TEXT } from './eggs.js';

const $ = (s) => document.querySelector(s);
const body = document.body;
const sound = new Sound();
const STORE = 'mingzhu-verse.opened.v2';
const isWide = () => innerWidth > 760;

/* 开场珍珠跳着的时候，把字体和立绘备好，再搭 3D 舞台 */
setFigureAccent(0xffb52e);
await fontsReady(EGG_TEXT);
const art = { ...await loadArt().catch((err) => { console.error('包装图没取到', err); return {}; }), labels: BOXES.map((b) => b.surface) };
const FACE = Object.fromEntries(BOXES.map((b) => [b.id, `assets/img/face/${b.id}.webp?v=36`]));      // 头像，模型拍的

const store = {
  load() { try { return new Set(JSON.parse(localStorage.getItem(STORE) || '[]')); } catch { return new Set(); } },
  save(set) { try { localStorage.setItem(STORE, JSON.stringify([...set])); } catch { /* 无痕模式下忽略 */ } },
};

const state = {
  mode: 'intro',
  collected: store.load(),       // 已经拆开的盒子
  pending: null,
  current: null,
  busy: false,
  bubbleIdx: -1,
  bubbleTimer: 0,
  pokeN: 0,
  shakeN: 0,
};

const setMode = (m) => { state.mode = m; body.dataset.mode = m; syncMusic(); };
/* 结尾页、通行证页放安静的电台配乐，其余时候放主舞台配乐 */
function syncMusic() { sound.music(document.querySelector('.sheet.on') ? 'radio' : state.mode === 'intro' ? null : 'stage'); }

/* ======================================================================
   3D 舞台
   ====================================================================== */
const hsLayer = $('#hotspots');
const bubble = $('#bubble');
let hsEls = [];

const stage = new Stage($('#gl'), {
  onPickBox: (i) => { if (state.mode === 'shelf' && !state.busy) pickBox(i); },
  onHoverBox: (i) => { if (i !== null) sound.hover(i); },
  onRattle: (p) => sound.rattle(p),
  onPoke: () => {
    const def = state.current;
    if (!def) return;
    sound.tick();
    const idx = state.pokeN++ % def.hotspots.length;
    setDrawer(false);
    say(idx, true);
  },
  onHotspots: (list) => {
    if (!list) { hsEls.forEach((el) => el.classList.add('off')); return; }
    list.forEach((p, i) => {
      const el = hsEls[i];
      if (!el) return;
      el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
      el.classList.toggle('off', !p.visible);
      el.classList.toggle('r', p.x > innerWidth * 0.58);
    });
    if (state.bubbleIdx >= 0 && list[state.bubbleIdx]) placeBubble(list[state.bubbleIdx]);
  },
}, art);

/* ======================================================================
   开场
   ====================================================================== */
const intro = $('#intro');
requestAnimationFrame(() => intro.classList.add('ready'));
// 访客还在看第一眼的时候，先把音乐和第一盒的声音取回来
setTimeout(() => { fetch(AUDIO.music.stage.src).then((r) => r.arrayBuffer()).catch(() => {}); sound.loadVoice(BOXES[0].hotspots[0].voice); }, 300);

$('#enter').addEventListener('click', enter);
async function enter() {
  if (intro.classList.contains('leaving')) return;
  sound.unlock();
  sound.toggle();
  intro.classList.add('leaving');
  stage.start();
  await wait(420);
  sound.whoosh('cyber');
  intro.classList.add('gone');
  setMode('shelf');
  renderShelfCopy();
  warm();
  nudgeSoon();
  await wait(1300);
  intro.remove();
}

/* 台词和播报先取回来，播的时候不卡。等音乐先下完一会儿，再一个一个取，不和按钮、音乐抢网 */
async function warm() {
  await wait(4000);
  for (const src of new Set([...BOXES.flatMap((b) => [b.hint.src, ...b.hotspots.map((h) => h.voice)]), ...Object.values(SYS).map((l) => l.src)])) if (src) await sound.loadVoice(src);
  // 电脑上顺手把模型也取回来（每款 2 MB 多），手机省流量，拆到再下
  if (!isTouch() && isWide()) for (const b of BOXES) await fetch(b.model).then((r) => r.arrayBuffer()).catch(() => {});
}
/* 在货架前站着不动半分钟，系统会催一句，最多催两次 */
let nudgeTimer = 0, nudges = 0;
function nudgeSoon() {
  clearTimeout(nudgeTimer);
  if (nudges >= 2) return;
  nudgeTimer = setTimeout(() => {
    if (state.mode === 'shelf' && !document.hidden && !document.querySelector('.sheet.on')) { nudges++; announce(SYS.idle); }
    nudgeSoon();
  }, 30000);
}
addEventListener('pointerdown', () => { if (state.mode !== 'intro') nudgeSoon(); });

/* ======================================================================
   冷暖两套配色：没拆是冷蓝，拆开变暖
   ====================================================================== */
function setTone(world) {
  body.dataset.world = world;
  document.querySelector('meta[name="theme-color"]').content = world === 'cyber' ? '#1b2fff' : '#ffe6c8';
}
function renderShelfCopy() {
  const left = BOXES.length - state.collected.size;
  $('#scTitle').textContent = left ? '包装上，她是这样的' : '四层都拆开了';
  $('#scTag').textContent = left === 4 ? '选一盒，拆开看看是不是' : left ? `还有 ${left} 盒没拆` : '可以重新拆，也可以看看完整的她';
}

/* ======================================================================
   选盒 → 摇 → 拆
   ====================================================================== */
let typeTimer = 0;
function typeInto(el, text, speed = 32) {
  clearInterval(typeTimer);
  el.textContent = '';
  let i = 0;
  typeTimer = setInterval(() => {
    el.textContent = text.slice(0, ++i);
    if (i >= text.length) clearInterval(typeTimer);
  }, speed);
}

async function pickBox(i) {
  state.busy = true;
  sound.tick();
  const def = BOXES[i];
  sound.stopVoice();
  state.pending = def;
  state.shakeN = 0;
  setMode('focus');
  $('#fHint').textContent = '';
  $('#fFace').textContent = def.surface;
  if (!window.DeviceMotionEvent?.requestPermission) listenMotion();
  resetHold();
  const slow = setTimeout(() => { if (state.mode === 'focus') $('#fHint').textContent = '她在路上了，稍等一下'; }, 3200);   // 模型下载慢时给个交代
  await stage.focus(i, def);
  clearTimeout(slow);
  if (state.mode === 'focus') typeInto($('#fHint'), def.hint.text, 34);
  state.busy = false;
}

let shookAt = 0;
function shakeNow() {
  const now = performance.now();
  if (now - shookAt < 700) return;
  shookAt = now;
  navigator.vibrate?.(60);
  stage.shakeBox(1);
  sound.shake();
  if (!state.pending || state.mode !== 'focus') return;
  // 第一下念线索；摇个没完就提醒一句；中间几下只响盒子
  const n = state.shakeN++, line = n % 4 === 3 ? SYS.shake_again : state.pending.hint;
  typeInto($('#fHint'), line.text, 40);
  if (n % 4 === 0 || n % 4 === 3) { sound.stopVoice(); setTimeout(() => { if (state.mode === 'focus') announce(line, false); }, 650); }
}
$('#btnShake').addEventListener('click', () => { listenMotion(); shakeNow(); });

/* 手机：真的晃手机就能摇盒子。苹果手机要先在点击里问一次授权，问不到就继续用按钮 */
let motionOn = false, jolts = [];
function listenMotion() {
  const D = window.DeviceMotionEvent;
  if (motionOn || !D || !isTouch()) return;
  motionOn = true;
  const on = () => addEventListener('devicemotion', (e) => {
    const a = e.accelerationIncludingGravity;
    if (!a || state.mode !== 'focus' || state.busy) return;
    const f = Math.abs(Math.hypot(a.x || 0, a.y || 0, a.z || 0) - 9.8), now = performance.now();
    if (f > 8) jolts.push(now);
    jolts = jolts.filter((t) => now - t < 600);
    if (jolts.length >= 3) { jolts = []; shakeNow(); }
  });
  if (D.requestPermission) D.requestPermission().then((r) => { if (r === 'granted') on(); }).catch(() => {});
  else on();
}
/* 电脑：按住鼠标快速左右甩，也算摇 */
let swing = null;
addEventListener('pointerdown', (e) => { swing = state.mode === 'focus' && !e.target.closest?.('button,a') ? { x: e.clientX, dir: 0, turns: [] } : null; });
addEventListener('pointermove', (e) => {
  if (!swing || state.mode !== 'focus') return;
  const dx = e.clientX - swing.x;
  if (Math.abs(dx) < 36) return;
  const dir = Math.sign(dx), now = performance.now();
  if (swing.dir && dir !== swing.dir) swing.turns = [...swing.turns.filter((t) => now - t < 900), now];
  swing.dir = dir; swing.x = e.clientX;
  if (swing.turns.length >= 2) { swing.turns = []; shakeNow(); }
});
['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, () => { swing = null; }));
$('#btnBack').addEventListener('click', backToShelf);

/* 长按拆盒：按住蓄力，松手回弹 */
const hold = $('#btnOpen');
const holdFill = $('#holdFill');
let holdP = 0, holdOn = false, holdRaf = 0, holdLast = 0, rattleAcc = 0;
function resetHold() { holdP = 0; holdOn = false; renderHold(); }
function renderHold() {
  holdFill.style.strokeDashoffset = String(339.3 * (1 - holdP));
  hold.classList.toggle('holding', holdOn);
}
function holdLoop(now) {
  const dt = Math.max(0, Math.min(0.25, (now - holdLast) / 1000));
  holdLast = now;
  holdP = Math.max(0, Math.min(1, holdP + (holdOn ? dt / 1 : -dt / 0.35)));
  renderHold();
  if (holdOn) {
    rattleAcc += dt;
    if (rattleAcc > 0.14 - holdP * 0.08) { rattleAcc = 0; sound.rattle(0.25 + holdP * 0.6); stage.shakeBox(0.25 + holdP * 0.6); }
  }
  if (holdP >= 1) { holdOn = false; renderHold(); openBox(); return; }
  if (holdOn || holdP > 0) holdRaf = requestAnimationFrame(holdLoop);
}
hold.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'focus' || state.busy) return;
  e.preventDefault();
  hold.setPointerCapture?.(e.pointerId);
  holdOn = true;
  holdLast = performance.now();
  cancelAnimationFrame(holdRaf);
  holdRaf = requestAnimationFrame(holdLoop);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => hold.addEventListener(ev, () => { holdOn = false; }));
hold.addEventListener('contextmenu', (e) => e.preventDefault());

const ssrEl = $('#ssr');
function flash(strength) {
  $('#flash').animate([{ opacity: strength }, { opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' });
}

async function openBox() {
  if (state.busy || !state.pending) return;
  state.busy = true;
  sound.stopVoice();
  const def = state.pending;
  const ssr = def.rarity === 'SSR';
  setMode('opening');
  hideBubble();
  await stage.open(ssr, {
    charge: () => sound.charge(ssr ? 1.5 : 0.95, ssr),
    ssrPause: () => { sound.ssrPause(); ssrEl.className = 'on'; },
    burst: () => {
      sound.burst(ssr);
      flash(0.95);
      setTone('y2036');
      if (ssr) {
        ssrEl.className = 'on show';
        setTimeout(() => { ssrEl.className = 'on show out'; }, 1900);
        setTimeout(() => { ssrEl.className = ''; }, 2700);
      }
    },
  });
  state.pending = null;
  state.current = def;
  state.pokeN = 1;
  fillPanel(def);
  buildHotspots(def);
  setMode('inspect');
  setDrawer(false);
  framePanel();
  collect(def);
  // 看清楚她是谁，再开口；中途戳了别的就不抢话
  setTimeout(() => { if (state.current === def && state.mode === 'inspect' && state.bubbleIdx < 0) say(0); }, ssr ? 2000 : 900);
  state.busy = false;
}

async function backToShelf() {
  if (state.busy || state.mode === 'shelf' || state.mode === 'intro') return;
  state.busy = true;
  closeSheets();
  hideBubble();
  clearHotspots();
  sound.tick();
  setMode('shelf');
  renderShelfCopy();
  renderDex(state.fresh);
  state.fresh = null;
  state.current = null;
  state.pending = null;
  await stage.backToShelf({ swap: () => setTone('cyber') });
  state.busy = false;
}

$('#btnAgain').addEventListener('click', () => { if (state.collected.size < BOXES.length) backToShelf(); else { sound.tick(); openFinale(); } });
$('#btnHear').addEventListener('click', () => { sound.tick(); setDrawer(false); say(0, true); });

/* ======================================================================
   把玩：热点 + 语音气泡
   ====================================================================== */
function buildHotspots(def) {
  clearHotspots();
  hsEls = def.hotspots.map((h, i) => {
    const b = document.createElement('button');
    b.className = `hs off${h.voice ? ' vo' : ''}`;
    if (h.voice) sound.loadVoice(h.voice);
    b.setAttribute('aria-label', h.label);
    b.innerHTML = `<span>${h.label}</span>`;
    b.addEventListener('click', () => { sound.tick(); stage.poke(); setDrawer(false); say(i, true); });
    hsLayer.appendChild(b);
    return b;
  });
  // 手机没有悬停：刚拆开的几秒把每个点的名字亮出来
  hsLayer.classList.add('hint');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hsLayer.classList.remove('hint'), 7000);
}
let hintTimer = 0;
function clearHotspots() { hsLayer.innerHTML = ''; hsEls = []; }

/* 系统播报：念出来，同时在顶上亮字幕 */
async function announce(line, caption = true) {
  const ms = await sound.sys(line);
  if (ms && caption) toast(line.text, ms + 500, true);
  return ms;
}

/* 说一句话。有配音时：气泡晚 0.3 秒出来，逐字跟着人声走，说完闪一下再收。
   一条音频分几段的（parts），字幕跟着一段一段换；AI 复刻的段落带标注，她本人的原声不带 */
function say(idx, zoom = false) {
  const def = state.current;
  if (!def) return;
  const h = def.hotspots[idx];
  const job = state.sayJob = {};
  state.bubbleIdx = idx;
  clearInterval(typeTimer);
  clearTimeout(state.bubbleTimer);
  bubble.classList.remove('done', 'sys', 'ai');
  $('#bTxt').textContent = '';
  stage.playEgg(idx);
  stage.lookAtSpot(zoom ? idx : -1);
  const alive = () => state.sayJob === job && state.current === def;
  const later = (ms, fn) => { state.bubbleTimer = setTimeout(() => { if (alive()) fn(); }, ms); };
  const type = (text, ms, kind) => {
    const chars = [...text];
    let i = 0;
    clearInterval(typeTimer);
    $('#bTxt').textContent = '';
    bubble.classList.toggle('sys', kind === 'sys');
    bubble.classList.toggle('ai', kind === 'ai');
    bubble.classList.add('on');
    typeTimer = setInterval(() => {
      $('#bTxt').textContent = chars.slice(0, ++i).join('');
      if (i >= chars.length) clearInterval(typeTimer);
    }, ms / chars.length);
  };
  const end = () => { bubble.classList.add('done'); later(1500, hideBubble); };
  sound.speak(h.line, h.voice).then((r) => {
    if (!alive() || !r) return;
    const parts = r.voiced && h.parts || [{ from: 0, ms: r.main || h.line.length * 58 + 3200, text: h.line, ai: h.ai }];
    const t0 = performance.now();
    const go = (k) => {
      const p = parts[k], next = parts[k + 1];
      type(p.text, Math.min(Math.max(500, p.ms - 500), p.text.length * 190), p.ai && r.voiced && 'ai');
      if (next) later(next.from - (performance.now() - t0), () => go(k + 1));
      else later(p.ms - 200, end);
    };
    later(250, () => go(0));
  });
}
function hideBubble() {
  bubble.classList.remove('on', 'done', 'sys', 'ai');
  state.bubbleIdx = -1;
  state.sayJob = null;
  clearInterval(typeTimer);
  clearTimeout(state.bubbleTimer);
  stage.lookAtSpot(-1);
  sound.stopVoice();
}
function placeBubble(p) {
  // 手机：贴在资料卡上沿，只盖住底座，不挡脸
  if (!isWide()) {
    const top = $('#panel').getBoundingClientRect().top - bubble.offsetHeight - 10;
    bubble.style.left = '12px'; bubble.style.top = `${Math.max(72, top)}px`;
    return;
  }
  const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
  let x = p.x + 26, y = p.y - bh - 18;
  const maxX = isWide() ? innerWidth - Math.min(400, innerWidth * 0.34) - 60 - bw : innerWidth - bw - 10;
  const mid = (innerWidth - Math.min(400, innerWidth * 0.34) - 60) / 2;
  if (x > maxX || (p.x < mid - 60 && p.x - bw - 26 > 10)) x = p.x - bw - 26;   // 左边的道具往左弹，不挡脸
  x = Math.max(10, Math.min(x, innerWidth - bw - 10));
  y = Math.max(72, Math.min(y, innerHeight - bh - 90));
  bubble.style.left = `${x}px`;
  bubble.style.top = `${y}px`;
}

/* ======================================================================
   档案面板
   ====================================================================== */
function fillPanel(def) {
  $('#pWhen').textContent = def.when;
  $('#pFace').textContent = def.surface;
  $('#pName').textContent = def.core;
  $('#pStory').textContent = def.story;
  $('#pEcho').innerHTML = phrases(def.echo);
}

/* ======================================================================
   进度
   ====================================================================== */
function collect(def) {
  state.collected.add(def.id);
  store.save(state.collected);
  renderDex();
  state.fresh = def.id;
  $('#btnAgain').textContent = state.collected.size < BOXES.length ? '再拆一盒' : '看看完整的她';
}

function renderDex(popId) {
  $('#dex').innerHTML = BOXES.map((b) => {
    const has = state.collected.has(b.id);
    return `<span class="slot${has ? ' has' : ''}${b.id === popId ? ' pop' : ''}" style="--c:${b.hue}" title="${has ? b.core : b.surface}">${has ? `<img src="${FACE[b.id]}" alt="${b.core}">` : '?'}</span>`;
  }).join('');
  $('#cntBox').textContent = state.collected.size;
}

let toastTimer = 0;
function toast(msg, ms = 3200, sys = false) {
  const t = $('#toast');
  t.classList.toggle('sys', sys);
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

/* ======================================================================
   结尾：完整的她
   ====================================================================== */
function openFinale() {
  if (state.mode === 'intro') return;
  hideBubble();
  sound.unlock001();
  const photo = $('#fnPhoto');
  photo.innerHTML = '';
  const im = new Image();
  im.alt = PERSON.name;
  im.src = PERSON.photo || 'assets/img/face/mingzhu.webp?v=36';       // 没放照片时用她本人的模型
  photo.appendChild(im);
  $('#fnName').textContent = PERSON.name;
  $('#fnFace').textContent = PERSON.surface;
  $('#fnCards').innerHTML = BOXES.map((b) => `<li style="--c:${b.hue}"><img src="${FACE[b.id]}" alt=""><div><s>${b.surface}</s><b>${b.core}</b><p>${phrases(b.echo)}</p></div></li>`).join('');
  $('#fnNote').textContent = `${VOICE.ai ? '带“AI 复刻”标注的台词，经韩明珠本人同意，由 AI 模仿她的声音念出；其余台词是她本人录的。' : ''}${VOICE.sys ? '系统播报是 AI 声音。' : ''}${VOICE.ai || VOICE.sys ? 'AI 语音由 OmniVoice 生成，其中用到 Boson Higgs Audio 2 和 Meta Llama 3 的技术，仅作非商业用途。' : ''}背景里的城市由组员用 AI 生成后修改。`;
  $('#fnClose').textContent = PERSON.closing;
  $('#fnSay').textContent = PERSON.note;
  const qr = $('#fnQr');
  qr.hidden = !PERSON.qr;                        // 没放微信二维码就不显示这一格
  if (PERSON.qr) { qr.innerHTML = `<img alt="微信二维码" src="${PERSON.qr}">`; $('#fnQrHint').textContent = PERSON.qrHint; }
  $('#finale').classList.add('on');
  syncMusic();
  $('#finale').scrollTop = 0;
  if (PERSON.voice) {
    sound.loadVoice(PERSON.voice);
    photo.onclick = async () => { const r = await sound.speak('', PERSON.voice); toast(`“${PERSON.bye}”`, (r?.main || 4000) + 800); };
  }
}
$('#btnTake').addEventListener('click', () => { sound.tick(); openFinale(); });

/* ======================================================================
   UGC 复刻
   ====================================================================== */
const ugc = { tags: [], skin: 'cyber', file: null, look: { ...LOOK0 }, traits: [], view: null, photo: null };
const ugTags = () => (ugc.tags.length ? ugc.tags : [UGC.tags.find((t) => t.trait === ugc.traits[0]) || UGC.tags[0]]);
let moldTimer = 0;
/* 长相、标签、描述任何一样变了，就重新捏一次 */
function mold(soon = 0) {
  clearTimeout(moldTimer);
  moldTimer = setTimeout(() => {
    if (!$('#ugc').classList.contains('on')) return;
    ugc.view ??= new AvatarView($('#ugGl'));
    ugc.traits = readTraits(ugc.tags.map((t) => t.trait), $('#ugWords').value);
    $('#ugBox').classList.add('load');
    ugc.ready = ugc.view.set({ look: ugc.look, traits: ugc.traits, world: ugc.skin, photo: ugc.photo }).then(() => { $('#ugBox').classList.remove('load'); });
    ugc.view.start();
    $('#ugBox').dataset.skin = ugc.skin;
    const said = readTraits([], $('#ugWords').value).filter((k) => ugc.traits.includes(k));
    $('#ugHit').textContent = said.length ? `捏进去了：${said.map((k) => TRAITS[k].name).join('、')}` : $('#ugWords').value.trim() ? '没找到能做成道具的词，试试写爱好、宠物或口头禅。这句话会印在通行证上。' : '';
  }, soon);
}
$('#ugName').addEventListener('input', () => { $('#ugNick').textContent = $('#ugName').value.trim() || '你的名字'; });
$('#ugWords').addEventListener('input', () => mold(450));
$('#ugTags').innerHTML = UGC.tags.map((t, i) => `<button type="button" data-i="${i}">${t.face}，<b>${t.core}</b></button>`).join('');
$('#ugTags').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const t = UGC.tags[+b.dataset.i];
  const k = ugc.tags.indexOf(t);
  if (k >= 0) ugc.tags.splice(k, 1);
  else { if (ugc.tags.length >= 3) { toast('最多选三条'); return; } ugc.tags.push(t); }
  sound.tick();
  [...$('#ugTags').children].forEach((el) => el.classList.toggle('on', ugc.tags.includes(UGC.tags[+el.dataset.i])));
  mold();
});
$('.ug-skin').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  ugc.skin = b.dataset.skin;
  sound.tick();
  document.querySelectorAll('.ug-skin button').forEach((x) => x.classList.toggle('on', x === b));
  mold();
});
/* 手动微调 */
const KNOB = { hair: '发型', fringe: '刘海', glasses: '眼镜', hairColor: '发色', skin: '肤色', cloth: '外套', pants: '裤子' };
function renderKnobs() {
  $('#ugKnobs').innerHTML = Object.entries(KNOB).map(([k, name]) => {
    const color = typeof OPTIONS[k][0] === 'string', now = ugc.look[k];
    const list = color ? [...new Set([ugc.seen?.[k], ...OPTIONS[k]].filter(Boolean))].map((c) => `<button type="button" class="dot${c === now ? ' on' : ''}" data-k="${k}" data-v="${c}" style="--d:${c}" aria-label="${name} ${c === ugc.seen?.[k] ? '照片里的颜色' : c}"></button>`)
      : OPTIONS[k].map(([v, t]) => `<button type="button" class="${v === now ? 'on' : ''}" data-k="${k}" data-v="${v}">${t}</button>`);
    return `<div class="ug-f"><span>${name}</span><div class="ug-tags">${list.join('')}</div></div>`;
  }).join('');
}
$('#ugKnobs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  ugc.look[b.dataset.k] = b.dataset.v;
  sound.tick(); renderKnobs(); mold();
});
renderKnobs();
/* 照片：在本机读出特征，直接换到小人身上 */
let photoJob = 0;
$('#ugPhoto').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const job = ++photoJob, seen = $('#ugSeen');
  ugc.file = file;
  $('#ugPhotoName').textContent = '换一张照片';
  seen.textContent = '正在看照片…第一次要多等几秒';
  const tick = setInterval(async () => { const A = await import('./faceai.js'); if (job === photoJob && !A.isReady() && /^正在/.test(seen.textContent)) seen.textContent = `正在下载识别工具 ${A.progress()}%，只有第一次要等`; }, 500);
  $('#ugBox').classList.add('busy');
  try {
    const r = await (await import('./face.js')).readFace(file);
    if (job !== photoJob) return;
    clearInterval(tick);
    if (!r.ok) { seen.textContent = r.why === 'open' ? '这张照片打不开，换成 JPG 或 PNG 试试。' : '没找到正脸。换一张正面、亮一点的，或者在下面自己捏。'; $('#ugMore').open = true; return; }
    const put = async (r) => {
      ugc.seen = r.look; ugc.photo = r.photo;
      ugc.look = { ...ugc.look, ...r.look };
      const nm = (k) => OPTIONS[k].find((o) => o[0] === ugc.look[k])[1];
      seen.textContent = `照着你的脸捏好了：${(await import('./facemold.js')).describe(r.photo).join('、')}，${nm('hair')}、${nm('fringe')}${r.look.glasses === 'none' ? '' : `、${nm('glasses')}`}。头发不对的话，在下面改一下。`;
      renderKnobs(); mold();
    };
    await put(r);
    sound.toggle();
    if (r.quick) {      // 先用小模型捏的。准的下好以后，没改过发型、还没打印就自动换上
      const before = JSON.stringify(ugc.look); seen.textContent += '更准的识别还在下载，好了会自动再捏一次。';
      import('./faceai.js').then((m) => m.load()).then(() => import('./face.js')).then((m) => m.readFace(file)).then((b) => { if (b.ok && !b.quick && job === photoJob && before === JSON.stringify(ugc.look) && !$('#ugc').classList.contains('done')) return put(b); seen.textContent = seen.textContent.replace('更准的识别还在下载，好了会自动再捏一次。', ''); }).catch(() => { seen.textContent = seen.textContent.replace('更准的识别还在下载，好了会自动再捏一次。', ''); });
    }
  } catch (err) {
    console.error('照片识别失败', err);
    if (job === photoJob) { seen.textContent = '识别工具没下载完整，检查网络后重新选一次照片，或者在下面自己捏。'; $('#ugMore').open = true; }
  } finally { clearInterval(tick); if (job === photoJob) $('#ugBox').classList.remove('busy'); e.target.value = ''; }
});
$('#ugForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  document.activeElement?.blur?.();
  const go = $('#ugGo');
  go.disabled = true;
  go.textContent = '正在打印…';
  try {
    clearTimeout(moldTimer); mold(); await wait(60); await ugc.ready;
    $('#ugImg').src = await makePoster({ name: $('#ugName').value, words: $('#ugWords').value, file: ugc.file, tags: ugTags(), skin: ugc.skin, figure: ugc.view.shot() });
    $('#ugSave').textContent = isWide() ? '右键保存图片，发给朋友' : '长按图片保存，发到朋友圈';
    $('#ugc').classList.add('done');
    ugc.view.stop();
    sound.shutter();
    setTimeout(() => { if ($('#ugc').classList.contains('on')) announce(SYS.pass); }, 1300);
  } catch (err) {
    console.error(err);
    toast('打印机卡纸了，换一张照片试试');
  } finally {
    go.disabled = false;
    go.textContent = '打印我的反差通行证';
  }
});
$('#ugEdit').addEventListener('click', () => { sound.tick(); $('#ugc').classList.remove('done'); ugc.view?.start(); });
$('#btnUgc2').addEventListener('click', () => $('#btnUgc').click());
/* 打开表单就悄悄把识别工具下载好，选照片时少等一会儿 */
const warmFace = () => import('./faceai.js').then((m) => m.load()).catch(() => {});
$('#btnUgc').addEventListener('click', () => {
  warmFace();
  $('#ugc').classList.remove('done');
  sound.stopVoice();
  $('#finale').classList.remove('on');
  $('#ugc').classList.add('on');
  syncMusic();
  $('#ugc').scrollTop = 0;
  mold(30);
});

function closeSheets() { intro.classList.remove('under'); if (document.querySelector('.sheet.on')) sound.stopVoice(); document.querySelectorAll('.sheet.on').forEach((s) => s.classList.remove('on')); ugc.view?.stop(); syncMusic(); }
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { sound.tick(); closeSheets(); }));

/* ======================================================================
   声音、键盘暗门、尺寸
   ====================================================================== */
/* 浏览器要求先有一次点击才能出声 */
['pointerdown', 'touchend', 'click'].forEach((ev) => addEventListener(ev, () => sound.unlock(), { capture: true }));   // 微信和旧版 iOS 只认抬手
document.addEventListener('pointerover', (e) => {
  const b = e.target.closest?.('button, a, label');
  if (e.pointerType === 'mouse' && b && !b.contains(e.relatedTarget)) sound.hover();
});
$('#mute').addEventListener('click', (e) => {
  sound.unlock();
  const off = !e.currentTarget.classList.contains('off');
  e.currentTarget.classList.toggle('off', off);
  if (off) sound.stopVoice();
  sound.setMuted(off);
});

addEventListener('keydown', (e) => {
  if (e.target.closest?.('input')) return;
  const k = e.key.toLowerCase();
  if (/^[1-4]$/.test(k)) { if (state.mode === 'shelf' && !state.busy) pickBox(+k - 1); }      // 讲台上用：1 到 4 直接选盒
  else if (k === 'escape') { if (document.querySelector('.sheet.on')) closeSheets(); else backToShelf(); }
  else if (k === ' ' && state.mode === 'focus') { e.preventDefault(); openBox(); }
  else if (k === 'p') openFinale();
  else if (k === 'f') { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }
  else if (k === 'r' && e.shiftKey) { state.collected.clear(); store.save(state.collected); renderDex(); if (state.mode === 'shelf') renderShelfCopy(); toast('已清空，从头开始'); }
});

/* 信息面板占掉的那块屏幕，让镜头把人物让到剩下的空间正中 */
function framePanel() {
  if (isWide()) { stage.setInset(null); return stage.setPanelOffset(Math.min(400, innerWidth * 0.34) / 2 + 20, 0); }
  const open = panel.classList.contains('open');
  const peek = $('.p-body').offsetTop - 10;
  panel.style.setProperty('--peek', `${peek}px`);
  stage.setPanelOffset(0, 0);
  stage.setInset({ T: 72, B: open ? panel.offsetHeight + 8 : peek + 34, open });
}

/* 手机的底部抽屉：平时只露名字和按钮，上滑或点一下拉开档案 */
const panel = $('#panel');
function setDrawer(open) {
  if (isWide()) return;
  if (open) hideBubble();
  panel.classList.toggle('open', open);
  $('#pGrip').setAttribute('aria-expanded', String(open));
  $('#pGrip span').textContent = open ? '收起' : '上滑看她的故事';
  if (!open) $('.p-body').scrollTop = 0;
  if (state.mode === 'inspect') framePanel();
}
let drag = null;
panel.addEventListener('pointerdown', (e) => {
  if (isWide() || e.target.closest('.p-actions, .p-body')) return;
  drag = { y: e.clientY, dy: 0, open: panel.classList.contains('open') };
  panel.setPointerCapture(e.pointerId);
});
panel.addEventListener('pointermove', (e) => {
  if (!drag) return;
  drag.dy = e.clientY - drag.y;
  const range = panel.offsetHeight - $('.p-body').offsetTop;
  const y = Math.max(0, Math.min(range, (drag.open ? 0 : range) + drag.dy));
  panel.style.transition = 'none';
  panel.style.transform = `translateY(${y}px)`;
});
const dropDrawer = () => {
  if (!drag) return;
  const { dy, open } = drag;
  drag = null;
  panel.style.transition = panel.style.transform = '';
  setDrawer(Math.abs(dy) < 8 ? !open : dy < 0);      // 没怎么动就当点了一下
};
panel.addEventListener('pointerup', dropDrawer);
panel.addEventListener('pointercancel', dropDrawer);
$('#pGrip').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDrawer(!panel.classList.contains('open')); } });

addEventListener('resize', () => {
  if (state.mode === 'inspect') framePanel();
});

renderDex();

/* 从发布页「生成我的盲盒」跳过来时，直接打开复刻生成器 */
if (location.hash === '#ugc') { intro.classList.add('under'); $('#btnUgc').click(); }
if (new URLSearchParams(location.search).has('debug')) window.__play = { stage, state, openBox, sound };
