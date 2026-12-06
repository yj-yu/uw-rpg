import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
// The shared KAIST leaf material now draws its procedural canvas in the browser.
// Reuse the headless canvas-interface approach in tools/test_woodland.mjs.
// This verifies geometry and material construction, not pixels or GPU shaders.
if(typeof globalThis.document==='undefined'){
 globalThis.document={createElement(tag){
  assert.equal(tag,'canvas');
  return {getContext(type){assert.equal(type,'2d');return {fillRect(){},beginPath(){},ellipse(){},fill(){}};}};
 }};
}
import {VILLAGE_GARDEN_SURFACE_LIFT,villageShrubGeometry,villageShrubLODGeometries,makeVillageRingLookup,villageFurnitureHeight,publishVillageFurniture,villageFurnitureSiteBlocked,villageFootprintEdgesFree,villageFurnitureFlatOK,promenadeSides,makeVillageRootClearance,makeVillageSegmentLookup,promenadeWidth,villageCenter,inVillage,partitionVillageRoads,isVillagePlaza,pavingGeometry,addVillagePaving,paverPixels,paverReliefPixels,promenadeDrape,partitionVillageAreas,drapeVillageAreaGeometry,addVillageLandcover,turfPixels,partitionVillageSeating,addVillageSeating,gardenCoverSites,addVillageGardenCover,gardenCoverYaw,gardenCoverTint,gardenCoverTone,gardenCoverHueFactors,gardenCoverVerticalScale,villageFurnitureClearance,villageFurnitureRoads} from './promenades.mjs';
// The KAIST diagonal sampler requires the rendered grid to retain its
// regular x/z layout. Reject corrupted interior samples before clipping.
{
 const grid=new T.PlaneGeometry(8,8,2,2);grid.rotateX(-Math.PI/2);grid.translate(1000,0,-750);
 const valid=promenadeDrape(grid);assert(valid);
 assert.equal(valid.contains('1000',-750),false);
 let emitted=0;
 assert.equal(valid.split([[NaN,-750],[1001,-750],[1000,-749]],()=>emitted++),false);
 assert.equal(emitted,0);
 assert(valid.split([[1000,-750,0,0],[1001,-750,1,0],[1000,-749,0,1]],()=>emitted++));
 assert(emitted>0);
 for(const [axis,value] of [['X',NaN],['X',Infinity],['X',1000.1],['Z',-749.5]]){
  const bad=grid.clone();bad.attributes.position['set'+axis](4,value);
  assert.equal(promenadeDrape(bad),null,'Reject malformed interior '+axis+' sample');
  bad.dispose();
 }
 grid.dispose();
 console.log('Village rectangular DEM coordinate and finite clip guards passed');
}
const origin=[-122.308,47.655],center=villageCenter({origin});
const pt=(x,z)=>[center[0]+x,center[1]+z];
const road=(id,tags,points)=>({id,tags,points});
const base={highway:'footway',surface:'paving_stones'};
const fixture={origin,roads:[
 road(1,base,[pt(0,0),pt(0,8),pt(4,12)]),
 road(2,{...base,footway:'crossing'},[pt(0,0),pt(3,0)]),
 road(3,{...base,bridge:'yes'},[pt(0,0),pt(0,10)]),
 road(4,{...base,surface:'gravel'},[pt(0,0),pt(4,10)]),
 road(5,base,[pt(0,0),pt(300,0)]),
 road(6,{highway:'service',surface:'paved'},[pt(0,0),pt(10,0)]),
 road(7,{...base,access:'private'},[pt(1,0),pt(4,0)])
]};
let p=partitionVillageRoads(fixture);
assert.deepEqual(p.promenades.map(r=>r.id),[1]);assert.equal(p.remaining.length,6);
assert.equal(partitionVillageRoads({...fixture,origin:undefined}).promenades.length,0);
assert(inVillage(fixture,...center));assert(!inVillage(fixture,...pt(300,0)));
const height=(x,z)=>.03*x-.02*z;
const geom=pavingGeometry(T,p.promenades,height),v=geom.attributes.position;
assert(v.count>=18);for(let i=0;i<v.count;i++)assert(Math.abs(v.getY(i)-height(v.getX(i),v.getZ(i))-.065)<.001);
const normal=geom.attributes.normal,uv=geom.attributes.uv;
for(let i=0;i<normal.count;i++){assert(normal.getY(i)>.9,'Surface normals must face up');assert(Number.isFinite(uv.getX(i))&&Number.isFinite(uv.getY(i)));}
assert.deepEqual(geom.groups.map(g=>g.materialIndex),[1]);
assert.equal(geom.groups[0].count,v.count,'Pavers must cover the full mapped width');
function assertWorldPaverUV(g){
 const p=g.attributes.position,uv=g.attributes.uv;
 let count=0;
 for(const group of g.groups)if(group.materialIndex===1){
  for(let i=group.start;i<group.start+group.count;i++){
   assert(Math.abs(uv.getX(i)-p.getX(i)/.24)<.002);
   assert(Math.abs(uv.getY(i)-p.getZ(i)/.24)<.002);
   count++;
  }
 }
 assert(count>0,'Expected actual unit-paver vertices');return count;
}
assertWorldPaverUV(geom);
const concrete=pavingGeometry(T,[road(8,{...base,surface:'concrete'},[pt(0,0),pt(0,8)])],height);
assert.deepEqual(concrete.groups.map(g=>g.materialIndex),[3]);
for(const surface of ['concrete','concrete:plates']){
 const g=pavingGeometry(T,[road(84,{...base,surface,width:'2'},[[0,0],[0,8]])],()=>0);
 const p=g.attributes.position,col=g.attributes.color,expected=new T.Color(0xffffff);
 assert.equal(p.count,24,'No fabricated edge strips');
 let area=0;
 for(let i=0;i<p.count;i++){
  assert(Math.abs(col.getX(i)-expected.r)<1e-6&&Math.abs(col.getY(i)-expected.g)<1e-6&&Math.abs(col.getZ(i)-expected.b)<1e-6);
  if(i%3===0)area+=Math.abs((p.getX(i+1)-p.getX(i))*(p.getZ(i+2)-p.getZ(i))-(p.getZ(i+1)-p.getZ(i))*(p.getX(i+2)-p.getX(i)))/2;
 }
 assert(Math.abs(area-16)<1e-6);
 g.dispose();
}

// Explicit asphalt uses the same KAIST-derived road grain and full-width
// world-space UVs, not the generic concrete material or invented edging.
const asphaltRoad=road(83,{...base,surface:'asphalt',width:'2'},[[0,0],[0,8]]);
const asphaltGeom=pavingGeometry(T,[asphaltRoad],()=>0);
assert.deepEqual(asphaltGeom.groups.map(g=>g.materialIndex),[2]);
assert.deepEqual(asphaltGeom.userData.osmAsphaltIds,[83]);
const ap=asphaltGeom.attributes.position,au=asphaltGeom.attributes.uv;
let asphaltArea=0;
for(let i=0;i<ap.count;i++){
 assert(Math.abs(au.getX(i)-ap.getX(i)*.5)<1e-6);
 assert(Math.abs(au.getY(i)-ap.getZ(i)*.5)<1e-6);
 if(i%3===0)asphaltArea+=Math.abs((ap.getX(i+1)-ap.getX(i))*(ap.getZ(i+2)-ap.getZ(i))-(ap.getZ(i+1)-ap.getZ(i))*(ap.getX(i+2)-ap.getX(i)))/2;
}
assert(Math.abs(asphaltArea-16)<1e-6);
const asphaltMesh=addVillagePaving(T,new T.Scene(),[asphaltRoad],()=>0);
const {roadGrain}=await import('../../systems/streets.js');
assert.deepEqual(asphaltMesh.material[2].map.image.data,roadGrain().bytes);
assert.equal(asphaltMesh.material[2].map.wrapS,T.RepeatWrapping);
 // Actual asphalt material receives the donor's broad-scale mottling without
 // allocating a new map or changing the wetness/base color contract.
 const asphaltShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 const am=asphaltMesh.material[2];
 assert.equal(am.userData.uwVillageAsphaltMottling,true);
 am.onBeforeCompile(asphaltShader);
 assert.equal(asphaltShader.uniforms.villageAsphaltGrain.value,am.map);
 assert.match(asphaltShader.vertexShader,/villageAsphaltXZ=position\.xz/);
 assert.match(asphaltShader.fragmentShader,/villageAsphaltXZ\/59\./);
 assert.match(asphaltShader.fragmentShader,/1\.\+villageMottling\*\.14/);
 assert.equal(am.customProgramCacheKey(),'village-asphalt-mottling-v1');

// The same shared weather controller used by game.js must darken all three
// rendered materials while retaining the surveyed geometry and dry settings.
const {createStreetWetness}=await import('../../systems/street-wetness.js');
const villageWetness=createStreetWetness();
const wetMesh=addVillagePaving(T,new T.Scene(),[...p.promenades,asphaltRoad,road(85,{...base,surface:'paved'},[[0,0],[0,8]]),road(851,{...base,surface:'concrete'},[[0,0],[0,8]])],()=>0,undefined,villageWetness);
// Plain pavement uses the donor's neutral-centered, world-space grit and
// the same grain allocation as asphalt; pavers keep their own color/bump maps.
const plainShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
assert.equal(wetMesh.material[0].userData.uwVillageGrain,true);
wetMesh.material[0].onBeforeCompile(plainShader);
assert.equal(plainShader.uniforms.villageRoadGrain.value,wetMesh.material[2].map);
assert.match(plainShader.vertexShader,/villageGroundXZ=position\.xz/);
assert.match(plainShader.fragmentShader,/villageGroundXZ\/2\.15/);
assert.match(plainShader.fragmentShader,/diffuseColor\.rgb\*=1\.\+villageGrit\*\.37/);
// Verify actual material textures at the renderer boundary, without a GPU.
// Reuse the same raster depth bias as the shared KAIST-derived street
// surfaces. All active Village material groups must match; geometry and
// the plaza's physical rendering lift are unchanged.
for(const group of wetMesh.geometry.groups){
 const m=wetMesh.material[group.materialIndex];
 assert.equal(m.polygonOffset,true);
 assert.equal(m.polygonOffsetFactor,-1);
 assert.equal(m.polygonOffsetUnits,-2);
}
const filteringTextures=[wetMesh.material[1].map,wetMesh.material[1].bumpMap,wetMesh.material[2].map,wetMesh.material[3].map];
const versions=filteringTextures.map(t=>t.version);
for(const [limit,value,increment] of [[4,4,1],[4,4,1],[16,8,2],[0,1,3]]){
 wetMesh.onBeforeRender({capabilities:{getMaxAnisotropy:()=>limit}});
 filteringTextures.forEach((t,i)=>{assert.equal(t.anisotropy,value);assert.equal(t.version,versions[i]+increment);});
}
assert.equal(wetMesh.material[0].map,null,'Do not multiply concrete by a dark asphalt map');
assert.equal(wetMesh.material[1].userData.uwVillageGrain,undefined);
// The donor's per-unit shade uses the same scene grain as asphalt/concrete.
const paverShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
assert.equal(wetMesh.material[1].userData.uwVillagePaverShade,true);
wetMesh.material[1].onBeforeCompile(paverShader);
assert.equal(paverShader.uniforms.villagePaverGrain.value,wetMesh.material[2].map);
assert.match(paverShader.vertexShader,/position\.xz\/vec2\(\.24,\.12\)/);
assert.match(paverShader.fragmentShader,/tile\.x\+=\.5\*mod\(floor\(tile\.y\),2\.\)/);
assert.match(paverShader.fragmentShader,/1\.-smoothstep\(\.20,\.98,max\(fw\.x,fw\.y\)\)/);
assert.match(paverShader.fragmentShader,/mod\(c,251\.\)/);
assert.equal(asphaltMesh.material[1].userData.uwVillagePaverShade,undefined);

assert.equal(asphaltMesh.material[0].userData.uwVillageGrain,undefined);
const plainOnly=addVillagePaving(T,new T.Scene(),[road(86,{...base,surface:'paved'},[[0,0],[0,8]])],()=>0);
const soloShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
plainOnly.material[0].onBeforeCompile(soloShader);
assert.deepEqual(soloShader.uniforms.villageRoadGrain.value.image.data,roadGrain().bytes);
assert.equal(plainOnly.material.length,2);
assert.equal(wetMesh.material[3].color.getHex(),0xb6b3aa);
assert.equal(wetMesh.material[3].roughness,.95);
 assert.notEqual(wetMesh.material[3].customProgramCacheKey(),wetMesh.material[2].customProgramCacheKey());
 assert.equal(wetMesh.material[3].customProgramCacheKey(),'village-concrete-mottling-v1');
 for(const m of [wetMesh.material[0],wetMesh.material[1],wetMesh.material[3]])assert.equal(m.userData.uwVillageAsphaltMottling,undefined);

 // The KAIST broad mottling shares the existing asphalt/aggregate allocation;
 // it changes only explicitly mapped concrete, not the plain or paver shaders.
 const concreteShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 assert.equal(wetMesh.material[3].userData.uwVillageConcreteMottling,true);
 wetMesh.material[3].onBeforeCompile(concreteShader);
 assert.equal(concreteShader.uniforms.villageConcreteGrain.value,wetMesh.material[2].map);
 assert.match(concreteShader.vertexShader,/villageConcreteXZ=position\.xz/);
 assert.match(concreteShader.fragmentShader,/villageConcreteXZ\/59\./);
 assert.match(concreteShader.fragmentShader,/1\.\+villageMottling\*\.12/);
 for(const m of wetMesh.material.slice(0,3))assert.equal(m.userData.uwVillageConcreteMottling,undefined);
 assert.equal(wetMesh.material[3].bumpMap,wetMesh.material[3].map);
assert.deepEqual(wetMesh.material[3].map.image.data,roadGrain().bytes.map((v,i)=>i%4===3?255:Math.round(195+v*.32)));
const concreteUV=wetMesh.geometry.attributes.uv,concretePos=wetMesh.geometry.attributes.position;
for(const group of wetMesh.geometry.groups.filter(g=>g.materialIndex===3)){
 for(let i=group.start;i<group.start+group.count;i++){
  assert(Math.abs(concreteUV.getX(i)-concretePos.getX(i)*.5)<.001);
  assert(Math.abs(concreteUV.getY(i)-concretePos.getZ(i)*.5)<.001);
 }
}
const dryMaterials=wetMesh.material.map(m=>({color:m.color.clone(),roughness:m.roughness}));
const wetPositions=wetMesh.geometry.attributes.position.array.slice();
assert.deepEqual(villageWetness.stats().materials.map(m=>m.kind),['walk','walk','asphalt','concrete']);
villageWetness.update(10,.65);
assert.equal(villageWetness.stats().wet,1);
for(let i=0;i<4;i++){
 const m=wetMesh.material[i],dry=dryMaterials[i];
 assert(Math.abs(m.color.r-dry.color.r*(i===2?.62:.7))<1e-8);
 assert(Math.abs(m.roughness-(dry.roughness-(i===2?.6:.45)))<1e-8);
}
assert.deepEqual(wetMesh.geometry.attributes.position.array,wetPositions);
const late=addVillagePaving(T,new T.Scene(),[asphaltRoad],()=>0,undefined,villageWetness);
assert.equal(villageWetness.stats().materials.length,5,'Only rendered groups register');
assert(Math.abs(late.material[2].color.r-dryMaterials[2].color.r*.62)<1e-8);
villageWetness.update(100,0);
assert.equal(villageWetness.stats().wet,0);
for(let i=0;i<4;i++){
 assert(wetMesh.material[i].color.equals(dryMaterials[i].color));
 assert.equal(wetMesh.material[i].roughness,dryMaterials[i].roughness);
}
console.log('Village shared rain wetness: four material groups, late registration and drying passed');
const mixed=pavingGeometry(T,[...p.promenades,road(81,{...base,surface:'concrete'},[pt(0,0),pt(0,8)])],height);
assert.deepEqual(mixed.groups.map(g=>g.materialIndex),[1,3]);
assert.equal(mixed.groups.reduce((n,g)=>n+g.count,0),mixed.attributes.position.count);
const straight=pavingGeometry(T,[road(82,{...base,width:'2'},[[0,0],[0,8]])],()=>0);
let pavingArea=0;const sp=straight.attributes.position;
for(let i=0;i<sp.count;i+=3){const ax=sp.getX(i),az=sp.getZ(i),bx=sp.getX(i+1),bz=sp.getZ(i+1),cx=sp.getX(i+2),cz=sp.getZ(i+2);pavingArea+=Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax))/2;}
assert(Math.abs(pavingArea-16)<1e-6,'Full-width pavers preserve the mapped path area');
const repeated=pavingGeometry(T,[road(9,base,[pt(0,0),pt(0,8),pt(0,8)])],height);
assert(repeated.attributes.position.count>0);
assert(repeated.attributes.position.array.some((x,i)=>i%3===2&&Math.abs(x-pt(0,8)[1])<.001));
const pixels=paverPixels();assert.equal(pixels.length,64*64*4);
assert.equal(pixels[0],125);assert(pixels[(8*64+8)*4]>=204);
assert.equal(pixels[(40*64+32)*4],125,'Second row is staggered');
const relief=paverReliefPixels();
assert.equal(relief.length,64*64*4);
assert.equal(relief[0],0);
assert.equal(relief[(8*64+1)*4],128);
assert.equal(relief[(8*64+8)*4],255);
assert.equal(relief[(40*64+32)*4],0);
assert.equal(relief[(40*64+8)*4],255);
for(let i=0;i<relief.length;i+=4)assert.equal(relief[i+3],255);
const scene=new T.Scene();const mesh=addVillagePaving(T,scene,p.promenades,height);
assert(mesh);assert.equal(scene.children.length,1);assert.equal(mesh.material[1].map.wrapS,T.RepeatWrapping);
assert(mesh.receiveShadow&&!mesh.castShadow,'Mapped paving receives but does not cast shadows');
assert(wetMesh.receiveShadow&&!wetMesh.castShadow,'Mixed wet pavement keeps the same shadow policy');
assert.equal(mesh.material[1].map.colorSpace,T.SRGBColorSpace);
assert.equal(mesh.material[1].bumpMap.colorSpace,T.NoColorSpace);
assert.equal(mesh.material[1].bumpMap.wrapT,T.RepeatWrapping);
assert.equal(mesh.material[1].bumpScale,.004);
const unitOnlyShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
mesh.material[1].onBeforeCompile(unitOnlyShader);
assert.deepEqual(unitOnlyShader.uniforms.villagePaverGrain.value.image.data,roadGrain().bytes);
mesh.onBeforeRender({capabilities:{getMaxAnisotropy:()=>8}});
assert.equal(unitOnlyShader.uniforms.villagePaverGrain.value.anisotropy,8);
assert.equal(plainOnly.material[1].userData.uwVillagePaverShade,undefined);
assert.equal(addVillagePaving(T,scene,[],height),null);

