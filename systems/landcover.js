import {selectTreeLocations,treeKind} from './tree-placement.js';
import {addFloweringCherryGrove} from './flowering-cherry.js';
import {stemGeometry,crownGeometry,leafMaterial} from './tree-geometry.js';
import {addBrockmanTreeMeshes} from './brockman-trees.js';
import {woodlandProxyPoints} from './woodland.js';
import {bindTerrainCloudShadow} from './seattle-sky.js';
// OSM-mapped parks, grass, woodland and tree inventory, draped over USGS DEM.
// Directly adapted from authorized KAIST campus-surface-mesh.js, blob 4c60c67544ac3da492a296d1144c86561896028e.
// The original grid clipping algorithm is preserved; the ES-module adapter
// uses the rendered Seattle DEM geometry instead of KAIST campus bounds.
  function clip(p, distance) {
    if (!p.length) return p;
    const out = [];
    let a = p[p.length - 1],
      d = distance(a);
    for (const b of p) {
      const e = distance(b);
      if (d < 0 !== e < 0) {
        const t = d / (d - e);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (e >= 0) out.push(b);
      a = b;
      d = e;
    }
    return out;
  }
// Face cleanup directly reused from the same authorized KAIST module, blob 3586ccb62d9d28436bc0ba0078d309ef1946ca07.
  // OSM-derived parking/road boundaries may land exactly on grid edges.
  // Keep only real convex faces; repeated endpoints otherwise create zero-area
  // triangles in the ground-marking fan. No terrain heights or source coordinates
  // are changed. Data attribution: https://www.openstreetmap.org/copyright (ODbL).
  function emitFace(p, emit) {
    const clean = [];
    for (const v of p) {
      const last = clean[clean.length - 1];
      if (!last || Math.hypot(v[0] - last[0], v[1] - last[1]) > 1e-9) clean.push(v);
    }
    if (clean.length > 1 && Math.hypot(clean[0][0] - clean.at(-1)[0], clean[0][1] - clean.at(-1)[1]) <= 1e-9) clean.pop();
    if (clean.length < 3) return;
    // Remove intermediate collinear points before downstream fan triangulation.
    for (let i = clean.length - 1; i >= 0 && clean.length >= 3; i--) {
      const a = clean[(i + clean.length - 1) % clean.length], b = clean[i], c = clean[(i + 1) % clean.length];
      const abx = b[0] - a[0], abz = b[1] - a[1], bcx = c[0] - b[0], bcz = c[1] - b[1];
      if (Math.abs(abx * bcz - abz * bcx) <= 1e-10 && abx * bcx + abz * bcz >= 0) clean.splice(i, 1);
    }
    if (clean.length < 3) return;
    const a = clean[0];
    let twiceArea = 0;
    for (let i = 1; i + 1 < clean.length; i++)
      twiceArea += (clean[i][0] - a[0]) * (clean[i+1][1] - a[1]) - (clean[i][1] - a[1]) * (clean[i+1][0] - a[0]);
    if (Math.abs(twiceArea) > 1e-10) emit(clean);
  }
  export function terrainClip(bounds, geometry) {
    const [x0, z0, x1, z1] = bounds,
      { widthSegments: nx, heightSegments: nz } = geometry.parameters;
    const gx = (x1 - x0) / nx,
      gz = (z1 - z0) / nz;
    return function (p, emit) {
      // Scalar footprint bounds directly reused from authorized KAIST world.js
      // (blob 7439aae59643f36aadf3500bd5414c21cdcf3677); avoid coordinate arrays and spread limits.
      if (!Array.isArray(p) || p.length < 3) return;
      // Reject malformed points before the donor's scalar scan. The clipping
      // algorithm still receives the original ring (no coordinate snapping).
      // Indexed access rejects sparse adapter arrays (Array.every skips holes).
      for (const q of p) if (!Array.isArray(q) || q.length < 2 || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) return;
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity; for (const q of p) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); minz = Math.min(minz, q[1]); maxz = Math.max(maxz, q[1]); }
      const xmin=minx,xmax=maxx,zmin=minz,zmax=maxz;
      const startX = Math.max(0, Math.floor((xmin - x0) / gx)),
        endX = Math.min(nx - 1, Math.floor((xmax - x0) / gx));
      const startZ = Math.max(0, Math.floor((zmin - z0) / gz)),
        endZ = Math.min(nz - 1, Math.floor((zmax - z0) / gz));
      for (let z = startZ; z <= endZ; z++) {
        const top = z0 + z * gz;
        let row = zmin < top ? clip(p, (v) => v[1] - top) : p;
        if (zmax > top + gz) row = clip(row, (v) => top + gz - v[1]);
        if (row.length < 3) continue;
        for (let x = startX; x <= endX; x++) {
          const left = x0 + x * gx;
          let cell = xmin < left ? clip(row, (v) => v[0] - left) : row;
          if (xmax > left + gx) cell = clip(cell, (v) => left + gx - v[0]);
          if (cell.length < 3) continue;
          const diagonal = (v) => 1 - (v[0] - left) / gx - (v[1] - top) / gz;
          if (cell.some((v) => diagonal(v) < -1e-7) && cell.some((v) => diagonal(v) > 1e-7)) {
            emitFace(clip(cell, diagonal), emit);
            emitFace(clip(cell, (v) => -diagonal(v)), emit);
          } else emitFace(cell, emit);
        }
      }
    };
  }

