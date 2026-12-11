import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const files = new Map();

function loadFile(url) {
  if (!files.has(url)) {
    files.set(url, loader.loadAsync(url).catch((error) => {
      files.delete(url);
      throw error;
    }));
  }
  return files.get(url);
}

export function makeModel(def, { silhouette, independentMaterials = false } = {}) {
  const root = new THREE.Group();
  const materials = new Set();
  let disposed = false;
  let mixer;
  const ready = def.model ? loadFile(def.model).then(({ scene, animations }) => {
    if (disposed) return;
    const model = scene.clone();
    const body = new THREE.Group();
    body.name = 'body';
    body.add(model);
    model.rotation.y = def.modelRotY ?? 0;
    const box = new THREE.Box3().setFromObject(model);
    model.scale.multiplyScalar(2 / Math.max(box.max.y - box.min.y, 0.0001));
    box.setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    model.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
    model.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const convert = (material) => {
        if (silhouette) return silhouette;
        if (!independentMaterials) return material;
        const copy = material.clone();
        materials.add(copy);
        return copy;
      };
      object.material = Array.isArray(object.material) ? object.material.map(convert) : convert(object.material);
    });
    root.add(body);
    if (animations.length) {
      mixer = new THREE.AnimationMixer(model);
      mixer.clipAction(animations[0]).play();
    }
  }).catch((error) => console.warn('[MINGZHU] 模型加载失败', def.model, error)) : Promise.resolve();
  return {
    def, root, ready, tick: (_time, delta) => mixer?.update(delta),
    dispose() {
      disposed = true;
      mixer?.stopAllAction();
      root.clear();
      materials.forEach((material) => material.dispose());
    },
  };
}
