import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {woodlandProxyPoints} from '../systems/woodland.js';
import {stemGeometry,crownGeometry} from '../systems/tree-geometry.js';

const a={id:7,tags:{natural:'wood',leaf_type:'broadleaved'},points:[[-48,-48],[48,-48],[48,48],[-48,48],[-48,-48]]};
const road={tags:{highway:'residential'},points:[[-50,0],[50,0]]};
const occupied=[[12,24]],blocked=(x,z)=>x<0;
const points=woodlandProxyPoints([a],[road],blocked,occupied);
assert(points.length>0);
assert(points.every(p=>p.point[0]>=0&&Math.abs(p.point[1])>=7));
assert(points.every(p=>Math.hypot(p.point[0]-12,p.point[1]-24)>=8));
assert(points.every(p=>p.areaId===7&&p.kind==='deciduous'));
assert.deepEqual(points,woodlandProxyPoints([a],[road],blocked,occupied));
assert.equal(woodlandProxyPoints([{...a,tags:{leisure:'park'}}],[],()=>false,[]).length,0);
assert.equal(woodlandProxyPoints([{...a,points:a.points.slice(0,4)}],[],()=>false,[]).length,0);
for(const make of [stemGeometry,crownGeometry]){
 const g=make(T,false);
 assert(g.attributes.position.count>0);
 assert.equal(g.attributes.position.count,g.attributes.normal.count);
 assert(g.attributes.position.array.every(Number.isFinite));
 g.computeBoundingBox();assert(!g.boundingBox.isEmpty());g.dispose();
}
const w=JSON.parse(fs.readFileSync('data/world.json','utf8'));
const source=w.areas.filter(a=>a.tags?.natural==='wood'||a.tags?.landuse==='forest');
const actual=woodlandProxyPoints(w.areas,w.roads,()=>false,(w.trees||[]).map(t=>t.point));
assert(source.length>0&&actual.length>0);
assert(actual.every(p=>source.some(a=>a.id===p.areaId)));
console.log('OSM woodland polygon placement and KAIST geometry checks passed:',source.length,'source polygons,',actual.length,'candidate proxies before collision rejection (not surveyed trees)');

// Segment subdivision must not change the visible row spacing.
const {walkLine}=await import('../systems/landcover.js');
const samples=(p,s=8)=>{const out=[];walkLine(p,s,(x,z)=>out.push([x,z]));return out};
assert.deepEqual(samples([[0,0],[24,0]]),[[4,0],[12,0],[20,0]]);
assert.deepEqual(samples([[0,0],[3,0],[7,0],[24,0]]),[[4,0],[12,0],[20,0]]);
assert.deepEqual(samples([[0,0],[4,0],[4,12]]),[[4,0],[4,8]]);
assert.deepEqual(samples([[0,0],[0,0],[16,0]]),[[4,0],[12,0]]);
assert.deepEqual(samples([[0,0],[3,0]]),[]);
assert.deepEqual(samples([[0,0],[NaN,0],[20,0]]),[]);
assert.deepEqual(samples([[0,0]]),[]);
assert.throws(()=>samples([[0,0],[10,0]],0),RangeError);
console.log('Eight continuous tree-row sampling checks passed');

const {selectTreeLocations,treeKind}=await import('../systems/tree-placement.js');
assert.equal(treeKind({leaf_type:'needleleaved'}),'evergreen');
assert.equal(treeKind({genus:'Pseudotsuga'}),'evergreen');
assert.equal(treeKind({species:'Prunus serrulata'}),'cherry');
assert.equal(treeKind({leaf_type:'broadleaved',leaf_cycle:'evergreen'}),'deciduous');
assert.equal(treeKind({}),'deciduous');
const exact=[{id:1,point:[0,0]},{id:2,point:[1,0]},{id:1,point:[20,0]},{id:3,point:[NaN,0]},{id:4,point:[9,0]}];
const selected=selectTreeLocations(exact,[{id:8,points:[[0,0],[24,0]]}],x=>x===9,walkLine);
assert.deepEqual(selected.filter(t=>!t.rowSample).map(t=>t.id),[1,2]);
assert.deepEqual(selected.filter(t=>t.rowSample).map(t=>t.point),[[12,0],[20,0]]);
assert(selected.some(t=>t.point[0]===1));
assert(selected.every(t=>Number.isFinite(t.point[0])));
console.log('Mapped node priority and tree tag classification passed');

