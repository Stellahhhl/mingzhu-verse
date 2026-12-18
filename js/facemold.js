/* 照着照片捏脸：量出脸型和五官，按手办的比例重新摆好，画成一张正面的脸，再由 doll.js 贴合到模型上。
   脸型、眼睛、眉毛、鼻子、嘴都按本人量到的形状，用同一种手办画风重画；唇色、眼珠颜色、胡子、痣也取自照片。
   不直接贴照片：真人的皱纹和光影贴到玩具上会吓人。
   全部在访客自己的设备上算，照片不上传、不保存。空白脸由 tools/avatar_face.py 生成。 */
import * as THREE from 'three';

export const BOX = { x0: -0.42, y1: 1.9, size: 0.84 };      // 这张脸在模型上占的范围
const S = 1024, AX = 509, EYE = 560, OPEN = 0.135;      // 画布大小；人脸中线；眼睛高度；一般人眼珠露出的高度
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

/* 量脸。q 是 68 个点，已经摆正，眼睛中点在原点、眼距为 1，y 向下 */
export function measure(q) {
  const d = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]), avg = (...a) => a.reduce((s, v) => s + v, 0) / a.length, y = (...a) => avg(...a.map((i) => q[i][1]));
  return {
    eyeW: avg(d(36, 39), d(42, 45)), eyeH: avg(d(37, 41), d(38, 40), d(43, 47), d(44, 46)), tilt: avg(q[39][1] - q[36][1], q[42][1] - q[45][1]), gap: d(39, 42),
    browY: -y(18, 19, 20, 23, 24, 25), browT: avg(q[21][1] - q[19][1], q[22][1] - q[24][1]), noseY: y(33), noseW: d(31, 35),
    mouthY: y(48, 54, 62, 66), mouthW: d(48, 54), lip: avg(d(51, 62), 0) + d(57, 66), chin: y(8), jaw4: d(4, 12), jaw6: d(6, 10), cheek: d(1, 15),
  };
}

/* 一般人的脸（68 点，左右对称）。离它越远，捏的时候越明显 */
const MEANQ = [[-1.154, 0.004], [-1.133, 0.304], [-1.087, 0.587], [-1.035, 0.843], [-0.933, 1.117], [-0.778, 1.34], [-0.591, 1.491], [-0.355, 1.652], [0, 1.745], [0.355, 1.652], [0.591, 1.491], [0.778, 1.34], [0.933, 1.117], [1.035, 0.843], [1.087, 0.587], [1.133, 0.304], [1.154, 0.004], [-0.91, -0.234], [-0.777, -0.32], [-0.595, -0.349], [-0.433, -0.33], [-0.283, -0.277], [0.283, -0.277], [0.433, -0.33], [0.595, -0.349], [0.777, -0.32], [0.91, -0.234], [0, 0.031], [0, 0.232], [0, 0.422], [0, 0.593], [-0.199, 0.672], [-0.11, 0.704], [0, 0.73], [0.11, 0.704], [0.199, 0.672], [-0.683, -0.006], [-0.582, -0.055], [-0.433, -0.057], [-0.304, 0.015], [-0.423, 0.053], [-0.575, 0.051], [0.304, 0.015], [0.433, -0.057], [0.582, -0.055], [0.683, -0.006], [0.575, 0.051], [0.423, 0.053], [-0.424, 0.975], [-0.275, 0.93], [-0.091, 0.9], [0.0, 0.918], [0.091, 0.9], [0.275, 0.93], [0.424, 0.975], [0.264, 1.09], [0.131, 1.135], [0.0, 1.15], [-0.131, 1.135], [-0.264, 1.09], [-0.392, 0.975], [-0.129, 0.985], [0.0, 0.992], [0.129, 0.985], [0.392, 0.975], [0.123, 1.012], [0.0, 1.018], [-0.123, 1.012]], MEAN = measure(MEANQ), MEANB = [17, 18, 19, 20, 21].reduce((a, i) => a + MEANQ[i][1] / 5, 0);

/* 同样的 68 个位置，换成 MediaPipe 量出来的平均脸。两种模型点的位置略有不同，各用各的 */
const MEANA = [[-1.145, -0.144], [-1.168, 0.355], [-1.157, 0.6], [-1.049, 1.127], [-0.94, 1.33], [-0.813, 1.468], [-0.519, 1.674], [-0.21, 1.796], [0.0, 1.813], [0.21, 1.796], [0.519, 1.674], [0.813, 1.468], [0.94, 1.33], [1.049, 1.127], [1.157, 0.6], [1.168, 0.355], [1.145, -0.144], [-0.893, -0.217], [-0.791, -0.302], [-0.646, -0.35], [-0.456, -0.349], [-0.221, -0.302], [0.221, -0.302], [0.456, -0.349], [0.646, -0.35], [0.791, -0.302], [0.893, -0.217], [0.0, -0.098], [0.0, 0.128], [0.0, 0.324], [0.0, 0.452], [-0.345, 0.53], [-0.131, 0.67], [0.0, 0.681], [0.131, 0.67], [0.345, 0.53], [-0.71, -0.01], [-0.604, -0.074], [-0.452, -0.082], [-0.29, 0.01], [-0.432, 0.022], [-0.583, 0.022], [0.29, 0.01], [0.452, -0.082], [0.604, -0.074], [0.71, -0.01], [0.583, 0.022], [0.432, 0.022], [-0.466, 0.998], [-0.268, 0.886], [-0.137, 0.862], [0.0, 0.879], [0.137, 0.862], [0.268, 0.886], [0.466, 0.998], [0.253, 1.173], [0.135, 1.208], [0.0, 1.221], [-0.135, 1.208], [-0.253, 1.173], [-0.423, 0.997], [-0.116, 0.963], [0.0, 0.967], [0.116, 0.963], [0.423, 0.997], [0.115, 1.083], [0.0, 1.089], [-0.115, 1.083]];
const base = (q) => ({ q, m: measure(q), b: [17, 18, 19, 20, 21].reduce((a, i) => a + q[i][1] / 5, 0) }), OLD = base(MEANQ), NEW = base(MEANA), IRIS = 0.57;      // IRIS：一般人眼睛睁开的高度是虹膜的几分之几

