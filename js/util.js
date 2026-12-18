/* 动效基础：缓动曲线、补间、弹簧。两个世界用不同的物理参数。 */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inExpo: (t) => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  inOutExpo: (t) => (t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2),
  outBack: (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
  outElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
};

/* 由主循环驱动的补间，返回 Promise，便于编排镜头序列 */
export class Tweens {
  constructor() { this.list = []; }
  run(duration, onUpdate, easing = ease.outCubic, delay = 0) {
    return new Promise((resolve) => {
      this.list.push({ t: -delay, d: Math.max(0.0001, duration), onUpdate, easing, resolve });
    });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const tw = this.list[i];
      tw.t += dt;
      if (tw.t < 0) continue;
      const p = clamp(tw.t / tw.d);
      tw.onUpdate(tw.easing(p), p);
      if (p >= 1) { this.list.splice(i, 1); tw.resolve(); }
    }
  }
  clear() { this.list.length = 0; }
}

/* 临界阻尼附近可调的弹簧：k 刚度，c 阻尼 */
export class Spring {
  constructor(value = 0, k = 170, c = 18) {
    this.value = value; this.target = value; this.vel = 0; this.k = k; this.c = c;
  }
  step(dt) {
    const steps = Math.ceil(dt / (1 / 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const f = -this.k * (this.value - this.target) - this.c * this.vel;
      this.vel += f * h;
      this.value += this.vel * h;
    }
    return this.value;
  }
  kick(v) { this.vel += v; }
}

export const isTouch = () => matchMedia('(pointer: coarse)').matches;
export const isPortrait = () => innerHeight > innerWidth;

/* 按标点断行：一句话拆成几小段，换行只发生在标点后面，不会把词拆开 */
export const phrases = (s) => s.match(/[^，。！？]+[，。！？]*/g).map((p) => `<span class="ph">${p}</span>`).join('');