// Exercise the exact imported shader hook and texture adapter without requiring a DOM.
const {leafMaterial}=await import('../systems/tree-geometry.js');
let ellipses=0;
const fakeCanvas={getContext:()=>({fillRect(){},beginPath(){},ellipse(){ellipses++},fill(){}})};
const material=leafMaterial(T,0x315d45,fakeCanvas);
assert.equal(fakeCanvas.width,256);assert.equal(fakeCanvas.height,256);
assert(ellipses>=6370);assert.equal(material.color.getHex(),0x315d45);
assert(material.vertexColors&&material.userData.uwLeafDetail);
const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
material.onBeforeCompile(shader);
assert(shader.vertexShader.includes('#ifdef USE_INSTANCING')&&shader.vertexShader.includes('instanceMatrix'));
assert(shader.fragmentShader.includes('texture2D(leafDetail,tile)'));
assert.equal(shader.uniforms.leafDetail.value.wrapS,T.RepeatWrapping);
assert.equal(shader.uniforms.leafDetail.value.wrapT,T.RepeatWrapping);
shader.uniforms.leafDetail.value.dispose();material.dispose();
console.log('KAIST procedural foliage texture and shader adapter checks passed');

// The real Three.js instance matrices and tight sector spheres must preserve
// every mapped/proxy tree, including negative coordinates and exact boundaries.
{
 const {addTreeSectorMeshes}=await import('../systems/landcover.js');
 const pts=[[-240,0],[0,0],[239.9,1],[240,0],[-.1,-.1],[0,239.9],[0,240]];
 const height=(x,z)=>12+x*.015-z*.02;
 const geometry=new T.BoxGeometry(1,1,1),mat=new T.MeshBasicMaterial();
 const expectedKeys=new Set(pts.map(([x,z])=>Math.floor(x/240)+','+Math.floor(z/240)));
 for(const kind of ['evergreen','deciduous','cherry']){
  const scene=new T.Scene();
  assert.equal(addTreeSectorMeshes(T,scene,pts,kind,height,geometry,geometry,mat,mat),expectedKeys.size);
  assert.equal(scene.children.length,2*expectedKeys.size);
  const seen=new Set(),matrix=new T.Matrix4(),expected=new T.Object3D(),v=new T.Vector3();
  for(let k=0;k<scene.children.length;k+=2){
   const [trunk,crown]=scene.children.slice(k,k+2);
   assert.equal(trunk.count,crown.count);assert(trunk.frustumCulled&&crown.frustumCulled);
   assert(trunk.boundingSphere.radius<350&&crown.boundingSphere.radius<350);
   for(let j=0;j<trunk.count;j++){
    trunk.getMatrixAt(j,matrix);v.setFromMatrixPosition(matrix);
    const i=pts.findIndex(([x,z])=>Math.abs(v.x-x)<1e-4&&Math.abs(v.z-z)<1e-4);
    assert(i>=0&&!seen.has(i));seen.add(i);
    const [x,z]=pts[i],y=height(x,z),cherry=kind==='cherry',evergreen=kind==='evergreen';
    const variation=.8+.35*(Math.abs(Math.sin(x*18.31+z*71.73)*613.39)%1),size=cherry?1:variation*(evergreen?1.35:1.1);
    expected.position.set(x,y+(cherry?1.35:-.035),z);expected.scale.set(size,size,size);expected.rotation.y=cherry?(i*2.399)%6.28:(Math.abs(Math.sin(x*18.31+z*71.73)*613.39)%1)*2*Math.PI;expected.updateMatrix();
    assert(matrix.elements.every((e,n)=>Math.abs(e-expected.matrix.elements[n])<1e-4));
    crown.getMatrixAt(j,matrix);
    expected.position.set(x,y+(cherry?4.3:evergreen?6.6*size:5.2*size),z);
    expected.scale.set(cherry?1.25:evergreen?1.85*size:2.6*size,cherry?1.05:evergreen?3.7*size:2.3*size,cherry?1.2:evergreen?1.85*size:2.4*size);expected.updateMatrix();
    assert(matrix.elements.every((e,n)=>Math.abs(e-expected.matrix.elements[n])<1e-4));
   }
  }
  assert.equal(seen.size,pts.length);
 }
 assert.equal(addTreeSectorMeshes(T,new T.Scene(),[],'cherry',height,geometry,geometry,mat,mat),0);
 geometry.dispose();mat.dispose();
 console.log('KAIST 240m tree sectors: all 21 trunk/crown pairs retain expected transforms, tight spheres and exact placement');
}