/* 薄板样条：给几十个对应点，算出整张脸怎么平滑地变形 */
function tps(from, to) {
  const n = from.length, N = n + 3, A = Array.from({ length: N }, () => new Float64Array(N + 2)), R = (r2) => (r2 < 1e-9 ? 0 : r2 * Math.log(r2));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) A[i][j] = R((from[i][0] - from[j][0]) ** 2 + (from[i][1] - from[j][1]) ** 2) + (i === j ? 0.0006 : 0);
    A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = from[i][0]; A[i][n + 2] = A[n + 2][i] = from[i][1]; A[i][N] = to[i][0]; A[i][N + 1] = to[i][1];
  }
  for (let c = 0; c < N; c++) {
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]];
    const v = A[c][c] || 1e-12; for (let r = 0; r < N; r++) if (r !== c) { const f = A[r][c] / v; if (f) for (let k = c; k < N + 2; k++) A[r][k] -= f * A[c][k]; }
  }
  const w = A.map((r, i) => [r[N] / r[i], r[N + 1] / r[i]]);
  return (x, y) => { let a = w[n][0] + w[n + 1][0] * x + w[n + 2][0] * y, b = w[n][1] + w[n + 1][1] * x + w[n + 2][1] * y; for (let i = 0; i < n; i++) { const k = R((x - from[i][0]) ** 2 + (y - from[i][1]) ** 2); a += w[i][0] * k; b += w[i][1] * k; } return [a, b]; };
}

