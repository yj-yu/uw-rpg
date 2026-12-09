// Detached Three.js LOD adapter; original metric geometry, no scene or collision registration.
import {makePinnacle} from './suzzallo-south-pinnacle.mjs';
import {makePinnacleBatch} from './suzzallo-pinnacle-batch.mjs';
export function createPinnacleRenderLOD(THREE, entry, site, origin, anchors, probeSupport, options = {}) {
  const { distance = 65, hysteresis = .12, castShadow = true, receiveShadow = true } = options;
  if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(hysteresis) || hysteresis < 0 || hysteresis >= 1) return null;
  const batch = makePinnacleBatch(entry, site, origin, anchors, probeSupport, 'high');
  if (!batch) return null;
  // One support pass; both LODs share the exact verified transforms.
  // The detached LOD root must be attached to an identity world-space parent.
  const center = [0, 0, 0];
  for (let i = 0; i < batch.count; i++) for (let k = 0; k < 3; k++) center[k] += batch.matrices[i * 16 + 12 + k] / batch.count;
  const lod = new THREE.LOD();
  lod.name = batch.name;
  lod.position.set(...center);
  const build = (data, detail) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
    geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
    if (data.colors) geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 4, data.colorNormalized));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    // Exact linear base color and PBR values of the existing component GLBs.
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setRGB(.61, .55, .46), roughness: .8, metalness: 0,
      vertexColors: data.colors !== null
    });
    const mesh = new THREE.InstancedMesh(geometry, material, batch.count);
    mesh.name = `${batch.name} ${detail}`;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < batch.count; i++) {
      matrix.fromArray(batch.matrices, i * 16);
      for (let k = 0; k < 3; k++) matrix.elements[12 + k] -= center[k];
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    return mesh;
  };
  const high = build(batch.geometry, 'high');
  const low = build(makePinnacle('low'), 'low');
  lod.addLevel(high, 0);
  lod.addLevel(low, distance, hysteresis);
  high.visible = true;
  low.visible = false;
  let disposed = false;
  return { object: lod, high, low, dispose() {
    if (disposed) return;
    disposed = true;
    lod.removeFromParent();
    // Three.LOD retains its level table independently of Object3D.children.
    // Clear it before freeing GPU resources so a retained root cannot raycast
    // disposed meshes or reactivate them on a subsequent camera update.
    lod.autoUpdate = false;
    lod.levels.length = 0;
    for (const mesh of [high, low]) {
      mesh.visible = false;
      lod.remove(mesh);
      mesh.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  } };
}
