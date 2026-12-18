/* 从一张照片里读出捏小人要用的特征：肤色、发色、发型长短、刘海、眼镜、衣服颜色。
   全部在访客自己的浏览器里算，照片不上传、不保存；只看颜色和位置，不认人是谁。
   先用 faceai.js 里的 MediaPipe（478 点 + 头发分割，约 9 MB）；设备太旧或没下载成功时，改用 face-api（MIT，约 1.9 MB）。 */
const BASE = new URL('..', import.meta.url);
let lib = null;
async function load() {
  return lib ??= (async () => {
    const f = await import('./vendor/face-api/face-api.esm.js');
    for (const b of ['webgl', 'cpu']) { try { if (await f.tf.setBackend(b)) { await f.tf.ready(); break; } } catch { /* 换下一个 */ } }
    const dir = new URL('assets/face', BASE).href;
    await Promise.all([f.nets.tinyFaceDetector.loadFromUri(dir), f.nets.faceLandmark68Net.loadFromUri(dir)]);
    return f;
  })().catch((e) => { lib = null; throw e; });
}

export async function bitmapOf(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { try { return await createImageBitmap(file); } catch { return null; } }
}

/* ---- 颜色小工具 ---- */
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function lab([r, g, b]) {
  const R = lin(r), G = lin(g), B = lin(b), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const medC = (px) => (px.length ? [0, 1, 2].map((k) => med(px.map((p) => p[k]))) : null);
const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; };
const hex = ([h, s, l]) => { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 照片里的颜色偏灰偏暗，收进玩具的颜色范围；深浅保持原样，不美白 */
const toySkin = (c) => { const [h, s, l] = hsl(c), grey = s < 0.07; return hex([grey ? 0.062 : clamp(h > 0.5 ? 0.03 : h, 0.025, 0.09), grey ? 0.5 : clamp(s, 0.3, 0.68), clamp(l * 1.16, 0.24, 0.85)]); };   // 黑白照片没有肤色，只取深浅
const toyHair = (c) => { const [h, s, l] = hsl(c); return hex([h, clamp(s * 1.1, 0.05, 0.6), clamp(l, 0.12, 0.78)]); };
const toyCloth = (c) => { const [h, s, l] = hsl(c); return hex([h, s < 0.1 ? s : clamp(s * 1.3, 0.2, 0.85), clamp(l * 1.08, 0.14, 0.95)]); };

/* 缩到 720 以内；box 是只看其中一块 [x, y, 宽, 高] */
function shrink(bmp, box = [0, 0, bmp.width, bmp.height]) {
  const k = Math.min(box[2] < bmp.width ? 720 / box[2] : 1, 720 / Math.max(box[2], box[3])), src = document.createElement('canvas');
  src.width = Math.round(box[2] * k); src.height = Math.round(box[3] * k); src.getContext('2d').drawImage(bmp, -box[0] * k, -box[1] * k, bmp.width * k, bmp.height * k); return { k, src };
}
const eyeBox = (r, k, [x, y]) => { const u = r.px / k, cx = r.mid[0] / k + x, cy = r.mid[1] / k + y; return [cx - u * 4.2, cy - u * 3.4, u * 8.4, u * 9.2]; };
function crop(bmp, b) { const c = document.createElement('canvas'), k = Math.min(1, 1600 / b[3]); c.width = Math.round(b[2] * k); c.height = Math.round(b[3] * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, -b[0] * k, -b[1] * k, bmp.width * k, bmp.height * k); return c; }

/* 把脸摆正、缩放到固定大小：两眼固定在 (160,220) 和 (240,220)，后面就能按位置取色 */
const CW = 400, CH = 640;
export async function readFace(file, patience = 12000) {
  let bmp = await bitmapOf(file);
  if (!bmp) return { ok: false, why: 'open' };
  let ai = null, hit = null, mask = null, quick = false, { k, src } = shrink(bmp);
  try {
    const A = await import('./faceai.js');
    // 准的那个还没下好就不干等，先用小模型捏一个；app.js 等它下好再重捏
    if (await Promise.race([A.load().then(() => false), new Promise((ok) => setTimeout(ok, patience, true))])) { quick = true; throw new Error('准的识别工具还在下载'); }
    const job = (async () => {
      let cut = null, r = await A.findFace(src), W = bmp.width, H = bmp.height;
      // 全身照、合影里脸太小，整张看不到就分块找
      if (!r) for (const part of [0.6, 0.38]) { const w = Math.min(W, H) * part, nx = Math.max(2, Math.ceil(W / w * 1.6)), ny = Math.max(2, Math.ceil(H / w * 1.6)); let best = 0; for (let a = 0; a < nx * ny; a++) { const box = [(W - w) * (a % nx) / (nx - 1), (H - w) * (a / nx | 0) / (ny - 1), w, w], t = shrink(bmp, box), q = await A.findFace(t.src); if (q && q.px / t.k > best) { best = q.px / t.k; cut = eyeBox(q, t.k, box); } } if (cut) break; }
      else if (r.px < 85) cut = eyeBox(r, k, [0, 0]);      // 脸偏小：凑近再量一次
      if (cut) { const t = shrink(bmp, cut), q = await A.findFace(t.src); if (q) { const old = bmp; bmp = crop(old, cut); old.close?.(); ({ k, src } = shrink(bmp)); r = await A.findFace(src) || null; } else if (!r) return null; }
      if (r) mask = await A.hairMask(src); return r;
    })();
    ai = await Promise.race([job, new Promise((_, no) => setTimeout(() => no(new Error('超时')), 20000))]);
    // 没找到就让小模型再看一眼，它也找不到才算没有
  } catch (e) { ai = null; mask = null; console.warn('改用小模型识别', e); }
  const wait = () => { bmp.close?.(); return readFace(file, 120000); };      // 小模型也不行，就等准的那个
  const f = ai ? null : await load().catch((e) => { if (quick) return null; throw e; }); if (!ai && !f) return wait();
  if (!ai) for (const inputSize of [416, 224, 608]) {
    hit = await f.detectSingleFace(src, new f.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.35 })).withFaceLandmarks();
    if (hit) break;
  }
  if (!ai && !hit) return quick ? wait() : { ok: false, why: 'face' };
  const P = ai ? ai.P.map(([x, y]) => ({ x, y })) : hit.landmarks.positions, mid = (a, b) => { const q = P.slice(a, b); return [q.reduce((s, p) => s + p.x, 0) / q.length, q.reduce((s, p) => s + p.y, 0) / q.length]; };
  const L = mid(36, 42), R = mid(42, 48), ang = Math.atan2(R[1] - L[1], R[0] - L[0]), z = 80 / Math.hypot(R[0] - L[0], R[1] - L[1]);
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.translate(200, 220); g.rotate(-ang); g.scale(z, z); g.translate(-(L[0] + R[0]) / 2, -(L[1] + R[1]) / 2);
  g.drawImage(src, 0, 0);
  // 再摆正一张更大的，给捏脸用：两眼距离 200 像素
  const fc = document.createElement('canvas'), FU = 200; fc.width = fc.height = 860;
  const fg = fc.getContext('2d', { willReadFrequently: true }); fg.imageSmoothingQuality = 'high'; fg.translate(430, 350); fg.rotate(-ang); fg.scale(z * FU / 80 * k, z * FU / 80 * k); fg.translate(-(L[0] + R[0]) / 2 / k, -(L[1] + R[1]) / 2 / k); fg.drawImage(bmp, 0, 0);
  const D = g.getImageData(0, 0, CW, CH).data;
  const at = (x, y) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= CW || y >= CH) return null; const i = (y * CW + x) * 4; return D[i + 3] < 200 ? null : [D[i], D[i + 1], D[i + 2]]; };
  const area = (x0, x1, y0, y1, st = 3) => { const o = []; for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) { const p = at(x, y); if (p) o.push(p); } return o; };
  const ca = Math.cos(-ang), sa = Math.sin(-ang), cx = (L[0] + R[0]) / 2, cy = (L[1] + R[1]) / 2;
  const Q = P.map((p) => { const x = (p.x - cx) * z, y = (p.y - cy) * z; return [200 + x * ca - y * sa, 220 + x * sa + y * ca]; });
  const chin = Q[8][1], brow = Math.min(Q[19][1], Q[24][1]), jl = Q[2][0], jr = Q[14][0];

  const photoOf = (glasses, browHidden) => ({ canvas: fc, cx: 430, cy: 350, unit: FU, ...(ai ? { f: ai.f68, eye: ai.eye, rings: ai.rings.map(([x, y, r]) => { const u = (x - cx) * z / 80, v = (y - cy) * z / 80; return [u * ca - v * sa, u * sa + v * ca, r * z / 80]; }) } : {}), q: Q.map(([x, y]) => [(x - 200) / 80, (y - 220) / 80]), glasses, browHidden });

  // 肤色：两颊 + 鼻梁
  const bright = (a) => { const b = [...a].sort((p, q) => q[0] + q[1] + q[2] - p[0] - p[1] - p[2]); return b.slice(b.length * 0.08 | 0, b.length * 0.6 | 0); };      // 笑纹和阴影会把肤色带暗，只看亮的一半
  const skin = medC(bright([...area(Q[31][0] - 34, Q[31][0] - 12, Q[30][1] - 8, Q[33][1] + 10), ...area(Q[35][0] + 12, Q[35][0] + 34, Q[30][1] - 8, Q[33][1] + 10), ...area(194, 206, Q[28][1], Q[29][1] + 6)])) || [225, 185, 160];
  const skinL = lab(skin), isSkin = (p, t = 24) => { const q = lab(p); return Math.hypot((q[0] - skinL[0]) * 0.6, q[1] - skinL[1], q[2] - skinL[2]) < t; };

  // 额头往上找发际线，线上面一截就是头发
  const lines = [], hp = [];
  for (let x = 150; x <= 250; x += 5) {
    let y = brow - 10, run = 0;
    for (; y > 20; y -= 2) { const p = at(x, y); if (!p) { y = 0; break; } if (!isSkin(p)) { if (++run >= 4) break; } else run = 0; }
    if (y <= 20) continue;
    const line = y + 8; lines.push([x, brow - line]);
    for (let d = 8; d < 34; d += 3) { const p = at(x, line - d); if (p) hp.push(p); }
  }
  const bald = lines.length < 7;
  let hair = medC(hp) || [40, 34, 34];
  // 白发、浅发和皮肤太像时会一路找到背景上去：不像头发的颜色就换成紧贴额头上方那一截
  const hh = hsl(hair), bgc = medC([...area(4, 60, 10, 90, 8), ...area(CW - 60, CW - 4, 10, 90, 8)]);
  if (bgc && hh[1] > 0.3 && hh[0] > 0.15 && hh[0] < 0.92 && dist(lab(hair), lab(bgc)) < 30) { const c = medC(area(160, 240, brow - 84, brow - 64)) || [150, 142, 134], m = (c[0] + c[1] + c[2]) / 3; hair = c.map((v) => m * 1.08 + (v - m) * 0.3); }
  const hairL = lab(hair);
  const isHair = (p) => dist(lab(p), hairL) < 21 && !isSkin(p, 12);
  const frac = (x0, x1, y0, y1) => { const a = area(x0, x1, y0, y1); return a.length > 12 ? a.filter(isHair).length / a.length : 0; };

  // 刘海
  const open = med(lines.map((l) => l[1]).concat(0)), left = med(lines.filter((l) => l[0] < 190).map((l) => l[1]).concat(0)), right = med(lines.filter((l) => l[0] > 210).map((l) => l[1]).concat(0));
  const fringe = bald ? 'none' : open < 24 ? 'full' : open < 42 || Math.abs(left - right) > 26 ? 'side' : 'none';

  if (mask) {
    const h = readHair(mask, { ang, z, ox: (L[0] + R[0]) / 2, oy: (L[1] + R[1]) / 2, k: mask.w / src.width }, at, { brow, chin, mouth: Q[48][1], jl, jr });
    bmp.close?.(); const glassed = readGlasses(at), cl = h.below.filter((p) => !isSkin(p, 14));
    const cloth = cl.length > 40 ? medC(cl) : null;
    return {
      ok: true, photo: photoOf(glassed !== 'none', h.open < 10 && !h.bald),
      look: { hair: h.style, fringe: h.fringe, glasses: glassed, skin: toySkin(skin), hairColor: toyHair(h.color || [70, 62, 60]), ...(cloth ? { cloth: toyCloth(cloth) } : {}) },
      debug: { canvas: c, ...h, below: 0, skin, cloth, eye: ai.eye, mood: ai.mood, yaw: ai.yaw, f68: ai.f68 },
    };
  }

  // 下面是小模型的老办法：靠颜色猜头发
  // 长短：看下巴两侧、肩膀两侧还有没有头发。背景和头发一个颜色时不敢乱猜
  const bg = [frac(0, 24, 40, 200), frac(CW - 24, CW, 40, 200)], clear = Math.max(...bg) < 0.5;
  const pair = (y0, y1, out, inn) => Math.max(frac(jl - out, jl + inn, y0, y1), frac(jr - inn, jr + out, y0, y1));
  const jaw = pair(Q[48][1] - 8, chin - 4, 40, -4), neck = pair(chin + 6, chin + 50, 46, 12), sho = pair(chin + 70, chin + 130, 60, 40);
  const wide = (frac(40, 88, 170, 300) + frac(312, 360, 170, 300)) / 2;      // 齐眼高度、离脸还很远的地方也是头发 = 蓬松
  const top = frac(175, 225, brow - 190, brow - 150), topSide = Math.max(frac(90, 130, brow - 190, brow - 150), frac(270, 310, brow - 190, brow - 150));
  let style = 'crop';      // 头发没过下巴、也没垂在两侧
  if (clear || jaw > 0.2) {
    if (jaw > 0.45 && sho > 0.34 && neck > 0.3) style = 'long';
    else if (clear && jaw > 0.45 && wide > 0.3) style = 'curly';
    else if (jaw > 0.6 || (jaw > 0.34 && neck > 0.22)) style = 'bob';
    else if (clear && top > 0.5 && topSide < 0.15) style = 'bun';
  }

  const glasses = readGlasses(at), glass = glasses !== 'none';

  // 衣服：下巴以下，去掉皮肤和头发
  const cl = area(90, 310, Math.min(CH - 60, chin + 95), CH, 5).filter((p) => !isSkin(p, 14) && !isHair(p));
  const all = area(90, 310, Math.min(CH - 60, chin + 95), CH, 5), cloth = cl.length > 40 ? medC(cl) : all.length > 60 ? medC(all) : null;
  bmp.close?.();
  return {
    ok: true, quick,
    photo: photoOf(glass, !bald && open < 12),
    look: { hair: style, fringe, glasses, skin: toySkin(skin), hairColor: toyHair(hair), ...(cloth ? { cloth: toyCloth(cloth) } : {}) },
    debug: { canvas: c, open, left, right, jaw, neck, sho, wide, top, topSide, bg, bald, score: hit.detection.score, skin, hair, cloth },
  };
}