/* 凑近看照片：眉毛粗细浓淡、唇色、眼珠颜色、睫毛、胡子、痣 */
function inspect(ph) {
  const { q, canvas } = ph, W = canvas.width, D = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, canvas.height).data;
  const px = (u, v) => { const x = Math.round(ph.cx + u * ph.unit), y = Math.round(ph.cy + v * ph.unit); if (x < 0 || y < 0 || x >= W || y >= canvas.height) return null; const i = (y * W + x) * 4; return D[i + 3] < 200 ? null : [D[i], D[i + 1], D[i + 2]]; };
  const Y = (p) => (p ? 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2] : 255), med = (a) => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1] ?? 0; }, medC = (a) => [0, 1, 2].map((c) => med(a.map((p) => p[c])));
  const area = (u, v, r, st = 0.02) => { const o = []; for (let y = -r; y <= r; y += st) for (let x = -r; x <= r; x += st) if (x * x + y * y <= r * r) { const p = px(u + x, v + y); if (p) o.push(p); } return o; };
  const cheek = medC([...area((q[2][0] + q[31][0]) / 2, q[30][1], 0.12), ...area((q[14][0] + q[35][0]) / 2, q[30][1], 0.12)]), sy = Y(cheek), o = { cheek };
  const th = [], dk = []; for (const l of [[17, 18, 19, 20, 21], [26, 25, 24, 23, 22]]) for (let t = 0.8; t < 3.6; t += 0.25) { const a = l[t | 0], b = l[Math.min(4, (t | 0) + 1)], f = t % 1, u = q[a][0] * (1 - f) + q[b][0] * f, v = q[a][1] * (1 - f) + q[b][1] * f, col = []; for (let d = -0.1; d <= 0.16; d += 0.007) col.push(Y(px(u, v + d))); const lo = Math.min(...col), hi = med(area(u, v - 0.17, 0.03).map(Y)) || sy, cut = hi - (hi - lo) * 0.45; if (hi - lo < 18) continue; th.push(col.filter((c) => c < cut).length * 0.007); dk.push(1 - lo / hi); }
  o.browT = th.length > 6 ? med(th) : null; o.browD = dk.length > 6 ? med(dk) : 0.55;
  const lip = [...area(q[57][0], (q[57][1] + q[66][1]) / 2, 0.05, 0.012), ...area((q[58][0] + q[67][0]) / 2, (q[58][1] + q[67][1]) / 2, 0.035, 0.012), ...area((q[56][0] + q[65][0]) / 2, (q[56][1] + q[65][1]) / 2, 0.035, 0.012)]; o.lip = lip.length ? medC(lip).map((v, c) => clamp((v + 4) / (cheek[c] + 4), 0.35, 1.15)) : [0.92, 0.7, 0.72];
  const ir = []; for (const l of [[36, 37, 38, 39, 40, 41], [42, 43, 44, 45, 46, 47]]) { const c = l.reduce((a, i) => [a[0] + q[i][0] / 6, a[1] + q[i][1] / 6], [0, 0]); ir.push(...area(c[0], c[1], 0.07, 0.01).filter((p) => Y(p) > 26 && Y(p) < sy * 0.62)); } o.iris = ir.length > 30 ? medC(ir) : null;
  // 有虹膜位置就只取虹膜那一圈的下半截，避开瞳孔、反光和眼皮影子
  if (ph.rings) { const rg = []; for (const [u, v, r] of ph.rings) for (let a = 0; a < 40; a++) for (const k of [0.55, 0.65, 0.75]) { const t = a / 40 * 6.283, dy = Math.sin(t); if (dy < -0.25 || dy > 0.8) continue; const p = px(u + Math.cos(t) * r * k, v + dy * r * k); if (p && Math.max(...p) < 225) rg.push(p); } if (rg.length > 40) { const c = medC(rg); o.iris = c; o.light = c[2] >= c[0] * 0.94 ? (Y(c) > sy * 0.36 ? 'blue' : null) : c[1] > c[0] * 0.92 && Y(c) > sy * 0.42 ? 'green' : null; } }
  // 眼睛睁多大：68 个点对单眼皮、小眼睛不敏感，直接数眼珠露出来的高度
  const op = []; for (const l of [[36, 37, 38, 39, 40, 41], [42, 43, 44, 45, 46, 47]]) { const c = l.reduce((a, i) => [a[0] + q[i][0] / 6, a[1] + q[i][1] / 6], [0, 0]); for (let d = -0.07; d <= 0.07; d += 0.014) { const dark = (v) => Y(px(c[0] + d, v)) < sy * 0.6; let a = c[1], b = c[1]; if (!dark(a)) continue; while (dark(a) && c[1] - a < 0.16) a -= 0.006; while (dark(b) && b - c[1] < 0.14) b += 0.006; op.push(b - a); } } o.open = op.length > 6 ? med(op) : null;
  // 双眼皮：睫毛上面、眉毛下面有没有一道细细的暗线
  const cr = []; for (const [a, b] of [[37, 38], [43, 44]]) for (let t = -0.3; t <= 1.3; t += 0.2) { const u = q[a][0] + (q[b][0] - q[a][0]) * t, v = q[a][1] + (q[b][1] - q[a][1]) * t, pr = []; for (let d = 0.02; d < 0.17; d += 0.005) pr.push((Y(px(u - 0.01, v - d)) + Y(px(u, v - d)) + Y(px(u + 0.01, v - d))) / 3 / sy); let best = 0, hi = 0; for (let i = 0; i < pr.length; i++) { hi = Math.max(hi, pr[i]); const after = Math.max(...pr.slice(i)); if (i > 2) best = Math.max(best, Math.min(hi, after) - pr[i]); } cr.push(best); } o.creaseRaw = med(cr); o.crease = smooth(0.05, 0.2, o.creaseRaw);
  const lash = []; for (const i of [37, 38, 43, 44]) { let n = 0; for (let d = -0.09; d < 0.03; d += 0.006) if (Y(px(q[i][0], q[i][1] + d)) < sy * 0.48) n++; lash.push(n * 0.006); } o.lash = med(lash);
  const be = [...area((q[51][0] + q[33][0]) / 2, (q[51][1] + q[33][1]) / 2, 0.05), ...area(q[8][0], (q[57][1] + q[8][1]) / 2, 0.09), ...area((q[6][0] + q[58][0]) / 2, (q[6][1] + q[58][1]) / 2, 0.07), ...area((q[10][0] + q[56][0]) / 2, (q[10][1] + q[56][1]) / 2, 0.07)].map(Y);
  const bz = [(q[51][1] + q[33][1]) / 2, (q[57][1] + q[8][1]) / 2].map((v, i) => med(area(i ? q[8][0] : q[33][0], v, 0.05).map(Y)) / sy); o.beard = clamp((0.8 - med(be) / sy) * 2.2, 0, 1) * (Math.max(...bz) < 0.85 ? 1 : 0.3);
  // 白胡子不比脸黑，改看下巴和脸颊的纹理差多少
  if (ph.eye) { const rough = (u, v, r) => { const l = area(u, v, r, 0.02).map(Y); let d = 0, n = 0; for (let y = -r; y < r; y += 0.02) for (let x = -r; x < r; x += 0.02) { d += Math.abs(Y(px(u + x, v + y)) - Y(px(u + x + 0.02, v + y))); n++; } return l.length ? d / n / sy : 0; }, cv = (q[57][1] + q[8][1]) / 2; o.rough = med([rough(q[8][0], cv + 0.05, 0.12), rough((q[6][0] + q[58][0]) / 2, (q[6][1] + q[58][1]) / 2, 0.1), rough((q[10][0] + q[56][0]) / 2, (q[10][1] + q[56][1]) / 2, 0.1)]) - med([rough((q[2][0] + q[31][0]) / 2, q[30][1], 0.1), rough((q[14][0] + q[35][0]) / 2, q[30][1], 0.1)]); o.beard = Math.max(o.beard * smooth(0, 0.03, o.rough), smooth(0.05, 0.12, o.rough)); /* 只是黑、没有胡茬纹理的，多半是影子或带子 */ }
  // 痣：脸上又小又黑、四周干净的点，最多三颗
  const spots = [], zone = (u, v) => Math.abs(u) < 0.95 && v > 0.24 && v < q[8][1] - 0.12 && !(Math.abs(u - q[30][0]) < 0.32 && v > 0.2 && v < q[33][1] + 0.12) && !(Math.abs(u) < 0.62 && Math.abs(v - q[62][1]) < 0.24) && u > q[v > q[4][1] ? 5 : 3][0] + 0.14 && u < q[v > q[4][1] ? 11 : 13][0] - 0.14;
  for (let v = 0.24; v < 1.8; v += 0.02) for (let u = -0.95; u < 0.95; u += 0.02) { if (!zone(u, v)) continue; const c = Y(px(u, v)); if (c > sy * 0.66) continue; let ok = 0, sum = 0; for (let a = 0; a < 12; a++) { const r = Y(px(u + Math.cos(a / 12 * 6.283) * 0.065, v + Math.sin(a / 12 * 6.283) * 0.065)); sum += r / 12; if (r > c * 1.28) ok++; } if (ok === 12 && sum > sy * 0.72) spots.push({ u, v, k: sum / Math.max(c, 1) }); }
  spots.sort((a, b) => b.k - a.k); o.moles = []; if (ph.eye) spots.splice(0, spots.length, ...spots.filter((p) => p.k > 2 && p.v < q[8][1] - 0.35)); for (const p of spots) if (o.moles.every((m) => Math.hypot(m.u - p.u, m.v - p.v) > 0.12)) o.moles.push(p); if (o.moles.length > 3) o.moles = o.beard > 0.2 ? [] : o.moles.slice(0, 3);
  return o;
}

