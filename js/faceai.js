/* 更准的识别：MediaPipe 人脸 478 点 + 头发分割（Google，Apache-2.0），都放在自己网站里，在访客的设备上运行。
   程序去掉了使用统计上传，不会往外发任何东西。许可证在 js/vendor/mediapipe/LICENSE。
   设备太旧、下载失败时 face.js 会改用原来的小模型。 */
const BASE = new URL('..', import.meta.url), V = '?v=36';
/* 识别工具切成了小块（tools/pack_ai.py）。网不稳时断了哪块只补哪块，已经下好的不重来 */
const PACK = {"parts": 21, "total": 8325932, "files": [156600, 336883, 14754812, 3758596, 781618]};
const got = []; let bytes = 0, opened = null, ready = false;
export const progress = () => Math.min(99, Math.floor(bytes / PACK.total * 100));
export const isReady = () => ready;
async function part(i) {
  for (let n = 0; !got[i]; n++) {
    const stop = new AbortController(); let timer, mine = 0; const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 15000); };      // 15 秒没动静就重来
    try {
      alive(); const r = await fetch(new URL(`assets/ai/${String(i).padStart(2, '0')}.bin${V}`, BASE), { signal: stop.signal }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const list = [], rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); list.push(value); mine += value.length; bytes += value.length; }
      if (mine !== Math.min(400000, PACK.total - i * 400000)) throw new Error('没下完整'); got[i] = new Blob(list);
    } catch (e) { bytes -= mine; if (n >= 5) throw e; await new Promise((ok) => setTimeout(ok, 600 * (n + 1))); } finally { clearTimeout(timer); }
  }
}
const unpack = () => opened ??= (async () => {
  let next = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (next < PACK.parts) await part(next++); }));
  const all = new Uint8Array(await new Response(new Blob(got).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); got.length = 0; let o = 0;
  return PACK.files.map((n) => all.subarray(o, o += n));
})().catch((e) => { opened = null; throw e; });
let lib = null, boards = [];
/* 手机切去拍照再回来，浏览器可能收回显卡资源，这时识别会悄悄失灵。发现了就重开一份 */
const lost = () => boards.some((c) => c.getContext('webgl2')?.isContextLost());
export function reset() { const old = lib; lib = null; boards = []; old?.then((l) => { l.face.close(); l.hair.close(); }).catch(() => {}); }
export function load() {
  if (lib && lost()) reset();
  return lib ??= (async () => {
    boards = [0, 1].map(() => document.createElement('canvas')); const [c1, c2] = boards;
    const [mjs, js, wasm, faceModel, hairModel] = await unpack(), link = (b, type) => URL.createObjectURL(new Blob([b], { type }));
    const { FaceLandmarker, ImageSegmenter } = await import(link(mjs, 'text/javascript')), files = { wasmLoaderPath: link(js, 'text/javascript'), wasmBinaryPath: link(wasm, 'application/wasm') };
    const face = await FaceLandmarker.createFromOptions(files, { canvas: c1, baseOptions: { modelAssetBuffer: faceModel.slice(), delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 4, minFaceDetectionConfidence: 0.4, minFacePresenceConfidence: 0.4, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    const hair = await ImageSegmenter.createFromOptions(files, { canvas: c2, baseOptions: { modelAssetBuffer: hairModel.slice(), delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
    ready = true; return { face, hair };
  })().catch((e) => { lib = null; throw e; });
}

/* 478 点里挑出和 68 点对应的，后面的量法通用。眉毛取上下沿的中间 */
const MAP = [162, 234, 93, 58, 172, 136, 149, 148, 152, 377, 378, 365, 397, 288, 323, 454, 389, [70, 46], [63, 53], [105, 52], [66, 65], [107, 55], [336, 285], [296, 295], [334, 282], [293, 283], [300, 276], 168, 197, 5, 4, 129, 97, 2, 326, 358, 33, 160, 158, 133, 153, 144, 362, 385, 387, 263, 373, 380, 61, 39, 37, 0, 267, 269, 291, 405, 314, 17, 84, 181, 78, 82, 13, 312, 308, 317, 14, 87];
const to68 = (p) => MAP.map((i) => (Array.isArray(i) ? [(p[i[0]][0] + p[i[1]][0]) / 2, (p[i[0]][1] + p[i[1]][1]) / 2] : [p[i][0], p[i][1]]));

/* 找最大的一张脸。返回照片上的 68 点（像素）、转正以后的脸（眼距为 1）、表情 */
export async function findFace(src) {
  const { face } = await load(), r = face.detect(src); if (!r.faceLandmarks?.length) return null;
  const W = src.width, H = src.height, size = (l) => Math.hypot((l[454].x - l[234].x) * W, (l[10].y - l[152].y) * H), n = r.faceLandmarks.map((l, i) => [size(l), i]).sort((a, b) => b[0] - a[0])[0][1];
  const l = r.faceLandmarks[n], p = l.map((q) => [q.x * W, q.y * H, q.z * W]);
  // 歪头、侧脸先转正再量。矩阵按列存，y 向上、z 朝镜头
  const m = r.facialTransformationMatrixes?.[n]?.data, c = p[168]; let f = p;
  if (m) { const s = Math.hypot(m[0], m[1], m[2]); f = p.map((q) => { const v = [q[0] - c[0], c[1] - q[1], c[2] - q[2]], d = (k) => (m[k] * v[0] + m[k + 1] * v[1] + m[k + 2] * v[2]) / s; return [d(0), -d(4), -d(8)]; }); }
  const mid = (a, b) => [(f[a][0] + f[b][0]) / 2, (f[a][1] + f[b][1]) / 2], L = mid(33, 133), R = mid(362, 263), u = Math.hypot(R[0] - L[0], R[1] - L[1]), a = -Math.atan2(R[1] - L[1], R[0] - L[0]), o = [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2], ca = Math.cos(a), sa = Math.sin(a);
  const front = f.map((q) => { const x = (q[0] - o[0]) / u, y = (q[1] - o[1]) / u; return [x * ca - y * sa, x * sa + y * ca]; });
  const mood = Object.fromEntries((r.faceBlendshapes?.[n]?.categories || []).map((k) => [k.categoryName, k.score]));
  const yaw = m ? Math.asin(Math.max(-1, Math.min(1, -m[2] / Math.hypot(m[0], m[1], m[2])))) : 0;
  // 眼睛睁多大，拿虹膜当尺子：每个人的虹膜几乎一样大
  const d = (a, b) => Math.hypot(front[a][0] - front[b][0], front[a][1] - front[b][1]), iris = (d(469, 471) + d(474, 476)) / 2, open = (d(159, 145) + d(386, 374) + d(160, 144) / 2 + d(385, 380) / 2 + d(158, 153) / 2 + d(387, 373) / 2) / 4;
  const ring = (c, a, b) => [p[c][0], p[c][1], Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]) / 2];
  const E = [33, 133, 362, 263].map((i) => p[i]), M = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], e0 = M(E[0], E[1]), e1 = M(E[2], E[3]);
  return { px: Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), mid: M(e0, e1), rings: [ring(468, 469, 471), ring(473, 474, 476)], P: to68(p), front, f68: to68(front), mood, yaw, eye: { iris, open: open / iris, wide: (d(33, 133) + d(362, 263)) / 2 / iris } };
}

/* 头发区域：返回和画布一样大的 0–1 置信度 */
export async function hairMask(cv) {
  const { hair } = await load(), r = hair.segment(cv), m = r.confidenceMasks[r.confidenceMasks.length - 1], a = m.getAsFloat32Array().slice(), out = { w: m.width, h: m.height, a }; r.close?.(); return out;
}