// Non-planar 4 m grid: the interpolated surface must match the two rendered
// triangles, not the bilinear elevation at the cell centre.
const ground=new T.PlaneGeometry(8,8,2,2);
ground.rotateX(-Math.PI/2);ground.translate(4,0,4);
const gp=ground.attributes.position;
[0,2,1,3,9,2,1,4,0].forEach((y,i)=>gp.setY(i,y));
const drape=promenadeDrape(ground);assert(drape);
assert.equal(drape.height(2,2),2.5);
assert.equal(drape.height(3,3),5.75);
assert.equal(drape.height(4,4),9);
assert.equal(drape.split([[-1,0],[2,0],[2,2]],()=>{}),false);
let cells=0;assert(drape.split([[1,1],[7,1],[1,7]],cell=>{assert(cell.length>=3);cells++}));
assert(cells>3);
const saddleRoad=road(10,{...base,width:'1'},[[1,1],[7,7]]);
const draped=pavingGeometry(T,[saddleRoad],()=>-999,ground);
const dp=draped.attributes.position,du=draped.attributes.uv,dn=draped.attributes.normal;
assert(dp.count>pavingGeometry(T,[saddleRoad],()=>0).attributes.position.count);
for(let i=0;i<dp.count;i++){
 assert(Math.abs(dp.getY(i)-drape.height(dp.getX(i),dp.getZ(i))-.065)<.0001);
 assert(Number.isFinite(du.getX(i))&&Number.isFinite(du.getY(i)));
 assert(dn.getY(i)>0);
}
// Triangle interior, not just its vertices, stays above the actual terrain.
for(let i=0;i<dp.count;i+=3){
 const x=(dp.getX(i)+dp.getX(i+1)+dp.getX(i+2))/3;
 const z=(dp.getZ(i)+dp.getZ(i+1)+dp.getZ(i+2))/3;
 const y=(dp.getY(i)+dp.getY(i+1)+dp.getY(i+2))/3;
 assert(Math.abs(y-drape.height(x,z)-.065)<.0001);
}
// A concave pedestrian area must fill its footprint, not stroke the perimeter.
const plazaFixture=road(201,{...base,highway:'pedestrian',area:'yes'},[[1,1],[7,1],[7,3],[3,3],[3,7],[1,7],[1,1]]);
assert(isVillagePlaza(plazaFixture));
const plazaGeom=pavingGeometry(T,[plazaFixture],()=>-999,ground),plazaPos=plazaGeom.attributes.position;
assert.deepEqual(plazaGeom.userData.osmPlazaIds,[201]);
let plazaArea=0;
for(let i=0;i<plazaPos.count;i+=3){
 const a=[plazaPos.getX(i),plazaPos.getZ(i)],b=[plazaPos.getX(i+1),plazaPos.getZ(i+1)],c=[plazaPos.getX(i+2),plazaPos.getZ(i+2)];
 const x=(a[0]+b[0]+c[0])/3,z=(a[1]+b[1]+c[1])/3;
 plazaArea+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
 assert(x<=3.00001||z<=3.00001,'Concave notch must remain empty');
 assert(Math.abs((plazaPos.getY(i)+plazaPos.getY(i+1)+plazaPos.getY(i+2))/3-drape.height(x,z)-.078)<.0001);
}
assert(Math.abs(plazaArea-20)<.0001);
assertWorldPaverUV(plazaGeom);
assertWorldPaverUV(draped);
// Return all material/height hits at a point on the actual triangle geometry.
function surfaceHits(g,x,z){
 const p=g.attributes.position,hits=[];
 for(const group of g.groups)for(let i=group.start;i<group.start+group.count;i+=3){
  const ax=p.getX(i),az=p.getZ(i),bx=p.getX(i+1),bz=p.getZ(i+1),cx=p.getX(i+2),cz=p.getZ(i+2);
  const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);if(Math.abs(det)<1e-8)continue;
  const b=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det,c=((bx-ax)*(z-az)-(bz-az)*(x-ax))/det;
  if(b>=-1e-6&&c>=-1e-6&&b+c<=1+1e-6)hits.push({kind:group.materialIndex,y:(1-b-c)*p.getY(i)+b*p.getY(i+1)+c*p.getY(i+2)});
 }
 return hits;
}
const overlap=pavingGeometry(T,[plazaFixture,road(203,{...base,surface:'concrete',width:'1'},[[1,2],[7,2]])],()=>-999,ground);
const overlapHits=surfaceHits(overlap,4.1,2.1);
assert(overlapHits.some(h=>h.kind===3)&&overlapHits.some(h=>h.kind===1));
assert.equal(overlapHits.sort((a,b)=>b.y-a.y)[0].kind,1,'Mapped plaza material must be visible above overlapping centerline');
assert(Math.abs(overlapHits[0].y-drape.height(4.1,2.1)-.078)<.0001);
assert(!isVillagePlaza({...plazaFixture,points:plazaFixture.points.slice(0,-1)}));
assert(!isVillagePlaza({...plazaFixture,tags:{...plazaFixture.tags,level:'1'}}));
const actualPlazaFixture={origin:[-122.29892,47.66309],roads:[plazaFixture,{...plazaFixture,id:202,tags:{...plazaFixture.tags,access:'private'}}]};
assert.deepEqual(partitionVillageRoads(actualPlazaFixture).promenades.map(r=>r.id),[201]);
// A 90-degree turn with unequal segment lengths retains the declared
// width along both legs, instead of pinching the walk at the corner.
const bend=pavingGeometry(T,[road(101,{...base,width:'2'},[[1,1],[5,1],[5,4]])],()=>0);
const bendP=bend.attributes.position;
const hasCorner=(x,z)=>Array.from({length:bendP.count},(_,i)=>i).some(i=>Math.abs(bendP.getX(i)-x)<.0001&&Math.abs(bendP.getZ(i)-z)<.0001);
assert(hasCorner(4,2),'Inside mitre must meet both offset edges');
assert(hasCorner(6,0),'Outside mitre must meet both offset edges');
const reverse=pavingGeometry(T,[road(102,{...base,width:'2'},[[1,1],[5,1],[1,1]])],()=>0);
assert(reverse.attributes.position.array.every(Number.isFinite),'Reversals must not generate infinite mitres');
// Start and end cross sections must be geometrically identical for a closed loop.
function assertLoopSeam(way){
 const g=pavingGeometry(T,[way],()=>0),p=g.attributes.position,uv=g.attributes.uv;
 const distance=way.points.slice(1).reduce((n,q,i)=>n+Math.hypot(q[0]-way.points[i][0],q[1]-way.points[i][1]),0);
 const ends=[0,distance/.24].map(v=>new Set(Array.from({length:p.count},(_,i)=>i).filter(i=>Math.abs(uv.getY(i)-v)<.0001).map(i=>`${p.getX(i).toFixed(3)},${p.getZ(i).toFixed(3)}`)));
 assert(ends[0].size>=2);assert.deepEqual(ends[0],ends[1],'Closed loop endpoint cross sections must meet');
 g.dispose();
}
const loopFixture=road(103,{...base,width:'2'},[[0,0],[8,0],[8,8],[0,8],[0,0]]);
assertLoopSeam({...loopFixture,tags:{...loopFixture.tags,surface:'paved'}});
assertWorldPaverUV(pavingGeometry(T,[loopFixture],()=>0));
// Oppositely digitized ways share one paver grid at junctions; no UV reset.
const opposite=road(104,base,[[0,8],[0,0]]);
assertWorldPaverUV(pavingGeometry(T,[loopFixture,opposite],()=>0));
console.log('Bounded full-width promenade corner and closed-loop fixtures passed');

console.log('KAIST grid clipping and rendered terrain alignment fixture passed');

// Reuse the actual shared landcover renderer, retaining the original OSM
// polygon triangulation and mapped tree inventory before replacing geometry.
const {addLandcover}=await import('../../systems/landcover.js');
const areaOrigin=[-122.29892,47.66309];
const areaPoints=[[1,1],[1,7],[7,1],[1,1]];
const areaWorld={origin:areaOrigin,areas:[
 {id:21,tags:{landuse:'grass'},points:areaPoints},
 {id:22,tags:{natural:'water'},points:areaPoints},
 {id:23,tags:{leisure:'garden'},points:[[1,1],[1,7],[260,1],[1,1]]}
],trees:[{point:[2,2],tags:{}}],treeRows:[]};
assert.deepEqual(partitionVillageAreas(areaWorld).landscaped.map(a=>a.id),[21]);
const originalScene=new T.Scene();
const originalStats=addLandcover(T,originalScene,areaWorld,()=>0,()=>false);
const areaScene=new T.Scene();
const areaStats=addVillageLandcover(T,areaScene,areaWorld,()=>0,()=>false,ground,addLandcover);
assert.deepEqual(areaStats.areas,originalStats.areas);
assert.equal(areaStats.trees,originalStats.trees);
const nearInstances=scene=>scene.children.map(m=>m.isLOD?m.levels[0].object:m).filter(m=>m.isInstancedMesh);
const trunks=nearInstances(areaScene).find(m=>/^Woodland and mapped tree trunks(?: |$)/.test(m.name));
const originalTrunks=nearInstances(originalScene).find(m=>/^Woodland and mapped tree trunks(?: |$)/.test(m.name));
assert(trunks&&originalTrunks);const trunkMatrix=new T.Matrix4(),originalTrunkMatrix=new T.Matrix4();
trunks.getMatrixAt(0,trunkMatrix);originalTrunks.getMatrixAt(0,originalTrunkMatrix);
assert(Math.abs(trunkMatrix.elements[13]-originalTrunkMatrix.elements[13]-drape.height(2,2))<.0001,'Mapped tree must retain exact Village ground contact with shared KAIST stem geometry');
assert.equal(areaStats.villageDrapedAreas,1);
const areaMesh=areaScene.children.find(m=>m.name==='OSM grass area');
assert(areaMesh.receiveShadow&&!areaMesh.castShadow,'Draped Village grass receives existing shadows');
const areaPos=areaMesh.geometry.attributes.position;
const originalMesh=originalScene.children.find(m=>m.name==='OSM grass area');
assert(areaPos.count>originalMesh.geometry.attributes.position.count);
let areaSum=0;
for(let i=0;i<areaPos.count;i+=3){
 const a=[areaPos.getX(i),areaPos.getZ(i)],b=[areaPos.getX(i+1),areaPos.getZ(i+1)],c=[areaPos.getX(i+2),areaPos.getZ(i+2)];
 const x=(a[0]+b[0]+c[0])/3,z=(a[1]+b[1]+c[1])/3,y=(areaPos.getY(i)+areaPos.getY(i+1)+areaPos.getY(i+2))/3;
 assert(Math.abs(y-drape.height(x,z)-.045)<.0001);
 areaSum+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
}
assert(Math.abs(areaSum-18)<.0001,'No OSM polygon area lost or added');
// The unmodified source crosses the DEM boundary; the village clipper must reject it.
assert.equal(drapeVillageAreaGeometry(T,originalScene.children.find(m=>m.name==='OSM garden area').geometry,drape),null);
// Outside Village, the current shared renderer owns its own clipping and palette.
const sharedScene=new T.Scene();addLandcover(T,sharedScene,areaWorld,()=>0,()=>false,ground);
assert.deepEqual(Array.from(areaScene.children.find(m=>m.name==='OSM garden area').geometry.attributes.position.array),Array.from(sharedScene.children.find(m=>m.name==='OSM garden area').geometry.attributes.position.array));
console.log('Village OSM polygon coverage, terrain and tree inventory fixture passed');

// Current main's woodland proxy generator must see all mapped tree nodes,
// overlapping forest polygons and roads in one pass. No duplicate instances,
// no missing canopy, and no new surface meshes from the vegetation pass.
const forestWorld={origin:areaOrigin,roads:[{tags:{highway:'footway'},points:[[0,24],[110,24]]}],areas:[
 {id:31,tags:{natural:'wood'},points:[[12,12],[12,60],[60,60],[60,12],[12,12]]},
 {id:32,tags:{landuse:'forest'},points:[[36,36],[36,84],[84,84],[84,36],[36,36]]},
 {id:33,tags:{natural:'wood'},points:[[250,12],[250,60],[310,60],[310,12],[250,12]]}
],trees:[{point:[36,36],tags:{genus:'Acer'}}],treeRows:[]};
const flatGround=new T.PlaneGeometry(320,100,80,25);
flatGround.rotateX(-Math.PI/2);flatGround.translate(160,0,50);
const forestBaseline=new T.Scene(),forestScene=new T.Scene();
const baseForest=addLandcover(T,forestBaseline,forestWorld,()=>0,()=>false,flatGround);
const nextForest=addVillageLandcover(T,forestScene,forestWorld,()=>0,()=>false,flatGround,addLandcover);
assert(baseForest.woodlandProxyTrees>0);
assert.equal(nextForest.woodlandProxyTrees,baseForest.woodlandProxyTrees);
assert.equal(nextForest.trees,baseForest.trees);
assert.equal(nextForest.treeSectors,baseForest.treeSectors,'Keep shared KAIST tree sectors');
assert.deepEqual(nextForest.areas,baseForest.areas);
assert.equal(forestScene.children.filter(m=>m.isMesh&&!m.isInstancedMesh).length,3);
const baselineLOD=forestBaseline.children.filter(m=>m.isLOD),villageLOD=forestScene.children.filter(m=>m.isLOD);
assert(baselineLOD.length>0,'Exercise actual shared tree LOD');
assert.equal(villageLOD.length,baselineLOD.length,'Keep every shared tree LOD sector');
for(const lod of villageLOD){
 const [near,far]=lod.levels;
 assert.equal(near.object.instanceMatrix,far.object.instanceMatrix);
 assert.equal(near.distance,0);
 assert.equal(far.hysteresis,.12);
 assert.equal(far.object.visible,false);
 assert(lod.position.clone().add(near.object.position).length()<1e-6);
 assert(lod.position.clone().add(far.object.position).length()<1e-6);
}
function instancePositions(scene){
 const matrix=new T.Matrix4(),out=[];
 for(const m of nearInstances(scene)){
  for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);out.push([m.name,matrix.elements[12],matrix.elements[14]]);}
 }
 return out;
}
assert.deepEqual(instancePositions(forestScene),instancePositions(forestBaseline),'Shared tree placement must be unchanged by Village area partitioning');
console.log('Woodland proxy and mapped tree instance parity fixture passed',nextForest.woodlandProxyTrees);

const world=JSON.parse(fs.readFileSync('data/world.json','utf8'));
p=partitionVillageRoads(world);assert.equal(p.remaining.length+p.promenades.length,world.roads.length);
assert.equal(new Set([...p.remaining,...p.promenades].map(r=>r.id)).size,new Set(world.roads.map(r=>r.id)).size);
const matched=p.promenades.map(r=>({id:r.id,surface:r.tags.surface,highway:r.tags.highway,points:r.points.length}));
const realGeom=pavingGeometry(T,p.promenades,()=>0);
for(const value of realGeom.attributes.position.array)assert(Number.isFinite(value));
fs.mkdirSync('village-review',{recursive:true});
fs.writeFileSync('village-review/matches.json',JSON.stringify({matched,vertices:realGeom.attributes.position.count},null,2));
console.log('Fixture checks passed; real mapped matches:',JSON.stringify(matched));
assert.deepEqual(realGeom.userData.osmAsphaltIds.slice().sort((a,b)=>a-b),[607273315,607284762,607284766]);
console.log('Actual explicitly tagged Village asphalt paths:',realGeom.userData.osmAsphaltIds);

// Actual mapped asphalt paths must use the same dry and wet appearance as
// the shared KAIST-derived renderer, with no geometry/UV replacement.
{
 const roads=p.promenades.filter(r=>r.tags.surface==='asphalt');
 const {buildStreets}=await import('../../systems/streets.js');
 const sharedScene=new T.Scene(),villageScene=new T.Scene(),wetness=createStreetWetness();
 buildStreets(T,sharedScene,roads,()=>0,null,wetness);
 const shared=sharedScene.children.find(m=>m.name==='Street asphalt');
 const village=addVillagePaving(T,villageScene,roads,()=>0,undefined,wetness);
 assert(shared&&village);
 const vm=village.material[2],sm=shared.material,colors=village.geometry.attributes.color;
 for(const channel of colors.array)assert.equal(channel,1,'Asphalt base tint belongs to the material, not the vertices');
 assert.deepEqual(vm.map.image.data,sm.map.image.data);
 for(const [dt,rain] of [[0,0],[1,.3],[10,.65],[8,0],[120,0]]){
  wetness.update(dt,rain);
  assert(vm.color.equals(sm.color),'Shared and Village asphalt must have identical wet/dry tint');
  assert.equal(vm.roughness,sm.roughness);
 }
 console.log('Actual mapped Village asphalt uses the shared renderer palette and wetness');
}

const textured=matched.filter(r=>['paving_stones','sett','bricks'].includes(r.surface));
assert(textured.length>0,'No tagged unit pavers in snapshot');
console.log('Tagged unit-paver ways:',JSON.stringify(textured));
console.log('Shared plaza/path world-grid paver vertices:',assertWorldPaverUV(realGeom));
assert(matched.length>0,'No explicit paved promenades in committed OSM snapshot; inspect matches before integrating');

const turf=turfPixels();assert.equal(turf.length,64*64*4);
assert(new Set(turf.filter((_,i)=>i%4===0)).size>16);
for(let i=0;i<turf.length;i+=4){assert.equal(turf[i],turf[i+1]);assert.equal(turf[i],turf[i+2]);assert.equal(turf[i+3],255);}
const actualPlazas=p.promenades.filter(isVillagePlaza);
assert.deepEqual(actualPlazas.map(r=>r.id).sort(),[1270570454,1270571113]);
assert.deepEqual(realGeom.userData.osmPlazaIds.slice().sort(),actualPlazas.map(r=>r.id).sort());
// Actual OSM route 114714427 lies inside the more detailed mapped paver area.
const villageLane=p.promenades.find(r=>r.id===114714427);
assert(villageLane&&villageLane.tags.surface==='concrete');
const [laneA,laneB]=villageLane.points.slice(1,3);
const laneHits=surfaceHits(realGeom,(laneA[0]+laneB[0])/2,(laneA[1]+laneB[1])/2);
assert(laneHits.some(h=>h.kind===3)&&laneHits.some(h=>h.kind===1));
assert.equal(laneHits.sort((a,b)=>b.y-a.y)[0].kind,1);
const villageGreenLoop=p.promenades.find(r=>r.id===913605367);
assert(villageGreenLoop);assertLoopSeam(villageGreenLoop);
console.log('Actual OSM Village Lane plaza material priority and Village Green loop seam passed');
const actualAreas=partitionVillageAreas(world);
assert.equal(actualAreas.remaining.length+actualAreas.landscaped.length,(world.areas||[]).length);
console.log('Mapped Village landcover candidates:',JSON.stringify(actualAreas.landscaped.map(a=>({id:a.id,tags:a.tags,vertices:a.points.length}))));

// Verify the existing committed 3DEP mesh, not just a synthetic grid.
const {makeTerrain}=await import('../../systems/terrain.js');
const dem=JSON.parse(fs.readFileSync('data/terrain.json','utf8'));
assert.deepEqual(dem.origin,world.origin);
assert.deepEqual(dem.bounds,world.bounds);
const demScene=new T.Scene(),realTerrain=makeTerrain(T,demScene,dem);
const realDrape=promenadeDrape(realTerrain.ground.geometry);
 // Shared KAIST highway-area helper on the actual Seattle DEM.
 const {appendPedestrianArea}=await import('../../systems/streets.js');
 for(const way of actualPlazas){
  const shared={position:[],uv:[],index:[]};
  if(!appendPedestrianArea(T,shared,way.points,way.tags,realDrape.height,.078,(ring,emit)=>realDrape.split(ring,emit)))continue;
  const actual=pavingGeometry(T,[way],realTerrain.height,realTerrain.ground.geometry);
  assert.deepEqual(actual.userData.osmPlazaIds,[way.id]);
  const pos=actual.attributes.position,uv=actual.attributes.uv,norm=actual.attributes.normal;
  const scale=['asphalt','concrete','concrete:plates'].includes(way.tags.surface) ? .5 : 1/.24;
  let emitted=0;
  for(let i=0;i<shared.index.length;i+=3){
   const ids=shared.index.slice(i,i+3).map(k=>k*3);
   const [a,b,c]=ids.map(k=>[Math.fround(shared.position[k]),Math.fround(shared.position[k+2])]);
   const winding=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   if(!winding)continue;
   if(winding>0)[ids[1],ids[2]]=[ids[2],ids[1]];
   for(const j of ids){
    const k=emitted++;
    assert(Math.abs(pos.getX(k)-shared.position[j])<.001);
    assert(Math.abs(pos.getY(k)-shared.position[j+1])<.001);
    assert(Math.abs(pos.getZ(k)-shared.position[j+2])<.001);
    assert(Math.abs(uv.getX(k)-pos.getX(k)*scale)<.002);
    assert(Math.abs(uv.getY(k)-pos.getZ(k)*scale)<.002);
    assert(norm.getY(k)>0);
   }
  }
  assert.equal(pos.count,emitted);
 }

assert(realDrape,'Expected the rendered DEM grid');
const realAsphalt=pavingGeometry(T,p.promenades.filter(r=>r.tags.surface==='asphalt'),realTerrain.height,realTerrain.ground.geometry);
const rap=realAsphalt.attributes.position;
for(let i=0;i<rap.count;i+=3){
 const x=(rap.getX(i)+rap.getX(i+1)+rap.getX(i+2))/3,z=(rap.getZ(i)+rap.getZ(i+1)+rap.getZ(i+2))/3,y=(rap.getY(i)+rap.getY(i+1)+rap.getY(i+2))/3;
 assert(Math.abs(y-realDrape.height(x,z)-.065)<.01,'Asphalt triangle must follow the committed DEM');
}
assert(rap.count>0);
const areaOnly={...world,areas:actualAreas.landscaped,trees:[],treeRows:[]};
const landscapeStats=addVillageLandcover(T,demScene,areaOnly,realTerrain.height,()=>false,realTerrain.ground.geometry,addLandcover);
assert(actualAreas.landscaped.length>0,'No mapped landscape candidates');
assert.equal(landscapeStats.villageDrapedAreas,actualAreas.landscaped.length);
const actualTurf=actualAreas.landscaped.filter(a=>a.tags?.surface==='artificial_turf');
const turfMeshes=demScene.children.filter(m=>m.name==='OSM grass area (artificial turf)');
assert(actualTurf.length>0);
assert(turfMeshes.every(m=>m.receiveShadow&&!m.castShadow),'Mapped synthetic turf receives existing shadows');
assert.equal(landscapeStats.villageTurfAreas,actualTurf.length);
assert.deepEqual(turfMeshes.map(m=>m.userData.osmAreaId).sort(),actualTurf.map(a=>a.id).sort());
assert.equal(new Set(turfMeshes.map(m=>m.material)).size,1,'Tagged turf shares a single isolated material');
 assert(turfMeshes.every(m=>m.material.bumpMap===m.material.map&&m.material.bumpScale===.001));