/* 五官在手办脸上的位置。特点略微夸张：脸缩得这么小，夸张一点才认得出来 */
function layout(q, m, see = {}, eye = null) {
  const A = eye ? NEW : OLD, MEAN = A.m, MEANQ = A.q, MEANB = A.b, up = eye ? 1.3 : 1, r = (k, g, a, b) => clamp((m[k] / MEAN[k]) ** (g * up), a, b), o = {};      // 新模型量得准，特点可以多放大一点
  o.eyeW = 80 * r('eyeW', 1.6, 0.84, 1.16); const eh = r('eyeH', 1.5, 0.58, 1.3); o.eyeH = 43 * (eye ? clamp((eye.open / IRIS) ** 1.25 * clamp((see.open || OPEN) / OPEN, 0.4, 1.2) ** 0.55, 0.52, 1.36) : see.open ? clamp(eh ** 0.5 * (see.open / OPEN) ** 0.6, 0.6, 1.3) : eh);
  o.eyeX = 162 * r('gap', 1.2, 0.9, 1.1); o.tilt = clamp(11 + (m.tilt - MEAN.tilt) * 420, -8, 32);
  o.mouthY = EYE + 168 * r('mouthY', 1.2, 0.92, 1.1); o.noseY = EYE + 106 * r('noseY', 1.3, 0.84, 1.14); o.noseW = 27 * r('noseW', 1.8, 0.72, 1.5);
  o.chin = r('chin', 1.6, 0.86, 1.16); o.jaw = r('jaw4', 1.9, 0.8, 1.16); o.point = r('jaw6', 1.8, 0.74, 1.24); o.cheek = r('cheek', 1.5, 0.88, 1.1);
  const P = []; for (const s of [-1, 1]) {
    const e = s < 0 ? [36, 37, 38, 39, 40, 41] : [45, 44, 43, 42, 47, 46], b = s < 0 ? [17, 18, 19, 20, 21] : [26, 25, 24, 23, 22], cx = AX + s * o.eyeX;
    const ec = [(q[e[0]][0] + q[e[3]][0]) / 2, (q[e[0]][1] + q[e[3]][1]) / 2], kx = 2 * o.eyeW / m.eyeW, ky = 2 * o.eyeH / m.eyeH;
    e.forEach((i, n) => { const dx = (q[i][0] - ec[0]) * kx; P[i] = [cx + dx, EYE + (n === 0 ? -o.tilt : n === 3 ? o.tilt : (q[i][1] - ec[1]) * ky - dx * s * o.tilt / o.eyeW)]; });
    const bc = b.reduce((v, i) => [v[0] + q[i][0] / 5, v[1] + q[i][1] / 5], [0, 0]), by = EYE - 140 * r('browY', 1, 0.8, 1.2) - Math.max(0, o.eyeH - 43) * 0.5;
    b.forEach((i, n) => { P[i] = [cx + s * 4 + (q[i][0] - bc[0]) * 190, by + (q[i][1] - bc[1] - (MEANQ[i][1] - MEANB)) * 330 + (MEANQ[i][1] - MEANB) * 230]; });
  }
  const mx = (q[48][0] + q[54][0]) / 2, w = (eye ? 75 : 70) * r('mouthW', 1.5, 0.74, 1.32) / (m.mouthW / 2); o.mouthH = 190;
  for (let i = 48; i < 68; i++) P[i] = [AX + (q[i][0] - mx) * w, o.mouthY + (q[i][1] - (q[62][1] + q[66][1]) / 2) * o.mouthH - (i === 48 || i === 54 || i === 60 || i === 64 ? 5 : 0)];
  o.P = P; return o;
}

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, srgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
let blankP = null;
const blank = () => blankP ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); ok({ art: g.getImageData(0, 0, 256, 256).data, img: i }); }; i.onerror = () => { blankP = null; no(new Error('face.png')); }; i.src = new URL('../assets/avatar/face.png?v=36', import.meta.url).href; });

