/* 访客的小人：和韩明珠同一个真模型（assets/avatar/doll.glb），按特征换发色、肤色、衣服、眼镜和发型。
   模型分区由 tools/avatar_parts.py 生成。坐标：脚踩 y=0，头顶约 y=2，脸朝 +Z。 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let kit = null;

/* 只下载一次：模型约 1.2 MB，分区图约 0.15 MB */
export function loadDoll() {
  return kit ??= (async () => {
    const [gltf, mask] = await Promise.all([
      new GLTFLoader().loadAsync('assets/avatar/doll.glb?v=36'),
      new THREE.TextureLoader().loadAsync('assets/avatar/mask.png?v=36'),
    ]);
    mask.flipY = false; mask.colorSpace = THREE.NoColorSpace; mask.anisotropy = 4;
    const geo = {}; let map = null;
    gltf.scene.traverse((o) => { if (o.isMesh) { geo[o.name] = o.geometry; map = o.material.map; } });
    map.anisotropy = 8;
    // 量化过的法线和位置摊开成普通数组，后面才好改
    const b = geo.body, n = b.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = V();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(b.attributes.position, i).toArray(P, i * 3);
      v.fromBufferAttribute(b.attributes.normal, i).normalize().toArray(N, i * 3);
    }
    // 每个顶点是不是头发
    const c = document.createElement('canvas'), s = c.width = c.height = 1024, g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(mask.image, 0, 0, s, s);
    const D = g.getImageData(0, 0, s, s).data, uv = b.attributes.uv, isHair = new Uint8Array(n), isCoat = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const o = ((Math.min(s - 1, uv.getY(i) * s | 0)) * s + Math.min(s - 1, uv.getX(i) * s | 0)) * 4; isHair[i] = D[o] > 127 && P[i * 3 + 1] > 0.75 ? 1 : 0; isCoat[i] = D[o + 2] > 127 ? 1 : 0; }
    // 只留和头顶连着的头发；帽子上零星的误判不算
    const id = b.index.array, weld = new Map(), of = new Int32Array(n);
    for (let i = 0; i < n; i++) { const q = `${Math.round(P[i * 3] * 5e3)},${Math.round(P[i * 3 + 1] * 5e3)},${Math.round(P[i * 3 + 2] * 5e3)}`; if (!weld.has(q)) weld.set(q, weld.size); of[i] = weld.get(q); }
    const up = Int32Array.from({ length: weld.size }, (_, i) => i), root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    for (let i = 0; i < id.length; i += 3) for (const [p, q] of [[0, 1], [1, 2]]) if (isHair[id[i + p]] && isHair[id[i + q]]) up[root(of[id[i + p]])] = root(of[id[i + q]]);
    const size = new Map(); for (let i = 0; i < n; i++) if (isHair[i]) { const r = root(of[i]); size.set(r, (size.get(r) || 0) + 1); }
    const main = [...size].sort((x, y) => y[1] - x[1])[0][0]; for (let i = 0; i < n; i++) if (isHair[i] && root(of[i]) !== main) isHair[i] = 0;
    return { uv, index: { body: b.index, tail: geo.tail.index, band: geo.band.index, glass: geo.glass.index, patch: geo.patch.index }, P, N, isHair, isCoat, map, mask, shell: shellOf(P, b.index.array) };
  })().catch((e) => { kit = null; throw e; });
}

/* 头和肩膀的外形：每个方向、每个高度离中轴多远。新头发贴着它长，才不会穿模 */
const AN = 32, YN = 30, Y0 = 0.6, Y1 = 2.0, CZ = -0.03;
function shellOf(P, id) {
  const bins = Array.from({ length: AN * YN }, () => []), used = new Set(id);
  for (const i of used) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2] - CZ; if (y < Y0 || y >= Y1) continue;
    const a = Math.floor(((Math.atan2(x, z) / 6.28318 + 1) % 1) * AN) % AN, h = Math.floor((y - Y0) / (Y1 - Y0) * YN);
    bins[h * AN + a].push(Math.hypot(x, z));
  }
  let g = bins.map((l) => { if (l.length < 3) return NaN; l.sort((p, q) => p - q); return l[Math.floor(l.length * 0.7)]; });
  const at = (h, a) => g[Math.max(0, Math.min(YN - 1, h)) * AN + ((a % AN) + AN) % AN];
  const near = (h, a, all) => { let s = 0, w = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = at(h + i, a + j); if (q === q) { const k = (i || j) ? 1 : all; s += q * k; w += k; } } return w ? s / w : NaN; };
  for (let k = 0; k < 6; k++) g = g.map((q, i) => (q === q ? q : near(i / AN | 0, i % AN, 0)));
  for (let k = 0; k < 2; k++) g = g.map((q, i) => near(i / AN | 0, i % AN, 2));
  return (ang, y) => {      // 双线性取值；ang：0 正前方，π 正后方
    const a = ((ang / 6.28318 + 2) % 1) * AN - 0.5, h = Math.max(0, Math.min(YN - 1.001, (y - Y0) / (Y1 - Y0) * YN - 0.5)), a0 = Math.floor(a), h0 = Math.floor(h), fa = a - a0, fh = h - h0;
    return (at(h0, a0) * (1 - fa) + at(h0, a0 + 1) * fa) * (1 - fh) + (at(h0 + 1, a0) * (1 - fa) + at(h0 + 1, a0 + 1) * fa) * fh;
  };
}