for(const m of demScene.children.filter(m=>m.name==='OSM grass area')){
 assert.notEqual(m.material,turfMeshes[0].material,'Natural grass must not inherit turf');
 assert.notEqual(m.material.map,turfMeshes[0].material.map);
}
for(const m of turfMeshes){
 assert(m.material.map?.isDataTexture);
 const tex=m.material.map;
 m.onBeforeRender({capabilities:{getMaxAnisotropy:()=>16}});
 assert.equal(tex.anisotropy,8);
 const version=tex.version;
 m.onBeforeRender({capabilities:{getMaxAnisotropy:()=>16}});
 assert.equal(tex.version,version,'Repeated turf draw re-uploaded texture');
 m.onBeforeRender({capabilities:{getMaxAnisotropy:()=>2}});
 assert.equal(tex.anisotropy,2);
 const p=m.geometry.attributes.position,uv=m.geometry.attributes.uv,c=m.geometry.attributes.color;
 const green=new T.Color(0x638b49),shades=new Set();
 // Direct DEM parcels retain the shared donor's spatial brightness.
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  const noise=.965+.035*Math.sin(x*.19+z*.07)*Math.cos(z*.13);
  assert(Math.abs(c.getX(i)-green.r*noise)<1e-5);
  assert(Math.abs(c.getY(i)-green.g*noise)<1e-5);
  assert(Math.abs(c.getZ(i)-green.b*noise)<1e-5);
  shades.add(c.getY(i));
 }
 assert(shades.size>1,'Tagged turf must retain donor vertex variation');
 assert.equal(p.count,uv.count);
 for(let i=0;i<p.count;i++){assert(Math.abs(uv.getX(i)-p.getX(i)*2)<.001);assert(Math.abs(uv.getY(i)-p.getZ(i)*2)<.001);}
}
let actualTriangles=0,maxResidual=0;
for(const mesh of demScene.children.filter(m=>m.name.startsWith('OSM ')&&(m.name.endsWith(' area')||m.name.endsWith(' (artificial turf)')))){
 const p=mesh.geometry.attributes.position;actualTriangles+=p.count/3;
 for(let i=0;i<p.count;i+=3){
  const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
  maxResidual=Math.max(maxResidual,Math.abs(y-realDrape.height(x,z)-.045));
 }
}
assert(maxResidual<.01,'Actual landscape triangle not aligned to DEM');
const landscapeReview={replaced:landscapeStats.villageDrapedAreas,actualTriangles,maxResidual,turfAreas:turfMeshes.length,grid:realTerrain.grid};
fs.writeFileSync('village-review/landscape.json',JSON.stringify(landscapeReview,null,2));
console.log('Actual Village landscape DEM alignment:',JSON.stringify(landscapeReview));

 // Actual outdoor seating footprints: no surface or furniture inventory inferred.
 const seatingFixture={origin:areaOrigin,areas:[
  {id:41,tags:{leisure:'outdoor_seating'},points:areaPoints},
  {id:42,tags:{leisure:'outdoor_seating',access:'private'},points:areaPoints},
  {id:43,tags:{leisure:'outdoor_seating',level:'1'},points:areaPoints},
  {id:44,tags:{leisure:'outdoor_seating'},points:[[1,1],[1,7],[260,1],[1,1]]},
  {id:45,tags:{natural:'water'},points:areaPoints}
 ]};
 assert.deepEqual(partitionVillageSeating(seatingFixture).seating.map(a=>a.id),[41]);
 const seatingFixtureScene=new T.Scene();
 assert.equal(addVillageSeating(T,seatingFixtureScene,partitionVillageSeating(seatingFixture).seating,drape),1);
 const seated=seatingFixtureScene.children[0],seatPos=seated.geometry.attributes.position;
 assert.equal(seated.material.userData.uwVillageGrain,true);
 const seatShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 seated.material.onBeforeCompile(seatShader);
 assert.deepEqual(seatShader.uniforms.villageRoadGrain.value.image.data,roadGrain().bytes);
 assert(seatShader.fragmentShader.includes('villageGroundXZ/2.15'));
 const sharedPavement=addVillagePaving(T,seatingFixtureScene,[asphaltRoad],()=>0);
 assert.equal(seatShader.uniforms.villageRoadGrain.value,sharedPavement.material[2].map,'One grain texture per scene');
 const seatingWetness=createStreetWetness(),wetSeatScene=new T.Scene();
 assert.equal(addVillageSeating(T,wetSeatScene,[...partitionVillageSeating(seatingFixture).seating,...partitionVillageSeating(seatingFixture).seating],drape,seatingWetness),2);
 const wetSeatMaterial=wetSeatScene.children[0].material;
 assert.equal(wetSeatMaterial,wetSeatScene.children[1].material);
 assert.equal(seatingWetness.stats().materials.length,1);
 seatingWetness.update(10,.65);
 assert(wetSeatMaterial.color.r<1&&wetSeatMaterial.roughness<1);
 seatingWetness.update(100,0);
 assert.equal(wetSeatMaterial.color.r,1);assert.equal(wetSeatMaterial.roughness,1);
 assert.equal(seated.userData.surfaceEvidence,'unspecified');
 // The shared world-coordinate parcel color pass must run on the final
 // clipped vertices, with no extra material or texture.
 function assertSeatVertexColors(mesh){
  const p=mesh.geometry.attributes.position,c=mesh.geometry.attributes.color;
  const base=new T.Color(0x9d9b91), shades=new Set();
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),noise=.965+.035*Math.sin(x*.19+z*.07)*Math.cos(z*.13);
   assert(Math.abs(c.getX(i)-base.r*noise)<1e-6);
   assert(Math.abs(c.getY(i)-base.g*noise)<1e-6);
   assert(Math.abs(c.getZ(i)-base.b*noise)<1e-6);
   shades.add(c.getX(i));
  }
  assert(shades.size>1,'Expected subtle variation on mapped seating');
 }
 assertSeatVertexColors(seated);
 const seatGrain=seatShader.uniforms.villageRoadGrain.value;
 seated.onBeforeRender({capabilities:{getMaxAnisotropy:()=>6}});
 assert.equal(seatGrain.anisotropy,6);
 assert.equal(sharedPavement.material[2].map,seatGrain);
 let seatArea=0;
 for(let i=0;i<seatPos.count;i+=3){
  const a=[seatPos.getX(i),seatPos.getZ(i)],b=[seatPos.getX(i+1),seatPos.getZ(i+1)],c=[seatPos.getX(i+2),seatPos.getZ(i+2)];
  const x=(a[0]+b[0]+c[0])/3,z=(a[1]+b[1]+c[1])/3,y=(seatPos.getY(i)+seatPos.getY(i+1)+seatPos.getY(i+2))/3;
  assert(Math.abs(y-drape.height(x,z)-.045)<.0001);
  seatArea+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;
 }
 assert(Math.abs(seatArea-18)<.0001);
 const actualSeats=partitionVillageSeating(world).seating;
 assert(actualSeats.length>0,'Expected mapped outdoor seating polygons');
 const seatScene=new T.Scene(),mappedSeatWetness=createStreetWetness();
 const seatStats=addVillageLandcover(T,seatScene,{...world,areas:[...actualAreas.landscaped,...actualSeats],trees:[],treeRows:[]},realTerrain.height,()=>false,realTerrain.ground.geometry,addLandcover,mappedSeatWetness);
 assert.equal(seatStats.villageDrapedAreas,actualAreas.landscaped.length);
 assert.equal(seatStats.villageSeatingAreas,actualSeats.length);
 const seatMeshes=seatScene.children.filter(m=>m.name==='OSM outdoor seating area');
 assert(seatMeshes.every(m=>m.material===seatMeshes[0].material&&m.material.userData.uwVillageGrain));
 assert.equal(mappedSeatWetness.stats().materials.length,1);
 assert.deepEqual(seatMeshes.map(m=>m.userData.osmAreaId).sort(),actualSeats.map(a=>a.id).sort());
 let seatTriangles=0,seatResidual=0;
 for(const mesh of seatMeshes){
  assertSeatVertexColors(mesh);
  assert.equal(mesh.material.polygonOffset,true);
  assert.equal(mesh.material.polygonOffsetFactor,-1);
  assert.equal(mesh.material.polygonOffsetUnits,-2);
  assert(mesh.receiveShadow&&!mesh.castShadow,'Mapped seating receives but does not cast shadows');
  const p=mesh.geometry.attributes.position;seatTriangles+=p.count/3;
  for(let i=0;i<p.count;i+=3){
   const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
   seatResidual=Math.max(seatResidual,Math.abs(y-realDrape.height(x,z)-.045));
  }
 }
 assert(seatResidual<.01);
 const seatingReview={ids:actualSeats.map(a=>a.id),triangles:seatTriangles,maxResidual:seatResidual};
 fs.writeFileSync('village-review/seating.json',JSON.stringify(seatingReview,null,2));
 console.log('Actual mapped outdoor seating DEM alignment:',JSON.stringify(seatingReview));

// KAIST-derived low shrub proxies are illustrative, not mapped tree nodes.
const gardenFixture={id:91,tags:{leisure:'garden'},points:[[1,1],[1,7],[7,7],[7,1],[1,1]]};
const gardenRoad={tags:{highway:'footway',width:'2'},points:[[4,0],[4,8]]};
// The exaggerated saddle used for mesh clipping is too steep for the SNU
// support predicate. Keep that rejection and test placement on a separate
// gentle, nonplanar 4 m DEM with identical horizontal bounds.
assert.equal(gardenCoverSites([gardenFixture],[gardenRoad],drape,(x,z)=>z<2).length,0);
const gardenGround=ground.clone();
const gardenPositions=gardenGround.attributes.position;
for(let i=0;i<gardenPositions.count;i++)gardenPositions.setY(i,gardenPositions.getY(i)*.1);
const gardenDrape=promenadeDrape(gardenGround);assert(gardenDrape);
const gardenSites=gardenCoverSites([gardenFixture],[gardenRoad],gardenDrape,(x,z)=>z<2);
assert(gardenSites.length>0);
assert.deepEqual(gardenSites,gardenCoverSites([gardenFixture],[gardenRoad],gardenDrape,(x,z)=>z<2));
for(const s of gardenSites){
 assert(s.x>1.4&&s.x<6.6&&s.z>=2&&s.z<6.6);
 assert(Math.abs(s.x-4)>=1+s.radius+.15-1e-6);
 assert.equal(s.y,gardenDrape.height(s.x,s.z));
}
assert.equal(gardenCoverSites([gardenFixture],[],drape,()=>true).length,0);
assert.equal(gardenCoverSites([{...gardenFixture,tags:{landuse:'grass'}}],[],drape).length,0);
const gardenScene=new T.Scene();
assert.equal(addVillageGardenCover(T,gardenScene,[gardenFixture],[gardenRoad],gardenDrape,(x,z)=>z<2),gardenSites.length);
const groundCover=gardenScene.children[0].levels[0].object,gardenMatrix=new T.Matrix4();
assert(groundCover.isInstancedMesh);
// KAIST roadside shrub donor uses two icosahedron lobes, detail 1/0.
assert.equal(groundCover.geometry.attributes.position.count,480);
assert.equal(gardenScene.children[0].levels[1].object.geometry.attributes.position.count,120);
assert.equal(groundCover.count,gardenSites.length);

// KAIST uses a single coordinate transform for both shrub LODs. Shared
// original icosahedron corners must remain coincident after normalization.
{
 const [near,far]=villageShrubLODGeometries(T);
 const rawNear=villageShrubGeometry(T),rawFar=villageShrubGeometry(T,true);
 const a=rawNear.attributes.position,b=rawFar.attributes.position;
 const n=near.attributes.position,f=far.attributes.position;
 const pos=(p,i)=>new T.Vector3().fromBufferAttribute(p,i);
 let matches=0,minY=Infinity;
 for(let j=0;j<b.count;j++){
  const q=pos(b,j),k=Array.from({length:a.count},(_,i)=>i).find(i=>pos(a,i).distanceTo(q)<1e-6);
  assert.notEqual(k,undefined,'Coarse donor corner must exist in detailed donor crown');
  assert(pos(n,k).distanceTo(pos(f,j))<1e-6,'A shared corner must not move when switching LOD');
  assert(Math.hypot(f.getX(j),f.getZ(j))<=1.000001);
  assert(Math.abs(f.getY(j))<=1.000001);
  minY=Math.min(minY,f.getY(j));matches++;
 }
 assert.equal(matches,120);
 // At the existing maximum vertical scale the coarse crown remains below
 // the rendered garden surface with the original 12% radius burial.
 assert((minY+1)*.48*1.07*1.06<.12);
 for(const g of [near,far,rawNear,rawFar])g.dispose();
 console.log('Village shrub shared LOD transform passed');
}