/* 眼睛：眼白、虹膜、上睫毛线、双眼皮，按本人的六个眼角点画 */
function drawEye(g, o, s, iris, hair) {
  const P = o.P, e = s < 0 ? [36, 37, 38, 39, 40, 41] : [45, 44, 43, 42, 47, 46], [A, B, C, D, E, F] = e.map((i) => P[i]), cx = (A[0] + D[0]) / 2, cy = (B[1] + C[1] + E[1] + F[1]) / 4;
  const up = () => { g.moveTo(...A); g.bezierCurveTo(mix(A[0], B[0], 0.5), B[1] - 5, mix(B[0], C[0], 0.5), Math.min(B[1], C[1]) - 9, C[0], C[1] - 1); g.quadraticCurveTo(mix(C[0], D[0], 0.6), C[1] + 4, ...D); };
  const open = () => { g.beginPath(); up(); g.quadraticCurveTo(mix(D[0], E[0], 0.4), E[1] + 3, E[0], E[1] + 2); g.quadraticCurveTo(mix(E[0], F[0], 0.5), Math.max(E[1], F[1]) + 7, F[0], F[1] + 1); g.quadraticCurveTo(mix(F[0], A[0], 0.55), F[1] - 3, ...A); g.closePath(); };
  const soft = (c, b) => { g.shadowColor = c; g.shadowBlur = b; };
  g.save(); g.lineCap = g.lineJoin = 'round';
  open(); soft('rgba(70,35,25,.35)', 26); g.fillStyle = '#f6f1ee'; g.fill(); soft('transparent', 0);
  g.save(); open(); g.clip();
  const r = clamp(o.eyeH * 1.16, 40, 60), iy = cy - 1, G = g.createRadialGradient(cx, iy + r * 0.42, r * 0.1, cx, iy, r);
  const sh = (k) => `rgb(${iris.map((v) => Math.round(clamp(v * k, 0, 255))).join()})`;
  G.addColorStop(0, sh(1.65)); G.addColorStop(0.5, sh(1.1)); G.addColorStop(0.86, sh(0.6)); G.addColorStop(1, sh(0.32)); g.fillStyle = G; g.beginPath(); g.arc(cx, iy, r, 0, 7); g.fill();
  const pu = g.createRadialGradient(cx, iy, 0, cx, iy, r * 0.52); pu.addColorStop(0, '#0c0605'); pu.addColorStop(0.72, '#120908'); pu.addColorStop(1, 'rgba(18,9,8,0)'); g.fillStyle = pu; g.beginPath(); g.arc(cx, iy, r * 0.52, 0, 7); g.fill();
  const top = g.createLinearGradient(0, Math.min(B[1], C[1]) - 8, 0, cy + 4); top.addColorStop(0, 'rgba(38,20,18,.6)'); top.addColorStop(1, 'rgba(38,20,18,0)'); g.fillStyle = top; g.fillRect(A[0] - 200, B[1] - 60, 600, 200);      // 眼皮压下来的影子
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(cx + r * 0.2, iy - r * 0.42, r * 0.2, r * 0.14, 0.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,235,225,.35)'; g.beginPath(); g.ellipse(cx - r * 0.25, iy + r * 0.5, r * 0.2, r * 0.1, -0.4, 0, 7); g.fill();
  g.restore();
  // 上睫毛线：中间粗，眼尾收尖往外挑
  const lash = `rgb(${hair.map((v) => Math.round(clamp(v * 0.45 + 12, 18, 80))).join()})`, t = o.lash, W = [A[0] + s * 24, A[1] - 12];
  g.fillStyle = lash; soft('rgba(40,20,15,.45)', 7); g.beginPath(); g.moveTo(...W); g.bezierCurveTo(mix(A[0], B[0], 0.4), B[1] - 8 - t, mix(B[0], C[0], 0.5), Math.min(B[1], C[1]) - 10 - t, C[0], C[1] - 3 - t * 0.8); g.quadraticCurveTo(mix(C[0], D[0], 0.6), C[1] + 2 - t * 0.2, D[0] - s * 2, D[1]);
  g.quadraticCurveTo(mix(C[0], D[0], 0.6), C[1] + 7, C[0], C[1] + 3); g.bezierCurveTo(mix(B[0], C[0], 0.5), Math.min(B[1], C[1]) - 5, mix(A[0], B[0], 0.6), B[1] - 1, A[0] + s * 2, A[1] + 3); g.closePath(); g.fill();
  soft('transparent', 0); g.strokeStyle = 'rgba(92,48,38,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(mix(A[0], F[0], 0.2), mix(A[1], F[1], 0.4)); g.quadraticCurveTo(F[0], F[1] + 6, (E[0] + F[0]) / 2, Math.max(E[1], F[1]) + 5); g.stroke();
  if (o.fold) { const k = o.fold; g.strokeStyle = `rgba(120,66,50,${0.6 * Math.min(1, k * 1.4)})`; g.lineWidth = 3.5; soft('rgba(120,66,50,.5)', 8); const h = t + 15; g.beginPath(); g.moveTo(A[0] + s * 8, A[1] - h * 0.8 - 6); g.bezierCurveTo(mix(A[0], B[0], 0.6), B[1] - h - 8, mix(B[0], C[0], 0.5), Math.min(B[1], C[1]) - h - 10, C[0], C[1] - h); g.quadraticCurveTo(mix(C[0], D[0], 0.5), C[1] - h * 0.6, D[0] - s * 2, D[1] - h * 0.9); g.stroke(); }
  g.restore();
}

