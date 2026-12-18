/* 访客自己的盲盒小人：长相来自照片（或手动捏），用和韩明珠同一个真模型换装（doll.js）；道具来自标签与一句话描述。 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { materialKit, buildBody, mesh, canvasTexture } from './figure.js';
import { makeEgg } from './eggs.js';
import { loadDoll, makeDoll } from './doll.js';
import { moldFace, depthMap } from './facemold.js';

/* ---- 特质：说到这些词，就配上对应的道具和表情 ----
   at：hand 拿在手里 / hold 双手捧着 / floor 放脚边 / float 飘在旁边；face：sleep 闭眼 smile 笑眼 */
export const TRAITS = {
  sleep: { name: '爱睡觉', re: /睡|困|断电|躺|懒|床|早起不/, at: 'float', face: 'sleep' },
  root: { name: '拒绝折耳根', re: /折耳根|挑食|忌口/, at: 'floor' },
  orange: { name: '橘子驱动', re: /橘|水果|食堂/, at: 'hand' },
  talk: { name: '话痨', re: /话痨|话多|聊天|社牛|e人|段子|搞笑|幽默|外向|吐槽|热闹/i, at: 'float', face: 'smile' },
  math: { name: '和数学有仇', re: /数学|高数|挂科|学渣/, at: 'float' },
  weather: { name: '情绪多变', re: /多云|情绪|敏感|emo|内耗|天气|善变|易哭/i, at: 'float' },
  travel: { name: '爱出门', re: /旅行|旅游|手语|拍照|摄影|相机|出去玩|流浪|散步/, at: 'hold', face: 'smile' },
  sing: { name: '麦霸', re: /唱|ktv|音乐|歌|麦霸|乐队|吉他/i, at: 'hand' },
  food: { name: '干饭人', re: /吃|干饭|饭|火锅|美食|面条|做饭|螺蛳粉|烧烤/, at: 'hold', face: 'smile' },
  drink: { name: '靠饮料续命', re: /咖啡|奶茶|可乐|茶|熬夜|通宵|夜猫/, at: 'hand' },
  cat: { name: '有猫', re: /猫|喵/, at: 'floor' },
  dog: { name: '有狗', re: /狗|修勾|汪/, at: 'floor' },
  draw: { name: '会画画', re: /画|设计|美术|审美|手工|做视频|剪辑/, at: 'hand' },
  sport: { name: '爱运动', re: /跑|运动|健身|球|游泳|瑜伽|体育|爬山/, at: 'floor' },
  game: { name: '爱打游戏', re: /游戏|开黑|上分|电竞|switch|原神|王者/i, at: 'hold' },
  work: { name: '在赶作业', re: /代码|程序|电脑|加班|打工|作业|ddl|论文|ppt|卷/i, at: 'floor' },
  read: { name: '爱看书', re: /书|阅读|小说|学习|写作|文艺|学霸/, at: 'hold' },
  plant: { name: '喜欢安静', re: /安静|社恐|i人|内向|植物|花|自然|慢热|佛系|温柔/i, at: 'floor' },
};
/* 最多四样：先算标签，再算描述里提到的 */
export function readTraits(tags = [], words = '') {
  const said = Object.keys(TRAITS).map((k) => [k, words.search(TRAITS[k].re)]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  return [...new Set([...said.slice(0, 2), ...tags, ...said])].slice(0, 4);
}

const M3 = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.48, ...o });
const card = (w, h, draw) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTexture(384, Math.round(384 * h / w), draw), transparent: true, side: THREE.DoubleSide, toneMapped: false })); return p; };
const say = (g, s, x, y, px, c) => { g.fillStyle = c; g.font = `700 ${px}px "MZ Round",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const pill = (g, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, h * 0.32); g.fill(); };
const egg = (type, s = 1) => { const e = makeEgg({ type, at: [0, 0, 0], s }); return { root: e.root, tick: (t) => e.tick(t) }; };
const grp = (fn) => { const root = new THREE.Group(), add = (o) => { root.add(o); return o; }; const tick = fn(add, root); return { root, tick }; };
const S = (r, m, x, y, z) => mesh(new THREE.SphereGeometry(r, 24, 18), m, x, y, z);
const C = (a, b, h, m, x, y, z) => mesh(new THREE.CylinderGeometry(a, b, h, 28), m, x, y, z);
/* 圆角方块：和手办一样边角都是圆的 */
const B = (w, h, d, m, x, y, z) => {
  const b = Math.min(w, h, d) * 0.28, r = Math.min(w, h) * 0.2, W = w / 2 - b, H = h / 2 - b, q = Math.min(r, W, H), s = new THREE.Shape();
  s.moveTo(-W + q, -H); s.lineTo(W - q, -H); s.quadraticCurveTo(W, -H, W, -H + q); s.lineTo(W, H - q); s.quadraticCurveTo(W, H, W - q, H); s.lineTo(-W + q, H); s.quadraticCurveTo(-W, H, -W, H - q); s.lineTo(-W, -H + q); s.quadraticCurveTo(-W, -H, -W + q, -H);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 8 }); g.translate(0, 0, -(d / 2 - b));
  return mesh(g, m, x, y, z);
};

const pet = (dog) => grp((add) => {
  const fur = M3(dog ? 0xe0a763 : 0xf2efe9), dk = M3(0x26242b), in_ = M3(dog ? 0xa86f38 : 0xf2a9a2);
  const b = add(S(0.13, fur, 0, 0.13, 0)); b.scale.set(0.95, 1, 1.05);
  const h = new THREE.Group(); h.position.set(0, 0.33, 0.04); add(h);
  h.add(S(0.135, fur, 0, 0, 0));
  for (const s of [-1, 1]) {
    if (dog) { const e = S(0.06, in_, s * 0.13, -0.01, 0); e.scale.set(0.5, 1.35, 0.8); h.add(e); }
    else { const e = mesh(new THREE.ConeGeometry(0.052, 0.1, 18), fur, s * 0.078, 0.125, 0); e.rotation.z = -s * 0.25; h.add(e); }
    h.add(S(0.017, dk, s * 0.052, 0.012, 0.124)); add(S(0.045, fur, s * 0.07, 0.03, 0.11));
  }
  h.add(S(dog ? 0.024 : 0.013, dk, 0, -0.028, 0.135));
  const tail = mesh(new THREE.CapsuleGeometry(0.024, 0.17, 6, 12), fur, 0.12, 0.17, -0.1); add(tail);
  return (t) => { tail.rotation.z = -0.6 + Math.sin(t * (dog ? 9 : 2.4)) * 0.35; h.rotation.z = Math.sin(t * 1.3) * 0.09; };
});

const MAKE = {
  sleep: () => grp((add) => { const z = [0, 1, 2].map(() => add(card(0.2, 0.2, (g, w, h) => say(g, 'Z', w / 2, h / 2, w * 0.8, '#ffbf4d')))); return (t) => z.forEach((o, i) => { const p = (t * 0.32 + i / 3) % 1; o.position.set(p * 0.2, -0.2 + p * 0.55, 0); o.scale.setScalar(0.4 + p * 0.8); o.material.opacity = Math.sin(p * Math.PI); }); }),
  root: () => egg('zheergen', 0.95),
  orange: () => egg('orange', 0.9),
  talk: () => grp((add) => { const c = add(card(0.5, 0.25, (g, w, h) => { pill(g, w, h, '#fff'); say(g, '哈哈哈', w / 2, h / 2, h * 0.48, '#26307a'); })); return (t) => { c.rotation.z = Math.sin(t * 5) * 0.05; c.position.y = Math.sin(t * 1.7) * 0.02; }; }),
  math: () => grp((add, root) => { add(B(0.3, 0.38, 0.07, M3(0x3f6bff), 0, 0, 0)); add(B(0.28, 0.35, 0.05, M3(0xffffff), 0.014, 0, 0)); const f = add(card(0.28, 0.34, (g, w, h) => { say(g, '数学', w / 2, h * 0.42, w * 0.36, '#fff'); g.strokeStyle = '#ff5f6d'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(60, 90); g.lineTo(w - 60, h - 90); g.moveTo(w - 60, 90); g.lineTo(60, h - 90); g.stroke(); })); f.position.z = 0.037; return (t) => { root.children.forEach((o) => { o.rotation.z = -0.35 + Math.sin(t * 2) * 0.08; }); }; }),
  weather: () => { const e = makeEgg({ type: 'cloud', at: [0, 0, 0], s: 1.15 }); let k = 0; return { root: e.root, tick: (t) => { if (!k && t > 5) { k = 1; e.play(); } e.tick(t); } }; },
  travel: () => grp((add) => { const d = M3(0x2d2c36); add(B(0.28, 0.18, 0.1, d, 0, 0, 0)); add(B(0.09, 0.045, 0.08, d, 0.02, 0.11, 0)); add(B(0.28, 0.05, 0.102, M3(0xe8643f), 0, 0.02, 0)); const l = add(C(0.066, 0.066, 0.09, M3(0xd6dae0, { metalness: 0.6, roughness: 0.3 }), 0, 0, 0.08)); l.rotation.x = Math.PI / 2; const g = add(C(0.046, 0.046, 0.092, M3(0x3b4cc0, { roughness: 0.15 }), 0, 0, 0.081)); g.rotation.x = Math.PI / 2; }),
  sing: () => egg('mic', 0.95),
  food: () => grp((add) => { const pts = [[0, 0], [0.11, 0], [0.2, 0.07], [0.25, 0.18]].map(([r, y]) => new THREE.Vector2(r, y)); add(mesh(new THREE.LatheGeometry(pts, 40), M3(0xffffff, { side: THREE.DoubleSide }), 0, -0.1, 0)); const s = add(mesh(new THREE.CircleGeometry(0.232, 36), M3(0xd98a3d), 0, 0.055, 0)); s.rotation.x = -Math.PI / 2; for (let i = 0; i < 6; i++) { const n = add(mesh(new THREE.TorusGeometry(0.05 + (i % 3) * 0.03, 0.013, 8, 22), M3(0xf6d68a), Math.cos(i * 2.1) * 0.07, 0.066 + i * 0.005, Math.sin(i * 2.1) * 0.07)); n.rotation.x = Math.PI / 2; } const e = add(S(0.06, M3(0xffffff), 0.09, 0.07, 0.07)); e.scale.y = 0.5; add(S(0.028, M3(0xffb02e), 0.09, 0.096, 0.07)); }),
  drink: () => grp((add) => {      // 奶茶：上深下浅，珍珠沉在底下
    add(mesh(new THREE.LatheGeometry([[0, -0.085], [0.062, -0.085], [0.07, -0.075], [0.09, 0.115], [0.094, 0.125]].map(([r, y]) => new THREE.Vector2(r, y)), 40), M3(0xe6bd8c, { roughness: 0.25 }), 0, 0, 0));
    add(mesh(new THREE.LatheGeometry([[0.0885, 0.05], [0.0945, 0.118]].map(([r, y]) => new THREE.Vector2(r, y)), 40), M3(0xfff1da, { roughness: 0.3 }), 0, 0, 0));
    const lid = add(S(0.093, M3(0xffffff, { transparent: true, opacity: 0.55, roughness: 0.1 }), 0, 0.125, 0)); lid.scale.y = 0.55; const ring = add(mesh(new THREE.TorusGeometry(0.094, 0.0085, 10, 40), M3(0xffffff), 0, 0.126, 0)); ring.rotation.x = Math.PI / 2;
    const st = add(C(0.013, 0.013, 0.24, M3(0xff6b6b), 0.022, 0.2, 0)); st.rotation.z = -0.16;
    for (let i = 0; i < 16; i++) { const r = i % 2, a = i * 0.785 + r * 0.39; const o = add(S(0.0165, M3(0x3a2318, { roughness: 0.2 }), Math.cos(a) * (0.066 + r * 0.004), -0.058 + r * 0.032, Math.sin(a) * (0.066 + r * 0.004))); o.scale.setScalar(0.95); }
  }),
  cat: () => pet(false), dog: () => pet(true),
  draw: () => grp((add) => { const p = add(C(0.17, 0.17, 0.022, M3(0xe9c28f), 0, 0.02, 0.02)); p.rotation.x = Math.PI / 2 - 0.2; p.scale.x = 1.2; [[-0.1, 0.06, 0xff5f6d], [0, 0.11, 0xffbf4d], [0.1, 0.06, 0x3f6bff], [-0.05, -0.05, 0x49d7ab]].forEach(([x, y, c]) => { const o = add(S(0.034, M3(c), x, y + 0.02, 0.045)); o.scale.z = 0.5; }); }),
  sport: () => grp((add, root) => { const b = add(S(0.16, M3(0xf08a3c), 0, 0.16, 0)); for (const r of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) { const l = mesh(new THREE.TorusGeometry(0.161, 0.006, 8, 48), M3(0x33211a)); l.rotation.set(r[0], r[1], 0); b.add(l); } return (t) => { b.position.y = 0.16 + Math.abs(Math.sin(t * 3)) * 0.14; b.rotation.y = t; }; }),
  game: () => grp((add) => { const m = M3(0xf3f5ff); const b = add(mesh(new THREE.CapsuleGeometry(0.075, 0.17, 8, 20), m)); b.rotation.z = Math.PI / 2; for (const s of [-1, 1]) add(S(0.075, m, s * 0.115, -0.045, 0.01)); add(B(0.065, 0.02, 0.02, M3(0x26307a), -0.09, 0.01, 0.075)); add(B(0.02, 0.065, 0.02, M3(0x26307a), -0.09, 0.01, 0.075)); [[0.07, 0.01, 0xff5f6d], [0.115, 0.01, 0x3f6bff], [0.092, 0.036, 0xffbf4d], [0.092, -0.016, 0x49d7ab]].forEach(([x, y, c]) => add(S(0.014, M3(c), x, y, 0.075))); }),
  work: () => grp((add) => {      // 两本书垫着一台电脑
    const book = (y, c, ry) => { const g = new THREE.Group(); g.position.y = y; g.rotation.y = ry; g.add(B(0.42, 0.085, 0.31, M3(c), 0, 0, 0), B(0.4, 0.058, 0.3, M3(0xfff6e2), 0.018, 0, 0.012)); add(g); };
    book(0.043, 0xee6f4c, 0.1); book(0.128, 0x49b98f, -0.08);
    const metal = M3(0xdfe3ee, { metalness: 0.25, roughness: 0.35 }); add(B(0.38, 0.022, 0.26, metal, 0, 0.182, 0)); add(B(0.32, 0.008, 0.12, M3(0x3a4068), 0, 0.194, -0.035)); add(B(0.1, 0.006, 0.06, M3(0xc3c8d8), 0, 0.194, 0.075));
    const s = new THREE.Group(); s.position.set(0, 0.19, -0.125); s.rotation.x = -0.28; s.add(B(0.38, 0.26, 0.018, metal, 0, 0.13, 0));
    const c = card(0.34, 0.215, (g, w, h) => { g.fillStyle = '#1c2470'; g.beginPath(); g.roundRect(0, 0, w, h, 22); g.fill(); say(g, 'DDL', w / 2, h / 2, h * 0.48, '#ffbf4d'); }); c.position.set(0, 0.132, 0.0105); s.add(c); add(s);
  }),
  read: () => grp((add) => { for (const s of [-1, 1]) { const b = add(B(0.2, 0.26, 0.025, M3(0xee6f4c), s * 0.098, 0, 0)); b.rotation.y = -s * 0.3; const p = add(B(0.18, 0.235, 0.02, M3(0xfff8ea), s * 0.095, 0, 0.018)); p.rotation.y = -s * 0.3; } }),
  plant: () => grp((add, root) => { add(C(0.12, 0.09, 0.17, M3(0xe8805a), 0, 0.085, 0)); add(C(0.135, 0.135, 0.035, M3(0xf09a76), 0, 0.175, 0)); const lv = []; for (let i = 0; i < 7; i++) { const a = i * 0.9, l = add(S(0.07, M3(i % 2 ? 0x4fb86a : 0x6fd08a), Math.cos(a) * 0.075, 0.29 + (i % 3) * 0.05, Math.sin(a) * 0.075)); l.scale.set(0.5, 1.5, 0.5); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); lv.push(l); } return (t) => lv.forEach((l, i) => { l.position.x = Math.cos(i * 0.9) * 0.075 + Math.sin(t * 1.6 + i) * 0.006; }); }),
};

export const LOOK0 = { hair: 'short', fringe: 'side', glasses: 'none', skin: '#f2cdb4', hairColor: '#2a2530', cloth: '#ffbf4d', pants: '#3b4058' };
export const OPTIONS = {
  hair: [['crop', '利落短发'], ['bald', '光头'], ['short', '短发'], ['bob', '齐耳'], ['long', '披肩'], ['low', '低马尾'], ['tail', '高马尾'], ['bun', '丸子头'], ['curly', '卷发']],
  fringe: [['side', '斜刘海'], ['full', '齐刘海'], ['none', '露额头']],
  glasses: [['none', '不戴眼镜'], ['silver', '银框'], ['black', '黑框'], ['round', '圆框']],
  hairColor: ['#1f1d26', '#4a3026', '#7a4a2c', '#b98345', '#e3c27e', '#b5483a', '#8a8fa3', '#5d6bd8', '#e58bb0'],
  skin: ['#fbe0cd', '#f2cdb4', '#e2b08c', '#c98f66', '#9a6642', '#6b4329'],
  cloth: ['#ffbf4d', '#ee6f4c', '#e58bb0', '#49b98f', '#3f8fe8', '#5d4fd0', '#f4f2ee', '#8a8f9c', '#2b2d38'],
  pants: ['#3b4058', '#2a2a30', '#5a4a42', '#6d8bb5', '#8f9098', '#d8cdb8', '#f1efe9'],
};

/* 下装颜色跟着上衣走：浅色上衣配深色，深色上衣配浅色 */
function partner(hex, world) {
  const c = new THREE.Color(hex), h = {}; c.getHSL(h);
  if (h.l > 0.45) return world === 'cyber' ? 0x3346c9 : 0x5b6b80;
  return world === 'cyber' ? 0xf3f5ff : 0xf1e6d2;
}

export function buildAvatar({ look, traits, world }, kit, molded = null) {
  const M = materialKit(world);
  for (const [k, c] of [['skin', look.skin], ['hair', look.hairColor], ['cloth', look.cloth]]) { M[k] = M[k].clone(); M[k].color.set(c); }
  M.cloth2 = M.cloth2.clone(); M.cloth2.color.setHex(partner(look.cloth, world));
  const root = new THREE.Group(), ticks = [];
  // 摆位：手里只拿一样，其余放脚边或飘在两侧
  const room = { grip: 1, floor: [[0.6, 0, 0.3, -0.25], [-0.6, 0, 0.3, 0.25], [0.52, 0, 0.74, -0.2], [-0.52, 0, 0.74, 0.2]], float: [[-0.66, 1.86, 0.05], [0.68, 1.9, 0], [-0.74, 1.28, 0.2], [0.76, 1.32, 0.15]] };
  const put = traits.map((k) => { const at = TRAITS[k].at, inHand = at === 'hand' || at === 'hold'; if (inHand && room.grip) { room.grip = 0; return [k, at]; } return [k, at === 'float' ? 'float' : 'floor']; });
  const grip = put.find((p) => p[1] === 'hand' || p[1] === 'hold')?.[1];
  const face = traits.map((k) => TRAITS[k].face).find(Boolean);
  let body = null;
  if (kit) root.add(makeDoll(kit, look, grip === 'hold' ? 'both' : grip === 'hand' ? 'hand' : null, molded).root);
  else {      // 真模型没下载下来时的替身
    const pose = {
      ...(grip === 'hold' ? { l: [-1.02, 0.4], r: [-1.02, -0.4] } : grip === 'hand' ? { l: [0.05, -0.22], r: [-1.45, 0.12] } : face === 'sleep' ? { l: [-0.12, -0.16], r: [-0.12, 0.16] } : { l: [0.05, -0.24], r: [-0.25, 2.35] }),
      tilt: face === 'sleep' ? -0.13 : 0.07, sleep: face === 'sleep', smile: face === 'smile',
    };
    body = buildBody(pose, M, look);
    root.add(body.group);
  }
  put.forEach(([k, at]) => {
    const p = MAKE[k]();
    if (p.tick) ticks.push(p.tick);
    if (at === 'hold') { p.root.position.set(0, kit ? 0.87 : 0.83, kit ? 0.4 : 0.47); root.add(p.root); }
    else if (at === 'hand') { const h = new THREE.Group(); h.position.set(...(kit ? [0.37, 0.96, 0.3] : [0.29, 0.97, 0.47])); h.add(p.root); root.add(h); }
    else { const s = room[at].shift(); p.root.position.set(s[0], s[1], s[2]); if (s[3]) p.root.rotation.y = s[3]; root.add(p.root); if (at === 'floor' && TRAITS[k].at !== 'floor') p.root.position.y = 0.17; }
  });
  if (body) { const tilt = body.head.rotation.z; ticks.push((t) => { body.group.position.y = Math.sin(t * 1.8) * 0.008; body.head.rotation.z = tilt + Math.sin(t * 0.9) * 0.03; body.head.rotation.y = Math.sin(t * 0.6) * 0.06; }); }
  return { root, tick: (t) => ticks.forEach((f) => f(t)), free() { root.traverse((o) => { o.geometry?.dispose(); const m = o.material; if (m) { if (!m.userData.keep) m.map?.dispose?.(); m.dispose(); } }); Object.values(M).forEach((m) => m.dispose()); } };
}

/* 预览台：能拖着转，也负责给通行证拍立绘 */
export class AvatarView {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.92;
    const scene = this.scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; pm.dispose();
    const key = new THREE.DirectionalLight(0xfff4e4, 2.3); key.position.set(-2.2, 3.6, 5);
    const back = new THREE.DirectionalLight(0xdfe6ff, 1.5); back.position.set(2, 3, -4);
    scene.add(key, back, new THREE.HemisphereLight(0xdfe5ff, 0x6a70b0, 1.1));
    this.cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
    this.t = 0; this.yaw = -0.22; this.spin = 0; this.pop = 1; this.on = false;
    let x = null;
    canvas.addEventListener('pointerdown', (e) => { x = e.clientX; canvas.setPointerCapture?.(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (x === null) return; this.spin = (e.clientX - x) * 0.012; this.yaw += this.spin; x = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { x = null; });
  }
  /* 第一次要下载模型，之后立刻换。返回 true 表示用上了真模型 */
  async set(def) {
    const job = this.job = (this.job || 0) + 1;
    const kit = await loadDoll().catch((e) => { console.error('小人模型没下载下来', e); return null; });
    let face = null;      // 传了照片：照着捏脸。捏不出来就用原来的脸，不耽误生成
    if (kit && (def.photo || def.look.hair === 'crop' || def.look.hair === 'bald' || def.look.fringe === 'none')) face = await Promise.all([moldFace(def.photo, def.look), depthMap()]).then(([f, depth]) => ({ ...f, depth })).catch((e) => { console.error('脸没捏出来', e); return null; });
    if (job !== this.job) { face?.map.dispose(); return this.ready; }
    this.face?.map.dispose(); this.face = face;
    if (this.fig) { this.scene.remove(this.fig.root); this.fig.free(); }
    this.fig = buildAvatar(def, kit, face); this.scene.add(this.fig.root); this.pop = 0;
    return !!kit;
  }
  frame(dt) {
    if (!this.fig) return;
    this.t += dt; this.pop = Math.min(1, this.pop + dt * 2.6);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, p = Math.min(devicePixelRatio, 2);
    if (!w || !h) return;
    if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setPixelRatio(p); this.r.setSize(w, h, false); }
    this.yaw += this.spin; this.spin *= 0.92; if (Math.abs(this.spin) < 0.001) this.yaw += (-0.22 - Math.round((this.yaw + 0.22) / 6.2832) * -6.2832 - this.yaw) * 0.02;
    const k = 1 + Math.sin(this.pop * Math.PI) * 0.06 * (1 - this.pop * 0.3);
    this.fig.root.scale.set(2 - k, k, 2 - k); this.fig.root.rotation.y = this.yaw; this.fig.tick(this.t);
    this._aim(w / h); this.r.render(this.scene, this.cam);
  }
  _aim(a) { const d = Math.max(2.34, 1.9 / a) / (2 * Math.tan(THREE.MathUtils.degToRad(12))); this.cam.aspect = a; this.cam.position.set(0, 1.16, d); this.cam.lookAt(0, 1.06, 0); this.cam.updateProjectionMatrix(); }
  start() { if (this.on) return; this.on = true; let last = performance.now(); const loop = (now) => { if (!this.on) return; requestAnimationFrame(loop); this.frame(Math.min(0.05, (now - last) / 1000)); last = now; }; requestAnimationFrame(loop); }
  stop() { this.on = false; }
  shot(w = 920, h = 1010) {
    if (!this.fig) return null;
    const y = this.fig.root.rotation.y; this.fig.root.rotation.y = -0.2; this.fig.root.scale.setScalar(1);
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this._aim(w / h); this.r.render(this.scene, this.cam);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(this.canvas, 0, 0);
    this.fig.root.rotation.y = y; this.w = 0; return c;
  }
}