assert(groundCover.material.vertexColors);
assert.equal(groundCover.material.userData.uwLeafDetail,true,'Use the shared KAIST leaf material');
const leafShader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
groundCover.material.onBeforeCompile(leafShader);
assert(leafShader.uniforms.leafDetail.value.isTexture);
assert.equal(leafShader.uniforms.leafDetail.value.wrapS,T.RepeatWrapping);
assert.match(leafShader.vertexShader,/USE_INSTANCING/);
assert.match(leafShader.fragmentShader,/texture2D\(leafDetail/);
const coverVertices=groundCover.geometry.attributes.position;
assert.equal(groundCover.geometry.attributes.color.count,coverVertices.count);
assert(groundCover.geometry.attributes.normal.array.every(Number.isFinite));
for(let i=0;i<coverVertices.count;i++){
 assert(Math.hypot(coverVertices.getX(i),coverVertices.getZ(i))<=1.000001,'Shared crown must stay inside the prior horizontal clearance envelope');
 assert(Math.abs(coverVertices.getY(i))<=1.000001,'Shared crown must stay inside the prior height envelope');
}
assert.deepEqual(groundCover.userData.osmGardenIds,[91]);
for(let i=0;i<gardenSites.length;i++){
 groundCover.getMatrixAt(i,gardenMatrix);
 const s=gardenSites[i],e=gardenMatrix.elements;
 assert(Math.abs(e[12]-s.x)<.001&&Math.abs(e[14]-s.z)<.001);
 assert(Math.abs(e[13]-s.y-VILLAGE_GARDEN_SURFACE_LIFT-gardenCoverVerticalScale(s.x,s.z,s.radius)+s.radius*.12)<.001);
  assert(Math.abs(e[13]-e[5]-(s.y+VILLAGE_GARDEN_SURFACE_LIFT-s.radius*.12))<.001,'Crown base must remain grounded');
}
gardenGround.dispose();
const mappedGardenSites=gardenCoverSites(actualAreas.landscaped,world.roads,realDrape);
assert(mappedGardenSites.length>0&&mappedGardenSites.length<=256);
assert(mappedGardenSites.every(s=>actualAreas.landscaped.some(a=>a.id===s.areaId&&a.tags.leisure==='garden')));
console.log('Mapped garden cover proxies (not mapped plants):',mappedGardenSites.length);

// The instance budget must not starve later mapped gardens; preserve tree collars.
const broadGarden=(id,x)=>({id,tags:{leisure:'garden'},points:[[x,0],[x,50],[x+50,50],[x+50,0],[x,0]]});
const flatDrape={contains:()=>true,height:(x,z)=>x*.01};
const broad=[broadGarden(101,0),broadGarden(102,60)];
const rootLocations=[{point:[1.45,1.45]}];
const balanced=gardenCoverSites(broad,[],flatDrape,()=>false,rootLocations);
assert.equal(balanced.length,256);
assert.equal(balanced.filter(s=>s.areaId===101).length,128);
assert.equal(balanced.filter(s=>s.areaId===102).length,128);
assert(balanced.every(s=>Math.hypot(s.x-1.45,s.z-1.45)>=.8+s.radius));
assert.deepEqual(balanced,gardenCoverSites(broad,[],flatDrape,()=>false,rootLocations));
assert.equal(gardenCoverSites(broad,[],null).length,0);
console.log('Balanced garden budget and mapped root clearance passed');

// A capped budget must span the whole bed, not just the first scan lines.
for(const [index,bed] of broad.entries()){
 const samples=balanced.filter(s=>s.areaId===bed.id);
 const quadrants=[0,0,0,0];
 for(const s of samples)quadrants[(s.x>index*60+25?1:0)+(s.z>25?2:0)]++;
 assert(quadrants.every(n=>n>=20),JSON.stringify(quadrants));
}
const overlappingCover=gardenCoverSites([broadGarden(103,0),broadGarden(104,0)],[],flatDrape);
assert.equal(overlappingCover.length,256);
assert.equal(new Set(overlappingCover.map(s=>s.x+','+s.z)).size,256);
console.log('Spatially distributed garden cover and overlap deduplication passed');


// Match the actual shared street's one-sided sidewalks, not just its carriageway.
const sidewalkBed={id:110,tags:{leisure:'garden'},points:[[0,0],[0,20],[20,20],[20,0],[0,0]]};
const sidewalkRoad={tags:{highway:'residential',width:'6',sidewalk:'left'},points:[[0,10],[20,10]]};
const leftCover=gardenCoverSites([sidewalkBed],[sidewalkRoad],flatDrape);
assert(leftCover.length>0);
assert(leftCover.every(s=>s.z<=4.83||s.z>=13.47));
assert(leftCover.some(s=>s.z>13.47));
const rightCover=gardenCoverSites([sidewalkBed],[{...sidewalkRoad,tags:{...sidewalkRoad.tags,sidewalk:'right'}}],flatDrape);
assert(rightCover.every(s=>s.z<=6.53||s.z>=15.17));
assert(rightCover.some(s=>s.z<6.53));
const noSidewalk=gardenCoverSites([sidewalkBed],[{...sidewalkRoad,tags:{...sidewalkRoad.tags,sidewalk:'separate'}}],flatDrape);
assert(noSidewalk.some(s=>s.z>13.47&&s.z<15.17));
assert(noSidewalk.length>leftCover.length);
console.log('Garden proxy clearance from shared street sidewalks passed');

 // Explicit mapped hardscape and water polygons must exclude ornamental proxies;
 // underground parking must not erase ground-level planting.
 const exclusionRect=(id,tags,x,z,w,h)=>({id,tags,points:[[x,z],[x,z+h],[x+w,z+h],[x+w,z],[x,z]]});
 const exclusionBed=exclusionRect(120,{leisure:'garden'},0,0,20,20);
 const exclusionZones=[
  exclusionRect(121,{leisure:'outdoor_seating'},3,3,6,6),
  exclusionRect(122,{amenity:'parking'},11,3,6,6),
  exclusionRect(123,{natural:'water'},3,11,6,6),
  exclusionRect(124,{landuse:'construction'},11,11,6,6),
  exclusionRect(125,{amenity:'parking',parking:'underground'},0,0,20,20)
 ];
 const unguarded=gardenCoverSites([exclusionBed],[],flatDrape);
 const guarded=gardenCoverSites([exclusionBed],[],flatDrape,()=>false,[],exclusionZones);
 assert(guarded.length>0&&guarded.length<unguarded.length);
 for(const p of guarded)for(const zone of exclusionZones.slice(0,4)){
  const [a,,b]=zone.points;
  const dx=Math.max(a[0]-p.x,0,p.x-b[0]),dz=Math.max(a[1]-p.z,0,p.z-b[1]);
  assert(Math.hypot(dx,dz)>=p.radius+.08-1e-8,'Proxy overlaps a mapped exclusion');
 }
 assert.deepEqual(unguarded,gardenCoverSites([exclusionBed],[],flatDrape,()=>false,[],[exclusionZones[4]]));
 // The existing asymmetric KAIST crown rotates by the reused SNU coordinate
 // hash. Its instance center and circular clearance envelope do not move.
 const yaws=Array.from({length:32},(_,i)=>gardenCoverYaw(i*1.45,2.9));
 assert.equal(new Set(yaws).size,32);
 assert(yaws.every(v=>v>=0&&v<Math.PI*2));
 assert.deepEqual(yaws,Array.from({length:32},(_,i)=>gardenCoverYaw(i*1.45,2.9)));
 const rotatedScene=new T.Scene();
 assert.equal(addVillageGardenCover(T,rotatedScene,[exclusionBed],[],flatDrape,()=>false,[],exclusionZones),guarded.length);
 for(let i=0;i<guarded.length;i++){
  const p=guarded[i],yaw=gardenCoverYaw(p.x,p.z);
  rotatedScene.children[0].levels[0].object.getMatrixAt(i,gardenMatrix);
  const e=gardenMatrix.elements;
  assert(Math.abs(e[12]-p.x)<.001&&Math.abs(e[14]-p.z)<.001);
  assert(Math.abs(e[0]-Math.cos(yaw)*p.radius)<.0001);
  assert(Math.abs(e[2]+Math.sin(yaw)*p.radius)<.0001);
  const minor=p.radius*(.69+.26*yaw/(Math.PI*2));
  assert(Math.abs(e[8]-Math.sin(yaw)*minor)<.0001);
  assert(Math.abs(e[10]-Math.cos(yaw)*minor)<.0001);
  assert(Math.abs(Math.hypot(e[8],e[10])-minor)<.0001);
  assert(Math.abs(e[5]-gardenCoverVerticalScale(p.x,p.z,p.radius))<.0001);
  assert(Math.abs(e[13]-e[5]-(p.y+VILLAGE_GARDEN_SURFACE_LIFT-p.radius*.12))<.001);
  assert(minor<p.radius,'KAIST minor axis must remain inside the reserved footprint');
 }
 console.log('Mapped hardscape exclusions and deterministic crown rotations passed',unguarded.length,guarded.length);

const concreteWays=partitionVillageRoads(world).promenades.filter(r=>['concrete','concrete:plates'].includes(r.tags.surface)&&!isVillagePlaza(r));
assert(concreteWays.length>0);
const actualConcrete=pavingGeometry(T,concreteWays,realTerrain.height,realTerrain.ground.geometry);
const concreteColor=new T.Color(0xffffff),cp=actualConcrete.attributes.position,cc=actualConcrete.attributes.color;
assert(cp.count>0);
for(let i=0;i<cp.count;i++){
 assert(Math.abs(cc.getX(i)-concreteColor.r)<1e-6&&Math.abs(cc.getY(i)-concreteColor.g)<1e-6&&Math.abs(cc.getZ(i)-concreteColor.b)<1e-6);
 assert(Math.abs(cp.getY(i)-realDrape.height(cp.getX(i),cp.getZ(i))-.065)<.01);
}
console.log('Full-width mapped concrete paths:',concreteWays.length);
actualConcrete.dispose();

// Generic paved routes are not surveyed concrete or pavers. Preserve the
// neutral tint and complete width without decorative dark border strips.
const genericFixture=road(801,{...base,surface:'paved',width:'2'},[[0,0],[0,8]]);
const genericFlat=pavingGeometry(T,[genericFixture],()=>0);
assert.equal(genericFlat.attributes.position.count,24);
assert.deepEqual(genericFlat.groups.map(g=>g.materialIndex),[0]);
const genericColor=new T.Color(0xbab5aa);
function checkGeneric(g,sample){
 const p=g.attributes.position,c=g.attributes.color;
 assert(p.count>0);
 for(let i=0;i<p.count;i++){
  assert(Math.abs(c.getX(i)-genericColor.r)<1e-6&&Math.abs(c.getY(i)-genericColor.g)<1e-6&&Math.abs(c.getZ(i)-genericColor.b)<1e-6);
  assert(Math.abs(p.getY(i)-sample(p.getX(i),p.getZ(i))-.065)<.01);
 }
}
checkGeneric(genericFlat,()=>0);
const genericMapped=partitionVillageRoads(world).promenades.filter(r=>r.tags.surface==='paved'&&!isVillagePlaza(r));
assert(genericMapped.some(r=>r.id===913605367),'Mapped Village Green loop missing');
const genericReal=pavingGeometry(T,genericMapped,realTerrain.height,realTerrain.ground.geometry);
checkGeneric(genericReal,realDrape.height);
console.log('Full-width neutral mapped paved paths:',genericMapped.length,'triangles:',genericReal.attributes.position.count/3);
genericFlat.dispose();genericReal.dispose();

// SNU's existing furniture loader calls blocked(x,z,1.4) before selecting a slot.
// Keep illustrative props out of surveyed planted footprints and pedestrian plazas.
const propRing=(x,z)=>[pt(x,z),pt(x,z+6),pt(x+6,z+6),pt(x+6,z),pt(x,z)];
const propWorld={origin,areas:[
 {id:901,tags:{leisure:'garden'},points:propRing(0,0)},
 {id:902,tags:{landuse:'grass',surface:'artificial_turf'},points:propRing(10,0)},
 {id:903,tags:{leisure:'outdoor_seating'},points:propRing(30,0)}
],roads:[road(904,{highway:'pedestrian',area:'yes',surface:'paving_stones'},propRing(20,0))]};
const propGuard=villageFurnitureClearance(propWorld);
for(const [x,z,r,expected] of [[3,3,0,true],[6.5,3,1.4,true],[8,3,1.4,false],[13,3,0,true],[23,3,0,true],[33,3,0,false],[40,3,1.4,false]])assert.equal(propGuard(...pt(x,z),r),expected);
const mappedPropGuard=villageFurnitureClearance(world);
for(const area of partitionVillageAreas(world).landscaped){
 if(['garden','grass'].includes(area.tags.leisure||area.tags.landuse||area.tags.natural))assert(mappedPropGuard(...area.points[0],1.4));
}
for(const plaza of partitionVillageRoads(world).promenades.filter(isVillagePlaza))assert(mappedPropGuard(...plaza.points[0],1.4));
// All shared landcover tag variants must protect planted surfaces from props.
for(const key of ['leisure','landuse','natural']){
 const turf={id:905,tags:{[key]:'grass',surface:'artificial_turf'},points:propRing(0,0)};
 const garden={id:906,tags:{leisure:'garden'},points:propRing(0,0)};
 const variant={origin,areas:[turf],roads:[]};
 assert.equal(partitionVillageAreas(variant).landscaped.length,1);
 const guard=villageFurnitureClearance(variant);
 assert(guard(...pt(3,3),0));assert(guard(...pt(7,3),1.4));assert(!guard(...pt(8,3),1.4));
 assert(gardenCoverSites([garden],[],flatDrape).length>0);
 assert.equal(gardenCoverSites([garden],[],flatDrape,()=>false,[],[turf]).length,0,'Synthetic lawn must not receive garden shrubs');
}
console.log('Mapped Village garden, turf and plaza furniture clearance passed');

 // Reuse the exact shared node/row sampler, including collision exclusions.
 const treeFixture={origin,roads:[],areas:[],trees:[
  {id:1,point:pt(0,0)},{id:2,point:pt(30,0)}
 ],treeRows:[{id:3,points:[pt(0,20),pt(16,20)]}]};
 const treeBlocked=(x,z)=>Math.hypot(x-pt(30,0)[0],z-pt(30,0)[1])<.01;
 const treeGuard=villageFurnitureClearance(treeFixture,treeBlocked);
 for(const [x,z,r,expected] of [[0,0,0,true],[2.1,0,1.4,true],[2.3,0,1.4,true],[2.7,0,1.4,false],[30,0,1.4,false],[4,20,0,true],[12,20,0,true],[8,20,1.4,false]])assert.equal(treeGuard(...pt(x,z),r),expected);
 const {selectTreeLocations}=await import('../../systems/tree-placement.js');
 const {walkLine}=await import('../../systems/landcover.js');
 const mappedVillageTrees=selectTreeLocations(world.trees,world.treeRows,()=>false,walkLine).filter(({point})=>inVillage(world,...point));
 assert(mappedVillageTrees.length>0,'Expected current mapped Village tree nodes');
 for(const {point} of mappedVillageTrees)assert(mappedPropGuard(...point,1.4));
 console.log('Mapped Village tree furniture clearance passed:',mappedVillageTrees.length);


// Furniture uses the same road envelope as the existing garden clearance.
// The shared street renderer adds 1.7 m sidewalks beyond the carriageway.
const propStreet=road(990,{highway:'residential',width:'6',sidewalk:'left'},[pt(-10,0),pt(10,0)]);
const leftPropGuard=villageFurnitureClearance({origin,roads:[propStreet]});
for(const [x,z,r,expected] of [[0,-5.5,1.4,true],[0,5.5,1.4,false],[0,-6.2,1.4,false],[0,4.3,1.4,true],[0,0,0,true]])assert.equal(leftPropGuard(...pt(x,z),r),expected);
for(const [side,z,expected] of [['right',5.5,true],['right',-5.5,false],['separate',5.5,false],['no',5.5,false]]){
 const guard=villageFurnitureClearance({origin,roads:[{...propStreet,tags:{...propStreet.tags,sidewalk:side}}]});
 assert.equal(guard(...pt(0,z),1.4),expected);
}
// Match the shared renderer's sidewalk:both fallback and side-specific exclusions.
for(const [tags,left,right] of [
 [{'sidewalk:both':'no'},false,false],
 [{'sidewalk:both':'separate'},false,false],
 [{'sidewalk:both':'yes','sidewalk:left':'no'},false,true],
 [{'sidewalk:both':'yes','sidewalk:right':'separate'},true,false],
 [{sidewalk:'left','sidewalk:both':'no'},false,false],
 [{sidewalk:'no','sidewalk:left':'yes'},true,false],
 [{sidewalk:'left','sidewalk:right':'yes'},true,true],
 [{sidewalk:'both','sidewalk:left':'private'},false,true],
 [{sidewalk:'both','sidewalk:left':'separate','sidewalk:right':'no'},false,false],
]){
 const guard=villageFurnitureClearance({origin,roads:[road(991,{highway:'residential',width:'6',...tags},[pt(-10,0),pt(10,0)])]});
 assert.equal(guard(...pt(0,-5.5),1.4),left);
 assert.equal(guard(...pt(0,5.5),1.4),right);
 const reversed=villageFurnitureClearance({origin,roads:[road(992,{highway:'residential',width:'6',...tags},[pt(10,0),pt(-10,0)])]});
 assert.equal(reversed(...pt(0,5.5),1.4),left);
 assert.equal(reversed(...pt(0,-5.5),1.4),right);
 assert.equal(guard(...pt(0,0),0),true);
}
console.log('Village furniture shared sidewalk and carriageway clearance passed');

 // Mapped ground-level hardscape is protected even without a paving tag.
 const exclusionPropWorld={origin,areas:[
  {id:991,tags:{natural:'water'},points:propRing(0,0)},
  {id:992,tags:{landuse:'construction'},points:propRing(20,0)},
  {id:993,tags:{amenity:'parking'},points:propRing(40,0)},
  {id:994,tags:{amenity:'parking',parking:'underground'},points:propRing(60,0)},
  {id:995,tags:{leisure:'outdoor_seating'},points:propRing(80,0)}
 ],roads:[
  road(996,{highway:'pedestrian',area:'yes'},[pt(100,0),pt(100,20),pt(120,20),pt(120,0),pt(100,0)]),
  road(997,{highway:'pedestrian',area:'yes',bridge:'yes'},[pt(130,0),pt(130,20),pt(150,20),pt(150,0),pt(130,0)])
 ]};
 const exclusionPropGuard=villageFurnitureClearance(exclusionPropWorld);
 for(const [x,z,r,expected] of [[3,3,0,true],[6,3,0,true],[7,3,1.4,true],[8,3,1.4,false],[23,3,0,true],[43,3,0,true],[63,3,0,false],[83,3,0,false],[110,10,0,true],[140,10,0,false]])
  assert.equal(exclusionPropGuard(...pt(x,z),r),expected);
 const noSurfacePlaza=exclusionPropWorld.roads[0];
 const plazaBed={id:998,tags:{leisure:'garden'},points:noSurfacePlaza.points};
 assert(gardenCoverSites([plazaBed],[],flatDrape).length>0);
 assert.equal(gardenCoverSites([plazaBed],[noSurfacePlaza],flatDrape).length,0);
 const mappedPond=world.areas.find(a=>a.id===508247602);
 assert(mappedPond?.tags.natural==='water','Mapped OSM pond missing');
 assert(mappedPropGuard(...mappedPond.points[0],0),'Mapped pond boundary unprotected');
 console.log('Village ground-level hardscape, mapped pond and turf filtering passed');


// Explicit negative/zero OSM tags still describe ground-level surfaces.
// Relative layer alone is not proof that a path is underground.
{
 const line=[pt(-10,0),pt(10,0)], ring=propRing(0,0);
 const zero={bridge:'no',tunnel:'no',layer:'0',level:'0',indoor:'no'};
 const tagged=[road(1101,{...base,...zero,width:'2.5 m'},line),
  road(1102,{...base,level:'1'},line),road(1103,{...base,indoor:'yes'},line),
  road(1104,{...base,location:'underground'},line),
  road(1105,{...base,area:'yes',...zero},ring),road(1106,{...base},[line[0],null])];
 const result=partitionVillageRoads({origin,roads:tagged});
 assert.deepEqual(result.promenades.map(r=>r.id),[1101,1105]);
 assert(isVillagePlaza(tagged[4]));
 const geom=pavingGeometry(T,[tagged[0]],()=>0),pos=geom.attributes.position;
 let lo=Infinity,hi=-Infinity;
 for(let i=0;i<pos.count;i++){lo=Math.min(lo,pos.getZ(i));hi=Math.max(hi,pos.getZ(i));}
 assert(Math.abs(hi-lo-2.5)<.001,'Match shared tagged width parsing');
 geom.dispose();
 for(const [tags,expected] of [
  [{highway:'construction'},false],[{highway:'proposed'},false],
  [{highway:'footway',level:'1'},false],[{highway:'footway',location:'underground'},false],
  [{highway:'footway',layer:'-1'},true],[{highway:'footway',tunnel:'building_passage'},true],
  [{highway:'footway',...zero},true]
 ]){
  assert.equal(villageFurnitureClearance({origin,roads:[road(1110,tags,line)]})(...pt(0,0),.1),expected);
 }
 const taggedAreas=[{id:1120,tags:{leisure:'garden',...zero},points:ring},
  {id:1121,tags:{leisure:'garden',level:'1'},points:ring},
  {id:1122,tags:{leisure:'outdoor_seating',...zero},points:ring},
  {id:1123,tags:{leisure:'outdoor_seating',bridge:'yes'},points:ring}];
 assert.deepEqual(partitionVillageAreas({origin,areas:taggedAreas}).landscaped.map(a=>a.id),[1120]);
 assert.deepEqual(partitionVillageSeating({origin,areas:taggedAreas}).seating.map(a=>a.id),[1122]);
 console.log('Explicit ground-level tags, relative layer clearance and tagged width passed');
}

 
// Groundcover uses the KAIST roadside 180 m sector contract without moving any proxy,
// changing its coordinate-seeded tint, or multiplying geometry/material resources.
{
 // Separate these small beds by more than one sector; the original
 // fixture put two distant beds in the same sector and wrongly required
 // a 20 m sphere around both. A sector may legitimately span 180 m.
 const gardens=[-245,475,955].map((x,i)=>({id:1300+i,tags:{leisure:'garden'},points:[[x,-5],[x,5],[x+10,5],[x+10,-5],[x,-5]]}));
 const sectorDrape={contains:()=>true,height:(x,z)=>.01*x-.02*z};
 const sites=gardenCoverSites(gardens,[],sectorDrape);
 const scene=new T.Scene();
 assert.equal(addVillageGardenCover(T,scene,gardens,[],sectorDrape),sites.length);
 const keys=new Set(sites.map(s=>Math.floor(s.x/180)+','+Math.floor(s.z/180)));
 assert(keys.size>2);
 assert.equal(scene.children.length,keys.size);
 const nearMeshes=scene.children.map(lod=>lod.levels[0].object),farMeshes=scene.children.map(lod=>lod.levels[1].object);
 assert.equal(new Set(nearMeshes.map(m=>m.geometry)).size,1);
 assert.equal(new Set(farMeshes.map(m=>m.geometry)).size,1);
 assert.equal(new Set([...nearMeshes,...farMeshes].map(m=>m.material)).size,1);
 const matrix=new T.Matrix4(),color=new T.Color(),seen=new Set();
 for(const lod of scene.children){
  assert(lod.isLOD);
  const [near,far]=lod.levels,mesh=near.object;
  assert(mesh.frustumCulled&&mesh.boundingSphere.radius<20);
  assert(far.object.geometry.attributes.position.count<mesh.geometry.attributes.position.count);
  assert.equal(far.object.instanceMatrix,mesh.instanceMatrix);
  assert.equal(far.object.instanceColor,mesh.instanceColor);
  assert.equal(far.object.count,mesh.count);
  assert.notEqual(far.object.boundingSphere,mesh.boundingSphere);
  assert(far.object.boundingSphere.equals(mesh.boundingSphere));
  assert.equal(far.hysteresis,.1);
  assert.equal(far.distance,mesh.boundingSphere.radius+85);
  assert.equal(far.object.visible,false);
  assert(lod.position.clone().add(mesh.position).length()<1e-6);
  assert(lod.position.clone().add(far.object.position).length()<1e-6);
  const fp=far.object.geometry.attributes.position;
  for(let i=0;i<fp.count;i++){
   assert(Math.hypot(fp.getX(i),fp.getZ(i))<=1.000001);
   assert(Math.abs(fp.getY(i))<=1.000001);
  }
  const camera=new T.PerspectiveCamera();
  camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.updateMatrixWorld(true);lod.update(camera);
  assert(mesh.visible&&!far.object.visible);
  camera.position.x=lod.position.x+far.distance+1;camera.updateMatrixWorld(true);lod.update(camera);
  assert(!mesh.visible&&far.object.visible);
  camera.position.x=lod.position.x+far.distance*.95;camera.updateMatrixWorld(true);lod.update(camera);
  assert(!mesh.visible&&far.object.visible,'Keep the distant crown within the hysteresis band');
  camera.position.x=lod.position.x+far.distance*.89;camera.updateMatrixWorld(true);lod.update(camera);
  assert(mesh.visible&&!far.object.visible,'Restore the detailed crown on approach');
  const localIds=new Set();
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,color);
   const e=matrix.elements,index=sites.findIndex(s=>Math.abs(e[12]-s.x)<.001&&Math.abs(e[14]-s.z)<.001);
   assert(index>=0&&!seen.has(index));seen.add(index);
   const s=sites[index];localIds.add(s.areaId);
   assert(Math.abs(e[13]-s.y-VILLAGE_GARDEN_SURFACE_LIFT-gardenCoverVerticalScale(s.x,s.z,s.radius)+s.radius*.12)<.001);
  assert(Math.abs(e[13]-e[5]-(s.y+VILLAGE_GARDEN_SURFACE_LIFT-s.radius*.12))<.001,'Crown base must remain grounded');
   const expected=new T.Color(gardenCoverTint(s.x,s.z)).multiplyScalar(gardenCoverTone(s.x,s.z));
   const rand=Math.abs(Math.sin(s.x*37.1+s.z*8.2)*2131.9)%1;
   const factors=[.9+rand*.12,.93+rand*.07,1-rand*.14];
   assert.deepEqual(gardenCoverHueFactors(s.x,s.z),factors);
   expected.setRGB(expected.r*factors[0],expected.g*factors[1],expected.b*factors[2]);
   assert(Math.abs(color.r-expected.r)<1e-6&&Math.abs(color.g-expected.g)<1e-6&&Math.abs(color.b-expected.b)<1e-6);
   assert(mesh.name.endsWith(Math.floor(s.x/180)+','+Math.floor(s.z/180)));
  }
  assert.deepEqual(new Set(mesh.userData.osmGardenIds),localIds);
 }
 assert.equal(seen.size,sites.length);
 console.log('KAIST groundcover sector culling preserves all proxy transforms and colors:',seen.size,'sectors:',keys.size);
}

 // KAIST coordinate-seeded tint survives reordered OSM beds.
 {
  const bed=(id,x)=>({id,tags:{leisure:'garden'},points:[[x,-5],[x,5],[x+10,5],[x+10,-5],[x,-5]]});
  const beds=[bed(1400,-245),bed(1401,475),bed(1402,955)];
  const drape={contains:()=>true,height:(x,z)=>.01*x-.02*z};
  const poseColors=areas=>{
   const scene=new T.Scene(),result=new Map();
   const count=addVillageGardenCover(T,scene,areas,[],drape);
   for(const lod of scene.children){
    const [near,far]=lod.levels.map(l=>l.object);
    assert.equal(near.instanceColor,far.instanceColor);
    for(let i=0;i<near.count;i++){
     const m=new T.Matrix4(),c=new T.Color();near.getMatrixAt(i,m);near.getColorAt(i,c);
     const key=m.elements[12].toFixed(3)+','+m.elements[14].toFixed(3);
     assert(!result.has(key));result.set(key,[c.getHex(),...m.elements]);
    }
   }
   assert.equal(result.size,count);return result;
  };
  const a=poseColors(beds),b=poseColors([...beds].reverse());
  assert(a.size>0);assert.deepEqual(a,b);assert(new Set([...a.values()].map(v=>v[0])).size>3);
  for(let i=0;i<256;i++){
   const x=i*1.45-220,z=i*2.9-140,tone=gardenCoverTone(x,z);
   assert(tone>=.90&&tone<1.09);
   assert.equal(tone,.90+.19*(gardenCoverYaw(x,z)/(Math.PI*2)));
   const rand=Math.abs(Math.sin(x*37.1+z*8.2)*2131.9)%1;
   assert.deepEqual(gardenCoverHueFactors(x,z),[.9+rand*.12,.93+rand*.07,1-rand*.14]);
  }
  const line={tags:{highway:'footway'},points:[[-10,0],[-5,0],null,[5,0],[10,0],[NaN,0]]};
  const guard=villageFurnitureClearance({roads:[line]});
  assert(guard(-7,0,0));assert(guard(7,0,0));assert(!guard(0,0,0));
  assert.doesNotThrow(()=>gardenCoverSites(beds,[line],drape));
  assert.deepEqual(gardenCoverSites([{...beds[0],points:beds[0].points.slice(0,-1)}],[],drape),[]);
  assert.deepEqual(gardenCoverSites([{...beds[0],points:[...beds[0].points.slice(0,-1),null,beds[0].points[0]]}],[],drape),[]);
  console.log('Village stable foliage tint and malformed OSM ring/centerline guard passed');
 }

// The existing SNU CC0 loader assumes finite adjacent coordinates.
// Feed it ground-level public line runs only; do not connect missing nodes.
{
 const route=(id,tags,points)=>road(id,{highway:'footway',...tags},points);
 const split=[pt(-20,0),pt(-10,0),null,pt(10,0),pt(20,0),[NaN,0],pt(30,0)];
 const crossing=[pt(-350,0),pt(350,0)];
 const ordinary=[pt(0,20),pt(20,20)];
 const fixture={origin,roads:[
  route(1500,{},split),route(1501,{},crossing),route(1502,{bridge:'no',tunnel:'no',level:'0'},ordinary),
  route(1503,{level:'1'},ordinary),route(1504,{indoor:'yes'},ordinary),route(1505,{bridge:'viaduct'},ordinary),
  route(1506,{access:'private'},ordinary),route(1507,{area:'yes'},ordinary),
  route(1508,{highway:'construction'},ordinary),route(1509,{},[pt(400,0),pt(420,0)]),
  route(1510,{},undefined),route(1511,{foot:'no'},ordinary),route(1512,{location:'underground'},ordinary),
  route(1513,{},[pt(0,0),pt(0,0)]),route(1514,{access:'no'},ordinary)
 ]};
 const runs=villageFurnitureRoads(fixture);
 assert.deepEqual(runs.map(r=>r.id),[1500,1500,1501,1502]);
 assert.deepEqual(runs[0].points,split.slice(0,2));
 assert.deepEqual(runs[1].points,split.slice(3,5));
 assert.deepEqual(runs[2].points,crossing);
 assert.deepEqual(runs[3].points,ordinary);
 assert.equal(fixture.roads[0].points,split);
 assert.deepEqual(villageFurnitureRoads({roads:fixture.roads}),[]);
 const realRuns=villageFurnitureRoads(world),source=new Map(world.roads.map(r=>[r.id,r]));
 assert(realRuns.length>0);
 for(const run of realRuns){
  assert(run.points.length>=2&&run.points.every(p=>p.length===2&&p.every(Number.isFinite)));
  const original=source.get(run.id);assert(original);
  const start=original.points.findIndex((p,i)=>p===run.points[0]&&run.points.every((q,j)=>original.points[i+j]===q));
  assert(start>=0,'Every loader run must remain an original contiguous OSM sequence');
 }
 console.log('Village SNU furniture input guard:',realRuns.length,'mapped ground-level road runs');
}

// Exercise an area renderer that shares its material even across calls, as
// proposed by the shared KAIST-derived landcover material batching PR.
{
 const shared=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
 const sharedRenderer=(T,scene,data,height,blocked,ground)=>{
  const start=scene.children.length,stats=addLandcover(T,scene,data,height,blocked,ground);
  for(const m of scene.children.slice(start))if(m.name==='OSM grass area')m.material=shared;
  return stats;
 };
 const fixture={...areaWorld,trees:[],areas:[
  {id:1701,tags:{landuse:'grass'},points:areaPoints},
  {id:1702,tags:{landuse:'grass',surface:'artificial_turf'},points:areaPoints},
  {id:1703,tags:{landuse:'grass',surface:'artificial_turf'},points:areaPoints}
 ]};
 const scene=new T.Scene();
 const stats=addVillageLandcover(T,scene,fixture,()=>0,()=>false,ground,sharedRenderer);
 const natural=scene.children.find(m=>m.name==='OSM grass area');
 const turf=scene.children.filter(m=>m.name==='OSM grass area (artificial turf)');
 assert.equal(stats.villageTurfAreas,2);assert.equal(turf.length,2);
 assert.equal(natural.material,shared);assert.equal(shared.map,null);assert.equal(shared.roughness,1);
 assert.notEqual(turf[0].material,shared);assert.equal(turf[0].material,turf[1].material);
 assert.equal(turf[0].material.roughness,.98);assert(turf[0].material.map.isDataTexture);
 assert.equal(turf[0].material.bumpMap,turf[0].material.map);
 assert.equal(turf[0].material.bumpScale,.001);
 assert.equal(shared.bumpMap,null,'Natural parcel material must not inherit turf relief');
 console.log('Village synthetic turf isolation with shared donor landcover material passed');
}

// Keep the shared guide tree hierarchy and deduplication in every adapter path.
{
 const guide=[{name:'Guide regression specimen',point:[2,2],form:'broadleaf',stem:1,spread:2,depth:2,tone:0x638254}];
 const fixture={...areaWorld,trees:[{point:[2,2],tags:{}}],treeRows:[]};
 const baseline=new T.Scene();
 const expected=addLandcover(T,baseline,fixture,()=>0,()=>false,ground,guide);
 const groupOf=s=>s.children.filter(m=>m.name==='Brockman Tree Tour specimens');
 for(const [data,dem] of [[fixture,ground],[{...fixture,areas:[]},ground],[fixture,null]]){
  const scene=new T.Scene(),stats=addVillageLandcover(T,scene,data,()=>0,()=>false,dem,addLandcover,null,guide);
  assert.equal(stats.guideTrees,expected.guideTrees);
  assert.equal(stats.trees,expected.trees);
  assert.equal(stats.treeSectors,expected.treeSectors,'Keep shared guide/OSM deduplication');
  const groups=groupOf(scene);assert.equal(groups.length,1);
  assert.equal(groups[0].children.length,1);
  const specimen=groups[0].children[0];
  assert.equal(specimen.name,guide[0].name);
  assert.equal(specimen.position.x,2);assert.equal(specimen.position.z,2);
  const expectedY=dem&&data.areas.length?drape.height(2,2):0;
  assert(Math.abs(specimen.position.y-expectedY)<1e-6);
  assert(specimen.children.some(m=>m.isInstancedMesh));
  assert.deepEqual(specimen.children.map(m=>m.geometry.attributes.position.count),groupOf(baseline)[0].children[0].children.map(m=>m.geometry.attributes.position.count));
 }
 console.log('Village shared guide hierarchy, deduplication and elevation forwarding passed');
}


