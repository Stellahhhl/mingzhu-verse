/* 3D 舞台：两个世界的光影环境、盲盒货架、拆盒演出、手办把玩。
   只负责“画面与物理”，文案和流程由 app.js 驱动。 */
import * as THREE from 'three';
import { makeModel } from './models.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { canvasTexture } from './figure.js';
import { makeEgg } from './eggs.js';
import { Tweens, Spring, ease, damp, clamp, lerp, isPortrait, isTouch } from './util.js';

const BOX = { w: 1.6, h: 2.45, d: 1.55, t: 0.035 };
const GLOW = 0xffbf4d;
const GOLD = 0xffe2a8;
const FONT = '"MZ Round", "PingFang SC", "Microsoft YaHei", sans-serif';

/* 每个宇宙四种包装色：[主色, 深一档, 窗口底色] */
const PACK = {
  cyber: [['#ffbf4d', '#f09a1a', '#ffe3ae'], ['#ff7f86', '#e8545f', '#ffc9cb'], ['#49d7ab', '#1fae83', '#bdf3df'], ['#4fc9f7', '#1c9fda', '#c3edfd']],
  y2036: [['#f47f5f', '#d95b3b', '#ffd3c4'], ['#6fae98', '#4d8f78', '#cfe8de'], ['#f2b843', '#d8951a', '#fde6b4'], ['#6a8bd8', '#466abb', '#d0dcf7']],
};
const CONFETTI = {
  cyber: [0xffbf4d, 0xff7f86, 0x49d7ab, 0xffffff, 0x4fc9f7],
  y2036: [0xf47f5f, 0x6fae98, 0xf2b843, 0xffffff, 0x6a8bd8],
  gold: [0xffd36b, 0xfff1c9, 0xffffff, 0xffb43a],
};

/* ========================================================================
   包装印刷：全部用 Canvas 绘制，换成设计稿时只需替换贴图
   四盒共用同一个剪影，盒面不会剧透里面是谁
   ======================================================================== */
function boxArt(kind, world, i, w, h, art) {
  const [main, deep, pale] = PACK[world][i];
  return canvasTexture(w, h, (g) => {
    g.fillStyle = kind === 'side' ? deep : main;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (kind === 'front') {
      g.font = `700 ${w * 0.12}px ${FONT}`;
      g.fillText('明珠宇宙', w / 2, h * 0.095);
      // 圆角窗口 + 剪影
      const x = w * 0.09, y = h * 0.175, ww = w * 0.82, wh = h * 0.61, rad = w * 0.14;
      g.save();
      g.beginPath(); g.roundRect(x, y, ww, wh, rad); g.clip();
      g.fillStyle = pale; g.fillRect(x, y, ww, wh);
      g.fillStyle = '#ffffff99';
      g.beginPath(); g.arc(w / 2, y + wh * 0.5, ww * 0.42, 0, Math.PI * 2); g.fill();
      if (art?.shadow) {
        const sil = art.tint(art.shadow, deep), ih = wh * 1.06, iw = ih * 0.8;
        g.drawImage(sil, w / 2 - iw / 2, y + wh * 0.02, iw, ih);
      }
      g.fillStyle = '#fff';
      g.font = `700 ${w * 0.3}px ${FONT}`;
      g.fillText('?', w / 2, y + wh * 0.36);
      g.restore();
      g.fillStyle = '#fff';
      g.beginPath(); g.roundRect(w * 0.2, h * 0.83, w * 0.6, h * 0.085, h * 0.05); g.fill();
      g.fillStyle = deep;
      g.font = `700 ${w * 0.078}px ${FONT}`;
      g.fillText(world === 'cyber' ? '赛博纪元' : '十年后的她', w / 2, h * 0.874);
      g.fillStyle = '#ffffffdd';
      g.font = `500 ${w * 0.046}px ${FONT}`;
      g.fillText('随机一款 · 隐藏款 10%', w / 2, h * 0.952);
    } else if (kind === 'side') {
      g.globalAlpha = 0.16;
      for (let yy = 0; yy < 9; yy++) for (let xx = 0; xx < 6; xx++) { g.beginPath(); g.arc((xx + (yy % 2) * 0.5) * w * 0.2, yy * h * 0.125, w * 0.035, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      g.font = `700 ${w * 0.25}px ${FONT}`;
      [...'明珠宇宙'].forEach((ch, k) => g.fillText(ch, w / 2, h * (0.2 + k * 0.2)));
    } else {
      g.beginPath(); g.arc(w / 2, h / 2, w * 0.27, 0, Math.PI * 2); g.fill();
      g.fillStyle = deep;
      g.font = `700 ${w * 0.2}px ${FONT}`;
      g.fillText('明珠', w / 2, h / 2 + w * 0.01);
    }
  });
}

/* ========================================================================
   盲盒：6 块独立面板，可以飞散（赛博）或像纸盒一样翻开（2036）
   ======================================================================== */
class BlindBox {
  constructor(world, index, art) {
    this.world = world;
    this.index = index;
    this.group = new THREE.Group();
    this.inner = new THREE.Group();
    this.group.add(this.inner);
    const { w, h, d, t } = BOX;
    const px = 640;
    const front = boxArt('front', world, index, px, Math.round(px * h / w), art);
    const side = boxArt('side', world, index, px, Math.round(px * h / d), art);
    const top = boxArt('top', world, index, px, Math.round(px * d / w), art);
    const surface = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.62, metalness: 0, clearcoat: world === 'cyber' ? 0.25 : 0, clearcoatRoughness: 0.5, transparent: true });
    const plain = new THREE.MeshStandardMaterial({ color: PACK[world][index][2], roughness: 0.9, transparent: true });
    const mF = surface(front), mS = surface(side), mT = surface(top);
    this.materials = [mF, mS, mT, plain];

    // 每块面板挂在“铰链”上，铰链位置就是纸盒的折线
    const P = (name, size, hinge, offset, faceIndex, mat) => {
      const pivot = new THREE.Group();
      pivot.position.set(...hinge);
      const mats = [plain, plain, plain, plain, plain, plain];
      mats[faceIndex] = mat;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(...size), mats);
      slab.position.set(...offset);
      slab.castShadow = true;
      slab.receiveShadow = true;
      slab.userData.box = this;
      pivot.add(slab);
      pivot.userData = { name, home: pivot.position.clone() };
      this.inner.add(pivot);
      return pivot;
    };
    this.panels = {
      front: P('front', [w, h - 0.006, t], [0, 0, d / 2], [0, h / 2, -t / 2], 4, mF),
      back: P('back', [w, h - 0.006, t], [0, 0, -d / 2], [0, h / 2, t / 2], 5, mS),
      left: P('left', [t, h - 0.006, d - 2 * t], [-w / 2, 0, 0], [t / 2, h / 2, 0], 1, mS),
      right: P('right', [t, h - 0.006, d - 2 * t], [w / 2, 0, 0], [-t / 2, h / 2, 0], 0, mS),
      top: P('top', [w - 0.006, t, d - 0.006], [0, h, -d / 2], [0, -t / 2, d / 2], 2, mT),
      bottom: P('bottom', [w - 0.006, t, d - 0.006], [0, 0, 0], [0, t / 2, 0], 3, plain),
    };

    // 物理：悬停抬起、朝向指针倾斜、摇晃
    this.lift = new Spring(0, 140, 16);
    this.tiltX = new Spring(0, 120, 14);
    this.tiltY = new Spring(0, 120, 14);
    this.shake = new Spring(0, 340, 8);
    this.hover = 0;
    this.phase = index * 1.37;
    this.home = new THREE.Vector3();
    this.float = 1;
  }
  setOpacity(o) {
    for (const m of this.materials) m.opacity = o;
  }
  reset() {
    for (const p of Object.values(this.panels)) {
      p.rotation.set(0, 0, 0);
      p.position.copy(p.userData.home);
      p.visible = true;
    }
    this.setOpacity(1);
  }
  update(t, dt, isHover) {
    this.lift.target = isHover ? 1 : 0;
    this.lift.step(dt);
    this.tiltX.step(dt);
    this.tiltY.step(dt);
    this.shake.step(dt);
    const bob = Math.sin(t * 1.1 + this.phase) * 0.04 * this.float;
    this.inner.position.y = bob + this.lift.value * 0.14;
    this.inner.rotation.x = this.tiltX.value;
    this.inner.rotation.y = this.tiltY.value + Math.sin(t * 0.5 + this.phase) * 0.04 * this.float;
    this.inner.rotation.z = this.shake.value * 0.12;
    this.inner.position.x = this.shake.value * 0.06;
  }
}