// Distant vegetation is a visual LOD, not a second set of mapped trees.
{
 const {addTreeSectorMeshes}=await import('../systems/landcover.js');
 const nearStem=stemGeometry(T,false),nearCrown=crownGeometry(T,false);
 const distant={trunk:stemGeometry(T,true,true),crown:crownGeometry(T,true,true)};
 const mat=new T.MeshBasicMaterial(),camera=new T.PerspectiveCamera();
 const points=[[-239,-12],[-122,-23],[-1,-1]],height=(x,z)=>32+x*.02-z*.01;
 assert(distant.trunk.attributes.position.count<nearStem.attributes.position.count);
 assert(distant.crown.attributes.position.count<nearCrown.attributes.position.count);
 for(const kind of ['evergreen','deciduous','cherry']){
  const scene=new T.Scene(),baseline=new T.Scene();
  addTreeSectorMeshes(T,baseline,points,kind,height,nearStem,nearCrown,mat,mat);
  assert.equal(addTreeSectorMeshes(T,scene,points,kind,height,nearStem,nearCrown,mat,mat,distant),1);
  assert.equal(scene.children.length,2);
  scene.updateMatrixWorld(true);baseline.updateMatrixWorld(true);
  for(const [index,lod] of scene.children.entries()){
   if(kind==='cherry'){assert(lod.isInstancedMesh);continue;}
   assert(lod.isLOD);
   assert.equal(lod.levels.length,2);
   const near=lod.levels[0].object,far=lod.levels[1].object;
   assert.equal(near.count,points.length);assert.equal(far.count,near.count);
   assert.equal(near.instanceMatrix,far.instanceMatrix);
   assert.equal(far.material,near.material);
   assert.equal(far.geometry,index?distant.crown:distant.trunk);
   assert(near.visible&&!far.visible);
   assert(near.matrixWorld.elements.every((v,i)=>Math.abs(v-baseline.children[index].matrixWorld.elements[i])<1e-7));
   assert(far.matrixWorld.elements.every((v,i)=>Math.abs(v-near.matrixWorld.elements[i])<1e-7));
   for(let i=0;i<near.count;i++){
    const a=new T.Matrix4(),b=new T.Matrix4();
    near.getMatrixAt(i,a);baseline.children[index].getMatrixAt(i,b);
    assert(a.elements.every((v,j)=>Math.abs(v-b.elements[j])<1e-7));
   }
   assert(near.boundingSphere.radius>0&&far.boundingSphere.radius>0);
   const range=lod.levels[1].distance;
   const setDistance=d=>{camera.position.copy(lod.position);camera.position.x+=d;camera.updateMatrixWorld(true);lod.update(camera);};
   setDistance(range-1);assert(near.visible&&!far.visible);
   setDistance(range+1);assert(!near.visible&&far.visible);
   setDistance(range*.95);assert(!near.visible&&far.visible);
   setDistance(range*.85);assert(near.visible&&!far.visible);
  }
 }
 for(const g of [nearStem,nearCrown,distant.trunk,distant.crown])g.dispose();
 mat.dispose();
 console.log('KAIST distant vegetation: lower vertex counts, shared matrices, unchanged world positions, cherry exclusion and LOD hysteresis verified');
}