// Ordinary Village parcels share the donor's vertex-color material while
// tagged synthetic grass retains the dedicated turf material and exact IDs.
{
 const fixture={...areaWorld,trees:[],treeRows:[],areas:[
  {id:1801,tags:{leisure:'garden'},points:areaPoints},
  {id:1802,tags:{landuse:'grass',surface:'artificial_turf'},points:areaPoints},
  {id:1803,tags:{landuse:'grass'},points:areaPoints},
  {id:1804,tags:{landuse:'grass',surface:'artificial_turf'},points:areaPoints},
  {id:1805,tags:{leisure:'garden'},points:areaPoints}
 ]};
 const scene=new T.Scene();
 const stats=addVillageLandcover(T,scene,fixture,()=>0,()=>false,ground,addLandcover);
 const ordinary=scene.children.filter(m=>['OSM grass area','OSM garden area'].includes(m.name));
 const turf=scene.children.filter(m=>m.name==='OSM grass area (artificial turf)');
 assert.equal(stats.villageDrapedAreas,5);
 assert.equal(stats.villageTurfAreas,2);
 assert.equal(stats.areas.garden,2);
 assert.equal(stats.areas.grass,3);
 assert.equal(ordinary.length,3);
 assert.equal(new Set(ordinary.map(m=>m.material)).size,1);
 assert.equal(new Set(turf.map(m=>m.material)).size,1);
 assert.notEqual(ordinary[0].material,turf[0].material);
 assert.deepEqual(turf.map(m=>m.userData.osmAreaId),[1802,1804]);
 assert(ordinary.every(m=>m.material.map===null&&m.geometry.attributes.color.count===m.geometry.attributes.position.count));
 console.log('Village shared natural parcel material and independent turf IDs passed');
}


// Shared #95 ring validation plus the existing nonzero plaza area guard.
// Invalid outlines must neither seed meshes nor reserve ghost clearance.
{
 const triangle=[pt(0,0),pt(8,0),pt(4,8),pt(0,0)];
 const invalid=[
  [pt(0,0),pt(8,0),pt(0,0),pt(0,0)],
  [pt(0,0),pt(4,0),pt(8,0),pt(0,0)],
  [pt(0,0),null,pt(4,8),pt(0,0)],
  triangle.slice(0,-1)
 ];
 for(const points of invalid){
  const garden={id:1901,tags:{leisure:'garden'},points};
  const seat={id:1902,tags:{leisure:'outdoor_seating'},points};
  const plaza=road(1903,{...base,area:'yes'},points);
  assert.equal(partitionVillageAreas({origin,areas:[garden]}).landscaped.length,0);
  assert.equal(partitionVillageSeating({origin,areas:[seat]}).seating.length,0);
  assert(!isVillagePlaza(plaza));
  assert.equal(partitionVillageRoads({origin,roads:[plaza]}).promenades.length,0);
  assert.equal(addVillageSeating(T,new T.Scene(),[seat],{contains:()=>true,height:()=>0}),0);
  assert.equal(pavingGeometry(T,[plaza],()=>0).attributes.position.count,0);
  assert(!villageFurnitureClearance({origin,areas:[garden],roads:[plaza]})(...pt(2,0),.1));
  assert.equal(gardenCoverSites([garden],[],{contains:()=>true,height:()=>0}).length,0);
 }
 const garden={id:1904,tags:{leisure:'garden'},points:triangle};
 const seat={id:1905,tags:{leisure:'outdoor_seating'},points:triangle};
 const plaza=road(1906,{...base,area:'yes'},triangle);
 assert.equal(partitionVillageAreas({origin,areas:[garden]}).landscaped.length,1);
 assert.equal(partitionVillageSeating({origin,areas:[seat]}).seating.length,1);
 assert(isVillagePlaza(plaza));
 assert(villageFurnitureClearance({origin,areas:[garden]})(...pt(4,2),.1));
 assert(pavingGeometry(T,[plaza],()=>0).attributes.position.count>0);
 console.log('Village shared parcel ring and degenerate outline regression passed');
}

// Reuse the shared width parser and SNU furniture grid without changing
// the exact clearance predicate, including cell boundaries and large radii.
{
 const segments=[[[0,-40],[0,40],2],[[20,20],[40,20],1],[[0,0],[100000,100000],.5]];
 const lookup=makeVillageSegmentLookup(segments);
 const distance=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);};
 for(const [x,z,m] of [[2,0,0],[2,0,.01],[-2,0,0],[20,19,0],[20,19,.01],[50000,50000,0],[50000,50003,1],[0,0,100000]])
  assert.equal(lookup(x,z,m),segments.some(([a,b,h])=>distance(x,z,a,b)<h+m));
 for(let x=-41;x<=41;x+=2)for(let z=-41;z<=41;z+=2){const m=(x+z+82)%5/4;assert.equal(lookup(x,z,m),segments.some(([a,b,h])=>distance(x,z,a,b)<h+m));}
 for(const [width,expected] of [['8 ft',2.4384],['6\' 6"',1.9812],['2.5 m',2.5],['2;4',2.1],['unknown',2.1],['0',2.1]])assert(Math.abs(promenadeWidth({tags:{highway:'footway',width}})-expected)<1e-8);
 const roadWithFeet=road(2001,{...base,width:'8 ft'},[pt(-10,0),pt(10,0)]);
 const clear=villageFurnitureClearance({origin,roads:[roadWithFeet]});
 assert(clear(...pt(0,1),0));assert(!clear(...pt(0,2),0));
 console.log('Village exact segment grid and imperial width parsing passed');
}

// Root collars are exact point circles in the existing SNU clearance grid.
{
 const locations=[{point:[0,0]},{point:[-20,20]},{point:[19.9,-20.1]}];
 const lookup=makeVillageRootClearance(locations);
 const linear=(x,z,r)=>locations.some(({point:p})=>Math.hypot(x-p[0],z-p[1])<.8+r);
 for(const [x,z,r] of [[.8,0,0],[.799,0,0],[20,20,80],[-20,20,0],[1000,1000,100000],[-20,19.2,0]])assert.equal(lookup(x,z,r),linear(x,z,r));
 for(let x=-41;x<=41;x+=2)for(let z=-41;z<=41;z+=2){const r=(x+z+82)%5/4;assert.equal(lookup(x,z,r),linear(x,z,r));}
 const {selectTreeLocations}=await import('../../systems/tree-placement.js');
 const {walkLine}=await import('../../systems/landcover.js');
 const mapped=selectTreeLocations(world.trees,world.treeRows,()=>false,walkLine);
 const mappedLookup=makeVillageRootClearance(mapped),[cx,cz]=villageCenter(world);
 for(let x=-230;x<=230;x+=7)for(let z=-230;z<=230;z+=7){const r=((x+z+460)%13)/5;assert.equal(mappedLookup(cx+x,cz+z,r),mapped.some(({point:p})=>Math.hypot(cx+x-p[0],cz+z-p[1])<.8+r));}
 console.log('Village exact root clearance grid passed:',mapped.length,'mapped tree/row locations');
}


// The SNU furniture loader consumes Number(tags.width); reuse the exact
// KAIST-derived street parser at its boundary without mutating OSM tags.
{
 const cases=[['8 ft',2.4384],['6\' 6"',1.9812],['2.5 m',2.5],['2.5',2.5],['0',0],['-4',0],['2;4',0],['99',0],['unknown',0],[undefined,0]];
 const points=[pt(0,0),pt(20,0)];
 for(const [width,expected] of cases){
  const tags={highway:'footway',...(width===undefined?{}:{width})};
  const source=road(2100,tags,points);
  const [run]=villageFurnitureRoads({origin,roads:[source]});
  assert(run);
  assert(Math.abs(Number(run.tags.width)-(expected||2.1))<1e-8);
  assert('width' in run.tags);
  assert.notEqual(run.tags,tags);assert.equal(tags.width,width);
  assert.equal(run.points[0],points[0]);assert.equal(run.points[1],points[1]);
 }
 const {streetVisualWidth}=await import('../../systems/streets.js');
 const originals=new Map(world.roads.map(r=>[r.id,r]));
 for(const run of villageFurnitureRoads(world)){
  const source=originals.get(run.id);
  assert.equal(Number(run.tags.width),streetVisualWidth(source.tags||{}));
  const withoutWidth=({width,...tags})=>tags;
  assert.deepEqual(withoutWidth(run.tags),withoutWidth(source.tags));
 }
 for(const [tags,expected] of [
  [{highway:'service',service:'driveway'},3.35],
  [{highway:'service',service:'parking_aisle'},4.5],
  [{highway:'footway',footway:'sidewalk'},2.35],
  [{highway:'footway',footway:'sidewalk',segregated:'yes'},3.5],
  [{highway:'steps'},1.8],[{highway:'primary_link'},11]
 ]){
  const source=road(2101,tags,points);
  const before=JSON.stringify(source);
  const [run]=villageFurnitureRoads({origin,roads:[source]});
  assert.equal(Number(run.tags.width),expected);
  assert.equal(JSON.stringify(source),before);
  assert.equal(run.points[0],points[0]);
 }
 console.log('Village SNU furniture shared rendered width adapter passed');
}


// Village draping delegates to the current shared Seattle triangle sampler,
// using rendered grid Y values, including at the edge and outside clamped bounds.
{
 const {triangleHeight}=await import('../../systems/terrain.js');
 const ground=new T.PlaneGeometry(12,8,3,2).rotateX(-Math.PI/2);
 const p=ground.attributes.position,values=[];
 for(let i=0;i<p.count;i++){p.setY(i,Math.sin(i)*7);values.push(p.getY(i));}
 const grid={nx:4,nz:3,x:p.getX(0),z:p.getZ(0),dx:4,dz:4};
 const drape=promenadeDrape(ground);assert(drape);
 for(let x=-8;x<=8;x+=.25)for(let z=-6;z<=6;z+=.25)
  assert(Math.abs(drape.height(x,z)-triangleHeight(grid,values,x,z))<1e-12);
 p.setY(1,NaN);assert.equal(promenadeDrape(ground),null);
 ground.dispose();
 console.log('Village shared rendered-triangle sampler regression passed');
}

 
// KAIST scalar bounds and exact narrow-phase checks retain site ordering,
// avoid repeated parcel scans and handle long OSM water/landuse outlines.
{
 const square=(x,z,w,h)=>[pt(x,z),pt(x+w,z),pt(x+w,z+h),pt(x,z+h),pt(x,z)];
 const garden={id:2200,tags:{leisure:'garden'},points:square(-12,-12,24,24)};
 const parking={id:2201,tags:{amenity:'parking'},points:square(-4,-4,8,8)};
 const drape={contains:()=>true,height:(x,z)=>x*.01-z*.02};
 const baseline=gardenCoverSites([garden],[],drape,undefined,[],[parking]);
 assert(baseline.length>0);
 const points=Array.from({length:180000},(_,i)=>pt(600+50*Math.cos(i*2*Math.PI/180000),600+50*Math.sin(i*2*Math.PI/180000)));
 points.push(points[0]);
 const remote={id:2202,tags:{natural:'water'},points};
 assert.deepEqual(gardenCoverSites([garden],[],drape,undefined,[],[parking,remote]),baseline);
 const clear=villageFurnitureClearance({origin,areas:[parking,remote],roads:[],trees:[],treeRows:[]});
 assert(!clear(...pt(0,20),1));
 assert(clear(...pt(600,600),0));
 assert(clear(...pt(5,0),1));
 assert(!clear(...pt(5.01,0),1));
 assert(clear(...pt(4,4),0));
 console.log('Village scalar parcel bounds and exact furniture clearance passed');
}

 
// Shared KAIST miter limits on acute paths and cyclic OSM walk loops.
{
 for(const width of [1,2,4])for(const angle of [0,.2,Math.PI/2,2.8,Math.PI-.001,Math.PI]){
  const rows=[[0,0,0],[7,0,7],[7+8*Math.cos(angle),8*Math.sin(angle),15]];
  const sides=promenadeSides(rows,width);
  assert.equal(sides.length,rows.length);
  for(let i=0;i<sides.length;i++){
   assert(sides[i].flat().every(Number.isFinite));
   for(let k=0;k<2;k++)assert(Math.abs((sides[i][0][k]+sides[i][1][k])/2-rows[i][k])<1e-8);
   assert(Math.hypot(sides[i][0][0]-rows[i][0],sides[i][0][1]-rows[i][1])<=width*.5*1.85+1e-8);
  }
  const g=pavingGeometry(T,[road(2300,{...base,width:String(width)},rows.map(([x,z])=>[x,z]))],()=>0);
  assert(g.attributes.position.array.every(Number.isFinite));g.dispose();
 }
 const rows=[[0,0,0],[8,0,8],[8,8,16],[0,8,24],[0,0,32]];
 const sides=promenadeSides(rows,2);
 assert.deepEqual(sides[0],sides.at(-1));
 console.log('Village shared KAIST bounded joins passed');
}


 // Use the original shared KAIST terrain clipping and full-grid vertex colors.
 {
  const center=villageCenter({origin:[-122.308,47.655]});
  const ground=new T.PlaneGeometry(64,64,16,16).rotateX(-Math.PI/2).translate(center[0],0,center[1]);
  const gp=ground.attributes.position;for(let i=0;i<gp.count;i++)gp.setY(i,Math.sin(i*.3)*1.5);
  const drape=promenadeDrape(ground);assert(drape);
  const p=(x,z)=>[center[0]+x,center[1]+z];
  const points=[p(-11,-9),p(-11,9),p(7,9),p(7,0),p(12,0),p(12,-9),p(-11,-9)];
  const world={origin:[-122.308,47.655],roads:[],trees:[],treeRows:[],areas:[{id:2400,tags:{leisure:'garden'},points},{id:2401,tags:{landuse:'grass',surface:'artificial_turf'},points:points.map(([x,z])=>[x+4,z+4])}]};
  const expected=new T.Scene(),scene=new T.Scene();addLandcover(T,expected,world,drape.height,()=>true,ground);
  const stats=addVillageLandcover(T,scene,world,()=>0,()=>true,ground,addLandcover);
  assert.equal(stats.villageDrapedAreas,2);assert.equal(stats.villageTurfAreas,1);
  for(const donor of expected.children.filter(x=>x.isMesh&&!x.isInstancedMesh)){
   const target=scene.children.find(x=>x.name===donor.name||(donor.name==='OSM grass area'&&x.name==='OSM grass area (artificial turf)'));
   assert(target);const g=donor.geometry.toNonIndexed(),v=target.geometry;
   for(const key of ['position','normal',...(donor.name==='OSM garden area'?['color']:[])]){
    const a=g.attributes[key].array,b=v.attributes[key].array;assert.equal(a.length,b.length);
    for(let i=0;i<a.length;i++)assert.equal(a[i],b[i]);
   }
   g.dispose();
  }
  const outside={...world,areas:[world.areas[0],{id:2402,tags:{leisure:'garden'},points:[p(20,0),p(40,0),p(40,10),p(20,0)]}]};
  const fallbackScene=new T.Scene();const fallbackStats=addVillageLandcover(T,fallbackScene,outside,()=>0,()=>true,ground,addLandcover);
  assert.equal(fallbackStats.villageDrapedAreas,1);
  const mixedGardens=fallbackScene.children.filter(m=>m.name==='OSM garden area');
  assert.equal(mixedGardens.length,2);
  assert(mixedGardens[0].receiveShadow&&!mixedGardens[0].castShadow);
  assert(!mixedGardens[1].receiveShadow,'Unreplaced partial DEM polygon keeps shared renderer policy');
  // The fully covered parcel must still use the donor's exact geometry and
  // final-vertex colors when an unrelated parcel straddles the DEM boundary.
  const directGarden=scene.children.find(m=>m.name==='OSM garden area');
  for(const key of ['position','color','normal'])
   assert.deepEqual(mixedGardens[0].geometry.attributes[key].array,directGarden.geometry.attributes[key].array);
  const partial=mixedGardens[1].geometry.attributes.position;
  assert(Array.from({length:partial.count},(_,i)=>partial.getX(i)).some(x=>x>center[0]+32),
   'Retain the complete out-of-grid polygon rather than clipping its outline');
  console.log('Village mixed DEM coverage preserves direct shared parcel geometry');
  ground.dispose();
 }


// Exact shared DEM triangles and colors for concave and triangular seating polygons.
{
 const {drapeTriangles,colorParcelVertices}=await import('../../systems/landcover.js');

 const ground=new T.PlaneGeometry(24,24,6,6).rotateX(-Math.PI/2);
 const gp=ground.attributes.position;for(let i=0;i<gp.count;i++)gp.setY(i,Math.sin(i*.6)*2);
 const drape=promenadeDrape(ground);
 let comparisons=0,triangles=0,maxResidual=0;
 for(const points of [[[-9,-7],[-9,7],[0,7],[0,2],[9,2],[9,-7],[-9,-7]],[[1,1],[1,7],[7,1],[1,1]]]){
  const scene=new T.Scene();
  assert.equal(addVillageSeating(T,scene,[{id:2600,tags:{leisure:'outdoor_seating'},points}],drape),1);
  const shape=new T.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const source=new T.ShapeGeometry(shape).rotateX(-Math.PI/2),indexed=drapeTriangles(T,source,ground,drape.height),expected=indexed.toNonIndexed();
  const p=expected.attributes.position,colors=new Float32Array(p.count*3);
  colorParcelVertices(p,colors,new T.Color(0x9d9b91),drape.height);
  expected.setAttribute('color',new T.BufferAttribute(colors,3));expected.computeVertexNormals();
  const actual=scene.children[0].geometry;assert.equal(actual.index,null);
  for(const key of ['position','color','normal']){
   const a=actual.attributes[key].array,b=expected.attributes[key].array;assert.equal(a.length,b.length);
   for(let i=0;i<a.length;i++){assert.equal(a[i],b[i]);comparisons++;}
  }
  for(let i=0;i<p.count;i+=3){let x=0,y=0,z=0;for(let k=0;k<3;k++){x+=p.getX(i+k)/3;y+=p.getY(i+k)/3;z+=p.getZ(i+k)/3;}maxResidual=Math.max(maxResidual,Math.abs(y-drape.height(x,z)-.045));triangles++;}
  assert.equal(scene.children[0].userData.osmAreaId,2600);
  source.dispose();indexed.dispose();expected.dispose();
 }
 ground.dispose();assert(maxResidual<1e-5);

 console.log('Village seating shared DEM regression',comparisons,triangles,maxResidual);
}


// SNU CC0 props remain upright. Reuse streetscape.js flatOK's four
// support samples and strict 0.45 m limit, plus KAIST diagonal probes.
{
 const flat=villageFurnitureFlatOK;
 assert(flat(()=>3,0,0,1.4));
 assert(!flat((x,z)=>x*.5,0,0,1.4));
 assert(!flat((x,z)=>z*.5,0,0,1.4));
 assert(!flat((x,z)=>Math.abs(x)*.45,0,0,1));
 assert(flat((x,z)=>Math.abs(x)*.449,0,0,1));
 assert(!flat((x,z)=>x===1.4?NaN:0,0,0,1.4));

 // The KAIST eight-edge footprint catches steep diagonal support that
 // passes all four original SNU cardinal samples.
 for(const radius of [.32,.5,1.4,2]){
  const diagonal=(x,z)=>(x+z)*.35/radius;
  assert(!flat(diagonal,0,0,radius));
  assert(flat((x,z)=>(x+z)*.30/radius,0,0,radius));
  const d=radius/Math.sqrt(2);
  for(const sx of [-1,1])for(const sz of [-1,1]){
   assert(!flat((x,z)=>Math.hypot(x-sx*d,z-sz*d)<1e-8?NaN:0,0,0,radius));
  }
 }
 assert(!flat(()=>NaN,0,0,1.4));
 assert(!flat(()=>0,0,0,NaN));
 assert(!flat(()=>0,0,0,-1));
 const ground=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2);
 const pos=ground.attributes.position;
 for(let i=0;i<pos.count;i++)pos.setY(i,pos.getX(i)*.5);
 const drape=promenadeDrape(ground);
 assert(drape);
 assert(!flat(drape.height,0,0,1.4));
 assert(flat(drape.height,0,0,.5));
 ground.dispose();
 console.log('Village SNU furniture terrain flatness guard passed');
}

 
// KAIST riverPlants footprint probes also protect Village groundcover
// against center-only terrain wetness tests. No water edge is synthesized.
{
 const area={id:4200,tags:{leisure:'garden'},points:[[-5,-5],[-5,5],[5,5],[5,-5],[-5,-5]]};
 const drape={contains:()=>true,height:(x,z)=>x*.05+z*.03};
 const sites=gardenCoverSites([area],[],drape);
 assert.equal(sites.length,49);
 const d=.32/Math.sqrt(2);
 for(const site of sites)for(const [dx,dz] of [[.32,0],[-.32,0],[0,.32],[0,-.32],[d,d],[d,-d],[-d,d],[-d,-d]]){
  const blocked=(x,z)=>Math.hypot(x-site.x-dx,z-site.z-dz)<.01;
  const filtered=gardenCoverSites([area],[],drape,blocked);
  assert(!filtered.some(p=>p.x===site.x&&p.z===site.z));
  assert(filtered.every(p=>sites.some(q=>p.x===q.x&&p.z===q.z)));
 }
 const invalid={...drape,height:(x,z)=>x===0&&z===0?NaN:drape.height(x,z)};
 assert(gardenCoverSites([area],[],invalid).every(p=>Number.isFinite(p.y)));
 console.log('Village KAIST garden footprint clearance passed');
}


// SNU CC0 furniture must not straddle a wet/blocked footprint edge even
// when the shared terrain callback reports a dry center. Reuse KAIST's
// exact four-cardinal sampling and preserve the existing radius.
{
 const center=[-25.5,48.75];
 for(const radius of [.32,.5,1.4]){
  const probes=[];
  assert(villageFootprintEdgesFree((x,z,r)=>{probes.push([x,z,r]);return false;},...center,radius));
  assert.deepEqual(probes,[[center[0]+radius,center[1],0],[center[0]-radius,center[1],0],[center[0],center[1]+radius,0],[center[0],center[1]-radius,0]]);
  for(const [x,z] of probes){
   const blocked=(a,b)=>Math.hypot(a-x,b-z)<.001;
   assert(!blocked(...center));
   assert(!villageFootprintEdgesFree(blocked,...center,radius));
  }
 }
 console.log('Village furniture and groundcover footprint edge sampling passed');
}