export function drapeTriangles(T,geometry,ground,height){
 const p=geometry.attributes.position,idx=geometry.index;
 const gp=ground.attributes.position;
 const drape=terrainClip([gp.getX(0),gp.getZ(0),gp.getX(gp.count-1),gp.getZ(gp.count-1)],ground);
 const vertices=[],indices=[],cache=new Map();
 const point=i=>[p.getX(i),p.getZ(i)];
 function vertex(q){
  const key=Math.round(q[0]*1e5)+','+Math.round(q[1]*1e5);
  if(cache.has(key))return cache.get(key);
  const i=vertices.length/3;vertices.push(q[0],height(q[0],q[1])+.045,q[1]);cache.set(key,i);return i;
 }
 for(let i=0,n=idx?idx.count:p.count;i<n;i+=3){
  const a=point(idx?idx.getX(i):i),b=point(idx?idx.getX(i+1):i+1),c=point(idx?idx.getX(i+2):i+2);
  drape([a,b,c],ring=>{
   for(let j=1;j+1<ring.length;j++){
    const a=ring[0],b=ring[j],c=ring[j+1];
    if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))<1e-8)continue;
    const ia=vertex(a),ib=vertex(b),ic=vertex(c);
    if(ia!==ib&&ib!==ic&&ic!==ia)indices.push(ia,ib,ic);
   }
  });
 }
 const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(vertices,3));out.setIndex(indices);return out;
}
// Arc-length tree-row sampling adapted directly from KAIST campus-planting.js,
// blob 6236eff7aced5291577c7d4d029bfebc2f53d5b4 (maintainer-authorized).
// Validate input, omit single-point ways, retain Seattle coordinates. Row samples
// are visual estimates; OSM tree nodes are separately counted and preferred.
export function walkLine(points, spacing, place) {
  if (!Number.isFinite(spacing) || spacing<=0) throw new RangeError("Invalid tree spacing");
  if (!Array.isArray(points) || points.length<2) return;
  // Validate the entire way before emitting any trees, including missing slots.
  for (const p of points) if (!Array.isArray(p) || p.length!==2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return;
  let next = spacing * 0.5;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    for (; next < len; next += spacing)
      place(a[0] + (next * dx) / len, a[1] + (next * dz) / len, -dz / len, dx / len);
    next -= len;
  }
}

