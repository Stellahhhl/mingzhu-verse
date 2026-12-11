/* 立绘：离屏把 8 款手办各渲染一次，拆盒页的包装、图鉴、海报都用这一份。 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOXES } from './config.js';
import { makeModel } from './models.js';

const copy = (src) => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; };
const tint = (src, color) => { const c = copy(src), g = c.getContext('2d'); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c; };

export async function shootPortraits() {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(480, 600, false); r.setClearColor(0, 0);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight(0xfff4e4, 2.3); key.position.set(-2.2, 3.6, 5);
  scene.add(key, new THREE.HemisphereLight(0xdfe5ff, 0x6a70b0, 1.1));
  const cam = new THREE.PerspectiveCamera(24, 0.8, 0.1, 40);
  const out = { full: {}, body: {}, bust: {}, shadow: null, tint };
  const shot = (y, d, look) => { cam.position.set(0, y, d); cam.lookAt(0, look, 0); r.render(scene, cam); return copy(canvas); };
  for (const def of BOXES) {
    const f = makeModel(def);
    await f.ready;
    f.tick(1.2, 0.2);
    f.root.rotation.y = -0.22;
    scene.add(f.root);
    out.full[def.id] = shot(1.1, 6.1, 1.0);
    f.root.children.forEach((o) => { if (o.name !== 'body') o.visible = false; });
    out.body[def.id] = shot(1.1, 5.2, 1.0);
    out.bust[def.id] = shot(1.3, 3.3, 1.26);
    if (def.id === 'cyber-listen') { f.root.rotation.y = 0; out.shadow = shot(1.05, 5.0, 0.94); }
    scene.remove(f.root);
    f.dispose();
    await new Promise((res) => setTimeout(res, 0));
  }
  pm.dispose(); r.dispose(); r.forceContextLoss();
  return out;
}