/* 眉毛：一根一根画，走向、粗细、浓淡都是本人的 */
function drawBrow(g, o, s, hair) {
  const l = (s < 0 ? [17, 18, 19, 20, 21] : [26, 25, 24, 23, 22]).map((i) => o.P[i]), c = hair.map((v) => Math.round(clamp(v * 0.7 + 18, 26, 150))), T = o.browT, D = o.browD;
  const cr = (t) => { const u = t * 4, i = Math.min(3, u | 0), f = u - i, p = (k) => l[clamp(k, 0, 4)], h = (a, b, d, e) => 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f ** 3); return [0, 1].map((k) => h(p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k])); };
  const wide = (t) => T * (t < 0.4 ? 0.22 + t * 1.95 : 1) * (t > 0.9 ? 1 - (t - 0.9) * 2.5 : 1);
  g.save(); g.lineCap = g.lineJoin = 'round'; g.fillStyle = `rgba(${c.join()},${0.5 * D + 0.18})`; g.shadowColor = `rgba(${c.join()},.5)`; g.shadowBlur = 9; g.beginPath();
  for (let i = 0; i <= 24; i++) { const p = cr(i / 24); g[i ? 'lineTo' : 'moveTo'](p[0], p[1] - wide(i / 24) * 0.42); } for (let i = 24; i >= 0; i--) { const p = cr(i / 24); g.lineTo(p[0], p[1] + wide(i / 24) * 0.42); } g.closePath(); g.fill(); g.shadowColor = 'transparent';
  for (let i = 0; i < 190; i++) { const t = (i * 0.618) % 1, v = ((i * 0.377) % 1) * 2 - 1, p = cr(t), q = cr(Math.max(0, t - 0.1)), w = wide(t); g.strokeStyle = `rgba(${c.map((x) => x * 0.8 | 0).join()},${(0.14 + ((i * 0.23) % 1) * 0.3) * (0.5 + D)})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(p[0], p[1] + v * w * 0.46 + 3); g.lineTo(q[0], q[1] + v * w * 0.3 - 2); g.stroke(); }
  g.restore();
}
const rgba = (c, a) => `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join()},${a})`;
function drawNose(g, o, sk) {
  const y = o.noseY, w = o.noseW, dark = [sk[0] * 0.66, sk[1] * 0.5, sk[2] * 0.46]; g.save(); g.lineCap = 'round';
  const blob = (x, yy, rx, ry, c, a) => { g.save(); g.translate(x, yy); g.scale(rx, ry); const G = g.createRadialGradient(0, 0, 0, 0, 0, 1); G.addColorStop(0, rgba(c, a)); G.addColorStop(0.55, rgba(c, a * 0.45)); G.addColorStop(1, rgba(c, 0)); g.fillStyle = G; g.fillRect(-1, -1, 2, 2); g.restore(); };
  blob(AX, y + 16, w * 1.75, 22, dark, 0.34); blob(AX, y - 14, w * 1.2, 24, sk.map((v) => v * 1.12 + 14), 0.5); blob(AX, y - 80, 15, 60, sk.map((v) => v * 1.08 + 10), 0.32);
  for (const s of [-1, 1]) { blob(AX + s * w * 1.12, y + 1, 13, 18, dark, 0.2); blob(AX + s * w * 0.55, y + 12, w * 0.4 + 3, 7, dark.map((v) => v * 0.72), 0.75); }
  g.restore();
}
function drawMouth(g, o, sk) {
  const P = o.P, lip = sk.map((v, c) => v * mix([0.95, 0.68, 0.68][c], o.lip[c], 0.65)), d = (k) => lip.map((v, c) => v * k * [1, 0.86, 0.86][c]), go = (l) => { for (let i = 1; i < l.length - 1; i++) { const a = P[l[i]], b = P[l[i + 1]]; i === l.length - 2 ? g.quadraticCurveTo(...a, ...b) : g.quadraticCurveTo(...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } };
  const gap = P[66][1] - P[62][1], open = gap > 12; g.save(); g.lineCap = g.lineJoin = 'round'; g.shadowColor = rgba(d(0.95), 0.6); g.shadowBlur = 8;
  g.beginPath(); g.moveTo(...P[48]); go([48, 49, 50, 51, 52, 53, 54]); go([54, 64, 63, 62, 61, 60, 48]); g.closePath(); g.fillStyle = rgba(d(0.9), 0.85); g.fill();
  const G = g.createLinearGradient(0, P[66][1], 0, P[57][1] + 4); G.addColorStop(0, rgba(d(0.96), 0.95)); G.addColorStop(0.45, rgba(lip.map((v) => v * 1.12 + 8), 0.95)); G.addColorStop(1, rgba(d(1), 0.75));
  g.beginPath(); g.moveTo(...P[48]); go([48, 59, 58, 57, 56, 55, 54]); go([54, 64, 65, 66, 67, 60, 48]); g.closePath(); g.fillStyle = G; g.fill(); g.shadowColor = 'transparent';
  const inner = () => { g.beginPath(); g.moveTo(...P[48]); go([48, 61, 62, 63, 54]); go([54, 65, 66, 67, 48]); g.closePath(); };
  if (open) { inner(); g.fillStyle = '#7a3030'; g.fill(); g.save(); inner(); g.clip(); g.fillStyle = '#fbf6f1'; const h = Math.max(10, gap * 0.74), x0 = P[48][0], x1 = P[54][0], cv = (P[48][1] + P[54][1]) / 2 - P[62][1]; g.beginPath(); g.moveTo(x0, P[48][1] - 30); g.lineTo(x1, P[54][1] - 30); g.lineTo(x1, P[54][1] + h * 0.3); g.quadraticCurveTo(AX, P[62][1] + h * 1.5 - cv * 0.3, x0, P[48][1] + h * 0.3); g.fill(); g.restore(); }
  g.strokeStyle = rgba(sk.map((v, c) => v * [0.5, 0.26, 0.26][c]), open ? 0.55 : 0.8); g.lineWidth = open ? 3 : 4.2; g.beginPath(); g.moveTo(P[48][0] - 3, P[48][1] - 2);
  if (open) { go([48, 61, 62, 63, 54]); } else g.bezierCurveTo(mix(P[48][0], P[51][0], 0.4), mix(P[48][1], P[66][1], 0.95), mix(P[54][0], P[51][0], 0.4), mix(P[54][1], P[66][1], 0.95), P[54][0] + 3, P[54][1] - 2); g.stroke();
  g.restore();
}

/* 主入口。photo：face.js 给的摆正照片和 68 个点，没有照片就用一般人的脸；look：当前的肤色、发色。返回贴图和脸型 */
const cache = new WeakMap(), NOBODY = { q: null };
export async function moldFace(photo, look) {
  const { art } = await blank(), ph = photo || NOBODY, q = ph.q || MEANQ, f = ph.f || q;
  let o = cache.get(ph);
  if (!o) {
    const m = measure(f), see = photo ? inspect(photo) : {}; o = layout(f, m, see, ph.eye); o.m = m; o.see = see;
    o.lip = see.lip || [0.95, 0.68, 0.68]; o.beard = see.beard > 0.35 ? see.beard : 0; o.browD = clamp(see.browD ?? 0.6, 0.42, 0.9);
    o.browT = ph.glasses || ph.browHidden || !see.browT ? 22 : clamp(see.browT * 270, 14, 38); o.lash = see.lash == null ? 10 : clamp(5 + see.lash * 190, 6, 15); o.fold = ph.eye ? clamp(see.crease * 1.1, 0, 1) : clamp((o.eyeH - 24) / 16, 0.15, 1);
    const base = [96, 54, 40], c = see.iris; o.iris = c ? base.map((v, i) => { const l = 70 / Math.max(40, (c[0] + c[1] + c[2]) / 3); return clamp(mix(v, c[i] * l * 1.0, 0.6), 22, 190); }) : base; if (see.light) o.iris = see.light === 'blue' ? [62, 98, 138] : [86, 104, 70];
    o.moles = []; if (see.moles?.length) { const idx = [36, 39, 42, 45, 48, 54, 17, 26, 51, 57], f = tps([...idx.map((i) => q[i]), q[4], q[12], q[8], q[2], q[14]], [...idx.map((i) => o.P[i]), [AX - 250, 705], [AX + 250, 705], [AX, 826], [AX - 305, 590], [AX + 305, 590]]); o.moles = see.moles.map((p) => f(p.u, p.v)); }
    cache.set(ph, o);
  }
  const hairC = new THREE.Color(look.hairColor), hair = [hairC.r, hairC.g, hairC.b].map(srgb), skin = new THREE.Color(look.skin).multiplyScalar(0.8), sk = [skin.r, skin.g, skin.b], BS = [214, 156, 130].map(lin), N = 256;
  const small = document.createElement('canvas'); small.width = small.height = N; const sg = small.getContext('2d'), im = sg.createImageData(N, N);
  for (let i = 0; i < N * N * 4; i++) im.data[i] = i % 4 === 3 ? 255 : srgb(clamp(sk[i % 4] * clamp(lin(art[i]) / BS[i % 4], 0, 1.25) ** 0.85, 0, 1));
  sg.putImageData(im, 0, 0);
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, S, S);
  const tone = [...sg.getImageData(N / 2 - 4, 190, 1, 1).data].slice(0, 3);
  if (o.beard > 0.6) {      // 大胡子：一整片，颜色跟头发走
    const c = hair.map((v) => v * 0.92 + 8), y0 = 655, ym = o.mouthY, path = () => { g.beginPath(); g.moveTo(AX - 300, y0); g.bezierCurveTo(AX - 290, 800, AX - 170, 930, AX, 930); g.bezierCurveTo(AX + 170, 930, AX + 290, 800, AX + 300, y0); g.bezierCurveTo(AX + 235, y0 + 70, AX + 190, ym - 12, AX + 125, ym - 22); g.quadraticCurveTo(AX + 60, o.noseY + 22, AX, o.noseY + 34); g.quadraticCurveTo(AX - 60, o.noseY + 22, AX - 125, ym - 22); g.bezierCurveTo(AX - 190, ym - 12, AX - 235, y0 + 70, AX - 300, y0); g.closePath(); };
    g.save(); g.shadowColor = rgba(c, 0.9); g.shadowBlur = 16; g.fillStyle = rgba(c, 0.94); path(); g.fill(); g.shadowColor = 'transparent'; path(); g.clip(); g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 900; i++) { const u = ((i * 0.618) % 1) * 2 - 1, x = AX + u * 300, y = mix(o.noseY + 24, 930, (i * 0.377) % 1), k = i % 3 ? 0.78 : 1.22; g.strokeStyle = rgba(c.map((v) => v * k), 0.4); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + u * 6, y + 14, x - u * 8, y + 30); g.stroke(); } g.restore();
  } else if (o.beard > 0.08) { g.save(); const c = hair.map((v) => v * 0.6 + 20); g.strokeStyle = rgba(c, 0.16 + o.beard * 0.3); g.lineWidth = 2; for (let i = 0; i < 2600; i++) { const a = ((i * 0.618) % 1) * 3.3 - 0.08, r = 0.62 + ((i * 0.3771) % 1) * 0.42, x = AX + Math.cos(a) * r * 235, y = 690 + Math.sin(a) * r * 150; if (Math.abs(x - AX) < 88 && Math.abs(y - o.mouthY) < 24) continue; g.globalAlpha = smooth(0.62, 0.8, r); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - AX) * 0.012, y + 6); g.stroke(); } for (let i = 0; i < 420; i++) { const u = ((i * 0.618) % 1) * 2 - 1, x = AX + u * 72, y = mix(o.noseY + 26, o.mouthY - 12, (i * 0.377) % 1) + Math.abs(u) * 10; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + u * 2, y + 5); g.stroke(); } g.restore(); }
  for (const s of [-1, 1]) { drawBrow(g, o, s, hair); drawEye(g, o, s, o.iris, hair); }
  drawNose(g, o, tone); drawMouth(g, o, tone);
  for (const [x, y] of o.moles) { g.fillStyle = 'rgba(58,32,26,.85)'; g.shadowColor = 'rgba(58,32,26,.6)'; g.shadowBlur = 4; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.shadowColor = 'transparent'; }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8;
  return { map, canvas: cv, shape: { jaw: o.jaw, chin: o.chin, point: o.point, cheek: o.cheek, nose: clamp(o.noseW / 27, 0.8, 1.3), eye: clamp(o.eyeX / S * BOX.size * 1.04, 0.132, 0.152) }, m: o.m, see: o.see };
}
/* 用一句话告诉访客量到了什么，只说中性的、好听的 */
export function describe(ph) {
  const m = measure(ph.f || ph.q), see = inspect(ph), MEAN = (ph.eye ? NEW : OLD).m, long = (m.chin / m.cheek) / (MEAN.chin / MEAN.cheek), jaw = (m.jaw4 / m.cheek) / (MEAN.jaw4 / MEAN.cheek), l = [];
  l.push(long > 1.035 ? '脸型偏长' : long < 0.965 ? '脸型偏圆' : jaw < 0.965 ? '瓜子脸' : '鹅蛋脸');
  if (see.browT > 0.11 && see.browD > 0.6) l.push('眉毛浓'); else if (see.browT) l.push('眉毛淡');
  if (ph.eye ? ph.eye.open > IRIS * 1.12 : see.open > 0.15) l.push('眼睛又大又圆'); else if (m.tilt > MEAN.tilt + 0.012) l.push('眼尾上扬');
  if (ph.eye && see.crease > 0.6) l.push('双眼皮');
  if (m.lip > 0 && ph.q[66][1] - ph.q[62][1] > 0.06) l.push('笑得很开'); if (see.moles.length) l.push('脸上有小痣');
  return l.slice(0, 5);
}
let depthT = null;
export const depthMap = async () => depthT ??= await blank().then(({ img }) => { const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; });