// SNU support checks and KAIST woody-cover shadow casting and receiving on both LODs.
{
 const area={id:4300,tags:{leisure:'garden'},points:[[-5,-5],[-5,5],[5,5],[5,-5],[-5,-5]]};
 const flat={contains:()=>true,height:(x,z)=>x*.05+z*.03};
 const sites=gardenCoverSites([area],[],flat);
 assert.equal(sites.length,49);
 assert.equal(gardenCoverSites([area],[],{...flat,height:(x,z)=>2*x}).length,0);
 // A 32 cm relief passes the furniture threshold but exceeds a small
 // KAIST crown half-height. Keep props on gentle support, not steep banks.
 assert(villageFurnitureFlatOK((x,z)=>x,0,0,.32));
 assert.equal(gardenCoverSites([area],[],{...flat,height:(x,z)=>x}).length,0);
 const nearEdge=sites[0];
 const clipped={...flat,contains:(x,z)=>Math.hypot(x-nearEdge.x-.32,z-nearEdge.z)>1e-6};
 assert(!gardenCoverSites([area],[],clipped).some(q=>q.x===nearEdge.x&&q.z===nearEdge.z));
 const p=sites[0];
 const invalid={...flat,height:(x,z)=>Math.hypot(x-p.x-.32,z-p.z)<1e-6?NaN:flat.height(x,z)};
 assert(!gardenCoverSites([area],[],invalid).some(q=>q.x===p.x&&q.z===p.z));
 const scene=new T.Scene();assert.equal(addVillageGardenCover(T,scene,[area],[],flat),sites.length);
 for(const lod of scene.children){
  assert(lod.isLOD);assert(lod.levels.every(({object})=>object.receiveShadow&&object.castShadow));
  assert.equal(lod.levels[0].object.instanceMatrix,lod.levels[1].object.instanceMatrix);
 }
 console.log('Village SNU crown support and KAIST shadow casting/receiving passed');
}

// Exercise the actual SNU CC0 loader adapter predicate, including the KAIST
// diagonal footprint probes. Center-only wetness must not admit a prop.
{
 const clear=()=>false, level=()=>0, world={origin};
 const spots=[pt(0,0),pt(17,-8),pt(-55,36),pt(90,90)];
 for(const [x,z] of spots)for(const radius of [.5,1.4,2]){
  assert(!villageFurnitureSiteBlocked(world,clear,clear,level,x,z,radius));
  const d=radius/Math.sqrt(2);
  for(const [dx,dz] of [[radius,0],[-radius,0],[0,radius],[0,-radius],[d,d],[d,-d],[-d,d],[-d,-d]]){
   const blocked=(a,b)=>Math.hypot(a-x-dx,b-z-dz)<1e-6;
   assert(!blocked(x,z));
   assert(villageFurnitureSiteBlocked(world,blocked,clear,level,x,z,radius));
  }
  assert(villageFurnitureSiteBlocked(world,()=>true,clear,level,x,z,radius));
  assert(villageFurnitureSiteBlocked(world,clear,()=>true,level,x,z,radius));
  assert(villageFurnitureSiteBlocked(world,clear,clear,(a,b)=>a*2,x,z,radius));
 }
 assert(villageFurnitureSiteBlocked(world,clear,clear,level,...pt(231,0),1.4));
 console.log('Village SNU furniture adapter rejects all eight blocked footprint edges');
}

 
// SNU streetscape shadow policy must affect only the Village loader's
// instances, even if the shared loader publishes elsewhere concurrently.
{
 const scene=new T.Scene(),staging=new T.Group(),village=new T.Group(),other=new T.Group();
 const geometry=new T.BoxGeometry(1,1,1),material=new T.MeshStandardMaterial();
 const matrix=new T.Matrix4().makeTranslation(12,3,-7);
 const local=new T.InstancedMesh(geometry,material,2),remote=new T.InstancedMesh(geometry,material,1);
 local.setMatrixAt(0,matrix);local.setMatrixAt(1,new T.Matrix4().makeScale(2,1,1));
 const previous=Array.from(local.instanceMatrix.array);
 village.add(local);other.add(remote);scene.add(other);staging.add(village);
 publishVillageFurniture(scene,staging);
 assert.equal(staging.children.length,0);
 assert.equal(village.parent,scene);
 assert.equal(scene.children.length,2);
 assert(local.receiveShadow);assert(!local.castShadow);
 assert(!remote.receiveShadow);assert(!remote.castShadow);
 assert.equal(local.geometry,geometry);assert.equal(local.material,material);
 assert.deepEqual(Array.from(local.instanceMatrix.array),previous);
 assert.equal(local.count,2);
 publishVillageFurniture(scene,staging);assert.equal(scene.children.length,2);
 geometry.dispose();material.dispose();
 console.log('Village SNU furniture shadow reception is isolated to its loaded instances');
}


// The shared triangle sampler clamps out-of-grid values. With a real grid,
// keep all SNU support probes on that grid rather than mixing fallback heights.
{
 const ground=new T.PlaneGeometry(20,20,5,5).rotateX(-Math.PI/2);
 const drape=promenadeDrape(ground);assert(drape);
 let fallbackCalls=0;
 const fallback=()=>{fallbackCalls++;return 0;};
 const exact=villageFurnitureHeight(fallback,drape);
 const clear=()=>false;
 for(const r of [.5,1.4,2])for(const sign of [-1,1])for(const axis of [0,1]){
  const p=[0,0];p[axis]=sign*(10-r*.5);
  assert(drape.contains(...p));
  assert(!villageFurnitureFlatOK(exact,...p,r));
  p[axis]=sign*(10-r-.1);
  assert(villageFurnitureFlatOK(exact,...p,r));
  p[axis]=sign*11;
  assert(Number.isNaN(exact(...p)));
 }
 assert.equal(fallbackCalls,0);
 assert.equal(villageFurnitureHeight(fallback,null),fallback);
 // Test the actual Village predicate with the rendered grid at Village center.
 ground.translate(center[0],0,center[1]);
 const local=promenadeDrape(ground);assert(local);
 const y=villageFurnitureHeight(fallback,local);
 assert(villageFurnitureSiteBlocked({origin},clear,clear,y,...pt(9.8,0),1.4));
 assert(!villageFurnitureSiteBlocked({origin},clear,clear,y,...pt(8,0),1.4));
 ground.dispose();
 console.log('Village furniture keeps complete support footprint inside rendered DEM');
}

// KAIST coordinate-seeded vertical scale: preserve the buried base and the
// horizontal reservation while avoiding identical crown heights.
{
 const scales=new Set();
 for(let i=0;i<256;i++){
  const x=i*1.45-200,z=i*2.9-140,r=.32;
  const rand=Math.abs(Math.sin(x*37.1+z*8.2)*2131.9)%1;
  const scale=gardenCoverVerticalScale(x,z,r);
  assert.equal(scale,r*.48*(.91+.16*rand)*(.96+.1*rand));
  assert(scale>=r*.48*.8736-1e-12&&scale<=r*.48*1.1342+1e-12);
  scales.add(scale);
 }
 assert(scales.size>200);
}


// Restricted paths and seating must remain in the original shared renderer.
// Reuse the existing SNU furniture adapter's access policy without mutating
// the mapped OSM objects or introducing a gameplay access restriction.
{
 const points=[pt(0,0),pt(0,8),pt(8,8),pt(0,0)];
 for(const access of [undefined,'yes','permissive','customers','private','no'])
  for(const foot of [undefined,'yes','no','private']){
   const tags={...base,access,foot};
   const roads=[road(2901,tags,points.slice(0,2)),road(2902,{...tags,area:'yes'},points)];
   const areas=[{id:2903,tags:{leisure:'outdoor_seating',access,foot},points}];
   const world={origin,roads,areas},before=JSON.stringify(world);
   const denied=access==='private'||access==='no'||foot==='no'||foot==='private';
   const p=partitionVillageRoads(world),s=partitionVillageSeating(world);
   assert.deepEqual(p.promenades,denied?[]:roads);
   assert.deepEqual(p.remaining,denied?roads:[]);
   assert.deepEqual(s.seating,denied?[]:areas);
   assert.deepEqual(s.remaining,denied?areas:[]);
   assert.equal((denied?p.remaining:p.promenades)[0],roads[0]);
   assert.equal((denied?s.remaining:s.seating)[0],areas[0]);
   assert.equal(JSON.stringify(world),before);
  }
 console.log('Village restricted OSM replacement guard passed');
}

// SNU notRoad crosswalk policy: never seed decorative CC0 furniture from
// a mapped crossing, even when its line is long enough for the donor loader.
// The full-world clearance still includes the crossing, and OSM is immutable.
{
 const tagsList=[{footway:'crossing'},{crossing:'marked'},{crossing:'unmarked'},
  {crossing:'traffic_signals'},{crossing:'zebra'},{highway:'crossing'},
  {crossing:'no'},{footway:'sidewalk'},{}];
 for(const [i,tags] of tagsList.entries()){
  const source=road(2950+i,{...base,...tags,width:'8 ft'},[pt(-10,0),pt(10,0)]);
  const world={origin,roads:[source]},before=JSON.stringify(world);
  const runs=villageFurnitureRoads(world);
  assert.equal(runs.length,i<6?0:1);
  const partition=partitionVillageRoads(world);
  assert.deepEqual(partition.promenades,i===6||i===8?[source]:[]);
  assert.deepEqual(partition.remaining,i===6||i===8?[]:[source]);
  if(i>=6){assert.equal(runs[0].points[0],source.points[0]);assert.equal(runs[0].tags.width,String(8*.3048));}
  assert.equal(JSON.stringify(world),before);
  const clear=villageFurnitureClearance(world,()=>false);
  assert(clear(...pt(0,0),1.4),'Crossing/road still reserves its mapped surface');
 }
 console.log('Village crosswalk furniture seed exclusions passed');
}


// Restricted seating still reserves its mapped footprint for SNU CC0
// furniture. Restricted gardens retain mapped landcover and tree data but
// do not seed illustrative KAIST groundcover, including overlapping parcels.
{
 const polygon=(id,tags,x0,z0,x1,z1)=>({id,tags,points:[pt(x0,z0),pt(x0,z1),pt(x1,z1),pt(x1,z0),pt(x0,z0)]});
 const drape={contains:()=>true,height:()=>0};
 for(const access of [undefined,'yes','customers','private','no'])
  for(const foot of [undefined,'yes','private','no']){
   const denied=access==='private'||access==='no'||foot==='private'||foot==='no';
   const seating=polygon(4410,{leisure:'outdoor_seating',access,foot},-8,-8,8,8);
   const garden=polygon(4411,{leisure:'garden',access,foot},-8,-8,8,8);
   const world={origin,areas:[seating],roads:[]},before=JSON.stringify(world);
   const clearance=villageFurnitureClearance(world);
   assert.equal(clearance(...pt(0,0),1.4),denied);
   assert.equal(clearance(...pt(8.5,0),1.4),denied);
   assert.equal(clearance(...pt(12,0),1.4),false);
   assert.equal(JSON.stringify(world),before);
   const gardenWorld={origin,areas:[garden],roads:[]},gardenBefore=JSON.stringify(gardenWorld);
   assert.equal(partitionVillageAreas(gardenWorld).landscaped[0],garden);
   assert.equal(gardenCoverSites([garden],[],drape).length>0,!denied);
   assert.equal(JSON.stringify(gardenWorld),gardenBefore);
  }
 const publicBed=polygon(4412,{leisure:'garden'},-10,-10,10,10);
 const restricted=polygon(4413,{leisure:'garden',access:'private'},-4,-4,4,4);
 const sites=gardenCoverSites([publicBed,restricted],[],drape,()=>false,[],[publicBed,restricted]);
 assert(sites.length>0);
 for(const p of sites){
  assert.equal(p.areaId,publicBed.id);
  const [x,z]=pt(0,0);
  assert(Math.hypot(Math.max(0,Math.abs(p.x-x)-4),Math.max(0,Math.abs(p.z-z)-4))>=.32);
 }
 console.log('Village restricted ornamental planting and seating clearance passed');
}

// SNU vegetation reservations must include mapped planting parcels even when
// the Village replacement window clips them; scrub is existing landcover.
{
 const poly=(id,tags,x0,z0,x1,z1)=>({id,tags,points:[pt(x0,z0),pt(x0,z1),pt(x1,z1),pt(x1,z0),pt(x0,z0)]});
 for(const tags of [{leisure:'garden'},{landuse:'grass'},{natural:'scrub'},{natural:'wood'},{landuse:'forest'},{natural:'heath'},{natural:'wetland'},{landuse:'orchard'}])for(const [x0,x1] of [[-8,8],[220,240]]){
  const area=poly(4501,tags,x0,-8,x1,8),fixture={origin,areas:[area],roads:[]},before=JSON.stringify(fixture);
  const clear=villageFurnitureClearance(fixture);
  assert(clear(...pt(x0+2,0),1.4));assert(clear(...pt(x0-1,0),1.4));assert(!clear(...pt(x0-3,0),1.4));
  assert.equal(JSON.stringify(fixture),before);
  for(const tag of [{bridge:'yes'},{layer:'1'},{indoor:'yes'}])assert(!villageFurnitureClearance({...fixture,areas:[{...area,tags:{...tags,...tag}}]})(...pt(x0+2,0),1.4));
 }
 const garden=poly(4502,{leisure:'garden'},-10,-10,10,10),scrub=poly(4503,{natural:'scrub'},-4,-4,4,4);
 for(const tags of [{natural:'scrub'},{natural:'wood'},{landuse:'forest'},{natural:'heath'},{natural:'wetland'},{landuse:'orchard'}]){
  const area={...scrub,tags};
  const sites=gardenCoverSites([garden],[],{contains:()=>true,height:()=>0},()=>false,[],[area]);
  assert(sites.length>0);
  for(const p of sites)assert(Math.hypot(Math.max(0,Math.abs(p.x-center[0])-4),Math.max(0,Math.abs(p.z-center[1])-4))>=.4-1e-8);
 }
 for(const tags of [{leisure:'park'},{landuse:'meadow'}]){
  const area={...scrub,tags};
  assert(!villageFurnitureClearance({origin,areas:[area],roads:[]})(...pt(0,0),1.4));
  const sites=gardenCoverSites([garden],[],{contains:()=>true,height:()=>0},()=>false,[],[area]);
  assert(sites.some(p=>Math.abs(p.x-center[0])<4&&Math.abs(p.z-center[1])<4),'Mixed-use landcover must not blanket-exclude gardens');
 }
 const actualWorld=JSON.parse(fs.readFileSync('data/world.json','utf8'));
 const mapped=actualWorld.areas.find(a=>a.id===408375941);assert.equal(mapped.tags.natural,'scrub');
 const local=mapped.points.filter(p=>inVillage(actualWorld,...p));assert(local.length>0&&local.length<mapped.points.length);
 const clear=villageFurnitureClearance({origin:actualWorld.origin,roads:[],areas:[mapped]});
 for(const p of local)assert(clear(...p,1.4));
 console.log('Village mapped woody/wet landcover and partial parcel furniture clearance passed');
}


// Existing KAIST bounded-miter ribbon geometry extends outside the SNU
// circular centerline envelope at bends. Reserve the actual projected
// triangles, including the real mapped Village paths, without moving them.
{
 const bend=road(4601,{...base,width:'2'},[pt(-5,0),pt(0,0),pt(0,5)]);
 const fixture={origin,roads:[bend]},clear=villageFurnitureClearance(fixture);
 assert(clear(...pt(1,-1),.1),'Outer mitre must be reserved');
 assert(!clear(...pt(2,-2),.1),'Unrelated off-ribbon site remains free');
 const mapped=JSON.parse(fs.readFileSync('data/world.json','utf8'));
 const paths=partitionVillageRoads(mapped).promenades.filter(r=>r.tags.area!=='yes');
 assert(paths.length>0);
 for(const path of paths){
  const guard=villageFurnitureClearance({origin:mapped.origin,roads:[path]});
  const g=pavingGeometry(T,[path],()=>0),p=g.attributes.position;
  for(let i=0;i<p.count;i++)assert(guard(p.getX(i),p.getZ(i),.001),'Mapped ribbon vertex must be reserved: '+path.id);
  g.dispose();
 }
 console.log('Village mapped ribbon miter furniture clearance passed');
}


// The existing SNU furniture ribbon reservation must protect ornamental
// KAIST garden crowns too. Align a synthetic bend with the existing
// 1.45 m planting grid so the old circular guard misses a mitre corner.
{
 const origin=[-122.29892,47.66309];
 const path={id:4602,tags:{highway:'footway',surface:'paving_stones',width:'2'},
  points:[[-4.8,-.2],[.2,-.2],[.2,4.8]]};
 const garden={id:4603,tags:{leisure:'garden'},points:[[-6,-6],[6,-6],[6,6],[-6,6],[-6,-6]]};
 const world={origin,roads:[path],areas:[garden]},before=JSON.stringify(world);
 const drape={contains:()=>true,height:()=>0};
 const eligible=partitionVillageRoads(world).promenades;
 assert.deepEqual(eligible,[path]);
 const atCorner=p=>Math.abs(p.x-1.45)<1e-8&&Math.abs(p.z+1.45)<1e-8;
 const args=[[garden],[path],drape,()=>false,[],[garden]];
 assert(gardenCoverSites(...args).some(atCorner),'Old centerline-only guard misses outer mitre');
 const sites=gardenCoverSites(...args,eligible);
 assert(sites.length>0&&!sites.some(atCorner),'Garden crown must not overlap paved corner');
 // Reuse the same projected triangle guard as furniture, excluding the
 // garden reservation itself. Check the actual crown radius, not just center.
 const clear=villageFurnitureClearance({origin,roads:[path]});
 for(const site of sites)assert(!clear(site.x,site.z,site.radius),'Crown must stay outside paved ribbon');
 assert.deepEqual(gardenCoverSites(...args,eligible),sites);
 assert.equal(JSON.stringify(world),before);
 console.log('Village garden crown mitre clearance passed');
}

// Keep exact inclusive furniture and strict garden boundaries, including
// negative grid coordinates, concave gaps and oversized parcel overflow.
{
 const square=(x,z,s)=>[[x,z],[x+s,z],[x+s,z+s],[x,z+s],[x,z]];
 const bounds=ring=>({ring,minX:Math.min(...ring.map(p=>p[0])),minZ:Math.min(...ring.map(p=>p[1])),maxX:Math.max(...ring.map(p=>p[0])),maxZ:Math.max(...ring.map(p=>p[1]))});
 const rings=[square(20,20,8),square(-25,-25,10),square(1000,1000,1800),[[0,0],[8,0],[8,2],[2,2],[2,8],[0,8],[0,0]]].map(bounds);
 const inclusive=makeVillageRingLookup(rings),strict=makeVillageRingLookup(rings,false);
 assert(inclusive(19,24,1));assert(!strict(19,24,1));
 assert(inclusive(-26,-20,1));assert(!strict(-26,-20,1));
 assert(inclusive(20,24,0));assert(strict(24,24,0));
 assert(!inclusive(5,5,1));assert(inclusive(1,5,0));
 assert(inclusive(1900,1900,0));assert(!inclusive(900,900,10));
 assert(inclusive(0,0,1));assert(inclusive(-1000,-1000,3000));
 console.log('Village indexed parcel clearance boundaries passed');
}


// SNU streetscape.js reserves 1.2 m around existing tree spots; retain the
// smaller KAIST-derived garden crown collar. Use the actual mapped inventory
// and the same node/row sampling as landcover, with no inferred trees.
{
 const {selectTreeLocations}=await import('../../systems/tree-placement.js');
 const {walkLine}=await import('../../systems/landcover.js');
 const mapped=selectTreeLocations(world.trees,world.treeRows,()=>false,walkLine);
 const local=mapped.filter(t=>inVillage(world,...t.point));
 assert(local.length>0);
 const guard=villageFurnitureClearance({origin:world.origin,roads:[],areas:[],trees:world.trees,treeRows:world.treeRows});
 const garden=makeVillageRootClearance(mapped);
 let changed=0;
 for(const t of local)for(let i=0;i<32;i++)for(const r of [0,.32,1.4])for(const d of [.4,.79,.81,1,1.19,1.21,1.4,2.3,2.5,2.7,3]){
  const a=i*Math.PI/16,x=t.point[0]+(d+r)*Math.cos(a),z=t.point[1]+(d+r)*Math.sin(a);
  const old=mapped.some(({point:p})=>Math.hypot(x-p[0],z-p[1])<.8+r);
  const donor=mapped.some(({point:p})=>Math.hypot(x-p[0],z-p[1])<1.2+r);
  assert.equal(guard(x,z,r),donor);assert.equal(garden(x,z,r),old);
  if(old!==donor)changed++;
 }
 assert(changed>0,'Mapped tree probes must distinguish the SNU furniture reserve');
 console.log('Village donor tree furniture clearance passed:',local.length,'mapped locations,',changed,'changed probe decisions (not placed props)');
}


// SNU streetscape nearCW: keep the 2.5 m crossing approach reserve for
// decorative CC0 furniture, following the actual Seattle way segments.
// Garden crowns retain their existing road envelope.
{
 const crossing=road(4701,{highway:'footway',footway:'crossing'},[pt(-5,0),pt(5,0)]);
 const ordinary={...crossing,tags:{highway:'footway',crossing:'no'}};
 const clearance=r=>villageFurnitureClearance({origin,roads:[r]});
 const clear=clearance(crossing),normal=clearance(ordinary);
 for(const radius of [0,.32,1.4]){
  assert(clear(...pt(0,2.49+radius),radius));
  assert(clear(...pt(5+2.49+radius,0),radius));
  assert(!clear(...pt(0,2.51+radius),radius));
  assert(!normal(...pt(0,2.49+radius),radius));
 }
 assert(!clearance({...crossing,tags:{...crossing.tags,bridge:'yes'}})(...pt(0,0),1.4));
 assert(!clearance({...crossing,tags:{...crossing.tags,tunnel:'yes'}})(...pt(0,0),1.4));
 assert(clearance({...crossing,tags:{...crossing.tags,width:'8'}})(...pt(0,3.9),0));
 const mapped=world.roads.filter(r=>r.tags?.footway==='crossing'&&r.points.some(p=>inVillage(world,...p))&&!r.tags.bridge&&!r.tags.tunnel&&!r.tags.indoor&&!r.tags.level);
 assert(mapped.length>0);
 for(const r of mapped){
  const guard=villageFurnitureClearance({origin:world.origin,roads:[r]});
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
   if(length<.05)continue;
   for(const radius of [0,.32,1.4])for(const side of [-1,1]){
    const offset=(2.49+radius)*side;
    assert(guard((a[0]+b[0])/2-dz/length*offset,(a[1]+b[1])/2+dx/length*offset,radius),'Mapped crossing reserve: '+r.id);
   }
  }
 }
 console.log('Village crossing approach furniture reserve passed:',mapped.length,'mapped crossing ways');
}