// Sector grouping directly adapted from KAIST campus-planting.js, blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5.
// Use independent Three.js instance buffers instead of hidden parent buffers:
// UW has no donor K.trees parent API. Preserve original per-kind indices,
// terrain heights, species geometry and instance transforms across sectors.
// Directly adapted from KAIST campus-planting.js (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5), canopy sector LOD.
// Instance matrices remain in absolute Seattle coordinates; the parent offset is
// cancelled on both children. The donor's hysteresis and near-side distance are retained.
export function treeSectorLOD(T,mesh,farGeometry){
 const lod=new T.LOD(),far=new T.InstancedMesh(farGeometry,mesh.material,0);
 far.count=mesh.count;
 far.instanceMatrix=mesh.instanceMatrix;
 far.instanceColor=mesh.instanceColor;
 far.name=mesh.name+'-distant';
 far.castShadow=mesh.castShadow;far.receiveShadow=mesh.receiveShadow;
 far.computeBoundingSphere();
 lod.position.copy(mesh.boundingSphere.center);
 mesh.position.copy(lod.position).negate();
 far.position.copy(mesh.position);
 lod.addLevel(mesh,0);
 lod.addLevel(far,mesh.boundingSphere.radius+220,.12);
 // Three.js LOD initially leaves both children visible until the first render.
 far.visible=false;
 return lod;
}
// Per-instance canopy hues directly adapted from KAIST campus-planting.js
// (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5): coordinate-seeded hue index.
// Seattle-specific visual palettes are estimates, not surveyed foliage colors.
// Donor canopy rotation (q.setFromAxisAngle(up, r * 2 * Math.PI)) also keeps
// non-cherry silhouettes stable across OSM reorderings; preserve Quad cherry poses.
export function treeCanopyHues(T,kind){
 const hues=kind==='evergreen'?['#315d45','#2c5542','#39694b','#365f4e','#3d6650','#2e5848']:
  kind==='deciduous'?['#527e4d','#5c8551','#63894f','#4c764a','#597c48','#648b59']:null;
 return hues&&hues.map(s=>new T.Color(s));
}
export function addTreeSectorMeshes(T,scene,pts,kind,height,trunkGeometry,crownGeometry,trunkMat,canopyMat,distant=null){
 const sectors=new Map();
 for(const [i,tree] of pts.entries()){
  const key=Math.floor(tree[0]/240)+","+Math.floor(tree[1]/240);
  if(!sectors.has(key))sectors.set(key,[]);
  sectors.get(key).push({tree,i});
 }
 const cherry=kind==='cherry',evergreen=kind==='evergreen',o=new T.Object3D(),hues=treeCanopyHues(T,kind);
 for(const [key,sector] of sectors){
  const trunks=new T.InstancedMesh(trunkGeometry,trunkMat,sector.length);
  const crowns=new T.InstancedMesh(crownGeometry,canopyMat,sector.length);
  sector.forEach(({tree:[x,z],i},slot)=>{
   const y=height(x,z);
   const r=Math.abs(Math.sin(x*18.31+z*71.73)*613.39)%1;
   const variation=.8+.35*r;
   const size=cherry?1:variation*(evergreen?1.35:1.1);
   o.position.set(x,y+(cherry?1.35:-.035),z);o.scale.set(size,size,size);o.rotation.y=cherry?(i*2.399)%6.28:r*2*Math.PI;o.updateMatrix();trunks.setMatrixAt(slot,o.matrix);
   o.position.set(x,y+(cherry?4.3:evergreen?6.6*size:5.2*size),z);
   o.scale.set(cherry?1.25:evergreen?1.85*size:2.6*size,cherry?1.05:evergreen?3.7*size:2.3*size,cherry?1.2:evergreen?1.85*size:2.4*size);
   o.updateMatrix();crowns.setMatrixAt(slot,o.matrix);
   if(hues)crowns.setColorAt(slot,hues[Math.floor(r*hues.length)]);
  });
  trunks.instanceMatrix.needsUpdate=crowns.instanceMatrix.needsUpdate=true;
  if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;
  trunks.computeBoundingSphere();crowns.computeBoundingSphere();
  trunks.name='Woodland and mapped tree trunks '+kind+' '+key;
  crowns.name='Woodland and mapped '+kind+' canopies '+key;
  if(distant&&!cherry)scene.add(treeSectorLOD(T,trunks,distant.trunk),treeSectorLOD(T,crowns,distant.crown));
  else scene.add(trunks,crowns);
 }
 return sectors.size;
}

// Apply the existing woodland.js OSM ring guard before either ground meshes or
// visual woodland proxies. Reject corrupt inputs without inventing coordinates.
export function validParcelRing(p){
 if(!Array.isArray(p)||p.length<4)return false;
 // Array.every skips missing slots. Check both coordinates explicitly before
 // passing the ring to Three.Shape or the woodland sampler.
 for(const q of p)if(!Array.isArray(q)||q.length!==2||!Number.isFinite(q[0])||!Number.isFinite(q[1]))return false;
 if(p[0][0]!==p.at(-1)[0]||p[0][1]!==p.at(-1)[1])return false;
 // Same translated triangle-fan area check as KAIST campus-surface-mesh.js
 // (blob 3586ccb62d9d28436bc0ba0078d309ef1946ca07) and UW NHD validation.
 // Reject collapsed rings before allocating geometry; not a topology audit.
 const a=p[0];let twiceArea=0;
 for(let i=1;i+1<p.length;i++)
  twiceArea+=(p[i][0]-a[0])*(p[i+1][1]-a[1])-(p[i][1]-a[1])*(p[i+1][0]-a[0]);
 return Number.isFinite(twiceArea)&&Math.abs(twiceArea)>1e-10;
}

// Direct typed-buffer writes reuse the SNU index.html particle-update pattern
// (blob be9460f7ea1049cc1b0857d80fa3a509ec7be1d9), also used in terrain.js.
// Retain the same per-vertex DEM height, noise and color rounding.
export function colorParcelVertices(pos,colors,base,height){
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,height(x,z)+.045);
  const noise=.965+.035*Math.sin(x*.19+z*.07)*Math.cos(z*.13),k=i*3;
  colors[k]=base.r*noise;colors[k+1]=base.g*noise;colors[k+2]=base.b*noise;
 }
}

