/* 包装盒上印的她：安静的正面照。 */
export async function loadArt() {
  const im = new Image();
  // 最多等 3 秒，取不到就只印问号，不耽误开场
  await new Promise((ok, no) => { im.onload = ok; im.onerror = no; setTimeout(() => no(new Error('超时')), 3000); im.src = 'assets/img/face/mingzhu-front.webp?v=36'; });
  return { front: im };
}