// The existing SNU CC0 placement disk must remain inside the review circle.
// This is not a real parcel boundary, collision, or gameplay restriction.
{
 const clear=()=>false,flat=()=>0;
 for(let angle=0;angle<360;angle+=10)for(const d of [0,228,228.7,229,230,231]){
  const x=center[0]+Math.cos(angle*Math.PI/180)*d,z=center[1]+Math.sin(angle*Math.PI/180)*d;
  const dist=Math.hypot(x-center[0],z-center[1]);
  for(const radius of [0,.32,1.4,2]){
   assert.equal(inVillage({origin},x,z,radius),dist+radius<=230);
   assert.equal(villageFurnitureSiteBlocked({origin},clear,clear,flat,x,z,radius),dist+radius>230);
  }
 }
 for(const r of [-1,NaN,Infinity])assert(villageFurnitureSiteBlocked({origin},clear,clear,flat,...center,r));
 // Actual mapped SNU candidate offsets before occupancy and terrain guards.
 const c=villageCenter(world),widths={footway:2.1,pedestrian:4,path:1.4};
 let candidates=0,border=0;
 for(const road of villageFurnitureRoads(world)){
  if(!widths[road.tags.highway])continue;
  const w=Number(road.tags.width)||widths[road.tags.highway];
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   if(len<12)continue;
   for(const side of [-1,1]){
    const off=Math.min(20,w)/2+2.2,x=(a[0]+b[0])/2-dz/len*off*side,z=(a[1]+b[1])/2+dx/len*off*side;
    const d=Math.hypot(x-c[0],z-c[1]);
    assert.equal(villageFurnitureSiteBlocked(world,clear,clear,flat,x,z,1.4),d+1.4>230);
    if(d<=230&&d+1.4>230)border++;
    candidates++;
   }
  }
 }
 assert(candidates>0);
 console.log('Village full furniture scope:',candidates,'mapped candidate offsets;',border,'boundary overlaps before other guards');
}


// SNU lampOK stair-footprint clearance adapted to Seattle OSM stairs.
// Only decorative furniture reserves the extra .60 m; road geometry is unchanged.
{
 const steps=road(4801,{highway:'steps',width:'2'},[pt(-5,0),pt(5,0)]);
 const regular={...steps,tags:{highway:'footway',width:'2'}};
 const clearance=r=>villageFurnitureClearance({origin,roads:[r]});
 const stairGuard=clearance(steps),walkGuard=clearance(regular);
 for(const r of [0,.32,1.4]){
  assert(stairGuard(...pt(0,1.59+r),r));
  assert(!stairGuard(...pt(0,1.61+r),r));
  assert(!walkGuard(...pt(0,1.59+r),r));
  assert(stairGuard(...pt(5+1.59+r,0),r));
  assert(!stairGuard(...pt(5+1.61+r,0),r));
 }
 for(const tag of [{bridge:'yes'},{tunnel:'yes'},{indoor:'yes'},{level:'1'}]){
  assert(!clearance({...steps,tags:{...steps.tags,...tag}})(...pt(0,0),1.4));
 }
 const {mappedRoadWidth}=await import('../../systems/streets.js');
 const mapped=world.roads.filter(q=>q.tags.highway==='steps'&&q.points.some(v=>inVillage(world,...v))&&!q.tags.bridge&&!q.tags.tunnel&&!q.tags.indoor&&!q.tags.level);
 assert(mapped.length>0);
 for(const q of mapped){
  const guard=villageFurnitureClearance({origin:world.origin,roads:[q]});
  const half=(mappedRoadWidth(q.tags.width)||1.8)/2;
  for(let i=1;i<q.points.length;i++){
   const a=q.points[i-1],b=q.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   if(len<.05)continue;
   for(const r of [0,.32,1.4])for(const sign of [-1,1]){
    const d=(half+r+.59)*sign;
    assert(guard((a[0]+b[0])/2-dz/len*d,(a[1]+b[1])/2+dx/len*d,r),'Mapped stair reserve: '+q.id);
   }
  }
 }
 console.log('Village stair furniture clearance passed:',mapped.length,'mapped stair ways');
}

// SNU nearCW/lampOK: share the already ported crossing and stair approach
// clearance with KAIST garden crowns, not just the CC0 furniture loader.
{
 const garden={id:4701,tags:{leisure:'garden'},points:[[-8,-8],[8,-8],[8,8],[-8,8],[-8,-8]]};
 const drape={contains:()=>true,height:()=>0};
 for(const [highway,tags,probe] of [['footway',{footway:'crossing',width:'2'},2.9],['steps',{width:'1.8'},1.45]]){
  const path={id:4702,tags:{highway,...tags},points:[[0,-7],[0,7]]};
  const ordinary={...path,tags:{highway:'footway',width:tags.width}};
  const hasProbe=p=>Math.abs(Math.abs(p.x)-probe)<1e-8&&Math.abs(p.z)<1e-8;
  const before=JSON.stringify([garden,path]);
  assert(gardenCoverSites([garden],[ordinary],drape).some(hasProbe),'Ordinary path leaves the probe clear');
  const sites=gardenCoverSites([garden],[path],drape);
  assert(sites.length>0&&!sites.some(hasProbe),'Approach reserve must keep the crown clear');
  for(const p of sites){
   const distance=Math.hypot(p.x,Math.max(0,Math.abs(p.z)-7));
   const reserve=highway==='steps'?1.5:2.5;
   assert(distance>=reserve+p.radius+.15-1e-8,'Crown and existing border must clear the approach');
  }
  assert(JSON.stringify([garden,path])===before,'Mapped inputs must remain unchanged');
 }
 console.log('Village crossing and stair approach garden clearance passed');
}

{
 const {colorParcelVertices}=await import('../../systems/landcover.js');
 const scene=new T.Scene(),sites=gardenCoverSites(actualAreas.landscaped,world.roads,realDrape);
 const count=addVillageGardenCover(T,scene,actualAreas.landscaped,world.roads,realDrape);
 assert.equal(count,sites.length);assert(count>0);
 const m=new T.Matrix4(),sample=new T.Float32BufferAttribute([0,0,0],3),colors=new Float32Array(3),base=new T.Color(0xffffff);
 let checked=0;
 for(const lod of scene.children){
  const [near,far]=lod.levels.map(v=>v.object);assert.equal(near.instanceMatrix,far.instanceMatrix);
  for(let i=0;i<near.count;i++){
   near.getMatrixAt(i,m);const e=m.elements;
   const site=sites.find(s=>Math.abs(s.x-e[12])<.001&&Math.abs(s.z-e[14])<.001);assert(site);
   sample.setXYZ(0,site.x,0,site.z);colorParcelVertices(sample,colors,base,realDrape.height);
   assert(Math.abs(e[13]-e[5]+site.radius*.12-sample.getY(0))<.001);
   assert(Math.abs(site.y-realDrape.height(site.x,site.z))<1e-8);checked++;
  }
 }
 assert.equal(checked,count);console.log('Mapped garden surface burial passed:',checked,'DEM fixture transforms');
}

// Direct donor 180 m sector boundary: two small beds previously shared a 240 m group.
{
 const square=x=>({id:x,tags:{leisure:'garden'},points:[[x,5],[x+6,5],[x+6,11],[x,11],[x,5]]});
 const scene=new T.Scene(),flat={contains:()=>true,height:()=>0};
 const n=addVillageGardenCover(T,scene,[square(170),square(190)],[],flat);
 assert(n>0);assert.equal(scene.children.length,2);
 for(const lod of scene.children){
  const [near,far]=lod.levels.map(v=>v.object),m=new T.Matrix4(),v=new T.Vector3(),p=far.geometry.attributes.position;
  assert(far.boundingSphere.equals(near.boundingSphere));
  for(let i=0;i<far.count;i++){far.getMatrixAt(i,m);for(let j=0;j<p.count;j++)assert(v.fromBufferAttribute(p,j).applyMatrix4(m).distanceTo(far.boundingSphere.center)<=far.boundingSphere.radius+1e-5);}
 }
 console.log('KAIST roadside sector boundary and common conservative sphere passed');
}

 
// Reuse current main's KAIST service-width helper for decorative clearance.
// Test each real service segment in isolation so adjacent roads cannot mask
// a bad boundary. Width defaults are visual estimates, not field surveys.
{
 const {streetVisualWidth}=await import('../../systems/streets.js');
 let checks=0,ways=0,segments=0;
 function verify(tags,a,b,expected){
  assert.equal(streetVisualWidth(tags),expected);
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  const guard=villageFurnitureClearance({origin:world.origin,roads:[{id:4901,tags,points:[a,b]}]});
  for(const radius of [0,.32,1.4])for(const sign of [-1,1])for(const delta of [-.01,.01]){
   const d=sign*(expected/2+radius+delta);
   const x=(a[0]+b[0])/2-dz/len*d,z=(a[1]+b[1])/2+dx/len*d;
   assert.equal(guard(x,z,radius),delta<0,'Service road clearance: '+JSON.stringify(tags));
   checks++;
  }
 }
 for(const [tags,expected] of [
  [{service:'driveway'},3.35],[{service:'parking_aisle'},4.5],[{},4.2],
  [{service:'driveway',width:'5 m'},5],[{service:'parking_aisle',width:'12 ft'},12*.3048]
 ])verify({highway:'service',...tags},pt(-6,0),pt(6,0),expected);
 for(const r of world.roads){
  const t=r.tags||{};
  if(t.highway!=='service'||!['driveway','parking_aisle'].includes(t.service)||
   !r.points.some(q=>inVillage(world,...q))||t.area==='yes'||t.tunnel==='yes'||
   (t.bridge&&t.bridge!=='no')||t.location==='underground'||
   (t.indoor&&t.indoor!=='no')||(t.level&&String(t.level)!=='0'))continue;
  ways++;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i];
   if(Math.hypot(b[0]-a[0],b[1]-a[1])<.05)continue;
   verify(t,a,b,streetVisualWidth(t));segments++;
  }
 }
 assert(ways>0&&segments>0);
 console.log('Village service-width clearance:',ways,'mapped ways;',segments,'segments;',checks,'boundary checks');
}

 
// Match the shared buildStreets sidewalk policy for ALL motor ways.
// The fallback is restricted to the donor's existing major/residential
// types; explicit OSM side tags override it for service and other roads.
{
 const {streetVisualWidth,sidewalkSigns}=await import('../../systems/streets.js');
 const tagsList=[{}, {sidewalk:'both'}, {sidewalk:'left'}, {sidewalk:'right'}, {sidewalk:'separate'},
  {'sidewalk:both':'yes','sidewalk:left':'no'}, {'sidewalk:both':'no','sidewalk:right':'yes'},
  {'sidewalk:left':'separate','sidewalk:right':'no'}, {sidewalk:'yes',oneway:'-1'}];
 let checks=0;
 function verify(tags,a,b){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.05)return;
  const half=streetVisualWidth(tags)/2;
  const signs=sidewalkSigns(tags,/primary|secondary|tertiary|residential/.test(tags.highway));
  const guard=villageFurnitureClearance({origin:world.origin,roads:[{id:5101,tags,points:[a,b]}]});
  for(const sign of [-1,1])for(const radius of [0,.32,1.4]){
   // Sample outside the main road but inside the expected sidewalk envelope.
   const d=sign*(half+radius+.85),x=(a[0]+b[0])/2-(b[1]-a[1])/len*d,z=(a[1]+b[1])/2+(b[0]-a[0])/len*d;
   assert.equal(guard(x,z,radius),signs.includes(sign),'Sidewalk clearance '+JSON.stringify(tags));checks++;
  }
 }
 for(const highway of ['motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','trunk_link','primary_link'])
  for(const tags of tagsList)verify({highway,width:'6',...tags},pt(-10,0),pt(10,0));
 let mapped=0;
 for(const r of world.roads){
  const t=r.tags||{};
  if(!/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/.test(t.highway)||
   t.area==='yes'||t.tunnel==='yes'||(t.bridge&&t.bridge!=='no')||t.location==='underground'||
   (t.indoor&&t.indoor!=='no')||(t.level&&String(t.level)!=='0')||
   !r.points.some(q=>inVillage(world,...q)))continue;
  for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];if(Math.hypot(b[0]-a[0],b[1]-a[1])<.05)continue;verify(t,a,b);mapped++;}
 }
 assert(mapped>0);console.log('Village explicit sidewalk clearance:',mapped,'mapped segments;',checks,'side checks');
}


// Rendered pedestrian plazas are closed OSM polygons, not centerline
// ribbons. Preserve the exact footprint and decorative clearance radius.
{
 const plazas=partitionVillageRoads(world).promenades.filter(isVillagePlaza);
 assert(plazas.length>0);
 function relation(x,z,ring){
  let inside=false,edge=Infinity;
  for(let i=1;i<ring.length;i++){
   const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
   if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
   edge=Math.min(edge,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz));
  }
  return {inside,edge};
 }
 let edges=0,checks=0;
 for(const plaza of plazas){
  const guard=villageFurnitureClearance({origin:world.origin,roads:[plaza]});
  const ring=plaza.points;
  for(let i=1;i<ring.length;i++){
   const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
   if(l<.05)continue;edges++;
   for(const radius of [0,.32,1.4])for(const sign of [-1,1])for(const margin of [.05,.25,1]){
    const d=sign*(radius+margin),x=(a[0]+b[0])/2-dz/l*d,z=(a[1]+b[1])/2+dx/l*d,c=relation(x,z,ring);
    if(Math.abs(c.edge-radius)<1e-7)continue;
    assert.equal(guard(x,z,radius),c.inside||c.edge<=radius,'Exact mapped plaza footprint '+plaza.id);checks++;
   }
  }
 }
 assert(edges>0&&checks>0);
 const plaza=road(5001,{highway:'pedestrian',area:'yes',surface:'concrete'},[[0,0],[8,0],[8,8],[0,8],[0,0]]);
 const garden={id:5002,tags:{leisure:'garden'},points:[[8.5,1],[14,1],[14,7],[8.5,7],[8.5,1]]};
 const flat={contains:()=>true,height:()=>0};
 const sites=gardenCoverSites([garden],[plaza],flat,()=>false,[],[],[plaza]);
 assert(sites.some(s=>s.x<10.47),'Allow planting next to the actual plaza, not a phantom ribbon');
 for(const s of sites){const c=relation(s.x,s.z,plaza.points);assert(!c.inside&&c.edge>=s.radius+.15-1e-8);}
 console.log('Village exact rendered plaza clearance:',plazas.length,'mapped plazas;',edges,'edges;',checks,'probes');
}

 
// The Village replacement is a butt-ended, bounded-miter strip. Use the
// already ported KAIST triangles, not the shared-road round endcap.
{
 const origin=[-122.29892,47.66309];
 const path=road(5003,{highway:'footway',surface:'paving_stones',width:'2'},[[0,0],[8,0]]);
 const fixture={origin,roads:[path]};
 const guard=villageFurnitureClearance(fixture);
 assert(!guard(-.8,0,.1),'No phantom round endcap outside replacement mesh');
 assert(guard(-.05,0,.1)&&guard(4,1.05,.1),'Retain endpoint and side footprint margin');
 assert(!guard(4,1.2,.1));
 const g=pavingGeometry(T,[path],()=>0),pos=g.attributes.position;
 for(let i=0;i<pos.count;i++)assert(guard(pos.getX(i),pos.getZ(i),.001));
 g.dispose();
 const garden={id:5004,tags:{leisure:'garden'},points:[[-6,-3],[-.5,-3],[-.5,3],[-6,3],[-6,-3]]};
 const flat={contains:()=>true,height:()=>0};
 const sites=gardenCoverSites([garden],[path],flat,()=>false,[],[garden],[path]);
 assert(sites.some(s=>Math.abs(s.x+1.45)<1e-8&&Math.abs(s.z)<1e-8),'Allow a crown outside the actual strip endpoint');
 for(const s of sites)assert(!guard(s.x,s.z,s.radius+.15-1e-8),'Preserve the 15 cm planting margin');
 // Non-replaced ways retain their original shared-road clearance.
 assert(villageFurnitureClearance({origin,roads:[{...path,tags:{...path.tags,surface:'gravel'}}]})(-.8,0,.1));
 console.log('Village exact replacement ribbon and planting endcap clearance passed');
}

 
// Float32 positions, rather than double-precision clipping coordinates,
// determine whether a path fan triangle has a real upward-facing normal.
{
 const ground=new T.PlaneGeometry(16,16,4,4);
 ground.rotateX(-Math.PI/2);ground.translate(704,0,904);
 const way=road(9901,{highway:'footway',surface:'paving_stones',width:'2'},[[700.5,900.5],[704.00001,900.5]]);
 const geom=pavingGeometry(T,[way],()=>0,ground),p=geom.attributes.position,n=geom.attributes.normal;
 let area=0;
 for(let i=0;i<p.count;i+=3){
  const cross=(p.getX(i+2)-p.getX(i))*(p.getZ(i+1)-p.getZ(i))-(p.getX(i+1)-p.getX(i))*(p.getZ(i+2)-p.getZ(i));
  assert(cross>0,'Every uploaded ribbon triangle must have a positive projected area');
  for(let k=i;k<i+3;k++)assert(n.getY(k)>0,'Uploaded ribbon normal faces up');
  area+=cross/2;
 }
 assert(Math.abs(area-7)<1e-6,'Collapsed slivers have no projected Float32 area');
 geom.dispose();ground.dispose();
 const {streetVisualWidth}=await import('../../systems/streets.js');
 for(const way of partitionVillageRoads(world).promenades)assert.equal(promenadeWidth(way),streetVisualWidth(way.tags));
 console.log('Village Float32 ribbon and shared width regression passed');
}


// Keep the shared KAIST parcel index, vertex colors, and positions. Only
// collapsed/reversed Float32 faces are removed/corrected before expansion.
{
 const {orientVillageParcelFaces}=await import('./promenades.mjs');
 for(const base of [0,100,700,900,1200,-700,-1200]){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([base,0,900,base+4,0,900,base+4,0,904,base+4,0,900.00001],3));
  g.setAttribute('color',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,1,1,1],3));
  g.setIndex([0,1,2,0,1,3]);
  const positions=Array.from(g.attributes.position.array),colors=Array.from(g.attributes.color.array);
  assert(orientVillageParcelFaces(g));
  assert.equal(g.index.count,3);
  assert.deepEqual(Array.from(g.index.array),[0,2,1]);
  assert(!orientVillageParcelFaces(g));
  assert.deepEqual(Array.from(g.attributes.position.array),positions);
  assert.deepEqual(Array.from(g.attributes.color.array),colors);
  g.computeVertexNormals();for(const i of g.index.array)assert(g.attributes.normal.getY(i)>0);
  g.dispose();
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([700,0,900,704,0,904,704,0,900],3));
 g.setAttribute('color',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1],3));
 const drape={height:()=>0,split:(ring,emit)=>{
  emit(ring);emit([[700,900],[704,900],[704,900.00001]]);return true;
 }};
 const out=drapeVillageAreaGeometry(T,g,drape);
 assert.equal(out.attributes.position.count,3);
 for(let i=0;i<3;i++)assert(out.attributes.normal.getY(i)>0);
 out.dispose();g.dispose();
 console.log('Village Float32 parcel face regression passed');
}