/* ========================================================================
   底座：一块圆角小圆台，隐藏款镶金边
   ======================================================================== */
function buildBase(world, rarity) {
  const g = new THREE.Group();
  const ssr = rarity === 'SSR';
  const pts = [[0, 0], [1.0, 0], [1.06, 0.03], [1.08, 0.09], [1.06, 0.15], [1.0, 0.18], [0, 0.18]].map(([x, y]) => new THREE.Vector2(x, y));
  const puck = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), new THREE.MeshStandardMaterial({ color: world === 'cyber' ? 0xffffff : 0xfff6e8, roughness: 0.7 }));
  puck.castShadow = true; puck.receiveShadow = true;
  g.add(puck);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.028, 12, 128), new THREE.MeshStandardMaterial({ color: ssr ? 0xffc64a : world === 'cyber' ? 0xffbf4d : 0xf47f5f, metalness: ssr ? 0.7 : 0, roughness: ssr ? 0.25 : 0.6 }));
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.09;
  g.add(trim);
  g.userData.top = 0.18;
  return g;
}

/* ========================================================================
   环境：两个宇宙是两间颜色不同的摄影棚 —— 渐变背景、一颗大圆月、一块圆形展台
   ======================================================================== */
function buildStudio({ top, mid, bottom, moon, deck, sunColor, sunI, sky, ground, hemiI, env, dustColor, city }) {
  const g = new THREE.Group();
  const bg = canvasTexture(16, 512, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, top); grd.addColorStop(0.55, mid); grd.addColorStop(1, bottom);
    c.fillStyle = grd; c.fillRect(0, 0, w, h);
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4, 128), new THREE.MeshBasicMaterial({ color: moon, toneMapped: false }));
  disc.position.set(0, 1.9, -9);
  g.add(disc);
  if (city) {                              // 远处的城市：光环正好套在圆月外面，图没载到就还是纯色背景
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const far = new THREE.Mesh(new THREE.PlaneGeometry(21.8, 21.8 * city.ratio), mat);
    far.position.set(...city.at);
    far.renderOrder = -1;
    g.add(far);
    new THREE.TextureLoader().load(city.src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat.map = t; mat.opacity = city.opacity; mat.needsUpdate = true; });
  }

  const stage = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 0.24, 200), new THREE.MeshStandardMaterial({ color: deck, roughness: 0.95 }));
  stage.position.set(0, -0.12, 6.4);   // 前沿伸到镜头后面，画面里只看得到后面那条弧
  stage.receiveShadow = true;
  g.add(stage);

  const hemi = new THREE.HemisphereLight(sky, ground, hemiI);
  const sun = new THREE.DirectionalLight(sunColor, sunI);
  sun.position.set(-4.5, 9, 6.5);
  sun.target.position.set(0, 0.6, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isTouch() ? 1024 : 2048, isTouch() ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 9;
  sun.shadow.blurSamples = 16;
  const fill = new THREE.DirectionalLight(0xe6ecff, 0.7);
  fill.position.set(6, 4, 6);
  g.add(hemi, sun, sun.target, fill);

  const dust = makeDust(90, dustColor, 0.05, [-7, 7], [0.4, 6], [-7, 3], THREE.NormalBlending, 0.5);
  g.add(dust.points);
  return { group: g, bg, env, exposure: 1, lights: { key: sun }, update(t) { dust.update(t); disc.position.y = 1.9 + Math.sin(t * 0.4) * 0.08; } };
}
const buildCyberEnv = () => buildStudio({ top: '#1a2cf5', mid: '#2f49ff', bottom: '#1a2be0', moon: 0x5d78ff, deck: 0x4560ff, sunColor: 0xffffff, sunI: 2.1, sky: 0xffffff, ground: 0x8a96ee, hemiI: 1.4, env: 0.35, dustColor: 0xffffff, city: { src: 'assets/img/cyber/city.webp', ratio: 0.4163, at: [0, 2.4, -9.6], opacity: 0.85 } });
const buildRealEnv = () => buildStudio({ top: '#ffdcb5', mid: '#ffe9cf', bottom: '#ffd3a8', moon: 0xfff5e4, deck: 0xffe2c0, sunColor: 0xfff0d8, sunI: 2.1, sky: 0xffffff, ground: 0xeccba6, hemiI: 1.4, env: 0.3, dustColor: 0xffffff });

