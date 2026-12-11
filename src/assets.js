import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getToonGradient } from './shaders.js';

const INK_LINE_MAT = new THREE.LineBasicMaterial({ color: 0x141821 });

const ASSET_PATHS = {
  'sedan': 'car/sedan.glb',
  'suv': 'car/suv.glb',
  'taxi': 'car/taxi.glb',
  'hatchback-sports': 'car/hatchback-sports.glb',
  'van': 'car/van.glb',
  'delivery': 'car/delivery.glb',
  'building-a': 'city-commercial/building-a.glb',
  'building-b': 'city-commercial/building-b.glb',
  'building-d': 'city-commercial/building-d.glb',
  'building-f': 'city-commercial/building-f.glb',
  'building-skyscraper-a': 'city-commercial/building-skyscraper-a.glb',
  'building-skyscraper-b': 'city-commercial/building-skyscraper-b.glb',
  'building-type-a': 'city-suburban/building-type-a.glb',
  'building-type-c': 'city-suburban/building-type-c.glb',
  'building-type-e': 'city-suburban/building-type-e.glb',
  'tree-large': 'city-suburban/tree-large.glb',
  'tree-small': 'city-suburban/tree-small.glb',
  'light-curved': 'city-roads/light-curved.glb',
  'character-male-a': 'mini-characters/character-male-a.glb',
  'cup-coffee': 'food/cup-coffee.glb',
  'satelliteDish_detailed': 'space/satelliteDish_detailed.glb',
};

// Cache pre-baked merged geometry + pre-baked ink EdgesGeometry + shared ToonMaterial per asset!
const _bakedCache = new Map();
const _rawSkinnedCache = new Map();

function bakeStaticAsset(rootScene, edgeThreshold = 26) {
  rootScene.updateMatrixWorld(true);
  const geos = [];
  let sharedMat = null;

  rootScene.traverse((child) => {
    if (!child.isMesh || !child.geometry) return;
    if (!sharedMat) {
      const oldMat = child.material;
      sharedMat = new THREE.MeshToonMaterial({
        color: oldMat && oldMat.color ? oldMat.color.clone() : new THREE.Color(0xffffff),
        map: oldMat && oldMat.map ? oldMat.map : null,
        gradientMap: getToonGradient(),
      });
      if (sharedMat.map) {
        sharedMat.map.colorSpace = THREE.SRGBColorSpace;
      }
    }
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    g.applyMatrix4(child.matrixWorld);
    // Keep only position, normal, uv so mergeGeometries never fails on mismatched attributes
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    geos.push(g);
  });

  if (geos.length === 0) return null;
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  merged.computeBoundingBox();

  // Compute ink EdgesGeometry ONCE per asset (shared across all clones!)
  const edgeGeo = new THREE.EdgesGeometry(merged, edgeThreshold);
  return { merged, edgeGeo, material: sharedMat, box: merged.boundingBox.clone() };
}

export async function loadAllAssets() {
  const loader = new GLTFLoader();
  await Promise.all(
    Object.entries(ASSET_PATHS).map(
      ([name, relPath]) =>
        new Promise((resolve, reject) => {
          loader.load(
            `./assets/models/${relPath}`,
            (gltf) => {
              let hasSkinned = false;
              gltf.scene.traverse((c) => {
                if (c.isSkinnedMesh) hasSkinned = true;
              });
              if (hasSkinned) {
                _rawSkinnedCache.set(name, gltf.scene);
              } else {
                const baked = bakeStaticAsset(gltf.scene, 26);
                if (baked) _bakedCache.set(name, baked);
              }
              resolve();
            },
            undefined,
            (err) => reject(new Error(`Failed to load ${relPath}: ${err}`))
          );
        })
    )
  );
}

/**
 * Spawns an ultra-fast pre-merged Kenney GLB (1 mesh + 1 shared ink LineSegments = 2 draw calls!)
 */
export function spawnAsset(
  name,
  {
    targetHeight = null,
    targetLength = null,
    scale = 1.0,
    addEdges = true,
    groundAlign = true,
    castShadow = true,
  } = {}
) {
  const wrapper = new THREE.Group();

  if (_bakedCache.has(name)) {
    const { merged, edgeGeo, material, box } = _bakedCache.get(name);
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    let s = scale;
    if (targetHeight && size.y > 0.001) {
      s = targetHeight / size.y;
    } else if (targetLength && Math.max(size.x, size.z) > 0.001) {
      s = targetLength / Math.max(size.x, size.z);
    }

    const inner = new THREE.Group();
    inner.add(mesh);
    if (addEdges) {
      inner.add(new THREE.LineSegments(edgeGeo, INK_LINE_MAT));
    }
    inner.scale.setScalar(s);
    inner.position.set(-center.x * s, groundAlign ? -box.min.y * s : -center.y * s, -center.z * s);
    wrapper.add(inner);
    return wrapper;
  }

  // Fallback for SkinnedMesh characters (character-male-a)
  const src = _rawSkinnedCache.get(name);
  if (!src) throw new Error(`Asset not loaded: ${name}`);

  const clone = SkeletonUtils.clone(src);
  clone.traverse((m) => {
    if (m.isMesh) {
      const oldMat = m.material;
      const toon = new THREE.MeshToonMaterial({
        color: oldMat && oldMat.color ? oldMat.color.clone() : new THREE.Color(0xffffff),
        map: oldMat && oldMat.map ? oldMat.map : null,
        gradientMap: getToonGradient(),
      });
      if (toon.map) toon.map.colorSpace = THREE.SRGBColorSpace;
      m.material = toon;
      m.castShadow = castShadow;
      m.receiveShadow = true;
    }
  });

  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  let s = scale;
  if (targetHeight && size.y > 0.001) s = targetHeight / size.y;
  clone.scale.setScalar(s);

  clone.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(clone);
  const center2 = new THREE.Vector3();
  box2.getCenter(center2);
  clone.position.set(-center2.x, groundAlign ? -box2.min.y : -center2.y, -center2.z);
  wrapper.add(clone);
  return wrapper;
}