// KAIST-derived concrete microrelief on real OSM outdoor seating. World UVs
// must follow the existing shared street scale and must not alter DEM geometry.
{
 const scene=new T.Scene(),areas=partitionVillageSeating(world).seating;
 assert(areas.length>0);
 assert.equal(addVillageSeating(T,scene,areas,realDrape),areas.length);
 const seats=[...scene.children],material=seats[0].material;
 assert.equal(material.bumpScale,.002);
 assert.equal(material.bumpMap.colorSpace,T.NoColorSpace);
 assert.equal(material.bumpMap.wrapS,T.RepeatWrapping);
 assert.equal(material.bumpMap.wrapT,T.RepeatWrapping);
 for(const mesh of seats){
  assert.equal(mesh.material,material);
  const p=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv;
  assert.equal(uv.count,p.count);
  for(let i=0;i<p.count;i++){
   assert.equal(uv.getX(i),Math.fround(p.getX(i)*.5));
   assert.equal(uv.getY(i),Math.fround(p.getZ(i)*.5));
   assert(Math.abs(p.getY(i)-realDrape.height(p.getX(i),p.getZ(i))-.045)<.01);
  }
  mesh.onBeforeRender({capabilities:{getMaxAnisotropy:()=>6}});
  assert.equal(material.bumpMap.anisotropy,6);
 }
 const concreteWay=partitionVillageRoads(world).promenades.find(r=>r.tags.surface==='concrete');
 assert(concreteWay);
 const pavement=addVillagePaving(T,scene,[concreteWay],realTerrain.height,realTerrain.ground.geometry);
 assert.equal(pavement.material[3].map,material.bumpMap,'Reuse the same scene concrete aggregate texture');
 // The four real mapped seating surfaces share the donor aggregate shader.
 // Keep their neutral color/UV/DEM checks above and verify the same existing
 // texture serves both spatial scales, without replacing the plain path program.
 const {applyVillagePavementGrain}=await import('./promenades.mjs');
 const makeShader=()=>({uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'});
 const s=makeShader();material.onBeforeCompile(s);
 assert.equal(material.userData.uwVillageSeatingMottling,true);
 assert.equal(Object.keys(s.uniforms).length,1);
 assert(s.fragmentShader.includes('villageGroundXZ/59.'));
 assert(s.fragmentShader.includes('villageGrit*.37+villageMottling*.12'));
 const plain=new T.MeshStandardMaterial();applyVillagePavementGrain(plain,s.uniforms.villageRoadGrain.value);
 const p=makeShader();plain.onBeforeCompile(p);
 assert.equal(p.uniforms.villageRoadGrain.value,s.uniforms.villageRoadGrain.value);
 assert.equal(p.vertexShader,s.vertexShader);
 assert(!p.fragmentShader.includes('villageMottling'));
 assert.notEqual(plain.customProgramCacheKey(),material.customProgramCacheKey());
 plain.dispose();
 console.log('Village seating world UV and shared microrelief passed');
}


// Explicit concrete promenades share the existing linear aggregate relief.
{
 const scene=new T.Scene(),ways=partitionVillageRoads(world).promenades.filter(r=>['concrete','concrete:plates'].includes(r.tags.surface));
 assert(ways.length>0);
 const mesh=addVillagePaving(T,scene,ways,realTerrain.height,realTerrain.ground.geometry);
 const material=mesh.material[3];
 assert.equal(material.bumpMap,material.map);
 assert.equal(material.bumpScale,.002);
 assert.equal(material.bumpMap.colorSpace,T.NoColorSpace);
 const other=addVillagePaving(T,scene,ways.slice(0,1),realTerrain.height,realTerrain.ground.geometry);
 assert.equal(other.material[3].bumpMap,material.bumpMap);
 mesh.onBeforeRender({capabilities:{getMaxAnisotropy:()=>6}});
 assert.equal(material.bumpMap.anisotropy,6);
 console.log('Village concrete shared microrelief passed');
}


// Unit-paver color and relief are scene-local assets. Other surfaces must
// never allocate them, and separately published paths/plazas reuse the pair.
{
 const ways=partitionVillageRoads(world).promenades;
 const units=ways.filter(r=>['paving_stones','sett','bricks'].includes(r.tags.surface));
 const other=ways.filter(r=>!units.includes(r));
 assert(units.length>0&&other.length>0);
 const scene=new T.Scene(),separate=new T.Scene();
 const dry=addVillagePaving(T,scene,other,realTerrain.height,realTerrain.ground.geometry);
 assert.equal(dry.material[1].map,null);
 assert.equal(dry.material[1].bumpMap,null);
 const first=addVillagePaving(T,scene,units,realTerrain.height,realTerrain.ground.geometry);
 const second=addVillagePaving(T,scene,units.slice(0,1),realTerrain.height,realTerrain.ground.geometry);
 const isolated=addVillagePaving(T,separate,units,realTerrain.height,realTerrain.ground.geometry);
 for(const key of ['map','bumpMap']){
  assert.equal(first.material[1][key],second.material[1][key]);
  assert.notEqual(first.material[1][key],isolated.material[1][key]);
 }
 assert.deepEqual(first.material[1].map.image.data,paverPixels());
 assert.deepEqual(first.material[1].bumpMap.image.data,paverReliefPixels());
 assert.equal(first.material[1].map.colorSpace,T.SRGBColorSpace);
 assert.equal(first.material[1].bumpMap.colorSpace,T.NoColorSpace);
 assert.equal(first.material[1].bumpScale,.004);
 const renderer={capabilities:{getMaxAnisotropy:()=>6}};
 first.onBeforeRender(renderer);
 const version=first.material[1].map.version;
 second.onBeforeRender(renderer);
 assert.equal(second.material[1].map.version,version);
 assert.equal(isolated.material[1].map.anisotropy,1);
 console.log('Village lazy scene-local unit-paver textures passed');
}

// Tagged turf tile sharing across repeated landcover passes, without
// sharing a material clone or leaking sampler state into another scene.
{
 const tagged=partitionVillageAreas(world).landscaped.filter(a=>a.tags?.surface==='artificial_turf');
 const fixture={...world,areas:tagged,roads:[],trees:[],treeRows:[]};
 const scene=new T.Scene(),separate=new T.Scene();
 const render=target=>addVillageLandcover(T,target,fixture,realTerrain.height,()=>false,realTerrain.ground.geometry,addLandcover);
 render(scene);
 const first=scene.children.filter(m=>m.name==='OSM grass area (artificial turf)');
 const start=scene.children.length;
 render(scene);render(separate);
 const second=scene.children.slice(start).filter(m=>m.name==='OSM grass area (artificial turf)');
 const other=separate.children.filter(m=>m.name==='OSM grass area (artificial turf)');
 assert(first.length>0);assert.equal(first.length,second.length);assert.equal(first.length,other.length);
 const map=first[0].material.map;
 assert(second.every(m=>m.material.map===map&&m.material.bumpMap===map));
 assert(second.every(m=>m.material!==first[0].material));
 assert(other.every(m=>m.material.map!==map));
 assert.deepEqual(map.image.data,turfPixels());
 const renderer={capabilities:{getMaxAnisotropy:()=>6}};
 first[0].onBeforeRender(renderer);
 const version=map.version;second[0].onBeforeRender(renderer);
 assert.equal(map.version,version);
 assert.equal(other[0].material.map.anisotropy,1);
 console.log('Village scene-local tagged turf texture reuse passed');
}

// Reject sparse or malformed centerlines before geometry or furniture allocation.
{
 const tags={highway:'footway',surface:'concrete'};
 const broken=[ [pt(0,0),,pt(2,0)], [pt(0,0),[pt(1,0)[0],,],pt(2,0)],
  [pt(0,0),null,pt(2,0)], [pt(0,0),[NaN,0],pt(2,0)], {length:3}, 'bad', [pt(0,0)] ];
 for(const points of broken){
  const way=road(3900,tags,points), fixture={origin,roads:[way]};
  assert.deepEqual(partitionVillageRoads(fixture).remaining,[way]);
  assert.equal(partitionVillageRoads(fixture).promenades.length,0);
  const mesh=pavingGeometry(T,[way],()=>0);
  assert.equal(mesh.attributes.position.count,0);mesh.dispose();
  assert.equal(villageFurnitureRoads(fixture).length,0);
 }
 const way=road(3901,tags,[pt(0,0),pt(2,0)]);
 assert.deepEqual(partitionVillageRoads({origin,roads:[way]}).promenades,[way]);
 const mesh=pavingGeometry(T,[way],()=>0);assert(mesh.attributes.position.count>0);mesh.dispose();
 console.log('Village malformed centerline guard passed');
}


// The shared KAIST diagonal must match the rendered index, not just its
// vertex coordinates. Malformed rings must not report a successful clip.
{
 const grid=new T.PlaneGeometry(8,8,2,2).rotateX(-Math.PI/2).translate(1000,0,-750);
 const drape=promenadeDrape(grid);assert(drape);
 const opposite=grid.clone();opposite.index.array.set([0,3,4,0,4,1],0);
 const absent=grid.clone();absent.setIndex(null);
 const shortened=grid.clone();shortened.setIndex(Array.from(grid.index.array).slice(0,-3));
 const duplicate=grid.clone();duplicate.index.array[1]=0;
 const corrupt=grid.clone();corrupt.index.array[5]=999;
 for(const bad of [opposite,absent,shortened,duplicate,corrupt]){
  assert.equal(promenadeDrape(bad),null);bad.dispose();
 }
 let emitted=0;
 for(const ring of [null,[],[[1000,-750]],[[1000,-750],,[1000,-749]],[[1000,-750],null,[1000,-749]],[[1000,-750],[NaN,-750],[1000,-749]]])
  assert.equal(drape.split(ring,()=>emitted++),false);
 assert.equal(emitted,0);
 assert(drape.split([[1000,-750,0,0],[1001,-750,1,0],[1000,-749,0,1]],()=>emitted++));
 assert(emitted>0);grid.dispose();
 console.log('Village rendered DEM triangle topology regression passed');
}


 // Preserve KAIST's relative two-lobe color in both shared LODs, while
 // leaving the existing Seattle instance tint authoritative.
 {
  const primary=new T.Color('#637743'),secondary=new T.Color('#566e40');
  const ratio=[secondary.r/primary.r,secondary.g/primary.g,secondary.b/primary.b];
  for(const g of villageShrubLODGeometries(T)){
   const c=g.attributes.color,half=c.count/2;
   for(let i=0;i<c.count;i++){
    const r=c.getX(i),green=c.getY(i),b=c.getZ(i);
    assert(Number.isFinite(r)&&r>0);
    const expected=i<half?[1,1,1]:ratio;
    assert(Math.abs(green/r-expected[1]/expected[0])<1e-6);
    assert(Math.abs(b/r-expected[2]/expected[0])<1e-6);
   }
   g.dispose();
  }
  console.log('Village donor two-lobe foliage contrast passed');
 }


// KAIST uses the same foliage material for trees and roadside shrubs. Verify
// the real shared landcover adapter provides the same shader/texture object.
{
 const garden={id:99001,tags:{leisure:'garden'},points:[[10,10],[10,22],[22,22],[22,10],[10,10]]};
 const fixture={origin:areaOrigin,roads:[],areas:[garden],trees:[{point:[55,55],tags:{genus:'Acer'}}],treeRows:[]};
 const scene=new T.Scene();
 const stats=addVillageLandcover(T,scene,fixture,()=>0,()=>false,flatGround,addLandcover);
 assert(stats.villageGardenProxies>0);
 const shrubs=scene.children.find(o=>o.isLOD&&o.name.startsWith('Village garden groundcover proxies'));
 const trees=scene.children.find(o=>o.isLOD&&o.levels[0].object.material.userData.uwLeafDetail&&o!==shrubs);
 assert(shrubs&&trees,'Exercise both shared canopy and ornamental shrubs');
 const material=trees.levels[0].object.material;
 for(const level of shrubs.levels)assert.equal(level.object.material,material);
 const a={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 const b={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 material.onBeforeCompile(a);shrubs.levels[1].object.material.onBeforeCompile(b);
 assert.equal(a.uniforms.leafDetail.value,b.uniforms.leafDetail.value);
 // No global cache: an independent scene with no canopy still creates
 // its own donor material and does not share the first scene's resources.
 const isolated=new T.Scene();
 assert(addVillageGardenCover(T,isolated,[garden],[],promenadeDrape(flatGround),()=>false)>0);
 assert.notEqual(isolated.children[0].levels[0].object.material,material);
 console.log('Village and shared canopy material identity passed');
}


// Exercise the actual KAIST donor shader and texture without a GPU. The
// Village adapter retains the existing program key and shared canopy texture.
{
 const {leafMaterial}=await import('../../systems/tree-geometry.js');
 const {filterVillageCanopyMaterial}=await import('./promenades.mjs');
 const shader=()=>({uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'});
 const mat=leafMaterial(T,0xffffff),before=shader();
 mat.onBeforeCompile(before);
 const key=mat.customProgramCacheKey(),tex=before.uniforms.leafDetail.value;
 assert.equal(tex.anisotropy,1);
 assert.equal(filterVillageCanopyMaterial(mat),mat);
 const hook=mat.onBeforeCompile;
 assert.equal(filterVillageCanopyMaterial(mat).onBeforeCompile,hook);
 assert.equal(mat.customProgramCacheKey(),key);
 for(const max of [1,4,16,0,8,2]){
  const renderer={capabilities:{getMaxAnisotropy:()=>max}},s=shader();
  mat.onBeforeCompile(s,renderer);
  assert.equal(s.uniforms.leafDetail.value,tex);
  assert.equal(tex.anisotropy,Math.max(1,Math.min(8,max||1)));
  assert.equal(s.vertexShader,before.vertexShader);
  assert.equal(s.fragmentShader,before.fragmentShader);
  const version=tex.version;
  mat.onBeforeCompile(shader(),renderer);
  assert.equal(tex.version,version);
 }
 const unrelated=new T.MeshStandardMaterial(),unrelatedHook=unrelated.onBeforeCompile;
 assert.equal(filterVillageCanopyMaterial(unrelated).onBeforeCompile,unrelatedHook);
 const other=leafMaterial(T,0xffffff),s=shader();
 filterVillageCanopyMaterial(other).onBeforeCompile(s,{capabilities:{getMaxAnisotropy:()=>6}});
 assert.notEqual(s.uniforms.leafDetail.value,tex);
 assert.equal(s.uniforms.leafDetail.value.anisotropy,6);
 assert.equal(tex.anisotropy,2);
 console.log('Village shared leaf texture capability filtering passed');
}


// KAIST equal-span subdivision feeds the SNU CC0 loader without editing OSM.
{
 const {villageFurnitureSeedRuns}=await import('./promenades.mjs');
 const long=road(99501,{highway:'footway'},[pt(-40,0),pt(40,0)]);
 const short=road(99502,{highway:'footway'},[pt(0,0),pt(20,0)]);
 const motor=road(99503,{highway:'service'},long.points);
 const runs=[long,short,motor],before=JSON.stringify(runs);
 const [split,s,m]=villageFurnitureSeedRuns({origin},runs);
 assert.equal(s,short);assert.equal(m,motor);
 assert.equal(split.points.length,5);assert.equal(split.points[0],long.points[0]);assert.equal(split.points.at(-1),long.points.at(-1));
 for(let i=1;i<split.points.length;i++)assert(Math.abs(Math.hypot(split.points[i][0]-split.points[i-1][0],split.points[i][1]-split.points[i-1][1])-20)<1e-8);
 assert.equal(JSON.stringify(runs),before);
 const mapped=villageFurnitureRoads(world),expanded=villageFurnitureSeedRuns(world,mapped);
 let changed=0;
 for(let i=0;i<mapped.length;i++){
  const old=mapped[i],next=expanded[i];assert.equal(old.id,next.id);assert.equal(old.tags,next.tags);
  if(old===next)continue;
  changed++;let k=0;
  const retained=old.points.filter(p=>next.points.includes(p));
  assert.equal(retained[0],old.points[0]);assert.equal(retained.at(-1),old.points.at(-1));
  for(let j=1;j<old.points.length-1;j++){
   const b=old.points[j];if(next.points.includes(b))continue;
   const a=old.points[j-1],c=old.points[j+1];
   assert(next.points.includes(a)&&next.points.includes(c));
   const dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);
   const station=((b[0]-a[0])*dx+(b[1]-a[1])*dz)/(len*len);
   assert(len>=12&&len<24&&station>0&&station<1);
   assert(Math.hypot(b[0]-a[0],b[1]-a[1])<12&&Math.hypot(c[0]-b[0],c[1]-b[1])<12);
   assert(Math.abs((b[0]-a[0])*dz-(b[1]-a[1])*dx)/len<=.01+1e-9);
  }
  for(let j=1;j<retained.length;j++){
   const a=retained[j-1],b=retained[j];assert.equal(next.points[k],a);
   const end=next.points.indexOf(b,k+1);assert(end>k);
   if(end>k+1)for(let n=k+1;n<=end;n++){
    const p=next.points[n],q=next.points[n-1],length=Math.hypot(p[0]-q[0],p[1]-q[1]);
    assert(length>=12&&length<=26+1e-8);
    assert(Math.abs((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))<1e-7);
   }
   k=end;
  }
  assert.equal(k,next.points.length-1);
 }
 assert(changed>0);
 console.log('Village mapped furniture seed subdivision:',changed,'runs');
}


// KAIST makeWay recognizes cycle crossings as well as foot crossings.
// Seattle OSM refuge-island footways belong to the same clearance policy;
// their original way stays with shared streets instead of becoming a plaza.
{
 const tagsList=[
  {footway:'traffic_island'},
  {cycleway:'crossing'},
  {highway:'cycleway',cycleway:'crossing'},
  {highway:'cycleway',cycleway:'crossing',crossing:'no'}
 ];
 for(const [i,tags] of tagsList.entries()){
  const source=road(90000+i,{...base,...tags,width:'2'},[pt(-10,0),pt(10,0)]);
  const local={origin,roads:[source]},before=JSON.stringify(local);
  assert.deepEqual(partitionVillageRoads(local).remaining,[source]);
  assert.equal(partitionVillageRoads(local).promenades.length,0);
  assert.equal(villageFurnitureRoads(local).length,0);
  const guard=villageFurnitureClearance(local);
  for(const radius of [0,.32,1.4]){
   assert(guard(...pt(0,2.49+radius),radius));
   assert(!guard(...pt(0,2.51+radius),radius));
  }
  assert.equal(JSON.stringify(local),before);
 }
 const mapped=world.roads.filter(r=>[477348380,1331995528].includes(Number(r.id)));
 assert.equal(mapped.length,2,'Expected Seattle mapped refuge ways');
 for(const source of mapped){
  assert.equal(source.tags.footway,'traffic_island');
  const local={origin:world.origin,roads:[source]},before=JSON.stringify(local);
  assert.deepEqual(partitionVillageRoads(local).remaining,[source]);
  assert.equal(villageFurnitureRoads(local).length,0);
  const guard=villageFurnitureClearance(local);
  for(let i=1;i<source.points.length;i++){
   const [a,b]=source.points.slice(i-1,i+1),dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   if(len<.05)continue;
   assert(guard((a[0]+b[0])/2-dz/len*2.49,(a[1]+b[1])/2+dx/len*2.49,0));
  }
  assert.equal(JSON.stringify(local),before);
 }
 console.log('Village crossing refuge clearance passed:',mapped.length,'mapped ways');
}


// The shared KAIST parcel renderer requires the actual closed OSM outline.
// A submillimetre final station must not replace the exact terminal node
// of a centreline or remove a real corner from an area.
{
 const simple=road(99701,{...base,surface:'paved',width:'2'},[[0,0],[8,0],[8,8],[0,8],[0,0]]);
 const close=road(99702,simple.tags,[[0,0],[8,0],[8,8],[0,8],[0,.0005],[0,0]]);
 const open=road(99703,simple.tags,[[0,0],[8,0],[7.9995,0]]);
 const openExact=road(99704,simple.tags,[[0,0],[7.9995,0]]);
 const area=road(99705,{...base,highway:'pedestrian',area:'yes'},[[1,1],[7,1],[7,7],[1,7],[1.0008,1.0005],[1,1]]);
 const shortReturn=road(99706,simple.tags,[[0,0],[10,0],[10.001001,0],[10.000002,0]]);
 const exactReturn=road(99707,simple.tags,[[0,0],[10.000002,0]]);
 const fixtures=[simple,close,open,openExact,area,shortReturn,exactReturn];
 const before=JSON.stringify(fixtures);
 for(const [a,b] of [[simple,close],[open,openExact],[shortReturn,exactReturn]]){
  const g=pavingGeometry(T,[a],()=>0),h=pavingGeometry(T,[b],()=>0);
  for(const attr of ['position','uv','normal'])assert.deepEqual(h.attributes[attr].array,g.attributes[attr].array);
  g.dispose();h.dispose();
 }
 assert(isVillagePlaza(area));
 const expected=area.points.slice(1).reduce((sum,b,i)=>sum+area.points[i][0]*b[1]-area.points[i][1]*b[0],0)/2;
 for(const terrain of [undefined,ground]){
  const g=pavingGeometry(T,[area],()=>0,terrain),p=g.attributes.position;
  let total=0;
  for(let i=0;i<p.count;i+=3)total+=Math.abs((p.getX(i+1)-p.getX(i))*(p.getZ(i+2)-p.getZ(i))-(p.getZ(i+1)-p.getZ(i))*(p.getX(i+2)-p.getX(i)))/2;
  assert.deepEqual(g.userData.osmPlazaIds,[area.id]);
  assert(Math.abs(total-Math.abs(expected))<.0001,'Exact mapped area, including its near-terminal corner');
  g.dispose();
 }
 assert.equal(JSON.stringify(fixtures),before);
 console.log('Village mapped endpoint and closed parcel geometry passed');
}

// SNU station-based sampling: only near-straight short pairs are joined for
// CC0 seeds. Keep genuine corners, reversals, endpoints and source records.
{
 const {villageFurnitureSeedRuns}=await import('./promenades.mjs');
 const cases=[
  [[[0,0],[7,0],[14,0]],2],
  [[[0,0],[7,.005],[14,0]],2],
  [[[0,0],[7,.02],[14,0]],3],
  [[[0,0],[-1,0],[14,0]],3],
  [[[0,0],[8,0],[8,8]],3],
  [[[0,0],[5,0],[10,0]],3]
 ];
 for(const [i,[points,length]] of cases.entries()){
  const input=road(99800+i,{highway:'footway'},points.map(([x,z])=>pt(x,z)));
  const before=JSON.stringify(input),[output]=villageFurnitureSeedRuns({origin},[input]);
  assert.equal(output.points.length,length);
  assert.equal(output.points[0],input.points[0]);assert.equal(output.points.at(-1),input.points.at(-1));
  assert.equal(output.tags,input.tags);assert.equal(JSON.stringify(input),before);
  if(length===3)assert.equal(output,input);
 }
 console.log('Village short straight furniture stations passed');
}


// SNU sports.js cullForeign reserves mapped playing surfaces from unrelated
// scenery. Apply the existing exact Seattle parcel clearance before placement.
{
 const square=[[0,0],[10,0],[10,10],[0,10],[0,0]];
 const reserve=['pitch','playground','golf_course'];
 for(const kind of [...reserve,'park','recreation_ground','meadow']){
  const area={tags:{leisure:kind},points:square};
  const local={origin,areas:[area],roads:[]},before=JSON.stringify(local);
  const guard=villageFurnitureClearance(local),expected=reserve.includes(kind);
  assert.equal(guard(5,5,0),expected);
  assert.equal(guard(10.5,5,1),expected);
  assert(!guard(11.1,5,1));
  const elevated={...area,tags:{...area.tags,layer:'1'}};
  assert(!villageFurnitureClearance({...local,areas:[elevated]})(5,5,0));
  assert.equal(JSON.stringify(local),before);
 }
 const garden={id:99810,tags:{leisure:'garden'},points:[[0,0],[20,0],[20,20],[0,20],[0,0]]};
 const pitch={id:99811,tags:{leisure:'pitch'},points:square};
 const drape={contains:()=>true,height:()=>0};
 const clear=gardenCoverSites([garden],[],drape);
 const reserved=gardenCoverSites([garden],[],drape,()=>false,[],[pitch]);
 assert(clear.some(p=>p.x<10&&p.z<10));
 assert(reserved.length>0&&reserved.every(p=>p.x>10||p.z>10));
 const mapped=world.areas.filter(a=>[222719203,914781352,914781353,914781356,1187066312].includes(Number(a.id)));
 assert.equal(mapped.length,5);
 for(const area of mapped){
  const local={origin:world.origin,areas:[area],roads:[]},before=JSON.stringify(local);
  assert(reserve.includes(area.tags.leisure));
  const guard=villageFurnitureClearance(local);
  for(const p of area.points)assert(guard(...p,0));
  assert.equal(JSON.stringify(local),before);
 }
 console.log('Village mapped playing-surface clearance passed:',mapped.length,'nearby parcels');
}