export function addLandcover(T,scene,data,height,blocked=()=>false,ground=null,guide=[],skyUniforms=null){
 const palette={grass:0x719568,meadow:0x829d68,forest:0x496d50,wood:0x527756,scrub:0x788e5d,heath:0x8c9b66,wetland:0x587d6c,park:0x7d9b69,garden:0x7b9a66,pitch:0x6d9669,recreation_ground:0x77976b,playground:0x9a9a71,orchard:0x6b8d5b,allotments:0x8ba36e,cemetery:0x6b8864};
 // Reconcile UW PR #92 with the current guide-tree and cherry integration.
 // Shared-material pattern: SNU gfx-plus.js (blob ff308c10f4c1d81ab785b457daf4880bcd008552)
 // and KAIST campus-planting.js (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5).
 // Vertex colors remain per parcel; allocate lazily and only within this scene build.
 let areaMaterial=null;
 const groups=new Map();
 const areas=(data.areas||[]).filter(a=>validParcelRing(a?.points));
 for(const a of areas){
  const t=a.tags||{},kind=t.leisure||t.landuse||t.natural;
  if(!Object.hasOwn(palette,kind))continue;
  const color=palette[kind],p=a.points;
  const shape=new T.Shape();p.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  let g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);
  if(ground){const flat=g;g=drapeTriangles(T,flat,ground,height);flat.dispose();}
  const pos=g.attributes.position;if(!pos.count||(g.index&&g.index.count<3)){g.dispose();continue;}const colors=new Float32Array(pos.count*3),base=new T.Color(color);
  colorParcelVertices(pos,colors,base,height);
  g.setAttribute('color',new T.BufferAttribute(colors,3));g.computeVertexNormals();
  // Share the already ported SNU cloud projection with the underlying DEM and streets.
  // Bind once per scene, preserving all mapped parcel geometry and vertex colors.
  if(!areaMaterial){
   areaMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
   bindTerrainCloudShadow(T,areaMaterial,skyUniforms);
  }
  const mesh=new T.Mesh(g,areaMaterial);mesh.name='OSM '+kind+' area';scene.add(mesh);groups.set(kind,(groups.get(kind)||0)+1);
 }
 const unique=selectTreeLocations(data.trees,data.treeRows,blocked,walkLine);
 const treeKinds={evergreen:[],deciduous:[]};
 const cherries=[];
 for(const t of unique){
  const kind=treeKind(t.tags);
  if(kind==='cherry'){cherries.push(t);continue;}
  if(guide.some(({point})=>Math.hypot(point[0]-t.point[0],point[1]-t.point[1])<3.2))continue;
  treeKinds[kind].push(t.point);
 }
 // Wood/forest polygons supply visual canopy coverage when individual OSM nodes are sparse.
 // Keep the source counts separate: proxy trees must never be reported as mapped nodes.
 const proxies=woodlandProxyPoints(areas,data.roads,blocked,[...unique,...guide].map(t=>t.point));
 for(const p of proxies)treeKinds[p.kind].push(p.point);
 addFloweringCherryGrove(T,scene,cherries,height,()=>.58,skyUniforms);
 const branchTrunk=stemGeometry(T,false),farTrunk=stemGeometry(T,true,true);
 const trunkMat=new T.MeshStandardMaterial({color:0x655044,roughness:1});
 // SNU render.js cloud projection (blob e0679459056295355aa10351d13bae1f41f12089)
 // composes with the KAIST-derived foliage hook. Keep scene-local sharing across LODs.
 bindTerrainCloudShadow(T,trunkMat,skyUniforms);
 // Like the KAIST canopy batch (campus-planting.js, blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5),
 // share one foliage material and procedural texture. Species differences are
 // already carried by the per-instance color and transform.
 let sharedCanopyMat=null,treeSectors=0;
 function canopyMaterial(){
  if(!sharedCanopyMat){
   sharedCanopyMat=leafMaterial(T,0xffffff);
   bindTerrainCloudShadow(T,sharedCanopyMat,skyUniforms);
  }
  return sharedCanopyMat;
 }
 if(guide.length){
  addBrockmanTreeMeshes(T,scene,guide,height,trunkMat,canopyMaterial());
 }
 for(const [kind,pts] of Object.entries(treeKinds)){if(!pts.length)continue;
  // Per-instance colors are already linearized by Three.Color. A white base
  // avoids multiplying the Seattle palette by a second dark green tint.
  const canopyMat=canopyMaterial();
  const conifer=kind==='evergreen';
  const crown=crownGeometry(T,false,false,conifer);
  const distant={trunk:farTrunk,crown:crownGeometry(T,true,true,conifer)};
  treeSectors+=addTreeSectorMeshes(T,scene,pts,kind,height,branchTrunk,crown,trunkMat,canopyMat,distant);
 }

 return {areas:[...groups.entries()].reduce((a,[k,v])=>(a[k]=v,a),{}),trees:unique.filter(t=>!t.rowSample).length,guideTrees:guide.length,cherries:cherries.length,treeRowSamples:unique.filter(t=>t.rowSample).length,woodlandProxyTrees:proxies.length,treeSectors,treeNodeInventory:(data.trees||[]).length,treeRowInventory:(data.treeRows||[]).length};
}