/* ---- 换色：保留原贴图的明暗和纹理，只换底色 ---- */
const lin = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
const BASE = { hair: lin(56, 41, 37), skin: lin(214, 156, 130), coat: lin(196, 181, 181), pants: lin(77, 64, 63) };
const glsl = (c) => `vec3(${c.r.toFixed(5)},${c.g.toFixed(5)},${c.b.toFixed(5)})`;
function skinned(k, col, allHair, face, bare) {
  const m = new THREE.MeshStandardMaterial({ map: k.map, userData: { keep: true }, roughness: 0.82, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMask = { value: k.mask };
    for (const n of ['hair', 'skin', 'coat', 'pants']) s.uniforms['c_' + n] = { value: col[n] };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = aP;');
    if (face) { s.uniforms.uFace = { value: face.map }; s.uniforms.uDepth = { value: face.depth }; }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uMask; uniform vec3 c_hair, c_skin, c_coat, c_pants; varying vec3 vP; ${face ? 'uniform sampler2D uFace, uDepth;' : ''}
      float lumi(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
      vec3 dye(vec3 src, vec3 base, vec3 to, float k){ float r = lumi(src) / lumi(base); return to * pow(clamp(r, .04, 6.), k); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 q = ${allHair ? 'vec3(1., 0., 0.)' : 'texture2D(uMask, vMapUv).rgb'}, s0 = diffuseColor.rgb;
        vec3 hairC = dye(s0, ${glsl(BASE.hair)}, c_hair, mix(.95, .42, smoothstep(.02, .35, lumi(c_hair))));
        vec3 pantC = dye(s0, ${glsl(BASE.pants)}, c_pants, .75);
        vec3 coatC = dye(s0, ${glsl(BASE.coat)}, c_coat, 1.05);
        vec3 skinC = c_skin * pow(clamp(s0 / ${glsl(BASE.skin)}, 0., 1.25), vec3(.85));
        ${bare ? 'if (vP.y > 1.235 && vP.y < 1.9 && q.b < .5) { q = vec3(0., 1., 0.); skinC = c_skin * pow(clamp(s0 / ' + glsl(BASE.skin) + ', .93, 1.07), vec3(.85)); }' : ''}
        diffuseColor.rgb = mix(s0, vP.y < .69 ? pantC : hairC, q.r);
        diffuseColor.rgb = mix(diffuseColor.rgb, skinC, q.g * (1. - q.r));
        diffuseColor.rgb = mix(diffuseColor.rgb, coatC, q.b * (1. - q.r));
        ${face ? `vec2 f = vec2((vP.x + .42) / .84, (1.9 - vP.y) / .84);      // 照着照片捏的脸，从正面贴合上去
        if (f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1.) {
          float z = texture2D(uDepth, vec2(f.x, f.y * .5 + .5)).r * .45, in_ = length(vec2((f.x - .497) / .312, (f.y - .56) / (f.y < .56 ? .27 : .25)));
          float near = ${bare ? '1.' : '1. - smoothstep(.014, .024, vP.z - z)'}, side = 1. - smoothstep(.03, .07, z - vP.z), feat = 1. - smoothstep(.72, .86, in_);
          diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uFace, f).rgb, near * side * (1. - smoothstep(${bare ? '1.05, 1.2' : '.86, 1.02'}, in_)) * mix(1. - q.r, 1., feat)); }` : ''} }`);
  };
  m.customProgramCacheKey = () => 'doll' + (allHair ? 1 : 0) + (face ? 'f' : '') + (bare ? 'b' : '');
  return m;
}

/* ---- 发束：扁一点的长条，中间鼓、末端收尖，和原模型的碎发一个长相 ---- */
let strandMap = null;
function strands() {
  if (strandMap) return strandMap;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, 256, 64);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const l = 95 + rnd() * 130 | 0; g.fillStyle = `rgba(${l},${l},${l},${0.25 + rnd() * 0.4})`; g.fillRect(rnd() * 256, 0, 0.8 + rnd() * 3.4, 64); }
  const v = g.createLinearGradient(0, 64, 0, 0); v.addColorStop(0, 'rgba(0,0,0,.28)'); v.addColorStop(0.12, 'rgba(255,255,255,.1)'); v.addColorStop(0.26, 'rgba(255,255,255,.5)'); v.addColorStop(0.42, 'rgba(255,255,255,.06)'); v.addColorStop(0.75, 'rgba(255,255,255,.16)'); v.addColorStop(1, 'rgba(0,0,0,.1)');
  g.fillStyle = v; g.fillRect(0, 0, 256, 64);      // 头顶一圈光泽
  strandMap = new THREE.CanvasTexture(c); strandMap.colorSpace = THREE.NoColorSpace; strandMap.wrapS = strandMap.wrapT = THREE.RepeatWrapping; strandMap.anisotropy = 8;
  return strandMap;
}
function clump(pts, w, th, { seg = 22, root = 0.55, tip = 0.02, cz = CZ } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), K = 12, pos = [], uv = [], id = [], p = V(), t = V(), out = V(), side = V();
  for (let i = 0; i <= seg; i++) {
    const s = i / seg; curve.getPointAt(s, p); curve.getTangentAt(s, t);
    out.set(p.x, (p.y - 1.5) * Math.max(0, Math.min(1, (p.y - 1.5) / 0.3)), p.z - cz); out.addScaledVector(t, -out.dot(t)).normalize(); side.crossVectors(t, out);
    const k = (s < 0.35 ? root + (1 - root) * Math.sin(s / 0.35 * 1.5708) : 1) * (s > 0.5 ? Math.max(tip, Math.pow(1 - Math.pow((s - 0.5) / 0.5, 1.9), 0.8)) : 1);
    for (let j = 0; j <= K; j++) {
      const a = j / K * 6.28318, cs = Math.cos(a), sn = Math.sin(a);
      const x = cs * w * k, y = (sn * th + (sn > 0 ? Math.cos(cs * 9.4) * th * 0.13 : 0)) * Math.max(k, 0.12);
      pos.push(p.x + side.x * x + out.x * y, p.y + side.y * x + out.y * y, p.z + side.z * x + out.z * y); uv.push(cs * 0.5 * Math.min(1, w * 9) + pts[0].x * 3 + pts[pts.length - 1].x * 2, s);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; id.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals();
  // 接缝处法线对齐，免得看到一条线
  const n = g.attributes.normal; for (let i = 0; i <= seg; i++) { const a = i * (K + 1), b = a + K; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
const wob = (i, k = 1) => Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1;      // 固定的“随机”，同一个人每次都一样

/* 各种发型。on(角度, 高度, 往外多少) 给出贴着头的一个点；角度 π 是正后方 */
function hairParts(style, fringe, shell) {
  const g = [], on = (a, y, o = 0.015) => { const r = y > 1.93 ? shell(a, 1.93) * Math.sqrt(Math.max(0, (2.03 - y) / 0.1)) : shell(a, y); return V(Math.sin(a) * (r + o), y, CZ + Math.cos(a) * (r + o)); };
  // 从头顶往下披：n 束，张开 ±span，尾端高度 end(离正后方多远 0–1)
  const drape = (n, span, end, { w = 0.085, th = 0.026, o = 0.012, curl = 0, top = 1.97, flare = 0.02 } = {}) => {
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = Math.PI + u * span, y1 = end(Math.abs(u)) + wob(i) * 0.05, e = Math.max(0, Math.abs(u) - 0.45) / 0.55, t1 = top - e * e * 0.4, pts = [], off = o + (i % 2) * 0.014, m = curl ? 16 : 8;
      for (let s = 0; s <= m; s++) {
        const q = s / m, y = t1 + (y1 - t1) * q, c = curl ? Math.max(0, (q - 0.3) / 0.7) * curl : 0, ph = q * 19 + i * 2.1;
        const p = on(a + wob(i, 2) * 0.05 * q + Math.sin(ph) * c / 0.4, Math.min(y, 1.99), -0.03 + (off + 0.03) * Math.min(1, q * 4.5) + q * q * flare + Math.max(0, Math.cos(ph)) * c); pts.push(p);
      }
      g.push(clump(pts, w * (1 + wob(i, 3) * 0.18), th, { seg: curl ? 46 : 26 }));
    }
  };
  // 往上梳：从后颈发际线收到头顶
  const sweep = (to, n = 13) => { for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = Math.PI + u * 1.5, pts = []; for (let s = 0; s <= 7; s++) { const q = s / 7, y = 1.275 + (to.y - 1.275) * q; pts.push(on(Math.PI + (a - Math.PI) * (1 - q * q * 0.85), y, 0.008 + (i % 2) * 0.008)); } pts.push(to.clone()); g.push(clump(pts, 0.088, 0.022, { root: 0.35, tip: 0.45 })); } };
  if (style === 'short') drape(15, 1.75, (u) => 1.2 + u * 0.12, { w: 0.08 });
  if (style === 'bob') { drape(17, 2.0, (u) => 1.13 + u * 0.05, { w: 0.088, flare: 0.035 }); drape(8, 1.75, () => 1.17, { w: 0.09, o: 0.004 }); }
  if (style === 'long') { drape(19, 2.02, (u) => 0.82 + u * 0.1, { w: 0.088, o: 0.016, flare: 0.05 }); drape(12, 1.8, () => 0.9, { w: 0.1, o: 0.006, flare: 0.045 }); }
  if (style === 'curly') { drape(17, 2.1, (u) => 1.02 + u * 0.06, { w: 0.07, th: 0.04, o: 0.03, curl: 0.05, flare: 0.05 }); drape(11, 1.9, () => 1.1, { w: 0.1, th: 0.035, o: 0.012, curl: 0.03 }); }
  if (style === 'tail') sweep(V(0, 1.86, -0.36));
  if (style === 'bun') {
    const c = V(0, 2.02, -0.17); sweep(V(0, 1.9, -0.2));
    for (let i = 0; i < 9; i++) { const pts = [], t0 = i / 9 * 6.28318; for (let s = 0; s <= 10; s++) { const q = s / 10, la = -1.15 + q * 2.5, an = t0 + q * 2.6, r = 0.15; pts.push(V(c.x + Math.cos(la) * Math.cos(an) * r, c.y + Math.sin(la) * r * 0.86, c.z + Math.cos(la) * Math.sin(an) * r)); } g.push(clump(pts, 0.062, 0.03, { cz: c.z, root: 0.7, tip: 0.3 })); }
    const core = new THREE.SphereGeometry(0.145, 24, 18); core.scale(1, 0.86, 1); core.translate(c.x, c.y, c.z); g.push(core);
  }
  if (fringe === 'full') for (let i = 0; i < 11; i++) {
    const u = i / 10 * 2 - 1, a = u * 0.66, pts = []; for (let s = 0; s <= 6; s++) { const q = s / 6; pts.push(on(a * (0.45 + 0.55 * q), 1.95 + (1.555 - Math.abs(u) * 0.05 + wob(i) * 0.012 - 1.95) * q, 0.004 + (i % 2) * 0.01)); } g.push(clump(pts, 0.052, 0.02, { root: 0.5, tip: 0.42 }));
  }
  return g;
}

/* 脸型：下颌宽窄、下巴长短和尖圆、颧骨、鼻子大小。头发跟着一起动，不会穿出来 */
export function reshape(P, s) {
  const ss = THREE.MathUtils.smoothstep, at = (y) => { const low = ss(1.44 - y, 0, 0.16) * ss(y, 1.1, 1.18), tip = ss(1.31 - y, 0, 0.08) * ss(y, 1.1, 1.17), mid = ss(y, 1.3, 1.42) * (1 - ss(y, 1.5, 1.66)); return 1 + (s.jaw - 1) * low + (s.point - 1) * tip * 0.8 + (s.cheek - 1) * mid; };
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2]; if (y < 1.1 || y > 1.7 || z < -0.2) continue;
    const front = ss(z, -0.15, 0.1); P[i] = x * mix(1, at(y), front);
    if (y < 1.42 && z > 0) P[i + 1] = y - (s.chin - 1) * 0.3 * ss(1.42 - y, 0, 0.2) * ss(y, 1.1, 1.19) * ss(z, 0, 0.15);
    const n = Math.exp(-((x / 0.05) ** 2 + ((y - 1.365) / 0.04) ** 2)); if (n > 0.02 && z > 0.28) { P[i] += x * (s.nose - 1) * n; P[i + 2] += (0.012 + (s.nose - 1) * 0.03) * n; }
  }
}
const mix = (a, b, t) => a + (b - a) * t;

/* ---- 另一种头：拆掉原来的头发，换成光头加新头发。露额头和利落短发用它 ---- */
const HC = V(0, 1.5, -0.02), RX = 0.29, RY = 0.42, RF = 0.352, RB = 0.36;
const dir = (az, el) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
const skull = (d, off = 0) => { const p = 2.5, r = (Math.abs(d.x / RX) ** p + Math.abs(d.y / (d.y > 0 ? RY : 0.31)) ** p + Math.abs(d.z / (d.z > 0 ? RF : RB)) ** p) ** (-1 / p); return d.clone().multiplyScalar(r + off).add(HC); };
/* 拆头发：和头发沾边的三角形都去掉，再扔掉零星碎片 */
function bareIndex(k) {
  if (k.bare) return k.bare;
  const a = k.index.body.array, t = [], old = (v) => { const x = Math.abs(k.P[v * 3]), y = k.P[v * 3 + 1], z = k.P[v * 3 + 2]; return k.isHair[v] || y > 1.505 || (y > 1.4 && x > 0.2 && z > 0.06 && z < 0.19) || (y > 1.13 && y < 1.355 && x > 0.284 - (1.43 - y) * 0.5 && !k.isCoat[v]); };      // 额头和太阳穴的旧皮肤有头发影子，也换成新的
  for (let i = 0; i < a.length; i += 3) if (!old(a[i]) && !old(a[i + 1]) && !old(a[i + 2])) t.push(i);
  const weld = new Map(), of = {}, up = [], root = (q) => { while (up[q] !== q) q = up[q] = up[up[q]]; return q; };
  for (const i of t) for (let j = 0; j < 3; j++) { const v = a[i + j], q = [0, 1, 2].map((c) => Math.round(k.P[v * 3 + c] * 2e3)).join(); if (!weld.has(q)) { weld.set(q, up.length); up.push(up.length); } of[v] = weld.get(q); }
  for (const i of t) { up[root(of[a[i]])] = root(of[a[i + 1]]); up[root(of[a[i + 1]])] = root(of[a[i + 2]]); }
  const n = {}; for (const i of t) { const r = root(of[a[i]]); n[r] = (n[r] || 0) + 1; }
  const out = []; for (const i of t) if (n[root(of[a[i]])] > 60 || k.P[a[i] * 3 + 1] < 1.1) out.push(a[i], a[i + 1], a[i + 2]);
  return k.bare = new THREE.BufferAttribute(new Uint16Array(out), 1);
}
/* 光头上某个方向的朝向 */
function skullN(d, n) {
  const u = V(0, 1, 0).cross(d), e = 0.02; if (u.lengthSq() < 1e-6) return n.copy(d); u.normalize(); const w = V().crossVectors(d, u), at = (t, k) => skull(t.clone().multiplyScalar(k).add(d).normalize());
  return n.crossVectors(at(u, e).sub(at(u, -e)), at(w, e).sub(at(w, -e))).normalize();
}
/* 旧脸和新额头的接缝：靠近接缝的地方，位置和朝向都慢慢过渡到新头型上 */
function sew(P, N) {
  const ss = THREE.MathUtils.smoothstep, d = V(), a = V(), n = V();
  for (let i = 0; i < P.length; i += 3) {
    const x = Math.abs(P[i]), y = P[i + 1], z = P[i + 2];
    if (x > 0.17 && x < 0.318 && y > 1.15 && y < 1.4 && z > -0.14 && z < 0.2) { d.fromArray(P, i).sub(HC).normalize(); skullN(d, n); a.fromArray(N, i).lerp(n, ss(x, 0.17, 0.22) * (1 - ss(z, 0.1, 0.2))).normalize().toArray(N, i); }      // 耳垂下面拆过头发，朝向是乱的
    if (y < 1.3 || y > 1.7 || z < 0.03) continue;
    const t = Math.max(ss(y, 1.37, 1.445), ss(x, 0.13, 0.195) * ss(y, 1.31, 1.385) * ss(z, 0.03, 0.06)); if (!t || t !== t) continue;
    d.fromArray(P, i).sub(HC).normalize(); const p = skull(d, -0.002); if (Math.abs(p.distanceTo(a.fromArray(P, i))) > 0.06) continue;
    skullN(d, n);
    P[i] += (p.x - P[i]) * t; P[i + 1] += (p.y - P[i + 1]) * t; P[i + 2] += (p.z - P[i + 2]) * t; a.fromArray(N, i).lerp(n, t).normalize().toArray(N, i);
  }
}
function skullMesh(mat) {
  const pos = [], nor = [], id = [], A = 64, E = 40, ss = THREE.MathUtils.smoothstep, n = V();
  for (let j = 0; j <= E; j++) for (let i = 0; i <= A; i++) {
    const az = i / A * 6.28318, d = dir(az, -1.5 + j / E * 3.0708), p = skull(d), top = p.z < 0.03 ? 1.42 : mix(1.475, 1.4, ss(Math.abs(p.x), 0.15, 0.2));      // 旧脸还在的地方，光头往里让一点
    p.copy(skull(d, -0.003 - (0.008 + 0.042 * ss(Math.cos(az), 0.15, 0.55)) * ss(top - p.y, 0, 0.07))); skullN(d, n); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
  }
  for (let j = 0; j < E; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; id.push(a, a + 1, b, b, a + 1, b + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(id); g = g.toNonIndexed();
  const q = g.attributes.position, uv = []; for (let i = 0; i < q.count; i += 3) { const f = [0, 1, 2].every((k) => q.getZ(i + k) > 0.04 && q.getY(i + k) > 1.36); for (let k = 0; k < 3; k++) uv.push(f ? (q.getX(i + k) + 0.42) / 0.84 : 0.3, f ? (1.9 - q.getY(i + k)) / 0.84 : 0.2); }      // 正面贴脸，后脑勺取干净的肤色
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return new THREE.Mesh(g, mat);
}
/* 发际线：角度 0 是正前方。返回这个方向上头发从多高开始 */
const lineAt = (az) => { const a = Math.abs(Math.atan2(Math.sin(az), Math.cos(az))), pts = [[0, 0.5], [0.45, 0.5], [0.8, 0.43], [1.05, 0.2], [1.3, 0.0], [1.5, -0.02], [1.75, 0.04], [2.0, -0.28], [2.3, -0.54], [3.2, -0.62]]; for (let i = 1; i < pts.length; i++) if (a <= pts[i][0]) { const q = (a - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q * q * (3 - 2 * q); } return -0.62; };
function cropParts(style, fringe) {
  const g = [], crop = style === 'crop', A = 72, E = 18, vol = crop ? 0.036 : 0.045, lift = crop ? 0.022 : 0.045, pos = [], uv = [], id = [];
  // 贴头皮的一层底
  for (let j = 0; j <= E; j++) for (let i = 0; i <= A; i++) { const az = i / A * 6.28318, l = lineAt(az), t = j / E, el = l + (1.5707 - l) * t, p = skull(dir(az, el), 0.004 + vol * Math.sin(Math.min(1, t * 2.2) * 1.5708) * (el > 0 ? 0.55 + 0.45 * Math.sin(Math.max(0, el)) : 0.45)); pos.push(p.x, p.y, p.z); uv.push(i / A * 9, t * 0.8 + 0.1); }
  for (let j = 0; j < E; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; id.push(a, a + 1, b, b, a + 1, b + 1); }
  const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cap.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cap.setIndex(id); cap.computeVertexNormals(); g.push(cap);
  // 从一个方向梳到另一个方向的一束
  const lock = (d0, d1, off, w, th, o = {}) => { const pts = []; for (let i = 0; i <= 8; i++) { const q = i / 8, d = d0.clone().lerp(d1, q).normalize(); pts.push(skull(d, off(q))); } g.push(clump(pts, w, th, { root: 0.5, tip: 0.06, seg: 20, ...o })); };
  const crown = dir(Math.PI, 1.15), hump = (a, h, b) => (q) => a * (1 - q) + b * q + h * Math.sin(q * 3.14159);
  // 两侧和后脑：往下梳
  const low = crop ? 0 : -0.1, N = 22; for (let i = 0; i < N; i++) { const az = 0.98 + i / (N - 1) * (6.28318 - 1.96), l = lineAt(az), j = wob(i) * 0.05; lock(dir(az, 0.78 + j), dir(az + wob(i, 2) * 0.05, l - 0.02 + low * 0 + j), hump(lift, crop ? 0.004 : 0.012, 0.003 + (i % 2) * 0.005), 0.062, crop ? 0.014 : 0.02); }
  for (let i = 0; i < 15; i++) { const az = 1.1 + i / 14 * (6.28318 - 2.2); lock(crown, dir(az, 0.42 + wob(i, 4) * 0.08), hump(0.04, 0.012, lift * 0.8), 0.075, 0.022); }
  // 头顶前半：刘海往前放下、往一侧分，或者往后梳
  if (fringe === 'full') for (let i = 0; i < 13; i++) { const u = i / 12 * 2 - 1, az = u * 0.92; lock(dir(Math.PI * (u < 0 ? -1 : 1) * 0.2 + u * 0.5, 1.4), dir(az, 0.2 + Math.abs(u) * 0.02 + wob(i) * 0.04), hump(0.05, 0.04, 0.02 + (i % 2) * 0.008), 0.058, 0.022, { tip: 0.2 }); }
  else if (fringe === 'side') for (let i = 0; i < 13; i++) { const u = i / 12; lock(dir(-0.5, 0.95 + u * 0.35), dir(-0.75 + u * 1.85, 0.42 - 0.2 * Math.sin(u * 2.6) + wob(i) * 0.03), hump(0.035, 0.05, 0.016 + (i % 2) * 0.008), 0.062, 0.024, { tip: 0.12 }); }
  else if (crop) for (let k = 0; k < 2; k++) for (let i = 0; i < 15 - k * 3; i++) { const u = i / (14 - k * 3) * 2 - 1, az = u * (1.02 - k * 0.15); lock(dir(az, lineAt(az) - 0.01 + wob(i, 5) * 0.035 + k * 0.2), dir(az * 0.55 + 1.0 + wob(i, 6) * 0.12, 0.98 + wob(i) * 0.16 + k * 0.14), (q) => 0.002 + (0.062 + k * 0.012) * Math.sin(Math.min(1, q * 1.5 + 0.04) * 1.75), 0.05, 0.022, { root: 0.22, tip: 0.05 }); }      // 往一边斜着梳上去
  else for (const m of [-1, 1]) for (let i = 0; i < 10; i++) { const u = i / 9; lock(dir(m * 0.03 - 0.12, 0.56 + u * 0.85), dir(m * (1.02 + u * 0.75), 0.16 - u * 0.1 + wob(i) * 0.04), (q) => 0.012 + (0.05 + u * 0.012) * Math.sin(Math.min(1, q * 1.25 + 0.06) * 2.2) + (i % 2) * 0.006, 0.066, 0.024, { root: 0.45, tip: 0.14 }); }      // 分缝，往两边落
  return g;
}

/* 手臂：原模型双手垂着。要拿东西时，把一侧小臂绕手肘抬起来 */
const ELBOW = V(0.315, 0.9, 0.0);
function bend(P, N, hold) {
  const q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), n = V(), o = V(), R = [-1.75, 0.0, hold === 'both' ? -0.5 : -0.12], sides = hold === 'both' ? [1, -1] : [1];
  for (const s of sides) for (let i = 0; i < P.length; i += 3) {
    const x = P[i] * s, y = P[i + 1]; if (y > 1.02 || y < 0.55 || x < 0.245 + Math.max(0, y - 0.72) * 0.0) continue;
    const t = THREE.MathUtils.smoothstep(1.0 - y, 0, 0.2); if (!t) continue;
    e.set(R[0] * t, R[1] * t * s, R[2] * t * s); q.setFromEuler(e); o.set(ELBOW.x * s, ELBOW.y, ELBOW.z);
    p.fromArray(P, i).sub(o).applyQuaternion(q).add(o).toArray(P, i); n.fromArray(N, i).applyQuaternion(q).toArray(N, i);
  }
}

/* 眼镜。x 是镜片中心离鼻梁多远，跟着每个人的眼距走 */
const FRAME = { round: { c: 0xd8b26a, m: 0.85, r: 0.0075, w: 0.1, h: 0.1, p: 2 }, silver: { c: 0xc9ccd6, m: 0.9, r: 0.0065, w: 0.108, h: 0.086, p: 3 }, black: { c: 0x17161c, m: 0.1, r: 0.0115, w: 0.11, h: 0.088, p: 3.4 } };
function makeGlasses(kind, x = 0.144) {
  const f = FRAME[kind], g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: f.c, metalness: f.m, roughness: 0.28 }), tube = (pts, closed, r = f.r) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), closed ? 64 : 16, r, 10, closed), m)), Y = 1.447, a = 0.3;
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 0; i < 32; i++) { const t = i / 32 * 6.28318, c = Math.cos(t), n = Math.sin(t), u = Math.sign(c) * Math.abs(c) ** (2 / f.p) * f.w, v = Math.sign(n) * Math.abs(n) ** (2 / f.p) * f.h; pts.push(V(s * x + u * Math.cos(a), Y + v, 0.356 - s * u * Math.sin(a))); } tube(pts, true);
    tube([V(s * (x + f.w * 0.95), Y + 0.028, 0.356 - f.w * 0.29), V(s * 0.285, Y + 0.034, 0.24), V(s * 0.32, Y + 0.03, 0.04)], false);
  }
  tube([V(-x + f.w * 0.97, Y + 0.016, 0.384), V(0, Y + 0.03, 0.392), V(x - f.w * 0.97, Y + 0.016, 0.384)], false); return g;
}

/* hold：null 双手垂下 / 'hand' 举起一只手 / 'both' 双手捧 */
export function makeDoll(k, look, hold = null, face = null) {
  const root = new THREE.Group(), C = (c) => new THREE.Color(c), col = { hair: C(look.hairColor), skin: C(look.skin).multiplyScalar(0.8), coat: C(look.cloth), pants: C(look.pants) };
  const P = k.P.slice(), N = k.N.slice(), style = look.hair;
  const bare = !!face && (style === 'crop' || style === 'bald' || look.fringe === 'none'), mat = skinned(k, col, false, face, bare);
  if (style === 'short' && !bare) for (let i = 0; i < P.length; i += 3) if (k.isHair[i / 3] && P[i + 2] > -0.12 && P[i + 1] < 1.4 && P[i + 1] > 1.1) P[i + 1] = 1.4 - (1.4 - P[i + 1]) * 0.42;
  const index = { ...k.index }; if (bare) index.body = bareIndex(k);
  if (style === 'short' && !bare) { const a = k.index.body.array, out = []; for (let i = 0; i < a.length; i += 3) { const d = [0, 1, 2].map((j) => P[a[i + j] * 3 + 1] - k.P[a[i + j] * 3 + 1]); if (Math.max(...d) - Math.min(...d) < 0.03) out.push(a[i], a[i + 1], a[i + 2]); } index.body = new THREE.BufferAttribute(new Uint16Array(out), 1); }
  if (bare) sew(P, N);
  const aP = bare ? P.slice() : k.P;      // 五官按这个位置贴，新额头和旧脸才对得上
  if (face) reshape(P, face.shape);
  if (hold) bend(P, N, hold);
  const attr = (a, n) => new THREE.BufferAttribute(a, n), pa = attr(P, 3), na = attr(N, 3), ya = attr(aP, 3);
  const part = (name, m = mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('normal', na); g.setAttribute('uv', k.uv); g.setAttribute('aP', ya); g.setIndex(index[name]); const o = new THREE.Mesh(g, m); root.add(o); return o; };
  const tailMat = skinned(k, col, true);
  part('body');
  if (style === 'low') { part('tail', tailMat); part('band'); }
  if (style !== 'low') {      // 拆掉马尾后，补上帽子和后颈
    part('patch');
    const ball = (m, sx, sy, sz, y, z) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m); o.scale.set(sx, sy, sz); o.position.set(0, y, z); root.add(o); };
    if (!bare) ball(new THREE.MeshStandardMaterial({ color: col.hair.clone().multiplyScalar(0.5), roughness: 0.9 }), 0.29, 0.13, 0.22, 1.375, -0.13);      // 头发底下
  }
  if (style === 'tail') {      // 同一条马尾和发圈，挪到头顶后面
    const h = new THREE.Group(), from = V(0, 1.27, -0.25); h.position.set(0, 1.86, -0.4); h.rotation.x = 0.5;
    for (const n of ['tail', 'band']) { const o = part(n, n === 'tail' ? tailMat : mat); o.position.copy(from).negate(); h.add(o); } h.scale.set(1.15, 1.25, 1.15); root.add(h);
  }
  const hm = new THREE.MeshStandardMaterial({ map: strands(), userData: { keep: true }, color: col.hair.clone().multiplyScalar(1 / 0.45), roughness: 0.78, side: THREE.DoubleSide });
  const hair = style === 'crop' || style === 'bald' ? [] : hairParts(style, bare ? 'none' : look.fringe, k.shell);
  if (bare) { const sk = skullMesh(new THREE.MeshStandardMaterial({ map: face.map, roughness: 0.82, userData: { keep: true } })); reshape(sk.geometry.attributes.position.array, face.shape); root.add(sk); const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.26, 28, 1, true), new THREE.MeshStandardMaterial({ color: col.skin.clone().multiplyScalar(0.86), roughness: 0.82, side: THREE.DoubleSide })); nk.position.set(0, 1.2, -0.075); root.add(nk); if (style !== 'bald') hair.push(...cropParts(style, look.fringe)); }
  for (const g of hair) { if (face) { const a = g.attributes.position.array; reshape(a, face.shape); } root.add(new THREE.Mesh(g, hm)); }
  if (FRAME[look.glasses] && (face || look.glasses === 'round')) root.add(makeGlasses(look.glasses, face ? face.shape.eye : 0.144));
  else if (look.glasses === 'silver') part('glass');
  else if (look.glasses === 'black') { const m = new THREE.MeshStandardMaterial({ color: 0x17161c, roughness: 0.3, side: THREE.DoubleSide }); part('glass', m); }
  // 脚下一圈软影子
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.8), new THREE.MeshBasicMaterial({ map: blob(), userData: { keep: true }, transparent: true, depthWrite: false, toneMapped: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(0, 0.004, 0.04); root.add(sh);
  return { root };
}
let blobMap = null;
function blob() {
  if (blobMap) return blobMap;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  r.addColorStop(0, 'rgba(18,20,60,.5)'); r.addColorStop(0.5, 'rgba(18,20,60,.24)'); r.addColorStop(1, 'rgba(18,20,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return blobMap = new THREE.CanvasTexture(c);
}