function makeDust(n, color, size, xr, yr, zr, blending = THREE.AdditiveBlending, opacity = 0.7) {
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p[i * 3] = lerp(xr[0], xr[1], Math.random());
    p[i * 3 + 1] = lerp(yr[0], yr[1], Math.random());
    p[i * 3 + 2] = lerp(zr[0], zr[1], Math.random());
    s[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uSize: { value: size * 900 }, uOpacity: { value: opacity } },
    vertexShader: `
      attribute float seed; uniform float uTime; uniform float uSize; varying float vA;
      void main(){
        vec3 q = position;
        q.y += sin(uTime*0.25 + seed*40.0)*0.25;
        q.x += cos(uTime*0.18 + seed*30.0)*0.3;
        vec4 mv = modelViewMatrix*vec4(q,1.);
        gl_PointSize = uSize*(0.35+seed*0.65)/-mv.z;
        vA = 0.25 + 0.75*abs(sin(uTime*0.6 + seed*12.0));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; gl_FragColor = vec4(uColor, smoothstep(0.5,0.0,d)*vA*uOpacity); }`,
  });
  const points = new THREE.Points(geo, mat);
  return { points, update: (t) => { mat.uniforms.uTime.value = t; } };
}

/* ========================================================================
   拆盒粒子
   ======================================================================== */
class Sparks {
  constructor(color) {
    this.n = 700;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.n * 3);
    this.vel = new Float32Array(this.n * 3);
    this.life = new Float32Array(this.n);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('life', new THREE.BufferAttribute(this.life, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(color) } },
      vertexShader: `attribute float life; varying float vL; void main(){ vL = life; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = (2.0+life*16.0)/-mv.z*6.0; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uColor; varying float vL; void main(){ float d = length(gl_PointCoord-0.5); if(d>0.5) discard; vec3 c = mix(uColor, vec3(1.0), vL*vL); gl_FragColor = vec4(c*2.0, smoothstep(0.5,0.0,d)*vL); }`,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
  }
  burst(center, power = 1, color) {
    if (color !== undefined) this.mat.uniforms.uColor.value.setHex(color);
    for (let i = 0; i < this.n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1;
      const r = Math.sqrt(1 - u * u);
      const sp = (2 + Math.random() * 7) * power;
      this.pos.set([center.x, center.y + Math.random() * 2, center.z], i * 3);
      this.vel.set([Math.cos(a) * r * sp, Math.abs(u) * sp * 0.8 + 1, Math.sin(a) * r * sp], i * 3);
      this.life[i] = 0.6 + Math.random() * 0.4;
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      const k = i * 3;
      this.vel[k] *= 1 - 2.6 * dt; this.vel[k + 1] = this.vel[k + 1] * (1 - 2.6 * dt) - 1.2 * dt; this.vel[k + 2] *= 1 - 2.6 * dt;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      this.life[i] = Math.max(0, this.life[i] - dt * 0.75);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.life.needsUpdate = true;
  }
}