/* 眼镜：镜框下沿会在脸颊上留一道横线，鼻梁中间也有一道；两处都有才算 */
export function readGlasses(at) {
  const Y = (x, y) => { const p = at(x, y); return p ? 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] : 0; };
  const edge = (x, y0, y1) => { let m = 0; for (let y = y0; y < y1; y++) m = Math.max(m, Math.abs(Y(x, y + 3) - Y(x, y))); return m; };
  const low = [], nose = [];
  for (let x = 138; x <= 182; x += 4) { low.push(edge(x, 238, 272)); low.push(edge(400 - x, 238, 272)); }
  for (let x = 193; x <= 207; x += 2) nose.push(edge(x, 198, 226));
  const base = []; for (let x = 140; x <= 180; x += 5) base.push(edge(x, 276, 292), edge(400 - x, 276, 292));
  const lo = med(low), no = med(nose), bs = med(base), glass = lo > 15 && no > 13 && ((lo > bs * 2 && no > bs * 1.6) || (lo + no * 2) / bs > 6);
  readGlasses.last = [lo, no, bs];
  if (!glass) return 'none';
  { const dark = []; for (let x = 138; x <= 182; x += 4) for (const q of [x, 400 - x]) { let m = 255; for (let y = 238; y < 272; y++) m = Math.min(m, Y(q, y)); dark.push(m); } return med(dark) < 78 ? 'black' : 'silver'; }
}

