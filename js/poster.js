/* UGC 复刻生成器：纯前端 Canvas 合成，照片不上传。
   若 config.UGC.frame 提供了 1080×1920 的包装框 PNG，会叠在最上层；否则由代码绘制。 */
import { UGC } from './config.js';
import { bitmapOf } from './face.js';
import { fontsReady } from './fonts.js';

const W = 1080, H = 1920;
const FONT = '"MZ Round", "PingFang SC", "Microsoft YaHei", sans-serif';
const SKIN = {
  cyber: { bg: '#1b2fff', moon: '#5d78ff', fg: '#ffffff', dim: '#ced5ff', main: '#ffbf4d', mainInk: '#0d1233', chip: '#ffffff', chipInk: '#0d1233', city: 'assets/img/cyber/city.webp' },
  y2036: { bg: '#ffe0bb', moon: '#fff3df', fg: '#3a2417', dim: '#87664e', main: '#ee6f4c', mainInk: '#ffffff', chip: '#ffffff', chipInk: '#3a2417' },
};

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

function hashNo(s) {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return String(100 + (h % 900));
}

export async function makePoster({ name, words = '', file, tags, skin, figure }) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const K = SKIN[skin];
  const nick = (name || '').trim().slice(0, 10) || '你的名字';
  const no = hashNo(nick + skin);
  const line = words.trim();
  await fontsReady(line + nick + tags.map((t) => t.face + t.core).join('') + '明珠宇宙出品反差盲盒通行证表面内核第一眼看到的只是包装。');
  const text = (str, x, y, size, color, weight = 500, align = 'left') => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(str, x, y); };

  g.fillStyle = K.bg; g.fillRect(0, 0, W, H);
  text('明珠宇宙', 80, 124, 44, K.fg, 700);
  text('反差盲盒通行证', W - 80, 100, 32, K.dim, 500, 'right');
  text(`NO.2026-${no}`, W - 80, 144, 34, K.fg, 700, 'right');

  // 窗口：照片，或者和内核对应的那个她
  const wx = 80, wy = 176, ww = W - 160, wh = 890;
  g.save();
  g.beginPath(); g.roundRect(wx, wy, ww, wh, 72); g.clip();
  g.fillStyle = K.moon; g.fillRect(wx, wy, ww, wh);
  if (K.city) {
    const im = await loadImg(K.city).catch(() => null);
    if (im) { const ih = wh * 0.72, iw = ih * im.width / im.height; g.drawImage(im, W / 2 - iw / 2, wy + wh - ih, iw, ih); }
  }
  // 站台 + 按访客特征捏出来的小人
  g.fillStyle = K.main; g.beginPath(); g.ellipse(W / 2, wy + wh - 66, 372, 78, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(W / 2, wy + wh - 92, 372, 74, 0, 0, 7); g.fill();
  if (figure) g.drawImage(figure, W / 2 - ww * 0.44, wy - 22, ww * 0.88, ww * 0.88 * figure.height / figure.width);
  g.restore();
  // 照片缩成角上的一枚小贴纸，和小人对着看
  const bmp = file && await bitmapOf(file);
  if (bmp) {
    const R = 104, px = wx + ww - R - 34, py = wy + R + 34;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, R + 10, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(px, py, R, 0, 7); g.clip();
    const s = Math.max(2 * R / bmp.width, 2 * R / bmp.height), iw = bmp.width * s, ih = bmp.height * s;
    g.drawImage(bmp, px - iw / 2, py - R - (ih - 2 * R) * 0.28, iw, ih);
    g.restore(); bmp.close?.();
  }

  // 名字，然后一行一条反差：左边是别人看到的，右边是真的
  let size = 108;
  g.font = `700 ${size}px ${FONT}`;
  const nw = g.measureText(nick).width;
  if (nw > W - 160) size = Math.floor(size * (W - 160) / nw);
  text(nick, 80, 1198, size, K.fg, 700);
  const half = (W - 160 - 20) / 2;
  text('表面', 80 + 32, 1272, 30, K.dim, 500); text('内核', 80 + half + 20 + 32, 1272, 30, K.dim, 500);
  tags.slice(0, 3).forEach((t, i) => {
    const y = 1294 + i * 132;
    [[80, t.face, K.moon, K.fg, 500], [80 + half + 20, t.core, K.main, K.mainInk, 700]].forEach(([x, s, bg, ink, w]) => {
      g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, half, 112, 40); g.fill();
      text(s, x + 32, y + 72, 46, ink, w);
    });
  });
  let note = line || '第一眼看到的，只是包装。';
  g.font = `500 38px ${FONT}`; while (g.measureText(note).width > W - 160) note = note.slice(0, -2) + '…';
  text(note, 80, 1762, 38, K.fg);
  text('明珠宇宙出品', 80, 1846, 32, K.dim);

  if (UGC.frame[skin]) {
    try { g.drawImage(await loadImg(UGC.frame[skin]), 0, 0, W, H); } catch { /* 无框图则保持代码绘制 */ }
  }
  return c.toDataURL('image/jpeg', 0.92);
}