class Confetti {
  constructor() {
    this.n = 260;
    const geo = new THREE.CircleGeometry(0.045, 12);
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.p = []; this.dummy = new THREE.Object3D();
    const cols = CONFETTI.cyber;
    for (let i = 0; i < this.n; i++) {
      this.mesh.setColorAt(i, new THREE.Color(cols[i % cols.length]));
      this.p.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, sx: 0, sy: 0, alive: false });
    }
  }
  burst(center, power = 1, set = 'cyber') {
    const cols = CONFETTI[set];
    this.p.forEach((q, i) => {
      const a = Math.random() * Math.PI * 2;
      const sp = (1.2 + Math.random() * 2.4) * power;
      Object.assign(q, {
        x: center.x + (Math.random() - 0.5) * 0.6, y: center.y + 1.6 + Math.random() * 0.5, z: center.z + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(a) * sp, vy: 3 + Math.random() * 3.5 * power, vz: Math.sin(a) * sp * 0.7 + 0.6,
        rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
        sx: (Math.random() - 0.5) * 14, sy: (Math.random() - 0.5) * 14, alive: true,
      });
      this.mesh.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    });
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    this.p.forEach((q, i) => {
      if (q.alive) {
        q.vx *= 1 - 1.6 * dt; q.vz *= 1 - 1.6 * dt;
        q.vy = Math.max(q.vy - 7.5 * dt, -0.9 - Math.abs(Math.sin(q.rx)) * 0.6);
        q.x += q.vx * dt + Math.sin(q.ry) * 0.25 * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        q.rx += q.sx * dt; q.ry += q.sy * dt;
        if (q.y < 0.01) { q.y = 0.01; q.vx = q.vz = 0; q.sx = q.sy = 0; q.rx = -Math.PI / 2; }
      }
      this.dummy.position.set(q.x, q.y, q.z);
      this.dummy.rotation.set(q.rx, q.ry, q.rz);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.p.forEach((q) => { q.alive = false; q.y = -10; }); }
}

/* SSR 光柱 + 极光环 */
function buildAurora(world) {
  // 克制的白金光幕：细密的竖向光丝，而不是彩虹渐变
  const g = new THREE.Group();
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uAmp: { value: 0 }, uWarm: { value: world === 'cyber' ? 0.0 : 1.0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform float uTime; uniform float uAmp; uniform float uWarm; varying vec2 vUv;
      float h(float x){ return fract(sin(x*127.1)*43758.5453); }
      void main(){
        float a = vUv.x * 180.0;
        float id = floor(a);
        float f = fract(a);
        float thread = smoothstep(0.5, 0.0, abs(f - 0.5)) * step(0.55, h(id));
        float flow = 0.5 + 0.5*sin(vUv.y*14.0 - uTime*(1.5 + h(id+3.0)*2.0) + h(id)*6.28);
        float fall = pow(1.0 - vUv.y, 2.2);
        vec3 gold = mix(vec3(1.0, 0.93, 0.78), vec3(1.0, 0.8, 0.5), uWarm);
        float alpha = (thread * flow * 0.9 + 0.06) * fall * uAmp;
        gl_FragColor = vec4(gold * 1.6, alpha);
      }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 5.5, 128, 1, true), beamMat);
  beam.position.y = 2.75;
  g.add(beam);
  g.userData = { mat: beamMat };
  return g;
}

/* ========================================================================
   Stage
   ======================================================================== */
export class Stage {
  constructor(canvas, cb = {}, art = null) {
    this.cb = cb;
    this.canvas = canvas;
    this.tw = new Tweens();
    this.clock = new THREE.Clock();
    this.time = 0;

    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, isTouch() ? 1.75 : 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.VSMShadowMap;
    r.localClippingEnabled = true;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    this.envs = { cyber: buildCyberEnv(), y2036: buildRealEnv() };
    for (const e of Object.values(this.envs)) { e.group.visible = false; this.scene.add(e.group); }

    this.shelves = {};
    for (const w of ['cyber', 'y2036']) {
      this.shelves[w] = [0, 1, 2, 3].map((i) => {
        const b = new BlindBox(w, i, art);
        b.group.visible = false;
        this.scene.add(b.group);
        return b;
      });
    }

    // 竖屏时两层摆放，上层需要一块搁板
    this.board = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.1, 1.9), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
    this.board.position.set(0, BOX.h + 0.55 - 0.06, 0);
    this.board.castShadow = this.board.receiveShadow = true;
    this.board.visible = false;
    this.scene.add(this.board);

    this.sparks = new Sparks(GLOW);
    this.confetti = new Confetti();
    this.scene.add(this.sparks.points, this.confetti.mesh);

    this.ray = new THREE.Raycaster();
    this.ray.params.Line.threshold = 0.02;
    this.ray.params.Points.threshold = 0.02;
    this.ndc = new THREE.Vector2(9, 9);
    this.pointer = { x: 0, y: 0, down: false, sx: 0, sy: 0, lx: 0, lt: 0, moved: 0, t0: 0 };

    this.cam = {
      pos: new THREE.Vector3(0, 1.6, 12), target: new THREE.Vector3(0, 1.1, 0),
      gPos: new THREE.Vector3(0, 1.6, 12), gTarget: new THREE.Vector3(0, 1.1, 0),
      offset: 0, gOffset: 0, offsetY: 0, gOffsetY: 0, lambda: 3, shake: 0,
    };
    this.mode = 'idle';
    this.world = null;
    this.hoverBox = null;
    this.exhibit = null;
    this.yaw = new Spring(0, 0, 0);
    this.yawVel = 0;
    this.idleTime = 0;
    this.squash = new Spring(1, 320, 10);

