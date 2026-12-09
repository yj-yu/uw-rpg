// Suzzallo-only adapter from the existing registered native model to the batch support contract.
// The integration owner must provide the authoritative root (not the scene or a fallback box).
const SITE='relation/2955450';
export function createNativePinnacleSupport(THREE, entry, nativeRoot, options = {}) {
  const {maxSlopeDegrees=5}=options;
  if(entry?.id!==SITE||entry.name!=='Suzzallo Library'||entry.glbFile!=='suzzallo-library.glb'||entry.source!=='landmark'||
      entry.hasPinnacleBatch!==false||!nativeRoot?.isObject3D||!Number.isFinite(maxSlopeDegrees)||maxSlopeDegrees<0||maxSlopeDegrees>15) return null;
  const minUp=Math.cos(maxSlopeDegrees*Math.PI/180);
  const ray=new THREE.Raycaster(), origin=new THREE.Vector3(), down=new THREE.Vector3(0,-1,0);
  const normal=new THREE.Vector3(), normalMatrix=new THREE.Matrix3();
  // Resolve once per placement attempt; call again if native model transforms change.
  nativeRoot.updateWorldMatrix(true,true);
  const meshes=[], originals=new Map();
  let unsupported=false;
  // Raycast detached, two-sided proxies so a back-facing upper roof cannot hide a lower floor.
  // Share the existing geometry; never mutate the live model's materials, side or transforms.
  const rayMaterial={side:THREE.DoubleSide};
  // Invisible ancestors are excluded. Do not accept skinned/instanced or degenerate transforms.
  for(let p=nativeRoot.parent;p;p=p.parent) if(p.visible===false) return null;
  nativeRoot.traverseVisible(o=>{
    if(!o.isMesh)return;
    const det=o.matrixWorld.determinant();
    if(o.isSkinnedMesh||o.isInstancedMesh||!o.geometry?.attributes?.position||
        !Number.isFinite(det)||det<=1e-10||o.morphTargetInfluences?.some(v=>v!==0)){
      unsupported=true;return;
    }
    const material=Array.isArray(o.material)?Array.from(o.material,()=>rayMaterial):rayMaterial;
    const proxy=new THREE.Mesh(o.geometry,material);
    proxy.matrixWorld.copy(o.matrixWorld);
    meshes.push(proxy);originals.set(proxy,o);
  });
  if(unsupported||!meshes.length) return null;
  const bounds=new THREE.Box3();
  for(const m of meshes){
    if(!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    if(m.geometry.boundingBox) bounds.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
  }
  if(bounds.isEmpty()||![bounds.min.x,bounds.min.y,bounds.min.z,bounds.max.x,bounds.max.y,bounds.max.z].every(Number.isFinite))return null;
  const top=bounds.max.y+1;
  ray.near=0;ray.far=top-bounds.min.y+1;
  return (x,z)=>{
    if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.min.x||x>bounds.max.x||z<bounds.min.z||z>bounds.max.z)return null;
    origin.set(x,top,z);ray.set(origin,down);
    const hits=ray.intersectObjects(meshes,false);
    if(!hits.length)return null;
    const first=hits[0];
    if(!Number.isFinite(first.distance)||!Number.isFinite(first.point?.y))return null;
    // Coplanar roof/trim layers can tie. Reject any ambiguous upper layer regardless
    // of traversal order, while allowing coincident triangles of valid opaque masonry.
    // One micrometre is a numerical tie tolerance, not a surveyed roof clearance.
    for(const hit of hits){
      if(!Number.isFinite(hit.distance))return null;
      if(hit.distance-first.distance>1e-6)break;
      const original=originals.get(hit.object);
      const mat=Array.isArray(original.material)?original.material[hit.face?.materialIndex]:original.material;
      if(!hit.face?.normal||!mat||mat.visible===false||mat.transparent===true||mat.opacity!==1||
          mat.alphaTest>0||mat.alphaMap||mat.transmission>0||!Number.isFinite(hit.point?.y))return null;
      normalMatrix.getNormalMatrix(hit.object.matrixWorld);
      normal.copy(hit.face.normal).applyNormalMatrix(normalMatrix);
      if(!Number.isFinite(normal.y)||normal.y<minUp-1e-8)return null;
    }
    return {id:SITE,source:'native-landmark',y:first.point.y};
  };
}