// KAIST coordinate-seeded hue selection: Seattle palette stays stable when
// source order changes, and LOD shares the same buffer. Cherries stay pink.
{
 const {treeCanopyHues,addTreeSectorMeshes}=await import('../systems/landcover.js');
 const geometry=new T.BoxGeometry(),material=new T.MeshBasicMaterial();
 const pts=[[0,0],[1,1],[2,3],[3,4],[4,5],[8,11],[12,16]];
 const make=(points,kind,distant=null)=>{
  const scene=new T.Scene();
  assert.equal(addTreeSectorMeshes(T,scene,points,kind,()=>2,geometry,geometry,material,material,distant),1);
  return scene.children;
 };
 for(const kind of ['evergreen','deciduous','cherry']){
  const [trunk,crown]=make(pts,kind);
  const [,reversed]=make([...pts].reverse(),kind);
  const [,lod]=make(pts,kind,{trunk:geometry,crown:geometry});
  assert.equal(trunk.instanceColor,null);
  if(kind==='cherry'){
   assert.equal(treeCanopyHues(T,kind),null);
   assert.equal(crown.instanceColor,null);
   assert.equal(lod.instanceColor,null);
   continue;
  }
  const hues=treeCanopyHues(T,kind),a=new T.Color(),b=new T.Color();
  assert.equal(hues.length,6);
  assert(crown.instanceColor.version>0);
  const distinct=new Set();
  for(const [i,[x,z]] of pts.entries()){
   const r=Math.abs(Math.sin(x*18.31+z*71.73)*613.39)%1;
   crown.getColorAt(i,a);reversed.getColorAt(pts.length-1-i,b);
   const expected=hues[Math.floor(r*hues.length)];
   assert(Math.abs(a.r-expected.r)<1e-6&&Math.abs(a.g-expected.g)<1e-6&&Math.abs(a.b-expected.b)<1e-6);
   assert(a.equals(b));distinct.add(a.getHex());
  }
  assert(distinct.size>1);
  assert.equal(lod.levels[0].object.instanceColor,lod.levels[1].object.instanceColor);
  assert.deepEqual([...lod.levels[0].object.instanceColor.array],[...crown.instanceColor.array]);
 }
 geometry.dispose();material.dispose();
 console.log('KAIST canopy color: stable Seattle palettes, LOD buffer sharing and cherry exclusion verified');
}

// Donor coordinate-seeded rotation must not depend on the ordering of OSM
// nodes or interpolated rows. Compare real Three instance matrices by position,
// including negative sectors, boundaries, and the near/far shared matrices.
{
 const {addTreeSectorMeshes}=await import('../systems/landcover.js');
 const points=[[-250,-4],[-200,-5],[-.2,1],[0,0],[2,3],[240,1],[245,12]];
 const geo=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();
 const height=(x,z)=>30+x*.02-z*.01;
 function poses(kind,pts,distant=null){
  const scene=new T.Scene(),result=new Map();
  addTreeSectorMeshes(T,scene,pts,kind,height,geo,geo,mat,mat,distant);
  for(const child of scene.children){
   const mesh=child.isLOD?child.levels[0].object:child;
   if(child.isLOD)assert.equal(mesh.instanceMatrix,child.levels[1].object.instanceMatrix);
   const part=mesh.name.includes('trunks')?'trunk':'crown';
   for(let i=0;i<mesh.count;i++){
    const m=new T.Matrix4();mesh.getMatrixAt(i,m);
    const p=new T.Vector3().setFromMatrixPosition(m);
    const key=part+':'+p.x.toFixed(3)+','+p.z.toFixed(3);
    assert(!result.has(key));result.set(key,m.elements.slice());
   }
  }
  assert.equal(result.size,points.length*2);
  return result;
 }
 for(const kind of ['evergreen','deciduous']){
  const a=poses(kind,points),b=poses(kind,[...points].reverse());
  const c=poses(kind,points,{trunk:geo,crown:geo});
  for(const [key,m] of a){
   assert.deepEqual(m,b.get(key));
   assert.deepEqual(m,c.get(key));
  }
 }
 geo.dispose();mat.dispose();
 console.log('KAIST canopy orientation: real instance transforms stable across source order and LOD');
}