/* 从头发区域读发型。坐标和摆正的照片一样：两眼在 (160,220) (240,220)，80 像素 = 一个眼距 */
function readHair(mask, t, at, { brow, chin, mouth, jl, jr }) {
  const ca = Math.cos(t.ang), sa = Math.sin(t.ang), inside = (x, y) => { const u = (x - 200) / t.z, v = (y - 220) / t.z, X = (t.ox + u * ca - v * sa) * t.k, Y = (t.oy + u * sa + v * ca) * t.k; return X < 0 || Y < 0 || X >= mask.w || Y >= mask.h ? -1 : mask.a[(Y | 0) * mask.w + (X | 0)]; };
  const is = (x, y) => inside(x, y) > 0.5, run = (y, x0, x1) => { let n = 0; for (let x = x0; x < x1; x += 2) if (is(x, y)) n += 2; return n; };
  // 发际线：从眉毛往上，第一次连续碰到头发的地方
  const lines = []; for (let x = 140; x <= 260; x += 5) { let y = brow + 14, n = 0; for (; y > brow - 200; y -= 2) { const v = inside(x, y); if (v < 0) break; if (v > 0.5) { if (++n >= 4) break; } else n = 0; } if (n >= 4) lines.push([x, brow - (y + 8)]); }
  const pick = (a, b) => med(lines.filter((l) => l[0] >= a && l[0] <= b).map((l) => l[1]).concat(lines.length ? [] : [0])) ?? 0, open = pick(170, 230), left = pick(140, 172), right = pick(228, 260);
  let area = 0; for (let y = -120; y < 420; y += 6) for (let x = -80; x < 480; x += 6) if (is(x, y)) area += 36; area /= 6400; const bald = lines.length < 9 || area < 1.2;
  // 长度：脸两侧的头发从耳朵往下一直连到哪里
  const ends = [-1, 1].map((s) => { let last = 200, miss = 0; for (let y = 200; y < 620; y += 4) { const a = s < 0 ? [jl - 110, Math.min(jl + 18 + Math.max(0, y - chin) * 0.8, 190)] : [Math.max(jr - 18 - Math.max(0, y - chin) * 0.8, 210), jr + 110]; if (inside(s < 0 ? jl : jr, y) < 0) break; if (run(y, a[0] | 0, a[1] | 0) >= 10) { last = y; miss = 0; } else if (++miss > 5) break; } return (last - chin) / 80; }), len2 = Math.min(...ends);
  // 只有一边特别长，而且那一片认得不太确定，多半是黑衣服，按短的那边算
  let len = Math.max(...ends); if (len - len2 > 1.2) { const s = ends[0] > ends[1] ? -1 : 1, v = []; for (let y = chin + 20; y < Math.min(620, chin + len * 80); y += 6) for (let x = 4; x < 190; x += 6) { const c = inside(200 + s * x, y); if (c > 0.5) v.push(c); } if (v.length && v.reduce((a, b) => a + b, 0) / v.length < 0.9) len = len2; }
  const wide = run(220, -120, 520) / 80, side = (run(mouth, -80, jl | 0) + run(mouth, jr | 0, 480)) / 80;
  // 头顶有没有鼓出来的丸子
  const topAt = (x) => { for (let y = -300; y < brow; y += 3) if (is(x, y) && is(x, y + 6)) return y; return brow; }, tops = [200, 190, 210].map(topAt), bump = (Math.min(topAt(130), topAt(140)) + Math.min(topAt(260), topAt(270))) / 2 - Math.min(...tops), tall = (brow - Math.min(...tops)) / 80;
  // 卷不卷：看头发纹理的方向乱不乱
  const Y = (x, y) => { const p = at(x, y); return p ? 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] : 0; }, co = [];
  for (let y = 20; y < 400; y += 14) for (let x = 20; x < 380; x += 14) { if (!is(x, y) || !is(x + 12, y + 12) || !is(x + 12, y) || !is(x, y + 12)) continue; let a = 0, b = 0, c = 0; for (let j = 0; j < 12; j += 2) for (let i = 0; i < 12; i += 2) { const gx = Y(x + i + 2, y + j) - Y(x + i, y + j), gy = Y(x + i, y + j + 2) - Y(x + i, y + j); a += gx * gx; b += gy * gy; c += gx * gy; } if (a + b > 250) co.push(Math.hypot(a - b, 2 * c) / (a + b)); }
  const straight = co.length > 12 ? med(co) : null;
  const px = []; for (let y = -60; y < 300; y += 4) for (let x = -40; x < 440; x += 4) if (inside(x, y) > 0.6) { const p = at(x, y); if (p) px.push(p); }
  px.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); const cut = (a, b) => medC(px.slice(px.length * a | 0, px.length * b | 0)), mid = px.length > 40 ? cut(0.25, 0.75) : null, color = mid && (mid[0] + mid[1] + mid[2] > 200 ? cut(0.45, 0.9) : mid);      // 浅色头发的影子多，取亮一点的部分
  const below = []; for (let y = Math.min(580, chin + 95) | 0; y < 640; y += 5) for (let x = 90; x < 310; x += 5) if (!is(x, y)) { const p = at(x, y); if (p) below.push(p); }
  let style = len > 0.5 ? 'long' : len > 0.05 || (len > -0.35 && side > 0.9) ? 'bob' : len > -0.4 ? 'short' : 'crop'; if (straight != null && len > -0.4 && (straight < 0.42 || (wide > 1.3 && straight < 0.48))) style = 'curly'; else if (area < 0.35) style = 'bald'; else if (bump > 45 && len < 0.2 && area > 1.6) style = 'bun';
  const fringe = bald ? 'none' : open < 26 ? 'full' : open < 46 || Math.abs(left - right) > 24 ? 'side' : 'none';
  return { style, fringe, bald, open, left, right, area, len, len2, wide, side, bump, tall, straight, color, below };
}