    this._bindPointer();
    addEventListener('resize', () => this.resize());
    this.resize();
    r.setAnimationLoop(() => this._frame());
  }

  /* ---------------- 世界 ---------------- */
  setWorld(world) {
    this.world = world;
    const env = this.envs[world];
    for (const [k, e] of Object.entries(this.envs)) e.group.visible = k === world;
    this.scene.background = env.bg;
    this.renderer.toneMappingExposure = env.exposure;
    this.board.material.color.set(world === 'cyber' ? 0x6f88ff : 0xfff3e0);
    this.scene.environmentIntensity = env.env;
    for (const [k, list] of Object.entries(this.shelves)) list.forEach((b) => { b.group.visible = k === world; });
    this.cam.lambda = world === 'cyber' ? 4 : 3;
    this.layoutShelf(true);
  }

  layoutShelf(instant = false) {
    const list = this.shelves[this.world];
    if (!list) return;
    const portrait = isPortrait();
    const { w, h } = BOX;
    let spanW, spanH;
    if (!portrait) {
      const gap = 0.5;
      list.forEach((b, i) => b.home.set((i - 1.5) * (w + gap), 0, 0));
      spanW = 4 * w + 3 * gap; spanH = h;
    } else {
      const gx = 0.34, gy = 0.55;
      list.forEach((b, i) => b.home.set((i % 2 ? 1 : -1) * (w / 2 + gx / 2), i < 2 ? h + gy : 0, 0));
      spanW = 2 * w + gx; spanH = 2 * h + gy;
    }
    this.board.visible = portrait && (this.mode === 'shelf' || this.mode === 'idle' || instant);
    this.shelfCam = portrait ? this._shot(spanH + 0.1, spanW + 0.3, 184, 150) : this._shot(spanH + 0.2, spanW + 1.2, innerHeight * 0.26, innerHeight * 0.17);
    if (portrait && innerWidth <= 760) this.shelfCam = this._shot(spanH + 0.1, spanW + 0.1, 150, 158);
    list.forEach((b) => {
      if (instant || this.mode === 'shelf' || this.mode === 'idle') b.group.position.copy(b.home);
    });
    if (this.mode === 'shelf' || this.mode === 'idle' || instant) this._aim(this.shelfCam, instant);
  }

  _aim({ pos, target }, instant) {
    this.cam.gPos.copy(pos);
    this.cam.gTarget.copy(target);
    if (instant) { this.cam.pos.copy(pos); this.cam.target.copy(target); }
  }

  enterShelf() {
    this.mode = 'shelf';
    this.layoutShelf();
    this._aim(this.shelfCam);
  }

  setPanelOffset(px, py = 0) { this.cam.gOffset = px; this.cam.gOffsetY = py; }

  /* 幕布遮住时直接切换世界：清场、复位、镜头从远处推进 */
  jumpToWorld(world) {
    this.tw.clear();
    this._disposeExhibit();
    this.confetti.clear();
    this.chosen = null;
    this.hoverBox = null;
    for (const list of Object.values(this.shelves)) list.forEach((b) => { b.reset(); b.float = 1; b.group.rotation.set(0, 0, 0); });
    this.cam.gOffset = 0; this.cam.offset = 0; this.cam.gOffsetY = 0; this.cam.offsetY = 0;
    this.mode = 'shelf';
    this.setWorld(world);
    const s = this.shelfCam;
    this.cam.pos.copy(s.pos).add(new THREE.Vector3(0, 1.2, 6));
    this.cam.target.copy(s.target).add(new THREE.Vector3(0, 0.6, 0));
    this._aim(s);
  }

  /* ---------------- 选盒 → 摇 → 拆 ---------------- */
  async focus(index, def) {
    this.mode = 'focus';
    this.board.visible = false;
    this.hoverBox = null;
    const list = this.shelves[this.world];
    const chosen = list[index];
    this.chosen = chosen;
    const cyber = this.world === 'cyber';

    // 其余盒子向两侧滑开
    list.forEach((b, i) => {
      if (b === chosen) return;
      const from = b.group.position.clone();
      const dir = Math.sign(b.home.x - chosen.home.x) || (i < index ? -1 : 1);
      this.tw.run(0.9, (e) => {
        b.group.position.x = from.x + dir * e * 9;
        b.group.position.z = from.z - e * 1.5;
      }, ease.inOutCubic, Math.abs(i - index) * 0.04);
    });

    // 选中的盒子移到舞台中央
    const from = chosen.group.position.clone();
    const to = new THREE.Vector3(0, 0, 0);
    chosen.float = 0.35;
    this.tw.run(cyber ? 0.9 : 1.2, (e) => {
      chosen.group.position.lerpVectors(from, to, e);
      chosen.group.rotation.y = Math.sin(e * Math.PI) * (cyber ? 0.6 : 0.3);
    }, cyber ? ease.outExpo : ease.inOutCubic);

    this._aim(this._focusCam());

    // 准备展品：底座 + 手办（先藏在盒子里）
    await this._prepareExhibit(def);
    await this.tw.run(cyber ? 0.9 : 1.2, () => {});
  }

  _fit(height, frac) {
    // 让高度为 height 的物体占据画面高度的 frac
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    return height / frac / (2 * Math.tan(vfov / 2));
  }
  /* 取景：让高 h、宽 w 的东西正好落在上留白 T、下留白 B（像素）之间 */
  _shot(h, w, T, B) {
    const H = innerHeight;
    const v = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const d = Math.max((h * H) / (H - T - B) / v, w / (v * this.camera.aspect));
    const y = h / 2 - ((B - T) / 2) * ((v * d) / H);
    return { pos: new THREE.Vector3(0, y + d * 0.11, d + BOX.d / 2), target: new THREE.Vector3(0, y, 0), lift: ((B - T) / 2) * ((v * d) / H) };
  }
  _focusCam() { const H = innerHeight; return this._shot(BOX.h + 0.2, 2.6, H * 0.27, H * 0.25); }
  _chargeCam() { const H = innerHeight; return this._shot(BOX.h, 2.2, H * 0.2, H * 0.16); }
  /* 手机：T / B 是顶栏和底部抽屉占掉的像素，open 是抽屉拉开时只取上半身 */
  setInset(inset) {
    this.inset = inset;
    if (this.mode === 'inspect') this._aim(this._inspectCam());
  }
  /* 戳道具时镜头推近，i 传 -1 退回全身 */
  lookAtSpot(i) {
    if (i === this.spot) return;
    this.spot = i;
    if (this.mode === 'inspect') this._aim(this._inspectCam());
  }
  _inspectCam() {
    const base = this._bodyCam(), p = this.exhibit?.hotspots[this.spot];
    if (!p || this.inset?.open) return base;
    const k = this.inset ? 0.76 : 0.68, lift = base.lift || 0, cy = base.target.y + lift;
    const target = new THREE.Vector3(p.x * 0.6, lerp(cy, p.y + this.exhibit.holder.position.y, 0.6) - lift * k, 0);
    return { pos: base.pos.clone().sub(base.target).multiplyScalar(k).add(target), target };
  }
  _bodyCam() {
    if (this.inset) {
      const { T, B, open } = this.inset;
      if (!open) return this._shot(2.6, 2.06, T, B);
      const c = this._shot(1.16, 1.4, T, B);           // 只看头和肩
      c.pos.y += 0.95; c.target.y += 0.95;
      return c;
    }
    const portrait = isPortrait();
    const d = this._fit(2.5, portrait ? 0.36 : 0.66);
    return { pos: new THREE.Vector3(0, 1.75, d), target: new THREE.Vector3(0, 1.12, 0) };
  }

  async _prepareExhibit(def) {
    this._disposeExhibit();
    const group = new THREE.Group();
    const base = buildBase(this.world, def.rarity);
    base.visible = false;
    group.add(base);
    const holder = new THREE.Group();
    holder.position.y = base.userData.top;
    group.add(holder);
    const figure = await this._loadFigure(def);
    holder.add(figure.root);
    const eggs = def.hotspots.map((h) => (def.model && h.prop ? makeEgg(h.prop) : null));
    eggs.forEach((e) => { if (e) figure.root.add(e.root); });
    figure.root.visible = false;
    this.scene.add(group);

    // 赛博：自下而上的扫描显形（裁剪平面）
    const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), -1);
    figure.root.traverse((o) => {
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => { m.clippingPlanes = [clip]; });
      }
    });
    const scan = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.008, 6, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(def.rarity === 'SSR' ? GOLD : GLOW).multiplyScalar(2.5), toneMapped: false, transparent: true, opacity: 0 }));
    scan.rotation.x = Math.PI / 2;
    group.add(scan);
    const aurora = def.rarity === 'SSR' ? buildAurora(this.world) : null;
    if (aurora) group.add(aurora);

    this.exhibit = { eggs, group, base, holder, figure, clip, scan, aurora, def, hotspots: def.hotspots.map((h) => new THREE.Vector3(...h.pos)) };
    this.yaw.value = 0; this.yawVel = 0; this.spot = -1;
  }

  async _loadFigure(def) {
    const figure = makeModel(def, { independentMaterials: true });
    await figure.ready;
    return figure;
  }

  shakeBox(power = 1) {
    if (!this.chosen) return;
    const dir = Math.random() > 0.5 ? 1 : -1;
    this.chosen.shake.kick(dir * 9 * power);
    this.cam.shake = Math.max(this.cam.shake, 0.04 * power);
  }

  /* 拆盒主演出。返回 Promise，结束后进入把玩模式。 */
  async open(isSSR, hooks = {}) {
    if (!this.exhibit || !this.chosen) return;
    this.mode = 'opening';
    const b = this.chosen;
    const ex = this.exhibit;
    const cyber = this.world === 'cyber';
    const lights = this.envs[this.world].lights;
    const keyI = lights.key.intensity;

    // 1. 蓄力：盒子越抖越厉害，镜头推近，光线收紧
    this._aim(this._chargeCam());
    hooks.charge?.();
    await this.tw.run(isSSR ? 1.5 : 0.95, (e) => {
      b.shake.value = Math.sin(this.time * (40 + e * 30)) * e * (cyber ? 0.9 : 0.6);
      b.inner.position.y = cyber ? e * 0.08 : Math.abs(Math.sin(this.time * 18)) * e * 0.12;
      lights.key.intensity = keyI * (1 - e * (isSSR ? 0.85 : 0.45));
      this.cam.shake = e * 0.03;
    }, ease.inQuad);

    if (isSSR) {
      hooks.ssrPause?.();
      ex.aurora.visible = true;
      await this.tw.run(0.7, (e) => { ex.aurora.userData.mat.uniforms.uAmp.value = e; b.shake.value = 0; }, ease.inOutSine);
    }

    // 2. 爆开
    hooks.burst?.();
    b.shake.value = 0;
    this.cam.shake = isSSR ? 0.22 : 0.12;
    ex.figure.root.visible = true;
    ex.base.visible = true;
    ex.base.scale.setScalar(0.6);
    this.tw.run(cyber ? 0.6 : 0.9, (e) => ex.base.scale.setScalar(0.6 + e * 0.4), cyber ? ease.outExpo : ease.outBack);
    const center = new THREE.Vector3(0, 0.4, 0);
    if (cyber) {
      this.sparks.burst(center, isSSR ? 1.5 : 1, isSSR ? GOLD : GLOW);
      this.confetti.burst(center, isSSR ? 1.5 : 1, isSSR ? 'gold' : 'cyber');
      const flying = Object.values(b.panels).map((p) => {
        const dir = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 1.5 + 0.4, (Math.random() - 0.5) * 2);
        if (p.userData.name === 'front') dir.set((Math.random() - 0.5), 0.6, 3);
        if (p.userData.name === 'left') dir.x = -3;
        if (p.userData.name === 'right') dir.x = 3;
        if (p.userData.name === 'top') dir.y = 4;
        return { p, from: p.position.clone(), dir, spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3) };
      });
      this.tw.run(1.1, (e) => {
        flying.forEach(({ p, from, dir, spin }) => {
          if (p.userData.name === 'bottom') return;
          p.position.copy(from).addScaledVector(dir, e * 2.6);
          p.rotation.set(spin.x * e, spin.y * e, spin.z * e);
        });
        b.setOpacity(1 - e);
      }, ease.outExpo).then(() => { Object.values(b.panels).forEach((p) => { p.visible = false; }); });

      // 扫描显形
      ex.scan.material.opacity = 1;
      await this.tw.run(isSSR ? 1.7 : 1.25, (e) => {
        const y = e * 2.75;
        ex.clip.constant = y + ex.holder.position.y;
        ex.scan.position.y = ex.holder.position.y + y;
        ex.scan.scale.setScalar(1 - e * 0.25);
        lights.key.intensity = lerp(lights.key.intensity, keyI, 0.1);
      }, ease.inOutCubic);
      this.tw.run(0.4, (e) => { ex.scan.material.opacity = 1 - e; });
    } else {
      // 纸盒：顶盖向后翻，四面向外倒下，带一点回弹
      const P = b.panels;
      this.tw.run(0.6, (e) => { P.top.rotation.x = -e * 2.1; }, ease.outBack);
      this.tw.run(1.0, (e) => {
        P.front.rotation.x = e * Math.PI / 2;
        P.back.rotation.x = -e * Math.PI / 2;
        P.left.rotation.z = e * Math.PI / 2;
        P.right.rotation.z = -e * Math.PI / 2;
      }, ease.outBounce, 0.12);
      this.confetti.burst(center, isSSR ? 1.5 : 1, isSSR ? 'gold' : 'y2036');
      ex.figure.root.scale.setScalar(0.001);
      ex.clip.constant = 100;
      await this.tw.run(0.9, (e) => {
        ex.figure.root.scale.setScalar(Math.max(0.001, e));
        lights.key.intensity = lerp(keyI * 0.5, keyI, e);
      }, ease.outElastic, 0.15);
      // 纸板慢慢淡出，把舞台让给手办
      this.tw.run(0.8, (e) => b.setOpacity(1 - e), ease.inOutSine, 1.0).then(() => { Object.values(P).forEach((p) => { p.visible = false; }); });
    }

    lights.key.intensity = keyI;
    ex.clip.constant = 100;
    if (ex.aurora) this.tw.run(3.2, (e) => { ex.aurora.userData.mat.uniforms.uAmp.value = lerp(1, 0, e); }, ease.inOutSine, 0.8).then(() => { if (ex.aurora) ex.aurora.visible = false; });

    // 3. 进入把玩
    this.mode = 'inspect';
    this._aim(this._inspectCam());
    hooks.revealed?.();
  }

  async backToShelf() {
    const cyber = this.world === 'cyber';
    const ex = this.exhibit;
    this.mode = 'leaving';
    if (ex) {
      await this.tw.run(cyber ? 0.5 : 0.7, (e) => {
        ex.group.scale.setScalar(1 - e * 0.98);
      }, ease.inOutCubic);
    }
    this._disposeExhibit();
    this.confetti.clear();
    this.chosen = null;
    const list = this.shelves[this.world];
    list.forEach((b, i) => {
      b.reset();
      b.float = 1;
      b.group.rotation.set(0, 0, 0);
      b.group.position.set(b.home.x, b.home.y, b.home.z - 2);
      b.setOpacity(0);
      this.tw.run(cyber ? 0.8 : 1.1, (e) => {
        b.group.position.z = lerp(b.home.z - 2, b.home.z, e);
        b.setOpacity(e);
      }, cyber ? ease.outExpo : ease.outCubic, i * 0.07);
    });
    this.setPanelOffset(0);
    this.zoom = 0;
    this.mode = 'shelf';
    this.layoutShelf();
    this._aim(this.shelfCam);
  }

  _disposeExhibit() {
    if (!this.exhibit) return;
    this.scene.remove(this.exhibit.group);
    const body = this.exhibit.figure.root.getObjectByName('body');
    if (body) body.removeFromParent();
    this.exhibit.group.traverse((o) => {
      o.geometry?.dispose?.();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
    });
    this.exhibit.figure.dispose();
    this.exhibit = null;
  }

  poke() {
    this.squash.value = 0.86;
    this.squash.vel = 0;
  }

  /* 现场暗门 / 外部调用 */
  burstSmall() {
    if (!this.exhibit) return;
    const c = new THREE.Vector3(0, 1.0, 0);
    this.confetti.burst(c, 0.5, this.world);
  }

  /* ---------------- 指针 ---------------- */
  _bindPointer() {
    const el = this.canvas;
    const P = this.pointer;
    const toNdc = (e) => {
      const r = el.getBoundingClientRect();
      this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      P.x = this.ndc.x; P.y = this.ndc.y;
    };
    el.addEventListener('pointerdown', (e) => {
      toNdc(e);
      P.down = true; P.sx = e.clientX; P.sy = e.clientY; P.lx = e.clientX; P.lt = performance.now(); P.moved = 0; P.t0 = P.lt;
      el.setPointerCapture?.(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      toNdc(e);
      if (!P.down) return;
      const now = performance.now();
      const dx = e.clientX - P.lx;
      const dt = Math.max(1, now - P.lt) / 1000;
      P.moved += Math.abs(dx) + Math.abs(e.clientY - P.sy) * 0.2;
      P.lx = e.clientX; P.lt = now;
      if (this.mode === 'inspect') {
        this.yawVel = clamp(dx / dt / 140, -14, 14);
        this.yaw.value += dx * 0.011;
        this.idleTime = 0;
      } else if (this.mode === 'focus' && this.chosen) {
        const v = dx / dt;
        this.chosen.shake.vel += dx * 0.35;
        if (Math.abs(v) > 700) this.cb.onRattle?.(clamp(Math.abs(v) / 3000, 0.15, 1));
      }
    });
    const up = (e) => {
      if (!P.down) return;
      P.down = false;
      const quick = performance.now() - P.t0 < 450 && P.moved < 10;
      if (quick) this._click();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { P.down = false; });
    el.addEventListener('pointerleave', () => { if (!P.down) { P.x = 0; P.y = 0; this.ndc.set(9, 9); } });
    el.addEventListener('wheel', (e) => {
      if (this.mode !== 'inspect') return;
      this.zoom = clamp((this.zoom ?? 0) + e.deltaY * 0.0015, -0.35, 0.5);
    }, { passive: true });
  }

  _pick(objects) {
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.intersectObjects(objects, true)[0];
  }

  _click() {
    if (this.mode === 'shelf') {
      const hit = this._pick(this.shelves[this.world].map((b) => b.group));
      if (hit) {
        const b = hit.object.userData.box;
        if (b) this.cb.onPickBox?.(b.index);
      }
    } else if (this.mode === 'focus') {
      const hit = this.chosen && this._pick([this.chosen.group]);
      if (hit) { this.shakeBox(0.8); this.cb.onRattle?.(0.8); }
    } else if (this.mode === 'inspect' && this.exhibit) {
      const hit = this._pick([this.exhibit.holder]);
      if (hit) { this.poke(); this.cb.onPoke?.(); }
    }
  }

  /* ---------------- 循环 ---------------- */
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.size = { w, h };
    if (this.world) {
      this.layoutShelf();
      if (this.mode === 'inspect') this._aim(this._inspectCam());
      if (this.mode === 'focus') this._aim(this._focusCam());
    }
  }

  /* 调试：在后台标签页里按固定步长推进画面 */
  step(seconds, fps = 60) {
    const n = Math.round(seconds * fps);
    for (let i = 0; i < n; i++) this._frame(1 / fps);
  }

  _frame(fixedDt) {
    const dt = fixedDt ?? Math.min(this.clock.getDelta(), 1 / 20);
    this.time += dt;
    const t = this.time;
    this.tw.update(dt);
    if (!this.world) { this.renderer.render(this.scene, this.camera); return; }
    this.envs[this.world].update(t);

    // 货架悬停
    if (this.mode === 'shelf' && !this.pointer.down && !isTouch()) {
      const hit = this._pick(this.shelves[this.world].map((b) => b.group));
      const hb = hit ? hit.object.userData.box : null;
      if (hb !== this.hoverBox) { this.hoverBox = hb; this.cb.onHoverBox?.(hb ? hb.index : null); }
      this.canvas.style.cursor = hb ? 'pointer' : 'default';
    } else if (this.mode === 'inspect') {
      this.canvas.style.cursor = this.pointer.down ? 'grabbing' : 'grab';
    } else if (this.mode === 'focus') {
      this.canvas.style.cursor = 'ew-resize';
    }
    for (const b of this.shelves[this.world]) {
      const hov = b === this.hoverBox && this.mode === 'shelf';
      b.tiltX.target = hov ? -this.pointer.y * 0.12 : 0;
      b.tiltY.target = hov ? this.pointer.x * 0.25 : 0;
      b.update(t, dt, hov);
    }

    // 展品
    const ex = this.exhibit;
    if (ex) {
      ex.figure.tick?.(t, dt);
      ex.eggs.forEach((e) => e?.tick(t));
      if (ex.base.userData.spin) ex.base.userData.spin.rotation.z = t * 0.12;
      if (this.mode === 'inspect') {
        this.idleTime += dt;
        if (!this.pointer.down) {
          this.yawVel *= Math.exp(-2.4 * dt);
          this.yaw.value += this.yawVel * dt;
          // 松手后慢慢转回正面，再左右轻轻晃，道具上的字始终看得清
          if (this.spot >= 0 || this.idleTime > 2.5) {
            const front = Math.round(this.yaw.value / (Math.PI * 2)) * Math.PI * 2;
            this.yaw.value = damp(this.yaw.value, front + (this.spot >= 0 ? 0 : Math.sin(t * 0.6) * 0.32), this.spot >= 0 ? 4 : 1.4, dt);
          }
        }
      }
      this.squash.target = 1;
      this.squash.step(dt);
      ex.holder.rotation.y = this.yaw.value;
      ex.holder.scale.set(1 + (1 - this.squash.value) * 0.6, this.squash.value, 1 + (1 - this.squash.value) * 0.6);
      if (ex.aurora) { ex.aurora.userData.mat.uniforms.uTime.value = t; ex.aurora.rotation.y = t * 0.2; }
      this._projectHotspots();
    }
    this.sparks.update(dt);
    this.confetti.update(dt);

    // 镜头：阻尼跟随 + 指针视差 + 冲击震动
    const c = this.cam;
    c.pos.x = damp(c.pos.x, c.gPos.x, c.lambda, dt);
    c.pos.y = damp(c.pos.y, c.gPos.y, c.lambda, dt);
    c.pos.z = damp(c.pos.z, c.gPos.z + (this.mode === 'inspect' ? (this.zoom ?? 0) * 3 : 0), c.lambda, dt);
    c.target.lerp(c.gTarget, 1 - Math.exp(-c.lambda * dt));
    c.offset = damp(c.offset, c.gOffset, 4, dt);
    c.offsetY = damp(c.offsetY, c.gOffsetY, 4, dt);
    c.shake = damp(c.shake, 0, 5, dt);
    const par = this.mode === 'inspect' ? 0.08 : 0.35;
    this.camera.position.set(
      c.pos.x + this.pointer.x * par + (Math.random() - 0.5) * c.shake,
      c.pos.y + this.pointer.y * par * 0.5 + (Math.random() - 0.5) * c.shake,
      c.pos.z,
    );
    this.camera.lookAt(c.target);
    const { w, h } = this.size;
    if (Math.abs(c.offset) > 0.5 || Math.abs(c.offsetY) > 0.5) this.camera.setViewOffset(w, h, c.offset, c.offsetY, w, h);
    else this.camera.clearViewOffset();

    this.renderer.render(this.scene, this.camera);
  }

  /* 戳彩蛋道具 */
  playEgg(i) { this.exhibit?.eggs[i]?.play(); }

  _projectHotspots() {
    const ex = this.exhibit;
    if (!ex || this.mode !== 'inspect') { this.cb.onHotspots?.(null); return; }
    const out = [];
    const v = new THREE.Vector3();
    const center = new THREE.Vector3();
    ex.holder.getWorldPosition(center);
    const camDir = new THREE.Vector3().subVectors(this.camera.position, center).setY(0).normalize();
    const { w, h } = this.size;
    ex.hotspots.forEach((p) => {
      v.copy(p);
      ex.holder.localToWorld(v);
      const radial = new THREE.Vector3(v.x - center.x, 0, v.z - center.z);
      const facing = radial.lengthSq() < 0.01 ? 1 : radial.normalize().dot(camDir);
      v.project(this.camera);
      out.push({ x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: facing > -0.15, depth: facing });
    });
    this.cb.onHotspots?.(out);
  }
}
