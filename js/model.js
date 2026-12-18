/* 真模型（.glb）加载：首页和拆盒页共用。统一缩放到高 2、脚踩 y=0、脸朝 +Z。 */
import * as THREE from 'three';
import { makeEgg } from './eggs.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
export async function loadModel(def, wait = 20000) {
  let timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('超时')), wait); });
  const gltf = await Promise.race([loader.loadAsync(def.model), late]).finally(() => clearTimeout(timer));
  const root = new THREE.Group(), model = gltf.scene;
  model.rotation.y = def.modelRotY || 0;      // 有的模型脸不朝 +Z，在 config 里填角度转正
  const box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(2 / Math.max(box.getSize(new THREE.Vector3()).y, 0.0001));
  box.setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.set(-c.x, -box.min.y, -c.z);
  // 双面渲染：模型表面有小破洞时，不会透出背景
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.material.side = THREE.DoubleSide; } });
  root.add(model);
  if (def.cut) trim(root, def.cut);
  (def.extra || []).forEach((p) => root.add(makeEgg(p).root));
  (def.signs || []).forEach((s) => root.add(sign(s)));
  let mixer = null;
  if (gltf.animations?.length) { mixer = new THREE.AnimationMixer(model); mixer.clipAction(gltf.animations[0]).play(); }
  return { root, tick: (t, dt) => mixer?.update(dt) };
}

/* cut：模型里和台词无关的道具，用几个方框 [[x,y,z] 最小角, [x,y,z] 最大角] 圈出来，整块去掉 */
function trim(root, boxes) {
  const zones = boxes.map(([a, b]) => new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b))), v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, p = g.attributes.position, n = p.count, hit = new Uint8Array(n);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (zones.some((z) => z.containsPoint(v))) hit[i] = 1; }
    const id = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), keep = [];
    for (let i = 0; i < id.length; i += 3) if (!(hit[id[i]] && hit[id[i + 1]] && hit[id[i + 2]])) keep.push(id[i], id[i + 1], id[i + 2]);
    g.setIndex(keep);
  });
}
/* signs：模型自带的招牌字是糊的，用一块写清楚的牌子盖住 */
function sign({ text, w, h, at, rx = 0, ry = 0, bg = '#f3dfb4', fg = '#4a2a14' }) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), L = text.split('\n');
  c.width = 512; c.height = Math.round(512 * h / w);
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 36); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const px = Math.min(c.height / L.length * 0.74, c.width * 0.86 / Math.max(...L.map((l) => l.length)));
  g.font = `700 ${px}px "MZ Round", "PingFang SC", sans-serif`;
  L.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (L.length - 1) / 2) * px * 1.16));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.8, transparent: true, side: THREE.DoubleSide }));
  m.position.set(...at); m.rotation.set(rx, ry, 0, 'YXZ');
  return m;
}

/* 模型没下载下来时的替身：同一个模型拍的立绘，始终朝着镜头。 */
export async function loadStandee(def) {
  const map = await new THREE.TextureLoader().loadAsync(`assets/img/face/${def.id}-full.webp?v=36`);
  map.colorSpace = THREE.SRGBColorSpace;
  const root = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2.2446, 2.8058), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  plane.position.y = 1.25;
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  root.add(plane);
  return { root, tick() {}, face(camera) {
    root.getWorldPosition(at);
    turn.setFromAxisAngle(up, Math.atan2(camera.position.x - at.x, camera.position.z - at.z));
    plane.quaternion.copy(root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
  } };
}