// Reuse the donor's single canopy material across both non-cherry species.
// The actual Three.js instance colors and near/far transforms remain independent.
{
 const {addLandcover}=await import('../systems/landcover.js');
 const trees=[
  {id:1,point:[0,0],tags:{genus:'Pseudotsuga'}},
  {id:2,point:[12,0],tags:{leaf_type:'broadleaved'}},
  {id:3,point:[24,0],tags:{genus:'Prunus'}}
 ];
 const previous=globalThis.document;
 let canvases=0;
 globalThis.document={createElement(){canvases++;return {getContext:()=>({fillRect(){},beginPath(){},ellipse(){},fill(){}})}}};
 try{
  const {createSeattleSky}=await import('../systems/seattle-sky.js');
  const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{review:true});
  const scene=new T.Scene(),stats=addLandcover(T,scene,{trees},()=>12,()=>false,null,[],sky.uniforms);
  const canopies=scene.children.filter(o=>o.isLOD&&o.levels[0].object.name.includes('canopies'));
  assert.equal(stats.trees,3);assert.equal(canvases,1);assert.equal(canopies.length,2);
  const [a,b]=canopies.map(o=>o.levels[0].object);
  assert.equal(a.material,b.material);
  assert.notEqual(a.instanceColor,b.instanceColor);
  assert.notDeepEqual([...a.instanceColor.array],[...b.instanceColor.array]);
  for(const lod of canopies)assert.equal(lod.levels[0].object.material,lod.levels[1].object.material);
  const cherry=scene.getObjectByName('Yoshino cherry bloom clusters');
  const branches=scene.getObjectByName('Yoshino cherry trunks, roots and branches');
  assert.equal(stats.cherries,1);
  assert(cherry?.isInstancedMesh&&cherry.count>50&&cherry.material.map?.isDataTexture);
  assert(branches?.isInstancedMesh&&branches.count>5);
  assert.notEqual(cherry.material,a.material);
  const trunks=scene.children.filter(o=>o.isLOD&&o.levels[0].object.name.includes('trunk'));
  assert(trunks.length>0);
  const trunk=trunks[0].levels[0].object.material;
  for(const lod of trunks)for(const level of lod.levels)assert.equal(level.object.material,trunk);
  for(const mat of [a.material,trunk,cherry.material,branches.material]){
   const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
   mat.onBeforeCompile(shader);
   assert.equal(shader.uniforms.uwCloud,sky.uniforms.uCloud);
   assert.equal(shader.uniforms.uwCloudStrength,sky.uniforms.uCloudShadowStrength);
   assert(shader.vertexShader.includes('instanceMatrix * uwCloudLocal'));
   assert(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
   assert(mat.customProgramCacheKey().endsWith('|uw-snu-terrain-cloud-v2'));
   if(mat===a.material){assert(shader.uniforms.leafDetail);assert(shader.fragmentShader.includes('texture2D(leafDetail,tile)'));}
  }
  const plain=new T.Scene();addLandcover(T,plain,{trees},()=>12);
  for(const lit of [cherry,branches]){
   const original=plain.getObjectByName(lit.name);
   assert.equal(lit.count,original.count);
   assert.deepEqual(lit.instanceMatrix.array,original.instanceMatrix.array);
   assert.deepEqual(lit.instanceColor.array,original.instanceColor.array);
   assert(!original.material.customProgramCacheKey().includes('uw-snu-terrain-cloud'));
  }
  assert.equal(cherry.material.alphaTest,.23);
  assert.equal(cherry.material.alphaToCoverage,true);
  assert.equal(cherry.material.transparent,false);
  assert.equal(cherry.material.emissiveMap,cherry.material.map);
  assert.deepEqual(cherry.material.map.image.data,plain.getObjectByName(cherry.name).material.map.image.data);
  const plainCanopies=plain.children.filter(o=>o.isLOD&&o.levels[0].object.name.includes('canopies'));
  for(let i=0;i<canopies.length;i++)for(let j=0;j<canopies[i].levels.length;j++){
   const lit=canopies[i].levels[j].object,unlit=plainCanopies[i].levels[j].object;
   assert.deepEqual(lit.instanceMatrix.array,unlit.instanceMatrix.array);
   assert.deepEqual(lit.instanceColor.array,unlit.instanceColor.array);
   assert(!unlit.material.customProgramCacheKey().includes('uw-snu-terrain-cloud'));
  }
  canvases=0;addLandcover(T,new T.Scene(),{trees:[trees[2]]},()=>12);assert.equal(canvases,0);
  addLandcover(T,new T.Scene(),{trees:[]},()=>12);assert.equal(canvases,0);
 }finally{
  if(previous===undefined)delete globalThis.document;else globalThis.document=previous;
 }
 console.log('KAIST shared foliage material: one texture, independent species colors, separate cherry geometry and shared cloud projection');
}

// Shared parcel material must preserve independent vertex colours, names, and
// DEM draping. No material state is shared between separate scene builds.
{
 const {addLandcover}=await import('../systems/landcover.js');
 const areas=[
  {id:1,tags:{landuse:'grass'},points:[[0,0],[4,0],[4,4],[0,4],[0,0]]},
  {id:2,tags:{leisure:'park'},points:[[4,0],[8,0],[8,4],[4,4],[4,0]]},
  {id:3,tags:{natural:'wood'},points:[[0,4],[4,4],[4,8],[0,8],[0,4]]},
  {id:4,tags:{natural:'unrecognized'},points:[[0,0],[2,0],[2,2],[0,0]]}
 ];
 const h=(x,z)=>10+.1*x+.2*z;
 const ground=new T.PlaneGeometry(8,8,4,4).rotateX(-Math.PI/2).translate(4,0,4);
 const scene=new T.Scene(),other=new T.Scene();
 const {createSeattleSky}=await import('../systems/seattle-sky.js');
 const sky=createSeattleSky(T,new T.Scene(),new T.PerspectiveCamera(),new T.DirectionalLight(),new T.HemisphereLight(),{review:true});
 const stats=addLandcover(T,scene,{areas},h,()=>true,ground,[],sky.uniforms);
 addLandcover(T,other,{areas},h,()=>true,ground);
 const meshes=scene.children.filter(m=>m.name.startsWith('OSM '));
 assert.deepEqual(stats.areas,{grass:1,park:1,wood:1});
 assert.equal(meshes.length,3);
 assert.equal(new Set(meshes.map(m=>m.material)).size,1);
 assert.equal(new Set(meshes.map(m=>m.geometry)).size,3);
 assert(meshes[0].material.vertexColors);
 assert.equal(meshes[0].material.side,T.DoubleSide);
 const plainMeshes=other.children.filter(m=>m.name.startsWith('OSM '));
 const mat=meshes[0].material;
 assert.notEqual(mat,plainMeshes[0].material);
 assert(mat.customProgramCacheKey().endsWith('|uw-snu-terrain-cloud-v2'));
 assert(!plainMeshes[0].material.customProgramCacheKey().includes('uw-snu-terrain-cloud'));
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.uwCloud,sky.uniforms.uCloud);
 assert.equal(shader.uniforms.uwCloudStrength,sky.uniforms.uCloudShadowStrength);
 assert(shader.fragmentShader.includes('directLight.color *= uwTerrainCloudShade(uwCloudWorld)'));
 for(let i=0;i<meshes.length;i++){
  assert.deepEqual(meshes[i].geometry.attributes.position.array,plainMeshes[i].geometry.attributes.position.array);
  assert.deepEqual(meshes[i].geometry.attributes.color.array,plainMeshes[i].geometry.attributes.color.array);
  assert.deepEqual(meshes[i].geometry.index?.array,plainMeshes[i].geometry.index?.array);
 }
 assert.notDeepEqual([...meshes[0].geometry.attributes.color.array],[...meshes[1].geometry.attributes.color.array]);
 for(const mesh of meshes){
  const p=mesh.geometry.attributes.position;
  assert(p.count>0);
  for(let i=0;i<p.count;i++)assert(Math.abs(p.getY(i)-h(p.getX(i),p.getZ(i))-.045)<1e-5);
 }
 for(const s of [scene,other]){
  const materials=new Set();
  for(const m of s.children.filter(m=>m.name.startsWith('OSM '))){m.geometry.dispose();materials.add(m.material);}
  for(const m of materials)m.dispose();
 }
 ground.dispose();
 console.log('Shared OSM parcel material: independent colors, DEM heights, and scene lifetime verified');
}

 // Invalid input must not crash scene startup or yield a proxy or non-finite mesh.
 {
  const {addLandcover,validParcelRing}=await import('../systems/landcover.js');
  const ring=[[0,0],[4,0],[4,4],[0,4],[0,0]];
  const malformed=[undefined,null,{},[],ring.slice(0,-1),[[0,0],[4,0],[4,0],[0,0]],[[0,0],[4,0],[NaN,4],[0,0]],[[0,0],[4,0],[4,Infinity],[0,0]],[[0,0],[4,0],null,[0,0]],[[0,0],[4,0],['4',4],[0,0]]];
  assert(validParcelRing(ring));
  for(const p of malformed)assert.equal(validParcelRing(p),false);
  const areas=[null,...malformed.map(points=>({tags:{natural:'wood'},points})),
   {tags:{natural:'constructor'},points:ring},{tags:{landuse:'grass'},points:ring}];
  const scene=new T.Scene();
  const stats=addLandcover(T,scene,{areas},()=>3,()=>true);
  assert.deepEqual(stats.areas,{grass:1});
  assert.equal(stats.woodlandProxyTrees,0);
  const meshes=scene.children.filter(o=>o.name.startsWith('OSM '));
  assert.equal(meshes.length,1);
  assert(meshes[0].geometry.attributes.position.array.every(Number.isFinite));
  console.log('Invalid OSM parcel rings are rejected before ground and woodland rendering');
 }
