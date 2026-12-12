import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const {quadPetalCamera,replaceQuadLandscapeTrees,quadBranchStart,quadSpringCrownHues,quadTrunkBase,quadBuildingRings,quadLandcoverBlocker,quadRemainingTrees,quadGroveRoadSurfaces,quadRoadSegments,quadPetalLift,quadTerrainGrade,quadTreeSites,quadRootSegments,quadSiteSeed,quadPetalFrame,quadHangingTwigs,quadBlossomMaterial,createQuadDistrict,replaceQuadTrees,buildQuadLandcover}=await import('./index.js');
const hall=(name,x,z)=>({tags:{name},points:[[x-12,z-25],[x+12,z-25],[x+12,z+25],[x-12,z+25],[x-12,z-25]]});
const w={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[-28,-65],[28,-65],[28,65],[-28,65],[-28,-65]]}],buildings:[hall('Savery Hall',-38,30),hall('Raitt Hall',-38,-30),hall('Smith Hall',38,30),hall('Miller Hall',38,-30)],roads:[{tags:{highway:'footway'},points:[[0,-90],[0,90]]}],trees:[{point:[-20,10],tags:{species:'Prunus × yedoensis'}},{point:[20,-10],tags:{species:'Yoshino Cherry'}},{point:[0,12],tags:{species:'Yoshino cherry'}},{point:[-20,-10],tags:{}},{point:[19,20],tags:{species:'Prunus laurel'}},{point:[-20,10],tags:{species:'Cherry'}},{point:[85,10],tags:{species:'Cherry'}}],treeRows:[{points:[[-20,10],[-20,26]],tags:{genus:'Prunus'}}]};
assert.deepEqual(quadTreeSites(w),[[-20,10],[20,-10]]);

const extra=[
 {id:81,point:[-18,15],tags:{species:'Cherry'}},
 {id:82,point:[18,15],tags:{species:'Sweet cherry'}},
 {id:83,point:[-18,-15],tags:{genus:'Prunus',species:'Prunus avium'}},
 {id:84,point:[18,-15],tags:{'species:en':'Yoshino Cherry'}},
 {id:85,point:[18,25],tags:{'species:wikidata':'Q163078'}},
 {id:86,point:[-18,25],tags:{species:'Prunus x yedoensis'}}
];
assert.deepEqual(quadTreeSites({...w,trees:[...w.trees,...extra]}),[[-20,10],[20,-10],[18,-15],[18,25],[-18,25]]);

assert.deepEqual(quadTreeSites(w),quadTreeSites(w));
assert.deepEqual(quadTreeSites(w,{blocked:()=>true}),[]);
assert.deepEqual(quadTreeSites({...w,trees:[]}),[]);
assert.deepEqual(quadTreeSites({...w,areas:[]}),[]);
assert.deepEqual(quadTreeSites({...w,origin:[0,0]}),[]);
console.log('Mapped node placement fixture passed: no synthetic sites, no duplicate cells, road and species checks');
// Root flares must sit on the supplied terrain without spilling into paths.
const slope=(x,z)=>41+.2*x-.1*z;
const roots=quadRootSegments(10,20,slope,()=>false,.3);
assert.equal(roots.length,10);
for(const [a,b,r] of roots){
 assert([...a,...b,r].every(Number.isFinite));
 assert(Math.hypot(b[0]-10,b[2]-20)<=.671);
}
for(const [,b] of roots.filter((_,i)=>i%2)){
 const capRadius=.095*.54*1.145;
 assert(b[1]+capRadius<slope(b[0],b[2]));
 for(let j=0;j<16;j++){
  const theta=j*Math.PI/8;
  assert(b[1]+capRadius<slope(b[0]+Math.cos(theta)*capRadius,b[2]+Math.sin(theta)*capRadius));
 }
}
const flatRoots=quadRootSegments(0,0,()=>30,()=>false,0);
assert.equal(flatRoots.length,10);
assert(Math.abs(flatRoots[1][1][1]-(30-.095*.54*1.145-.008))<1e-9);
// A missing height on the tip cap footprint must not yield a floating root.
assert(quadRootSegments(0,0,(x,z)=>Math.abs(x-.67-.095*.54*1.145)<1e-8&&Math.abs(z)<1e-8?NaN:30,()=>false,0).length<10);
assert.equal(quadRootSegments(10,20,slope,()=>true,0).length,0);
assert.equal(quadRootSegments(10,20,()=>NaN,()=>false,0).length,0);
assert.equal(quadRootSegments(0,0,x=>x===0?0:NaN,()=>false,.1).length,0);
assert.equal(quadRootSegments(0,0,x=>x===0?0:4,()=>false,.1).length,0);
console.log('Root flares: finite bounds, DEM contact, clearance, invalid height and steep slopes checked');
// Surface normals must match the actual grade and reject missing/steep terrain.
const frame=quadPetalFrame(10,20,slope);
assert(Math.abs(frame.p[1]-slope(10,20)-.065)<1e-9);
assert(Math.abs(frame.normal[0]/frame.normal[1]+.2)<1e-9);
assert(Math.abs(frame.normal[2]/frame.normal[1]-.1)<1e-9);
assert.equal(quadPetalFrame(0,0,()=>0,()=>true),null);
assert.equal(quadPetalFrame(0,0,x=>x===0?0:NaN),null);
assert.equal(quadPetalFrame(0,0,x=>2*x),null);
assert.notEqual(quadSiteSeed(1,2),quadSiteSeed(2,1));
assert.equal(quadSiteSeed(1,2),quadSiteSeed(1,2));
console.log('Petal terrain alignment and stable site seed checks passed');
const tip=[2,5,3],flat=()=>0,grade=(x,z)=>.2*x+.3*z;
const twigs=quadHangingTwigs(tip,.6,grade);
assert.equal(twigs.length,2);
assert.deepEqual(twigs,quadHangingTwigs(tip,.6,grade));
for(const t of twigs){
 assert(Math.abs(Math.hypot(t.end[0]-tip[0],t.end[2]-tip[2])-.52)<1e-9);
 assert(t.end[1]<t.joint[1]&&t.joint[1]<tip[1]);
}
assert.equal(quadHangingTwigs(tip,.6,()=>4).length,0);
assert.equal(quadHangingTwigs(tip,.6,()=>NaN).length,0);
assert.equal(quadHangingTwigs(tip,.6,flat,()=>true).length,0);
assert.equal(quadHangingTwigs(tip,.6,flat,(x,z)=>z>3.1).length,1);

 // A narrow terrain/obstacle issue between otherwise clear endpoints must
 // remove only that branchlet, preserving the other mapped tree detail.
 for(let k=0;k<twigs.length;k++){
  const twig=twigs[k];
  for(const [a,b] of [[tip,twig.joint],[twig.joint,twig.end]]){
   const steps=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.10);
   const x=a[0]+(b[0]-a[0])/steps,z=a[2]+(b[2]-a[2])/steps;
   const hit=(u,v)=>Math.hypot(u-x,v-z)<.009;
   assert.deepEqual(quadHangingTwigs(tip,.6,flat,hit),[twigs[1-k]]);
   assert.deepEqual(quadHangingTwigs(tip,.6,(u,v)=>hit(u,v)?4:0),[twigs[1-k]]);
   assert.deepEqual(quadHangingTwigs(tip,.6,(u,v)=>hit(u,v)?NaN:0),[twigs[1-k]]);
  }
 }
console.log('Hanging branchlet determinism and ground/obstacle clearance checks passed');
const worldPath=new URL('../../data/world.json',import.meta.url);
if(existsSync(worldPath)){
 const real=JSON.parse(readFileSync(worldPath,'utf8')),sites=quadTreeSites(real);
 assert(sites.every(p=>real.trees.some(t=>t.point?.[0]===p[0]&&t.point?.[1]===p[1])));
 console.log('Actual mapped, species-tagged Quad sites:',sites.length);
 const demPath=new URL('../../data/terrain.json',import.meta.url);
 if(existsSync(demPath)&&real.trees?.length>=2352){
  assert.equal(sites.length,28);assert.equal(real.trees.length-sites.length,2324);
 }
}
let T;
try{T=await import('three')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;console.log('Three.js geometry test requires npm install three@0.160.1')}
if(T){
 const scene=new T.Scene(),heightAt=(x,z)=>40+x*.04+z*.08;
 const {world,group,landcoverBlocked}=replaceQuadTrees(T,scene,w,{heightAt,season:'spring'});
 assert(landcoverBlocked(-20,10,.8));assert(!landcoverBlocked(-20,-10,.8));
 assert.equal(group.userData.treeCount,2);assert.equal(group.children.length,3);
 assert.equal(scene.children[0],group);
 const bark=group.children.find(m=>m.name==='Yoshino trunks and branches');
 assert(bark.geometry.attributes.color.count===bark.geometry.attributes.position.count);
 assert.equal(bark.material.vertexColors,true);assert(bark.count>42);assert.equal(w.trees.length,7);assert.equal(world.treeRows,w.treeRows);
 assert(!world.trees.some(t=>t.point[0]===-20&&t.point[1]===10));
 assert(world.treeRows===w.treeRows);
 assert(world.trees.some(t=>t.point[0]===85&&t.point[1]===10));
 const box=new T.Box3().setFromObject(group);assert(!box.isEmpty());assert(box.min.y>37&&box.max.y>45);
 assert.equal(createQuadDistrict(T,w,{}).userData.treeCount,0);
 const winter=createQuadDistrict(T,w,{heightAt,season:'winter'});
 assert.equal(winter.children.length,1);
 assert.deepEqual(winter.children[0].instanceMatrix.array,bark.instanceMatrix.array);
 const autumn=createQuadDistrict(T,w,{heightAt,season:'autumn'});
 assert.deepEqual(autumn.children[0].instanceMatrix.array,bark.instanceMatrix.array);
 const crown=group.children.find(m=>m.name==='Yoshino seasonal crowns');
 assert(crown.geometry.attributes.position.count<1140);
 const normals=crown.geometry.attributes.normal;
 assert.equal(normals.count,crown.geometry.attributes.position.count);
 for(let i=0;i<normals.count;i++)assert(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<1e-6);
 assert.equal(crown.geometry.attributes.color.count,normals.count);
  const indexed=crown.geometry.index;
  assert.equal(indexed.count,1140);
  assert(new Set(indexed.array).size<indexed.count);
  assert.equal(new Set(indexed.array).size,normals.count);
  assert(indexed.array.every(i=>i<normals.count));
 assert.equal(crown.count,62);
 assert.equal(autumn.children.find(m=>m.name==='Yoshino seasonal crowns').count,42);
 const summer=createQuadDistrict(T,w,{heightAt,season:'summer'});
 assert.equal(summer.children.find(m=>m.name==='Yoshino seasonal crowns').count,62);
 assert.deepEqual(summer.children[0].instanceMatrix.array,bark.instanceMatrix.array);
 assert.equal(winter.getObjectByName('Yoshino seasonal crowns'),undefined);
 assert(bark.count>=122);
 const petals=group.children.find(m=>m.name==='Fallen cherry petals');
 assert.equal(petals.count,160);
 const matrix=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();
 petals.getMatrixAt(0,matrix);matrix.decompose(position,rotation,scale);
 const up=new T.Vector3(0,1,0).applyQuaternion(rotation);
 assert(Math.abs(up.x/up.y+.04)<1e-5&&Math.abs(up.z/up.y+.08)<1e-5);
 assert(Math.abs(position.y-heightAt(position.x,position.z)-.065)<1e-5);
 assert(scale.x<.041&&scale.z<.028);
 console.log('Three.js replacement, terrain and geometry checks passed');
}

if(T){
 const scene=new T.Scene(),heightAt=(x,z)=>50+x*.01+z*.02,ground={};
 const map={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},{id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}},{id:3,point:[-20,11],tags:{species:'fir'}}]};
 let calls=0,leafCalls=0;
 const generic=(t,s,data,h,b,g)=>{
  calls++;assert.equal(t,T);assert.equal(s,scene);assert.equal(h,heightAt);assert.equal(g,ground);
  assert.deepEqual(data.trees.map(t=>t.id),[3]);assert(b(-20,10,.8));assert(!b(-20,11,.8));
  assert.equal(data.treeRows,map.treeRows);
  return {trees:1,treeNodeInventory:1,treeRowInventory:0,areas:{park:1}};
 };
 const leafMaterial=(t,color)=>{leafCalls++;const m=new t.MeshStandardMaterial({color,vertexColors:true});m.userData.uwLeafDetail=true;return m};
 const stats=buildQuadLandcover(T,scene,map,{heightAt,ground,season:'summer',addLandcover:generic,leafMaterial});
 assert.deepEqual(stats,{trees:3,treeNodeInventory:3,treeRowInventory:map.treeRows.length,areas:{park:1},quadCherries:2});
 assert.equal(calls,1);assert.equal(leafCalls,1);assert.equal(map.trees.length,3);assert.equal(scene.children.length,1);
 assert.equal(scene.children[0].getObjectByName('Yoshino seasonal crowns').material.userData.uwLeafDetail,true);
 createQuadDistrict(T,map,{heightAt,season:'spring',leafMaterial});
 createQuadDistrict(T,map,{heightAt,season:'winter',leafMaterial});assert.equal(leafCalls,1);
 const fallback={trees:3};assert.equal(buildQuadLandcover(T,new T.Scene(),map,{heightAt,addLandcover:(t,s,d)=>{assert.equal(d,map);return fallback}}),fallback);
 console.log('Shared landcover composition, preserved inventory diagnostics, season-specific material and flat fallback passed');
}

if(T){
 const scene=new T.Scene(),heightAt=(x,z)=>50+x*.01+z*.02;
 const group=createQuadDistrict(T,w,{heightAt,crownLod:true});scene.add(group);
 const lod=group.getObjectByName('Yoshino crown LOD'),near=lod.levels[0].object,far=lod.levels[1].object;
 assert.equal(near.count,far.count);assert.equal(near.instanceMatrix,far.instanceMatrix);assert.equal(near.instanceColor,far.instanceColor);assert.equal(near.material,far.material);
 assert.equal(near.geometry.index.count,1140);assert.equal(far.geometry.index.count,420);
 assert(near.geometry.attributes.position.count<1140&&far.geometry.attributes.position.count<420);
 assert(near.visible&&!far.visible);scene.updateMatrixWorld(true);
 assert(near.getWorldPosition(new T.Vector3()).length()<1e-8);assert(far.getWorldPosition(new T.Vector3()).length()<1e-8);
 const camera=new T.PerspectiveCamera();camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);assert(near.visible&&!far.visible);
 camera.position.x+=lod.levels[1].distance+10;camera.updateMatrixWorld(true);lod.update(camera);assert(!near.visible&&far.visible);
 camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);assert(near.visible&&!far.visible);
 const fixed=createQuadDistrict(T,w,{heightAt,crownLod:false});assert.deepEqual(fixed.getObjectByName(near.name).instanceMatrix.array,near.instanceMatrix.array);
 assert(!createQuadDistrict(T,w,{heightAt,crownLod:true,season:'winter'}).getObjectByName('Yoshino crown LOD'));
 console.log('Shared-buffer crown LOD switches by camera distance with unchanged instance transforms');
}

if(T){
 const scene=new T.Scene(),heightAt=(x,z)=>50+x*.01+z*.02;
 const group=createQuadDistrict(T,w,{heightAt,crownLod:true});scene.add(group);scene.updateMatrixWorld(true);
 const lod=group.getObjectByName('Yoshino wood LOD'),near=lod.levels[0].object,far=lod.levels[1].object;
 assert.equal(near.geometry.index.count/3,120);assert.equal(far.geometry.index.count/3,24);
 assert.equal(near.count,far.count);assert.equal(near.instanceMatrix,far.instanceMatrix);assert.equal(near.instanceColor,far.instanceColor);assert.equal(near.material,far.material);
 assert(near.getWorldPosition(new T.Vector3()).length()<1e-8);assert(far.getWorldPosition(new T.Vector3()).length()<1e-8);
 const camera=new T.PerspectiveCamera();camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);assert(near.visible&&!far.visible);
 camera.position.x+=lod.levels[1].distance+20;camera.updateMatrixWorld(true);lod.update(camera);assert(!near.visible&&far.visible);
 camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);assert(near.visible&&!far.visible);
 const fixed=createQuadDistrict(T,w,{heightAt,crownLod:false});assert(!fixed.getObjectByName(lod.name));assert.deepEqual(fixed.getObjectByName(near.name).instanceMatrix.array,near.instanceMatrix.array);
 const winter=createQuadDistrict(T,w,{heightAt,crownLod:true,season:'winter'});assert.equal(winter.children.length,1);assert.deepEqual(winter.getObjectByName(near.name).instanceMatrix.array,near.instanceMatrix.array);
 console.log('Woody LOD: shared transforms, 80% fewer distant triangles, winter and camera switching passed');
}

if(T){
 const scene=new T.Scene(),heightAt=(x,z)=>50+x*.01+z*.02;
 const group=createQuadDistrict(T,w,{heightAt,crownLod:true});scene.add(group);scene.updateMatrixWorld(true);
 const lod=group.getObjectByName('Yoshino petal LOD'),near=lod.levels[0].object,far=lod.levels[1].object;
 const fixed=createQuadDistrict(T,w,{heightAt,crownLod:false});
 const original=fixed.getObjectByName('Fallen cherry petals');
 assert.equal(near.count,160);assert.deepEqual(near.instanceMatrix.array,original.instanceMatrix.array);
 assert.deepEqual(near.instanceColor.array,original.instanceColor.array);
 assert(near.getWorldPosition(new T.Vector3()).length()<1e-8);
 assert(far.isGroup&&far.children.length===0);assert(near.visible&&!far.visible);
 const camera=new T.PerspectiveCamera();camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);assert(near.visible&&!far.visible);
 camera.position.x+=lod.levels[1].distance+10;camera.updateMatrixWorld(true);lod.update(camera);assert(!near.visible&&far.visible);
 camera.position.copy(lod.position);camera.position.x+=lod.levels[1].distance*.95;camera.updateMatrixWorld(true);lod.update(camera);assert(!near.visible&&far.visible);
 camera.position.copy(lod.position);camera.updateMatrixWorld(true);lod.update(camera);assert(near.visible&&!far.visible);
 for(const season of ['winter','summer','autumn'])assert(!createQuadDistrict(T,w,{heightAt,crownLod:true,season}).getObjectByName(lod.name));
 console.log('Petal LOD: unchanged ground placement, empty distant level, hysteresis and seasonal opt-out passed');
}

if(T){
 const scene=new T.Scene(),heightAt=(x,z)=>50+x*.01+z*.02;
 const map={...w,trees:[
  {id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
  {id:2,point:[-19,10],tags:{species:'Sweet cherry'}},
  {id:3,point:[-21,10],tags:{species:'Cherry'}},null
 ]};
 const {group,world,landcoverBlocked}=replaceQuadTrees(T,scene,map,{heightAt,blocked:(x,z)=>x===-21&&z===10});
 assert.equal(group.userData.treeCount,1);
 assert.deepEqual(world.trees,map.trees.slice(1));
 assert.equal(landcoverBlocked(-19,10,.8),false);
 assert.equal(landcoverBlocked(-21,10,.8),true);
 assert.equal(landcoverBlocked(-20,11,.8),true);
 assert.equal(landcoverBlocked(-20,10,.8),true);
 assert.equal(landcoverBlocked(30,30,.8),false);
}

if(T){
 // Exercise the same canvas passed to the shared KAIST material factory.
 // A stub 2D context verifies deterministic drawing without requiring WebGL.
 const ops=[],pen={fillRect(...v){ops.push(['rect',...v])},beginPath(){},fill(){}};
 for(const name of ['moveTo','bezierCurveTo','quadraticCurveTo','ellipse'])pen[name]=(...v)=>{
  assert(v.every(Number.isFinite));ops.push([name,...v]);
 };
 const canvas={getContext:()=>pen};
 let calls=0;
 const factory=(t,c,source)=>{
  calls++;assert.equal(t,T);assert.equal(c,0xffffff);assert.equal(source,canvas);
  source.width=source.height=256;
  return new t.MeshStandardMaterial({color:c,vertexColors:true});
 };
 const material=quadBlossomMaterial(T,factory,canvas);
 assert(material.userData.uwBlossomDetail);assert.equal(calls,1);
 const first=JSON.stringify(ops);assert.equal(ops.filter(v=>v[0]==='ellipse').length,1288);
 assert.equal(ops.filter(v=>v[0]==='moveTo').length,6440);
 assert.equal(ops.filter(v=>v[0]==='bezierCurveTo').length,12880);
 assert.equal(ops.filter(v=>v[0]==='quadraticCurveTo').length,12880);
 ops.length=0;quadBlossomMaterial(T,factory,canvas);assert.equal(JSON.stringify(ops),first);
 assert(!quadBlossomMaterial(T,factory,null).userData.uwBlossomDetail);assert.equal(calls,2);
 const saved=globalThis.document;
 try{
  globalThis.document={createElement:()=>canvas};
  const heightAt=(x,z)=>50+x*.01+z*.02;
  const g=createQuadDistrict(T,w,{heightAt,crownLod:true,leafMaterial:factory});
  const near=g.getObjectByName('Yoshino seasonal crowns'),far=g.getObjectByName('Yoshino seasonal crowns distant');
  assert(near.material.userData.uwBlossomDetail);assert.equal(near.material,far.material);
  const plain=createQuadDistrict(T,w,{heightAt,crownLod:true});
  assert.deepEqual(near.instanceMatrix.array,plain.getObjectByName(near.name).instanceMatrix.array);
  assert.deepEqual(near.instanceColor.array,plain.getObjectByName(near.name).instanceColor.array);
  assert.equal(g.children.length,3);assert.equal(calls,3);
 }finally{if(saved===undefined)delete globalThis.document;else globalThis.document=saved;}
 console.log('Spring blossom canvas detail: deterministic, shared LOD material, fallback and unchanged geometry passed');
}


 // Match rendered street width, one-sided sidewalks, tagged widths and bridge/tunnel exclusions.
 const quadRoadFixture={"roads":[{"tags":{"highway":"residential","sidewalk":"left"},"points":[[0,0],[0,20]]},{"tags":{"highway":"footway","bridge":"viaduct"},"points":[[0,0],[20,0]]},{"tags":{"highway":"steps"},"points":[[5,0],[5,20]]},{"tags":{"highway":"construction"},"points":[[0,0],[20,0]]},{"tags":{"highway":"service","width":"8"},"points":[[9,0],[9,20]]},{"tags":{"highway":"path","width":"-2"},"points":[[12,0],[12,20]]},{"tags":{"highway":"footway","tunnel":"yes"},"points":[[15,0],[15,20]]}]};
 assert.deepEqual(quadRoadSegments(quadRoadFixture,[0,0],100),[[[0,0],[0,20],3],[[3.85,0],[3.85,20],0.85],[[5,0],[5,20],0.9],[[9,0],[9,20],4],[[12,0],[12,20],0.7]]);
 const quadSidewalkFixture={"origin":[-122.308,47.655],"areas":[{"id":253552729,"tags":{"leisure":"park"},"points":[[-30,-30],[30,-30],[30,30],[-30,30],[-30,-30]]}],"roads":[{"tags":{"highway":"residential","sidewalk":"left"},"points":[[0,0],[0,20]]}],"trees":[{"id":1,"point":[-4,10],"tags":{"species":"Yoshino Cherry"}},{"id":2,"point":[4,10],"tags":{"species":"Yoshino Cherry"}}]};
 assert.deepEqual(quadTreeSites(quadSidewalkFixture),[[-4,10]]);
 console.log('Quad road and sidewalk footprint clearance passed');

// Match the existing DEM-draped turf, path, sidewalk and curb surface heights.
const surfaceFixture={roads:[{tags:{highway:'residential',sidewalk:'left'},points:[[0,0],[0,20]]},{tags:{highway:'footway'},points:[[10,0],[10,20]]},{tags:{highway:'footway',bridge:'yes'},points:[[20,0],[20,20]]}]};
const surfaceStrips=quadRoadSegments(surfaceFixture,[0,0],100,true);
for(const [x,z,lift] of [[0,10,.055],[3.075,10,.11],[4,10,.085],[-4,10,.045],[10,10,.065],[10,21,.045],[20,10,.045]]){
 assert.equal(quadPetalLift(x,z,surfaceStrips),lift);
 const p=quadPetalFrame(x,z,slope,()=>false,lift);
 assert(Math.abs(p.p[1]-slope(x,z)-lift-.02)<1e-9);
 assert(Math.abs(p.normal[0]/p.normal[1]+.2)<1e-9);
}
console.log('Fallen petals clear mapped surface overlays without extending past strip ends');

// A non-coplanar 4m DEM cell: even close to its diagonal, use the exact
// rendered triangle normal rather than averaging the adjacent triangle.
const seamGround={parameters:{widthSegments:1,heightSegments:1},attributes:{position:{count:4,getX:i=>[0,4,0,4][i],getZ:i=>[0,0,4,4][i],getY:i=>[50,51,52,54.5][i]}}};
const seamGrade=quadTerrainGrade(seamGround),seamHeight=(x,z)=>x+z<=4?50+x/4+z/2:54.5-(4-x)*.625-(4-z)*.875;
for(const [x,z,dx,dz] of [[1,1,.25,.5],[3,3,.625,.875],[2,2,.25,.5],[1.99,2,.25,.5],[2.01,2,.625,.875]]){
 const p=quadPetalFrame(x,z,seamHeight,()=>false,.065,seamGrade);
 assert(Math.abs(p.normal[0]/p.normal[1]+dx)<1e-10);
 assert(Math.abs(p.normal[2]/p.normal[1]+dz)<1e-10);
 assert(Math.abs(p.p[1]-seamHeight(x,z)-.085)<1e-10);
}
assert.equal(seamGrade(-1,0),null);
assert.equal(quadTerrainGrade({}),null);
assert.equal(quadTerrainGrade({geometry:seamGround})(3,3)[0],.625);
assert.equal(quadPetalFrame(3,3,seamHeight,()=>true,.065,seamGrade),null);
assert.equal(quadPetalFrame(1,1,seamHeight,()=>false,.065,()=>[2,0]),null);
console.log('Exact DEM triangle normal, diagonal seam and legacy fallback checks passed');

// A close non-Yoshino mapped neighbour must not be removed by the cherry adapter.
{
 const picked={id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}};
 const duplicate={id:2,point:[-19.98,10],tags:{species:'Prunus x yedoensis'}};
 const same={id:3,point:[-20,10],tags:{}};
 const near={id:4,point:[-20.02,10],tags:{species:'Sweet cherry'}};
 const other={id:5,point:[-20.1,10],tags:{species:'Yoshino Cherry'}};
 const records=[picked,duplicate,same,near,other,null];
 assert.deepEqual(quadRemainingTrees(records,[picked.point]),[near,other,null]);
 assert.deepEqual(quadRemainingTrees(records,[]),records);
 assert.deepEqual(quadRemainingTrees(undefined,[picked.point]),[]);
 assert.equal(records.length,6);
 if(T){
  const map={...w,trees:[picked,duplicate,same,near]};
  const result=replaceQuadTrees(T,new T.Scene(),map,{heightAt:()=>50});
  assert.equal(result.group.userData.treeCount,1);
  assert.deepEqual(result.world.trees,[near]);
  assert(!result.landcoverBlocked(...near.point,.8));
  assert(result.landcoverBlocked(...picked.point,.8));
  assert(result.landcoverBlocked(-20,11,.8));
 }
 console.log('Close mapped non-Yoshino neighbours preserved; duplicate and proxy suppression retained');
}


 // Exact terrain gradients do not require height reads across the DEM boundary.
 {
  let reads=0;
  const height=(x,z)=>{reads++;return x<0||z<0||x>4||z>4?NaN:seamHeight(x,z)};
  for(const [x,z,dx,dz] of [[0,0,.25,.5],[4,4,.625,.875],[1,1,.25,.5],[3,3,.625,.875],[2,2,.25,.5],[1.99,2,.25,.5],[2.01,2,.625,.875]]){
   reads=0;
   const p=quadPetalFrame(x,z,height,()=>false,.065,seamGrade);
   assert(p);assert.equal(reads,1);
   assert(Math.abs(p.normal[0]/p.normal[1]+dx)<1e-10);
   assert(Math.abs(p.normal[2]/p.normal[1]+dz)<1e-10);
  }
  reads=0;assert(quadPetalFrame(1,1,height));assert.equal(reads,5);
  assert.equal(quadPetalFrame(0,0,height),null);
  for(const invalid of [[NaN,0],[0,Infinity],[0],[2,0]])assert.equal(quadPetalFrame(1,1,height,()=>false,.045,()=>invalid),null);
 }
 console.log('Exact DEM grade: single height query, valid edge samples, rejected invalid normals');


// The grove-wide strip pass is reused for all trees; the finite local strips
// cover the maximum 4.7 m petal radius, including wide roads and curb corners.
{
 const roadWorld={roads:[
  {tags:{highway:'residential',sidewalk:'left'},points:[[-35,0],[35,0]]},
  {tags:{highway:'footway'},points:[[-7,-20],[-7,20]]},
  {tags:{highway:'service',width:'18'},points:[[15,-25],[15,25]]},
  {tags:{highway:'footway',bridge:'yes'},points:[[-50,-2],[50,-2]]}
 ]};
 const sites=[[-12,3],[5,-4],[17,12]];
 let scans=0;
 const local=quadGroveRoadSurfaces({get roads(){scans++;return roadWorld.roads;}},sites);
 assert.equal(scans,1);
 assert.deepEqual(quadGroveRoadSurfaces(roadWorld,[]),[]);
 for(const [i,[x,z]] of sites.entries()){
  const legacy=quadRoadSegments(roadWorld,[x,z],16,true);
  for(let j=0;j<360;j+=5)for(const r of [0,.67,2,4.7]){
   const a=j*Math.PI/180,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
   assert.equal(quadPetalLift(px,pz,local[i]),quadPetalLift(px,pz,legacy));
  }
 }
 console.log('Grove-wide mapped road pass: one scan, unchanged petal contact heights');
}

if(T){
 // Irregular bark has a UV seam: both side vertices must have the same unit
 // normal at every ring, without smoothing the separate top and bottom caps.
 const g=createQuadDistrict(T,w,{heightAt:slope,crownLod:true});
 const lod=g.getObjectByName('Yoshino wood LOD');
 for(const [mesh,radial,vertical] of [[lod.levels[0].object,12,4],[lod.levels[1].object,6,1]]){
  const geo=mesh.geometry,p=geo.attributes.position,n=geo.attributes.normal;
  for(let row=0;row<=vertical;row++){
   const a=row*(radial+1),b=a+radial;
   assert(Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))<1e-6);
   assert.deepEqual([n.getX(a),n.getY(a),n.getZ(a)],[n.getX(b),n.getY(b),n.getZ(b)]);
   assert(Math.abs(Math.hypot(n.getX(a),n.getY(a),n.getZ(a))-1)<1e-6);
  }
  for(let i=(radial+1)*(vertical+1);i<n.count;i++)assert(Math.abs(n.getY(i))>.99999);
 }
 console.log('Bark UV seam normals: continuous near/far sides and sharp cylinder caps');
}


// Exact parity with the previous full-grove scan, including cell boundaries.
{
 const sites=[[0,0],[-8,-8],[4.25,-4.25]];
 const trees=[{point:[-4,0]},{point:[.02,0]}];
 const blocked=(x,z,r)=>r===99;
 const keys=new Set(trees.map(t=>t.point.join(',')));
 const legacy=(x,z,r)=>blocked(x,z,r)||(!keys.has([x,z].join(','))&&sites.some(p=>Math.hypot(p[0]-x,p[1]-z)<4));
 const indexed=quadLandcoverBlocker(trees,sites,blocked);
 for(let x=-13;x<=10;x+=.25)for(let z=-13;z<=5;z+=.25)assert.equal(indexed(x,z,.8),legacy(x,z,.8));
 for(const [x,z,r] of [[4,0,.8],[3.999,0,.8],[-4,0,.8],[.02,0,.8],[-4,0,99],[NaN,0,.8],[Infinity,0,.8]])assert.equal(indexed(x,z,r),legacy(x,z,r));
 assert.equal(quadLandcoverBlocker([],[])(0,0,.8),false);
 console.log('Quad proxy suppression: indexed four-metre radius matches original predicate');
}


// Procedural bark detail is deterministic, repeatable and shared between LODs.
if(T){
 const group=createQuadDistrict(T,w,{heightAt:slope,crownLod:true});
 const lod=group.getObjectByName('Yoshino wood LOD');
 const near=lod.levels[0].object,far=lod.levels[1].object;
 const map=near.material.map,again=createQuadDistrict(T,w,{heightAt:slope}).getObjectByName(near.name).material.map;
 assert.equal(near.material,far.material);
 assert.equal(near.material.userData.uwYoshinoBark,true);
 assert.equal(near.material.vertexColors,true);
 assert(map.isDataTexture&&map.generateMipmaps);
 assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
 assert.equal(map.minFilter,T.LinearMipmapLinearFilter);
 assert.equal(map.image.width,128);assert.equal(map.image.height,128);
 assert.deepEqual(map.image.data,again.image.data);
 assert.equal(near.geometry.attributes.uv.count,near.geometry.attributes.position.count);
 let dark=0;
 for(let i=0;i<map.image.data.length;i+=4){
  const [r,g,b,a]=map.image.data.subarray(i,i+4);
  assert(r===g&&r===b&&a===255);if(r<190)dark++;
 }
 assert(dark>0&&dark<128*128);
 // Exercise the actual Three r160 standard shader source; GPU compilation
 // still belongs to the browser smoke test.
 const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 near.material.onBeforeCompile(shader);
 assert(T.ShaderChunk.uv_vertex.includes('vMapUv ='));
 assert(shader.vertexShader.includes('#include <uv_vertex>\n#if defined( USE_INSTANCING ) && ( defined( USE_MAP ) || defined( USE_BUMPMAP ) )'));
 assert(shader.vertexShader.includes('length(instanceMatrix[0].xyz)'));
 assert(shader.vertexShader.includes('length(instanceMatrix[1].xyz)'));
 assert(shader.vertexShader.includes('vMapUv*=barkRepeat;'));
 assert(T.ShaderChunk.uv_vertex.includes('vBumpMapUv ='));
 assert(shader.vertexShader.includes('vBumpMapUv*=barkRepeat;'));
 assert.equal(near.material.bumpMap,map);
 assert.equal(near.material.bumpScale,.008);
 assert.equal(far.material.bumpMap,map);
 assert.equal(shader.fragmentShader,T.ShaderLib.standard.fragmentShader);
 assert.equal(near.instanceMatrix,far.instanceMatrix);
 const matrix=new T.Matrix4(),axis=new T.Vector3();
 let trunkRepeats=0,twigRepeats=0;
 for(let i=0;i<near.count;i++){
  near.getMatrixAt(i,matrix);
  const radius=axis.setFromMatrixColumn(matrix,0).length(),length=axis.setFromMatrixColumn(matrix,1).length();
  const u=Math.max(1,Math.floor(6.2831853*.77*radius/.55+.5)),v=Math.max(1,length/.55);
  assert(Number.isInteger(u)&&u>=1&&Number.isFinite(v)&&v>=1);
  if(radius>.34){assert(u>=3&&v>=3);trunkRepeats++;}
  if(radius<.025){assert.equal(u,1);twigRepeats++;}
 }
 assert.equal(trunkRepeats,2);assert(twigRepeats>0);
 console.log('Yoshino bark: repeatable grayscale lenticels, preserved UVs and shared LOD material');
}


 // The KAIST-derived ripple surface must have normals perpendicular to its
 // actual numerical tangent, not just the undeformed ellipsoid.
 if(T){
  const grove=createQuadDistrict(T,w,{heightAt:slope,crownLod:true});
  const lobes=[[0,0.02,0,0.62,0.68,0.62],[-0.52,0.06,0.04,0.52,0.55,0.49],[0.47,-0.14,0.17,0.51,0.51,0.49],[0.08,0.31,-0.43,0.5,0.52,0.49],[-0.16,-0.24,0.51,0.47,0.47,0.47],[0.43,0.23,-0.31,0.46,0.48,0.43],[-0.36,0.26,-0.31,0.44,0.46,0.45]];
  for(const distant of [false,true]){
   const geo=grove.getObjectByName('Yoshino seasonal crowns'+(distant?' distant':'')).geometry.toNonIndexed();
   const p=geo.attributes.position,n=geo.attributes.normal;
   let at=0;
   for(const [i,[cx,cy,cz,rx,ry,rz]] of lobes.entries()){
    const count=!distant&&i<4?240:60;
    const surface=v=>{
     const r=1+.085*Math.sin(v.x*12+v.y*7+cx*21)*Math.cos(v.z*8-v.y*6+cz*13);
     return new T.Vector3(v.x*r*rx+cx,v.y*r*ry+cy,v.z*r*rz+cz);
    };
    for(let k=0;k<count;k++,at++){
     const v=new T.Vector3((p.getX(at)-cx)/rx,(p.getY(at)-cy)/ry,(p.getZ(at)-cz)/rz).normalize();
     const tangent=new T.Vector3(Math.abs(v.y)<.9?0:1,Math.abs(v.y)<.9?1:0,0).cross(v).normalize();
     const bitangent=v.clone().cross(tangent).normalize(),eps=1e-5;
     const derivative=d=>surface(v.clone().addScaledVector(d,eps).normalize()).sub(surface(v.clone().addScaledVector(d,-eps).normalize()));
     const expected=derivative(tangent).cross(derivative(bitangent)).normalize();
     const actual=new T.Vector3().fromBufferAttribute(n,at);
     assert(Math.abs(actual.length()-1)<1e-6);
     assert(actual.dot(expected)>.999999);
    }
   }
   assert.equal(at,p.count);
  }
  console.log('Quad crown ripple normals agree with numerical tangents at both LODs');
 }


// The curled petal uses the same projected silhouette, index buffer and
// instance transforms as the established flat petal; no new triangles.
if(T){
 const {quadPetalGeometry}=await import('./index.js');
 const shape=new T.Shape();
 shape.moveTo(0,-.5);shape.bezierCurveTo(-.52,-.35,-.62,.22,-.32,.46);
 shape.quadraticCurveTo(-.12,.60,0,.36);shape.quadraticCurveTo(.12,.60,.32,.46);
 shape.bezierCurveTo(.62,.22,.52,-.35,0,-.5);
 const flat=new T.ShapeGeometry(shape,4).rotateX(-Math.PI/2),curved=quadPetalGeometry(T);
 assert.deepEqual(curved.index.array,flat.index.array);
 const p=curved.attributes.position,n=curved.attributes.normal,c=curved.attributes.color;
 let curl=0,lo=1,hi=0;
 for(let i=0;i<p.count;i++){
  assert.equal(p.getX(i),flat.attributes.position.getX(i));
  assert.equal(p.getZ(i),flat.attributes.position.getZ(i));
  assert(p.getY(i)>=0&&p.getY(i)<=.0045);curl=Math.max(curl,p.getY(i));
  assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-6&&n.getY(i)>0);
  assert(c.getX(i)===c.getY(i)&&c.getX(i)===c.getZ(i));
  assert(c.getX(i)>=.83999&&c.getX(i)<=1);
  lo=Math.min(lo,c.getX(i));hi=Math.max(hi,c.getX(i));
 }
 assert(curl>0&&hi>lo);
 const grove=createQuadDistrict(T,w,{heightAt:slope,season:'spring',crownLod:true});
 const petals=grove.getObjectByName('Fallen cherry petals');
 assert.equal(petals.material.vertexColors,true);assert.equal(petals.count,160);
 assert.deepEqual(petals.geometry.attributes.position.array,p.array);
 const matrix=new T.Matrix4(),v=new T.Vector3();
 for(let i=0;i<petals.count;i++){
  petals.getMatrixAt(i,matrix);
  for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(matrix);
   assert(v.y>slope(v.x,v.z));
  }
 }
 console.log('Curled petal geometry: unchanged silhouette, upward curl, vertex tint and terrain clearance');
}

 // KAIST-style shadow settings must be carried through both LODs and the
 // existing one-call landcover adapter, without changing geometry or placement.
 if(T){
  const heightAt=(x,z)=>40+.04*x+.08*z;
  for(const season of ['spring','summer','autumn','winter'])for(const crownLod of [true,false]){
   const on=createQuadDistrict(T,w,{heightAt,season,crownLod});
   const off=createQuadDistrict(T,w,{heightAt,season,crownLod,shadows:false});
   on.traverse(mesh=>{
    if(!mesh.isInstancedMesh)return;
    const other=off.getObjectByName(mesh.name);
    assert.equal(mesh.receiveShadow,true);
    assert.equal(mesh.castShadow,!mesh.name.startsWith('Fallen'));
    assert.equal(other.receiveShadow,false);
    assert.equal(other.castShadow,false);
    assert.deepEqual(mesh.instanceMatrix.array,other.instanceMatrix.array);
    assert.deepEqual(mesh.instanceColor.array,other.instanceColor.array);
    assert.deepEqual(mesh.geometry.attributes.position.array,other.geometry.attributes.position.array);
   });
   const scene=new T.Scene();
   const stats=buildQuadLandcover(T,scene,w,{heightAt,season,crownLod,shadows:false,ground:{},addLandcover:()=>({trees:1})});
   assert.equal(stats.quadCherries,2);
   scene.traverse(mesh=>{if(mesh.isInstancedMesh){assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);}});
  }
  console.log('Quad shadow policy: matched LOD flags, receive-only petals, low-quality opt-out, unchanged geometry');
 }

 // Broad-phase footprint rejection must not miss a nearby outside edge or
 // a large polygon intersecting/enclosing the park with no vertex inside it.
 {
  const square=(x,z,r)=>[[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r],[x-r,z-r]];
  const buildings=[{points:square(0,0,2)},{points:square(11.3,0,.6)},{points:square(12,0,.5)},
   {points:square(0,0,30)},{points:[[-50,-.1],[50,-.1],[50,.1],[-50,.1]]},null,{points:[[0,0],[0,1],[NaN,1]]}];
  assert.deepEqual(quadBuildingRings({buildings},[-10,-10,10,10]),[buildings[0].points,buildings[1].points,buildings[3].points,buildings[4].points]);
  const park={...w,areas:[{id:253552729,tags:{leisure:'park'},points:square(0,0,10)}],
   roads:[],trees:[{point:[9.9,0],tags:{species:'Yoshino Cherry'}}]};
  assert.deepEqual(quadTreeSites({...park,buildings:[{points:square(11.3,0,.7)}]}),[]);
  assert.deepEqual(quadTreeSites({...park,buildings:[{points:square(12,0,.5)}]}),[[9.9,0]]);
  assert.deepEqual(quadTreeSites({...park,buildings:[{points:square(0,0,30)}]}),[]);
  console.log('Quad building broad phase: clearance margin, enclosing and crossing polygons');
 }

 // Grounded trunk bases: keep the mapped centre and existing fork height,
 // extending only below the downhill edge of the original bark footprint.
 {
  const h=(x,z)=>30+.3*x-.4*z,r=.4;
  assert.equal(quadTrunkBase(0,0,()=>30,r),29.93);
  assert.equal(quadTrunkBase(0,0,()=>30,r,30,[0,32.1,0]),29.93);
  assert.equal(quadTrunkBase(0,0,()=>30,r,30,[NaN,32.1,0]),29.93);
  const tilted=quadTrunkBase(0,0,()=>30,r,30,[.35,32.1,-.35]);
  assert(tilted<29.93&&tilted>29.82);
  const base=quadTrunkBase(0,0,h,r);
  assert(base<29.93);
  assert(base>=30-.5*r*1.145-.07-1e-9);
  assert(Number.isNaN(quadTrunkBase(0,0,()=>NaN,r)));
  assert.equal(quadTrunkBase(0,0,()=>NaN,r,30),29.93);
  if(T){
   const g=createQuadDistrict(T,w,{heightAt:h,season:'winter',crownLod:true});
   const wood=g.getObjectByName('Yoshino trunks and branches'),m=new T.Matrix4();
   wood.getMatrixAt(0,m);
   const bottom=new T.Vector3(0,-.5,0).applyMatrix4(m);
   const top=new T.Vector3(0,.5,0).applyMatrix4(m);
   const radius=new T.Vector3().setFromMatrixColumn(m,0).length();
   const [x,z]=g.userData.sites[0];
   assert(Math.hypot(bottom.x-x,bottom.z-z)<1e-5);
   assert(Math.abs(bottom.y-quadTrunkBase(x,z,h,radius,h(x,z),top.toArray()))<1e-5);
   assert(Math.abs(top.y-h(x,z)-2.1)<1e-5);
   const cap=new T.Vector3();
   for(const mesh of [wood,g.getObjectByName(wood.name+' distant')]){
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
     if(Math.abs(p.getY(i)+.5)>1e-6)continue;
     cap.fromBufferAttribute(p,i).applyMatrix4(m);
     assert(cap.y<=h(cap.x,cap.z)+1e-5);
    }
   }
   assert.deepEqual(g.getObjectByName(wood.name+' distant').instanceMatrix.array,wood.instanceMatrix.array);
  }
  console.log('Quad trunk base: downhill DEM contact, mapped centre, unchanged fork and shared LOD transform');
 }


// Coordinate-seeded blossom tone is consistent across an entire tree and
// independent of the inventory order. The existing palette stays untouched.
if(T){
 const hues=[0xffe2e9,0xf5c2d0,0xfff0f0,0xe9b2c7],p=quadSpringCrownHues(T,hues,-20,10),
 q=quadSpringCrownHues(T,hues,20,-10);
 assert.notDeepEqual(p.map(c=>c.toArray()),q.map(c=>c.toArray()));
 assert.deepEqual(p.map(c=>c.toArray()),quadSpringCrownHues(T,hues,-20,10).map(c=>c.toArray()));
 assert.deepEqual(hues,[0xffe2e9,0xf5c2d0,0xfff0f0,0xe9b2c7]);
 const a=createQuadDistrict(T,w,{heightAt:slope,season:'spring',crownLod:true}),
 b=createQuadDistrict(T,{...w,trees:[...w.trees].reverse()},{heightAt:slope,season:'spring',crownLod:true});
 const ac=a.getObjectByName('Yoshino seasonal crowns'),bc=b.getObjectByName(ac.name);
 assert.equal(ac.count,bc.count);
 const colorsByCenter=(mesh)=>{
  const result=new Map(),m=new T.Matrix4(),c=new T.Color();
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);mesh.getColorAt(i,c);
   result.set(m.elements.slice(12,15).join(','),c.toArray());
  }
  return result;
 };
 const left=colorsByCenter(ac),right=colorsByCenter(bc);
 assert.equal(left.size,right.size);
 for(const [key,value] of left)assert.deepEqual(value,right.get(key));
 assert.equal(ac.instanceColor,a.getObjectByName(ac.name+' distant').instanceColor);
 console.log('Quad site-seeded blossom tint: deterministic across inventory order and shared LODs');
}


// Root tips taper into the existing terrain at both detail levels.
if(T){
 const h=(x,z)=>30+.3*x-.4*z;
 const grove=createQuadDistrict(T,w,{heightAt:h,season:'winter',crownLod:true});
 const wood=grove.getObjectByName('Yoshino trunks and branches'),m=new T.Matrix4(),v=new T.Vector3();
 for(const mesh of [wood,grove.getObjectByName(wood.name+' distant')]){
  const p=mesh.geometry.attributes.position;
  let count=0;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);
   if(Math.abs(new T.Vector3().setFromMatrixColumn(m,0).length()-.095)>1e-7)continue;
   count++;
   for(let j=0;j<p.count;j++){
    if(Math.abs(p.getY(j)-.5)>1e-6)continue;
    v.fromBufferAttribute(p,j).applyMatrix4(m);
    assert(v.y<=h(v.x,v.z)+1e-5);
   }
  }
  assert(count>0);
 }
 console.log('Quad tapered root caps are buried on a sloped DEM at both LODs');
}


// The same bark batch must distinguish tiny twigs from mature moss-bearing
// wood, without new geometry, textures or instance buffers. This checks the
// actual r160 shader hook source, not GPU compilation.
if(T){
 const g=createQuadDistrict(T,w,{heightAt:slope,crownLod:true});
 const wood=g.getObjectByName('Yoshino trunks and branches');
 const far=g.getObjectByName(wood.name+' distant');
 assert.equal(wood.material,far.material);
 assert.equal(wood.instanceMatrix,far.instanceMatrix);
 for(const mesh of [wood,far]){
  const c=mesh.geometry.attributes.color;
  for(let i=0;i<c.count;i++)assert(c.getX(i)===c.getY(i)&&c.getY(i)===c.getZ(i));
 }
 const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 wood.material.onBeforeCompile(shader);
 assert(T.ShaderChunk.color_vertex.includes('vColor.xyz *= instanceColor.xyz'));
 for(const s of ['#include <color_vertex>','smoothstep(0.035,0.16,mossRadius)','mossRadialLength>0.00001','mossUpper','vColor.xyz*=mix','vMapUv*=barkRepeat;','vBumpMapUv*=barkRepeat;'])assert(shader.vertexShader.includes(s));
 assert.equal(shader.fragmentShader,T.ShaderLib.standard.fragmentShader);
 const matrix=new T.Matrix4(),axis=new T.Vector3();
 let fine=0,mature=0;
 for(let i=0;i<wood.count;i++){
  wood.getMatrixAt(i,matrix);
  const radius=axis.setFromMatrixColumn(matrix,0).length();
  if(radius<=.035)fine++;
  if(radius>=.16)mature++;
 }
 assert(fine>0&&mature>0);
 console.log('Quad moss: radius-aware shared bark shader, neutral geometry colors, no additional batches');
}


// Aerial limb bases overlap the original junction; the outer tip stays fixed.
// This follows KAIST stemGeometry's embedded limb origins without touching
// mapped trunks, terrain-buried roots or the shared instance count.
{
 const a=[1,2,3],b=[1,4,3],r=.2;
 const start=quadBranchStart(a,b,r);
 assert(Math.abs(start[1]-1.85)<1e-12);
 assert.equal(start[0],a[0]);assert.equal(start[2],a[2]);
 assert.deepEqual(a,[1,2,3]);assert.deepEqual(b,[1,4,3]);
 assert.deepEqual(quadBranchStart(a,a,r),a);
 assert.deepEqual(quadBranchStart(a,b,0),a);
 assert(Math.abs(quadBranchStart([0,0,0],[.1,0,0],1)[0]+.015)<1e-12);
}
if(T){
 const grove=createQuadDistrict(T,w,{heightAt:slope,season:'winter',crownLod:true});
 const wood=grove.getObjectByName('Yoshino trunks and branches');
 const far=grove.getObjectByName(wood.name+' distant');
 assert.equal(wood.instanceMatrix,far.instanceMatrix);
 const m=new T.Matrix4(),axis=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3();
 const parents=[];
 for(let i=0;i<wood.count;i++){
  wood.getMatrixAt(i,m);
  axis.setFromMatrixColumn(m,1);
  start.setFromMatrixPosition(m).addScaledVector(axis,-.5);
  end.setFromMatrixPosition(m).addScaledVector(axis,.5);
  const radius=new T.Vector3().setFromMatrixColumn(m,0).length();
  if(radius>.34)parents.push(end.clone());
  if(radius>.16&&radius<.211&&Math.abs(radius-.16)>1e-6){
   const length=axis.length(),overlap=Math.min(radius*.75,length*.15/1.15);
   const joint=start.clone().addScaledVector(axis.clone().normalize(),overlap);
   assert(parents.some(p=>p.distanceTo(joint)<.00015));
  }
 }
 console.log('Quad aerial joints embed limb bases while preserving fork positions and shared LOD buffers');
}

// The current main's Quad pass owns the lawn and brick meshes as well as
// its older cherry renderer. Filter only matched nodes before calling it;
// preserve its surfaces/update hook and lift ground petals above those meshes.
if(T){
 const scene=new T.Scene(),heightAt=()=>30,ground={};
 const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
  {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}},{id:3,point:[-20,11],tags:{species:'fir'}}]};
 const blocked=()=>false,update=()=>{};
 let calls=0;
 const legacy=(t,s,data,h,b,g)=>{
  calls++;
  assert.equal(t,T);assert.equal(s,scene);assert.equal(h,heightAt);assert.equal(b,blocked);assert.equal(g,ground);
  assert.deepEqual(data.trees.map(t=>t.id),[3]);
  assert.equal(data.treeRows,world.treeRows);assert.equal(data.roads,world.roads);
  const surfaces=new T.Group();
  const mesh=new T.Mesh(new T.PlaneGeometry(100,100).rotateX(-Math.PI/2),new T.MeshStandardMaterial({side:T.DoubleSide}));
  mesh.name='Liberal Arts Quad brick walks';mesh.position.y=30.123;surfaces.add(mesh);s.add(surfaces);
  return {landcoverData:data,stats:{trees:0,replacedTreeNodes:0,lawns:1,walkSegments:1,petals:0},update};
 };
 const baseline=createQuadDistrict(T,world,{heightAt,ground,crownLod:true});
 const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt,ground,blocked,addQuadLandscape:legacy});
 assert.equal(calls,1);assert.equal(result.update,update);assert.equal(world.trees.length,3);
 assert.equal(result.stats.trees,2);assert.equal(result.stats.replacedTreeNodes,2);
 assert.equal(result.stats.quadYoshino,2);assert.equal(result.stats.lawns,1);assert.equal(result.stats.walkSegments,1);
 assert.equal(result.stats.petals,160);assert.equal(result.stats.quadPetalsLifted,160);
 assert(result.landcoverBlocked(-20,10,.8));assert(!result.landcoverBlocked(-20,11,.8));
 const grove=scene.getObjectByName('UW Quad Yoshino grove');
 for(const name of ['Yoshino trunks and branches','Yoshino seasonal crowns']){
  const a=grove.getObjectByName(name),b=baseline.getObjectByName(name);
  // A solid walk covering the whole grove clips both segments of every
  // surface root pair. The rest of the wood and all crown transforms stay intact.
  const expected=b.instanceMatrix.array.slice();
  if(name==='Yoshino trunks and branches'){
   assert.ok(baseline.userData.rootPairs.length>0);
   assert.equal(grove.userData.rootPairsClipped,baseline.userData.rootPairs.length);
   for(const {first} of baseline.userData.rootPairs)
    for(const k of [first,first+1])for(const j of [0,1,2,4,5,6,8,9,10])expected[16*k+j]=0;
  }
  assert.deepEqual(a.instanceMatrix.array,expected);
  assert.deepEqual(a.instanceColor.array,b.instanceColor.array);
 }
 const p=grove.getObjectByName('Fallen cherry petals'),old=baseline.getObjectByName(p.name),m=new T.Matrix4(),n=new T.Matrix4();
 for(let i=0;i<p.count;i++){
  p.getMatrixAt(i,m);old.getMatrixAt(i,n);
  for(let j=0;j<16;j++)if(j!==13)assert.equal(m.elements[j],n.elements[j]);
  assert(Math.abs(m.elements[13]-30.143)<1e-5);
 }
 const fallback={landcoverData:world,stats:{trees:0,replacedTreeNodes:0,petals:0},update};
 const noDem=replaceQuadLandscapeTrees(T,new T.Scene(),world,{heightAt,blocked,addQuadLandscape:(t,s,d)=>{assert.equal(d,world);return fallback}});
 assert.equal(noDem.landcoverData,world);assert.equal(noDem.stats,fallback.stats);assert.equal(noDem.landcoverBlocked,blocked);
 console.log('Quad composition: current lawn/walk overlay, no duplicate Yoshino rendering, exact petal clearance and no-DEM fallback');
}


// Reuse the actual current-main airborne renderer when available in a checkout.
// The feature branch can precede that shared module; keep the contract fixture
// runnable there and exercise the real factory after main is synchronized.
if(T){
 const url=new URL('../../tests/fixtures/legacy-petals.mjs',import.meta.url);
 const factory=existsSync(url)?(await import(url.href)).cherryPetals:null;
 const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
  {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}},
  {id:3,point:[-20,11],tags:{species:'fir'}},
  {id:4,point:[-20,10],tags:{species:'Yoshino Cherry'}}]};
 const heightAt=(x,z)=>30+.1*x-.05*z;
 let legacyCalls=0,factoryCalls=0,airCalls=0;
 const legacy=(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0},update:()=>legacyCalls++});
 const addFallingPetals=(t,g,nodes,h)=>{
  factoryCalls++;assert.deepEqual(nodes.map(n=>n.id),[1,2]);
  // The adapter wraps the height sampler even without overlays; verify its values.
  for(const node of nodes)assert.equal(h(...node.point),heightAt(...node.point));
  return factory?factory(t,g,nodes,h):{count:22,update:()=>airCalls++};
 };
 const scene=new T.Scene();
 const opts={heightAt,ground:{},addQuadLandscape:legacy,addFallingPetals};
 const result=replaceQuadLandscapeTrees(T,scene,world,opts);
 assert.equal(result.stats.quadAirbornePetals,22);assert.equal(result.stats.petals,182);
 assert.equal(result.stats.trees,2);assert.equal(result.stats.replacedTreeNodes,3);
 assert.deepEqual(result.landcoverData.trees.map(n=>n.id),[3]);assert.equal(world.trees.length,4);
 const mesh=scene.getObjectByName('Falling Yoshino petals');
 const before=mesh?.instanceMatrix.array.slice();
 result.update(.25,{x:-20,z:10});assert.equal(legacyCalls,1);
 if(factory){
  assert.equal(mesh.count,22);
  assert(mesh.instanceMatrix.array.some((v,i)=>v!==before[i]));
  assert(mesh.instanceMatrix.array.every(Number.isFinite));
  result.update(.1,{x:1000,z:1000});assert.equal(mesh.visible,false);
  result.update(.1,{x:-20,z:10});assert.equal(mesh.visible,true);
 }else assert.equal(airCalls,1);
 for(const season of ['summer','autumn','winter']){
  const dormantScene=new T.Scene(),dormant=replaceQuadLandscapeTrees(T,dormantScene,world,{...opts,season});
  assert.equal(dormant.stats.quadAirbornePetals,0);
  assert.equal(dormantScene.getObjectByName('Falling Yoshino petals'),undefined);
  dormant.update(.1,{x:0,z:0});
 }
 assert.equal(factoryCalls,1);assert.equal(legacyCalls,factory?6:4);
 const fallback=replaceQuadLandscapeTrees(T,new T.Scene(),world,{...opts,ground:null});
 assert.equal(fallback.landcoverData,world);assert.equal(factoryCalls,1);
 console.log('Quad airborne petals: exact node mapping, shared update, seasonal guard and fallback');
}


// Falling petals sample the same visible Quad surfaces as fallen petals.
// A higher brick walk wins over a lawn, while uncovered or lower surfaces
// retain the real DEM. The original physics sampler is not replaced.
if(T){
 const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
  {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
 const heightAt=()=>30,scene=new T.Scene();
 const addQuadLandscape=(t,s,data,h)=>{
  assert.equal(h,heightAt);
  const group=new T.Group();
  const patch=(name,x,z,y)=>{
   const mesh=new T.Mesh(new T.PlaneGeometry(12,12).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({side:T.DoubleSide}));
   mesh.name=name;mesh.position.set(x,y,z);group.add(mesh);
  };
  patch('Liberal Arts Quad mapped lawns',-20,10,30.075);
  patch('Liberal Arts Quad brick walks',-20,10,30.123);
  patch('Liberal Arts Quad mapped lawns',20,-10,29.95);
  s.add(group);
  return {landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}};
 };
 let samples=0;
 const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt,ground:{},addQuadLandscape,
  addFallingPetals:(t,g,nodes,h)=>{
   assert.notEqual(h,heightAt);
   assert.equal(nodes.length,2);
   assert(Math.abs(h(-20,10)-30.123)<1e-6);samples++;
   assert(Math.abs(h(20,-10)-30)<1e-6);samples++;
   assert(Math.abs(h(0,0)-30)<1e-6);samples++;
   return {count:22,update:()=>{}};
  }});
 assert.equal(samples,3);assert.equal(result.stats.quadAirbornePetals,22);
 assert.equal(result.stats.quadYoshino,2);assert.equal(heightAt(-20,10),30);
 console.log('Quad airborne petal spawn samples highest existing surface with DEM fallback');
}


// Uphill drift must follow the current terrain, not the spawn height.
// Test the original particle engine (including its pause/distance behavior)
// with a real sloping brick mesh and preserve every nonvertical transform.
if(T){
 const url=new URL('../../tests/fixtures/legacy-petals.mjs',import.meta.url);
 if(existsSync(url)){
  const {cherryPetals}=await import(url.href);
  const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
   {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
  const heightAt=(x,z)=>30+.25*x-.15*z;
  const scene=new T.Scene();
  const addQuadLandscape=(t,s,data)=>{
   const geo=new T.PlaneGeometry(100,100).rotateX(-Math.PI/2),p=geo.attributes.position;
   for(let i=0;i<p.count;i++)p.setY(i,heightAt(p.getX(i),p.getZ(i))+.123);
   geo.computeVertexNormals();
   const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide}));
   mesh.name='Liberal Arts Quad brick walks';s.add(mesh);
   return {landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}};
  };
  const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt,ground:{},addQuadLandscape,addFallingPetals:cherryPetals});
  const mesh=scene.getObjectByName('Falling Yoshino petals'),rawGroup=new T.Group();
  const raw=cherryPetals(T,rawGroup,world.trees,(x,z)=>heightAt(x,z)+.123);
  const rawMesh=rawGroup.children[0],m=new T.Matrix4(),n=new T.Matrix4(),camera={x:0,z:0};
  let corrected=0;
  for(let step=0;step<150;step++){
   result.update(.2,camera);raw.update(.2,camera);
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);rawMesh.getMatrixAt(i,n);
    const e=m.elements,q=n.elements;
    assert(e[13]>=heightAt(e[12],e[14])+.253-2e-5);
    // Preserve rotation, translation and XY fade; depth follows animated size.
    const size=Math.hypot(q[0],q[1],q[2]);
    for(let j=0;j<16;j++)if(j!==13&&(j<8||j>10))assert.equal(e[j],q[j]);
    for(let j=8;j<=10;j++)assert(Math.abs(e[j]-q[j]*size)<2e-8);
    assert(Math.abs(Math.hypot(e[8],e[9],e[10])-size)<2e-8);
    if(e[13]>q[13]+1e-5)corrected++;
   }
  }
  assert(corrected>0);
  const paused=mesh.instanceMatrix.array.slice();
  result.update(0,camera);assert.deepEqual(mesh.instanceMatrix.array,paused);
  result.update(.2,{x:1000,z:1000});assert.equal(mesh.visible,false);
  assert.deepEqual(mesh.instanceMatrix.array,paused);
  console.log('Quad drifting petal centres clear the current sloping brick surface; pause and distance preserved');
 }
}

{
 const url=new URL('../../tests/fixtures/legacy-petals.mjs',import.meta.url);
 const cherryPetals=T&&existsSync(url)?(await import(url.href)).cherryPetals:null;

// The shared particle engine checks its first tree only. At the opposite end
// of the mapped grove, use the nearest tree for that distance test while
// preserving the actual legacy camera, pause state and shared cutoff.
{
 const nodes=[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
  {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}];
 const near={x:-20,z:10},opposite={x:239,z:-10},edge={x:240,z:-10};
 assert.equal(quadPetalCamera(near,nodes),near);
 assert.equal(quadPetalCamera(null,nodes),null);
 assert.equal(quadPetalCamera(near,[]),near);
 const translated=quadPetalCamera(opposite,nodes);
 assert.equal(Math.hypot(translated.x+20,translated.z-10),219);
 const boundary=quadPetalCamera(edge,nodes);
 assert.equal(Math.hypot(boundary.x+20,boundary.z-10),220);
 assert.deepEqual(opposite,{x:239,z:-10});
 if(T&&cherryPetals){
  let legacyCamera;
  const scene=new T.Scene(),world={...w,trees:nodes};
  const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt:()=>30,ground:{},
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0},
    update:(dt,camera)=>{legacyCamera=camera;}}),addFallingPetals:cherryPetals});
  const mesh=scene.getObjectByName('Falling Yoshino petals');
  assert.equal(mesh.count,22);
  result.update(.25,opposite);
  assert.equal(legacyCamera,opposite);
  assert.equal(mesh.visible,true);
  const paused=mesh.instanceMatrix.array.slice();
  result.update(0,edge);assert.equal(mesh.visible,false);
  assert.deepEqual(mesh.instanceMatrix.array,paused);
  result.update(0,opposite);assert.equal(mesh.visible,true);
  assert.deepEqual(mesh.instanceMatrix.array,paused);
  result.update(.25,edge);assert.equal(mesh.visible,false);
  assert.deepEqual(mesh.instanceMatrix.array,paused);
  const hiddenVersion=mesh.instanceMatrix.version,hiddenBounds=mesh.boundingSphere.clone();
  for(let frame=0;frame<60;frame++){
   result.update(.2);
   assert.equal(mesh.visible,false);
   assert.equal(mesh.instanceMatrix.version,hiddenVersion);
   assert.deepEqual(mesh.instanceMatrix.array,paused);
   assert(mesh.boundingSphere.equals(hiddenBounds));
  }
  result.update(0,opposite);assert.equal(mesh.visible,true);
  assert.deepEqual(mesh.instanceMatrix.array,paused);
  result.update(.25);assert.equal(mesh.visible,true);
  assert(mesh.instanceMatrix.array.some((v,i)=>v!==paused[i]));
  assert(mesh.instanceMatrix.array.every(Number.isFinite));
 }
}

}

// Reuse Three's exact surface raycast and bounding boxes without stale hits.
if(T){
 const {quadSurfaceSampler}=await import('./index.js');
 const group=new T.Group();group.position.set(3,2,-4);
 const make=(y)=>{const m=new T.Mesh(new T.PlaneGeometry(10,10).rotateX(-Math.PI/2),new T.MeshStandardMaterial({side:T.DoubleSide}));m.position.y=y;group.add(m);return m;};
 const lawn=make(.075),brick=make(.123),sample=quadSurfaceSampler(T,[lawn,brick]);
 assert(lawn.geometry.boundingBox);assert(brick.geometry.boundingBox);
 assert(Math.abs(sample(3,-4,2)-2.123)<1e-6);
 assert.equal(sample(30,30,2),null);
 assert(Math.abs(sample(3,-4,2.13)-2.123)<1e-6);
 assert.equal(sample(NaN,0,0),null);
 assert.equal(sample(0,0,NaN),null);
 assert(Math.abs(sample(3,-4,2)-2.123)<1e-6);
}


// Test corrected airborne instance bounds and camera-free pause.
if(T){
 const url=new URL('../../tests/fixtures/legacy-petals.mjs',import.meta.url);
 if(existsSync(url)){
  const {cherryPetals}=await import(url.href);
  const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
   {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
  const scene=new T.Scene(),heightAt=(x,z)=>30+.25*x-.15*z;
  const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt,ground:{},
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}}),
   addFallingPetals:cherryPetals});
  const mesh=scene.getObjectByName('Falling Yoshino petals'),matrix=new T.Matrix4(),v=new T.Vector3();
  const p=mesh.geometry.attributes.position,camera=new T.PerspectiveCamera(60,1,.1,300);
  const center=mesh.boundingSphere.center.clone(),frustum=new T.Frustum(),projection=new T.Matrix4();
  scene.updateMatrixWorld(true);
  const inView=target=>{
   camera.position.set(center.x,center.y+3,center.z+80);camera.lookAt(target);camera.updateMatrixWorld(true);
   frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   return frustum.intersectsObject(mesh);
  };
  for(let frame=0;frame<41;frame++){
   if(frame)result.update(.2,{x:0,z:0});
   assert.equal(mesh.frustumCulled,true);
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    for(let j=0;j<p.count;j++){
     v.fromBufferAttribute(p,j).applyMatrix4(matrix);
     assert(v.distanceTo(mesh.boundingSphere.center)<=mesh.boundingSphere.radius+1e-6);
    }
   }
   assert(inView(center));
   assert(!inView(new T.Vector3(center.x,center.y+3,center.z+160)));
  }
  const paused=mesh.instanceMatrix.array.slice(),sphere=mesh.boundingSphere.clone();
  result.update(0);assert.deepEqual(mesh.instanceMatrix.array,paused);assert(mesh.boundingSphere.equals(sphere));
  result.update(.2,{x:1000,z:1000});assert.equal(mesh.visible,false);assert(mesh.boundingSphere.equals(sphere));
  result.update(0,{x:0,z:0});assert.equal(mesh.visible,true);assert.deepEqual(mesh.instanceMatrix.array,paused);
 }
}


// Dynamic bounds use the same Three.js sphere union as InstancedMesh,
// without a second matrix read. Compare against the native implementation
// after the Float32 buffer has been written, including sloped DEM correction.
if(T){
 const url=new URL('../../tests/fixtures/legacy-petals.mjs',import.meta.url);
 if(existsSync(url)){
  const {cherryPetals}=await import(url.href);
  const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
   {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
  const scene=new T.Scene(),heightAt=(x,z)=>30+.25*x-.15*z;
  const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt,ground:{},
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}}),
   addFallingPetals:cherryPetals});
  const mesh=scene.getObjectByName('Falling Yoshino petals');
  let reads=0;
  const get=mesh.getMatrixAt.bind(mesh);
  mesh.getMatrixAt=(...args)=>{reads++;return get(...args);};
  for(let frame=0;frame<150;frame++){
   reads=0;result.update(.2,{x:0,z:0});
   assert.equal(reads,mesh.count);
   const merged=mesh.boundingSphere.clone();
   mesh.computeBoundingSphere();
   assert(mesh.boundingSphere.equals(merged));
  }
  const paused=mesh.boundingSphere.clone();
  reads=0;result.update(0);
  assert.equal(reads,0);assert(mesh.boundingSphere.equals(paused));
 }
}


// Bound sampling to the center, the vertex proximity check and the near-floor pass.
// The shared factory still samples its seeded positions at initialization.
if(T){
 const url=new URL('../../tests/fixtures/legacy-petals.mjs',import.meta.url);
 if(existsSync(url)){
  const {cherryPetals}=await import(url.href);
  const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
   {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
  for(const overlay of [false,true]){
   let reads=0;
   const h=(x,z)=>30+.25*x-.15*z,heightAt=(x,z)=>{reads++;return h(x,z);};
   const scene=new T.Scene();
   const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt,ground:{},addFallingPetals:cherryPetals,
    addQuadLandscape:(t,s,data)=>{
     if(overlay){
      const geo=new T.PlaneGeometry(100,100).rotateX(-Math.PI/2),p=geo.attributes.position;
      for(let i=0;i<p.count;i++)p.setY(i,h(p.getX(i),p.getZ(i))+.123);
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide}));
      mesh.name='Liberal Arts Quad brick walks';s.add(mesh);
     }
     return {landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}};
    }});
   const mesh=scene.getObjectByName('Falling Yoshino petals'),m=new T.Matrix4();
   let near=0;
   for(let frame=0;frame<150;frame++){
    reads=0;result.update(.2,{x:0,z:0});
    const vertices=mesh.geometry.attributes.position.count;
    assert(reads>=mesh.count&&reads<=mesh.count*(1+2*vertices));
    for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,m);const e=m.elements,y=h(e[12],e[14]);
     assert(e[13]>=y+.13+(overlay?.123:0)-2e-5);
     if(e[13]<y+.26)near++;
    }
   }
   assert(near>0);
  }
 }
}


 // Match the current stock renderer for explicitly tagged Seattle path widths,
 // side-specific sidewalks and lowered service/living-street ribbons.
{
 const road=tags=>({roads:[{points:[[-10,0],[10,0]],tags:{highway:'residential',...tags}}]});
 for(const [width,metres] of [['6 ft',1.8288],['6\' 6"',1.9812],['1.8 m',1.8],['2;3',6],['3 yards',6],['0',6],['50',6],['12 feet',3.6576]]){
  const rows=quadRoadSegments(road({width,sidewalk:'no'}),[0,0],50,true);
  assert.equal(rows.length,1);assert(Math.abs(rows[0][2]-metres/2)<1e-9);
 }
 for(const [tags,count] of [[{'sidewalk:both':'no'},1],[{sidewalk:'both','sidewalk:left':'separate'},3],[{sidewalk:'both','sidewalk:right':'no'},3],[{sidewalk:'left'},3],[{sidewalk:'right'},3],[{},5]]){
  const rows=quadRoadSegments(road(tags),[0,0],50,true);
  assert.equal(rows.length,count);
  if(tags['sidewalk:left']==='separate')assert(rows[1][0][1]>0);
  if(tags['sidewalk:right']==='no')assert(rows[1][0][1]<0);
 }
 for(const highway of ['service','living_street','service_link']){
  assert.equal(quadRoadSegments(road({highway}),[0,0],50,true)[0][3],.047);
 }
}


// Use the same curved, notched Yoshino outline on the ground and in flight.
// Keep the stock particle factory's motion and palette, including pause and
// exact native instance bounds; release its private, replaced geometry.
if(T){
 const url=new URL('../../tests/fixtures/legacy-petals.mjs',import.meta.url);
 if(existsSync(url)){
  const {cherryPetals}=await import(url.href);
  const {quadPetalGeometry}=await import('./index.js');
  const world={...w,trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},
   {id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
  const heightAt=()=>30,scene=new T.Scene();
  let disposed=0,originalMaterial;
  const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt,ground:{},
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}}),
   addFallingPetals:(...args)=>{
    const effect=cherryPetals(...args),mesh=args[1].getObjectByName('Falling Yoshino petals');
    originalMaterial=mesh.material;mesh.geometry.addEventListener('dispose',()=>disposed++);
    return effect;
   }});
  const mesh=scene.getObjectByName('Falling Yoshino petals'),ground=quadPetalGeometry(T),p=mesh.geometry.attributes.position;
  const normals=mesh.geometry.attributes.normal,colors=mesh.geometry.attributes.color;
  assert.equal(disposed,1);assert.equal(mesh.material,originalMaterial);assert(mesh.material.vertexColors);
  assert.equal(mesh.count,22);assert.equal(mesh.geometry.index.count/3,14);
  assert.equal(p.count,ground.attributes.position.count);assert.equal(p.count,colors.count);
  assert.equal(p.count,normals.count);
  for(let i=0;i<p.count;i++){
   assert(Math.abs(p.getX(i)-ground.attributes.position.getX(i))<1e-6);
   assert(Math.abs(p.getY(i)+ground.attributes.position.getZ(i))<1e-6);
   assert(Math.abs(p.getZ(i)-40*ground.attributes.position.getY(i))<1e-6);
   assert(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<1e-5);
  }
  assert(mesh.geometry.boundingBox.max.z>0&&mesh.geometry.boundingBox.max.z<.2);
  const rawGroup=new T.Group(),raw=cherryPetals(T,rawGroup,world.trees,heightAt),rawMesh=rawGroup.children[0];
  assert.deepEqual(mesh.instanceColor.array,rawMesh.instanceColor.array);
  const m=new T.Matrix4(),v=new T.Vector3(),camera={x:0,z:0};
  for(let frame=0;frame<60;frame++){
   result.update(.2,camera);raw.update(.2,camera);
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);
    const e=m.elements,q=rawMesh.instanceMatrix.array.subarray(16*i,16*i+16);
    for(let j=0;j<16;j++)if(j<8||j>10)assert.equal(e[j],q[j]);
    for(let j=0;j<p.count;j++)assert(v.fromBufferAttribute(p,j).applyMatrix4(m).distanceTo(mesh.boundingSphere.center)<=mesh.boundingSphere.radius+1e-6);
   }
  }
  ground.dispose();
 }
}


// Reuse the limb-base overlap at the tapered outer root joints. The original
// buried cap remains fixed, and both detail levels share the same matrix.
if(T){
 const h=(x,z)=>30+.3*x-.4*z;
 const grove=createQuadDistrict(T,w,{heightAt:h,season:'winter',crownLod:true});
 const wood=grove.getObjectByName('Yoshino trunks and branches');
 const far=grove.getObjectByName(wood.name+' distant');
 assert.equal(wood.instanceMatrix,far.instanceMatrix);
 const m=new T.Matrix4(),parent=new T.Matrix4(),axis=new T.Vector3(),innerAxis=new T.Vector3();
 const start=new T.Vector3(),joint=new T.Vector3(),v=new T.Vector3();
 let count=0;
 for(let i=1;i<wood.count;i++){
  wood.getMatrixAt(i,m);
  const radius=axis.setFromMatrixColumn(m,0).length();
  if(Math.abs(radius-.095)>1e-7)continue;
  count++;wood.getMatrixAt(i-1,parent);
  assert(Math.abs(innerAxis.setFromMatrixColumn(parent,0).length()-.16)<1e-7);
  innerAxis.setFromMatrixColumn(parent,1);
  joint.setFromMatrixPosition(parent).addScaledVector(innerAxis,.5);
  axis.setFromMatrixColumn(m,1);
  start.setFromMatrixPosition(m).addScaledVector(axis,-.5);
  const overlap=Math.min(radius*.75,axis.length()*.15/1.15);
  assert(overlap>0);
  assert(start.addScaledVector(axis.normalize(),overlap).distanceTo(joint)<1e-5);
  for(const mesh of [wood,far]){
   const p=mesh.geometry.attributes.position;
   for(let j=0;j<p.count;j++)if(Math.abs(p.getY(j)-.5)<1e-6){
    v.fromBufferAttribute(p,j).applyMatrix4(m);
    assert(v.y<=h(v.x,v.z)+1e-5);
   }
  }
 }
 assert(count>0);
}


// The actual petal footprint may cross a sharp DEM triangle edge while its
// centre still lies on a flat triangle. Seat its visible vertices without
// disturbing its X/Z, rotation, scale, or the terrain itself.
if(T){
 const {quadPetalGeometry,quadPetalSupportLift}=await import('./index.js');
 const geo=quadPetalGeometry(T),o=new T.Object3D(),v=new T.Vector3(),up=new T.Vector3(0,1,0);
 o.scale.set(.04,1,.027);
 for(const h of [()=>30,(x,z)=>30+.3*x-.4*z]){
  const frame=quadPetalFrame(0,0,h,()=>false,.045);
  o.position.set(...frame.p);o.quaternion.setFromUnitVectors(up,new T.Vector3(...frame.normal));o.updateMatrix();
  assert.equal(quadPetalSupportLift(T,geo,o.matrix,h,.045),0);
 }
 const h=(x,z)=>30+Math.max(0,1.2*(x+.003));
 o.position.set(-.004,30+.065,0);o.quaternion.identity();o.updateMatrix();
 const before=o.matrix.clone(),lift=quadPetalSupportLift(T,geo,before,h,.045);
 assert(lift>0&&lift<.01);
 const after=before.clone();after.elements[13]+=lift+1e-5;
 for(let i=0;i<16;i++)if(i!==13)assert.equal(after.elements[i],before.elements[i]);
 const p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(after);
  assert(v.y>=h(v.x,v.z)+.047-1e-8);
 }
 assert.equal(quadPetalSupportLift(T,geo,after,h,.045),0);
 geo.dispose();
}


// A fallen petal can straddle the visible brick edge with its centre on
// the lower lawn (or outside both meshes). Sample the actual mesh vertices.
if(T){
 const {quadPetalGeometry,quadOverlayPetalLift,quadSurfaceSampler}=await import('./index.js');
 const geo=quadPetalGeometry(T),o=new T.Object3D(),v=new T.Vector3();
 const plane=(x,y)=>{const mesh=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.MeshStandardMaterial({side:T.DoubleSide}));mesh.position.set(x,y,0);return mesh;};
 const lawn=plane(-1,30.075),brick=plane(1,30.123);
 const sample=quadSurfaceSampler(T,[lawn,brick]);
 o.position.set(-.005,30.095,0);o.scale.set(.04,1,.027);o.updateMatrix();
 const before=o.matrix.clone(),lift=quadOverlayPetalLift(T,geo,before,sample);
 assert(lift>0&&lift<.04);
 const after=before.clone();after.elements[13]+=lift;
 for(let i=0;i<16;i++)if(i!==13)assert.equal(after.elements[i],before.elements[i]);
 for(let i=0;i<geo.attributes.position.count;i++){
  v.fromBufferAttribute(geo.attributes.position,i).applyMatrix4(after);
  const h=sample(v.x,v.z,v.y);
  if(Number.isFinite(h))assert(v.y>=h+.002-1e-5);
 }
 assert.equal(quadOverlayPetalLift(T,geo,after,sample),0);
 o.position.set(-.5,30.095,0);o.updateMatrix();assert.equal(quadOverlayPetalLift(T,geo,o.matrix,sample),0);
 o.position.set(5,30.065,0);o.updateMatrix();assert.equal(quadOverlayPetalLift(T,geo,o.matrix,sample),0);
 geo.dispose();for(const mesh of [lawn,brick]){mesh.geometry.dispose();mesh.material.dispose();}
}


// Airborne petals follow the existing receive-only shadow quality policy.
if(T){
 const {cherryPetals}=await import('../../tests/fixtures/legacy-petals.mjs');
 const build=shadows=>{
  const scene=new T.Scene();
  const result=replaceQuadLandscapeTrees(T,scene,w,{heightAt:slope,ground:{},shadows,
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}}),
   addFallingPetals:cherryPetals});
  return {result,mesh:scene.getObjectByName('Falling Yoshino petals')};
 };
 const on=build(true),off=build(false);
 assert.equal(on.mesh.receiveShadow,true);
 assert.equal(off.mesh.receiveShadow,false);
 assert.equal(on.mesh.castShadow,false);
 assert.equal(off.mesh.castShadow,false);
 for(let frame=0;frame<30;frame++){
  for(const state of [on,off])state.result.update(.1,{x:-20,z:10});
  assert.deepEqual(on.mesh.instanceMatrix.array,off.mesh.instanceMatrix.array);
 }
}


// The actual Quad overlay meshes must receive the existing canopy shadows;
// unrelated legacy objects and pre-existing scene meshes stay untouched.
if(T){
 const buildOverlay=shadows=>{
  const scene=new T.Scene();
  const plane=name=>{
   const m=new T.Mesh(new T.PlaneGeometry(8,8).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({side:T.DoubleSide}));
   m.name=name;m.position.set(-20,slope(-20,10)+.075,10);
   return m;
  };
  const existing=plane('Liberal Arts Quad mapped lawns');
  scene.add(existing);
  let lawn,brick,other;
  const result=replaceQuadLandscapeTrees(T,scene,w,{heightAt:slope,ground:{},shadows,
   addQuadLandscape:(t,s,data)=>{
    const g=new T.Group();
    lawn=plane('Liberal Arts Quad mapped lawns');
    brick=plane('Liberal Arts Quad brick walks');brick.position.y+=.048;
    other=plane('Unrelated landscape mesh');other.receiveShadow=true;other.castShadow=true;
    g.add(lawn,brick,other);s.add(g);
    return {landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}};
   }});
  assert.equal(lawn.receiveShadow,shadows);
  assert.equal(brick.receiveShadow,shadows);
  assert.equal(lawn.castShadow,false);
  assert.equal(brick.castShadow,false);
  assert.equal(existing.receiveShadow,false);
  assert.equal(other.receiveShadow,true);
  assert.equal(other.castShadow,true);
  assert.equal(result.stats.quadYoshino,2);
  assert.equal(lawn.position.y,slope(-20,10)+.075);
  assert.equal(brick.position.y,slope(-20,10)+.075+.048);
  const grove=scene.getObjectByName('UW Quad Yoshino grove');
  assert.equal(grove.getObjectByName('Yoshino trunks and branches').castShadow,shadows);
  assert.equal(grove.getObjectByName('Yoshino seasonal crowns').castShadow,shadows);
  return grove.getObjectByName('Fallen cherry petals').instanceMatrix.array;
 };
 assert.deepEqual(buildOverlay(true),buildOverlay(false));
}


// Reuse the mapped building broad phase and live predicate for airborne
// petals; hide the instance only while it overlaps the building footprint.
if(T){
 const {quadAirborneBuildingBlocker}=await import('./index.js');
 const {cherryPetals}=await import('../../tests/fixtures/legacy-petals.mjs');
 const block={points:[[-17.5,7],[-16,7],[-16,13],[-17.5,13],[-17.5,7]]};
 const world={...w,buildings:[block],roads:[],trees:[{id:721,point:[-20,10],tags:{species:'Yoshino Cherry'}},{id:722,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
 const blocked=(x,z,r)=>x+r>=-17.5&&x-r<=-16&&z+r>=7&&z-r<=13;
 let calls=0;
 const probe=quadAirborneBuildingBlocker(world,[[-20,10],[20,-10]],(x,z,r)=>{calls++;return blocked(x,z,r)});
 assert(!probe(20,-10));assert.equal(calls,0);
 assert(probe(-17,10));assert.equal(calls,1);
 assert(!probe(-18,10));assert.equal(calls,1);
 // A courtyard or other permitted opening remains governed by the live
 // predicate rather than the coarse bounding box.
 assert(!quadAirborneBuildingBlocker(world,[[-20,10]],()=>false)(-17,10));
 const build=world=>{
  const scene=new T.Scene();
  const result=replaceQuadLandscapeTrees(T,scene,world,{heightAt:(x,z)=>30+.01*x,blocked,ground:{},
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}}),addFallingPetals:cherryPetals});
  return {result,mesh:scene.getObjectByName('Falling Yoshino petals')};
 };
 // Removing the map broad-phase building reproduces the old flight
 // behavior while keeping the same collision predicate and tree nodes.
 const a=build({...world,buildings:[]}),b=build(world);
 assert.equal(a.mesh.count,22);assert.equal(b.mesh.count,22);
 let culled=0,restored=0;const was=new Set();
 const bounds=new T.Sphere(),part=new T.Sphere(),matrix=new T.Matrix4();
 for(let frame=0;frame<180;frame++){
  for(const s of [a,b])s.result.update(.1,{x:0,z:0});
  const aa=a.mesh.instanceMatrix.array,bb=b.mesh.instanceMatrix.array;
  for(let i=0;i<a.mesh.count;i++){
   const k=i*16;
   for(const j of [12,13,14,15])assert.equal(aa[k+j],bb[k+j]);
   if(blocked(aa[k+12],aa[k+14],.07)){
    culled++;was.add(i);
    for(const j of [0,1,2,4,5,6,8,9,10])assert.equal(bb[k+j],0);
   }else{
    if(was.delete(i))restored++;
    for(let j=0;j<16;j++)assert.equal(aa[k+j],bb[k+j]);
   }
  }
  // Hidden wall slots are degenerate geometry. Only visible particle
  // matrices belong in the culling sphere, including after restoration.
  bounds.makeEmpty();
  for(let i=0;i<b.mesh.count;i++){
   b.mesh.getMatrixAt(i,matrix);
   if([0,1,2,4,5,6,8,9,10].every(j=>matrix.elements[j]===0))continue;
   bounds.union(part.copy(b.mesh.geometry.boundingSphere).applyMatrix4(matrix));
  }
  assert(b.mesh.boundingSphere.equals(bounds));
 }
 assert(culled>0);assert(restored>0);
}


// Invalid frame samples must not poison the shared particle clock or
// change the last valid visibility. Valid frames still use its exact motion.
if(T){
 const {cherryPetals}=await import('../../tests/fixtures/legacy-petals.mjs');
 const build=()=>{
  const scene=new T.Scene();
  const result=replaceQuadLandscapeTrees(T,scene,w,{heightAt:slope,ground:{},
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}}),
   addFallingPetals:cherryPetals});
  return {result,mesh:scene.getObjectByName('Falling Yoshino petals')};
 };
 const a=build(),b=build(),near={x:-20,z:10},far={x:10000,z:10000};
 const same=()=>{
  assert.equal(a.mesh.visible,b.mesh.visible);
  assert.deepEqual(a.mesh.instanceMatrix.array,b.mesh.instanceMatrix.array);
  assert(a.mesh.instanceMatrix.array.every(Number.isFinite));
  assert(a.mesh.boundingSphere.equals(b.mesh.boundingSphere));
 };
 for(const state of [a,b])state.result.update(.1,near);
 for(const bad of [NaN,Infinity,-Infinity,-.1,undefined]){
  a.result.update(bad,near);b.result.update(0,near);same();
 }
 for(const bad of [{x:NaN,z:0},{x:0,z:Infinity},{}]){
  a.result.update(.1,bad);b.result.update(.1);same();
 }
 for(const state of [a,b])state.result.update(.1,far);
 a.result.update(.1,{x:NaN,z:0});b.result.update(.1);same();
 for(const state of [a,b])state.result.update(0,near);
 same();
 for(let frame=0;frame<30;frame++){
  for(const state of [a,b])state.result.update(.1,near);
  same();
 }
}


// Malformed sparse or collapsed OSM coordinates must not crash Quad placement.
{
 const square=[[-10,-10],[10,-10],[10,10],[-10,10],[-10,-10]];
 const sparse=square.slice();delete sparse[2];
 const bad=[sparse,[...square.slice(0,2),[,3],...square.slice(3)],
  [[0,0],[1,1],[2,2],[0,0]],[[0,0],[1,0],[0,0]],
  [[0,0],[Infinity,0],[0,2],[0,0]],[[0,0],[1,1],[NaN,0],[0,0]]];
 const fixture={origin:w.origin,areas:[{id:253552729,tags:{leisure:'park'},points:square}],
  trees:[{id:1,point:[-5,-5],tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[]};
 const bounds=[-1000,-1000,1000,1000];
 assert.equal(quadTreeSites(fixture).length,1);
 for(const ring of bad){
  assert.equal(quadTreeSites({...fixture,areas:[{...fixture.areas[0],points:ring}]}).length,0);
  assert.equal(quadBuildingRings({buildings:[{points:ring}]},bounds).length,0);
  assert.equal(quadTreeSites({...fixture,buildings:[{points:ring}]}).length,1);
 }
 assert.equal(quadBuildingRings({buildings:[{points:[[0,0],[5,0],[5,5]]}]},bounds).length,1);
 assert.equal(quadBuildingRings({buildings:[{points:square.slice().reverse()}]},bounds).length,1);
 for(const point of [[,0],[0,],[NaN,0],[0,Infinity]]){
  assert.equal(quadTreeSites({...fixture,trees:[{...fixture.trees[0],point}]}).length,0);
  assert.equal(quadRoadSegments({roads:[{tags:{highway:'footway'},points:[point,[1,1]]}]},[0,0],20).length,0);
 }
}


// Root flares must not cross a narrow obstacle or missing DEM sample
// between otherwise clear endpoints. Clear roots retain exact geometry.
{
 const barrier=(x,z)=>x>.47&&x<.57&&Math.abs(z)<.02;
 const flat=()=>30;
 const baseline=quadRootSegments(0,0,flat,()=>false,0);
 assert.equal(baseline.length,10);
 assert.deepEqual(quadRootSegments(0,0,flat,barrier,0),baseline.slice(2));
 assert.deepEqual(quadRootSegments(0,0,(x,z)=>barrier(x,z)?NaN:30,()=>false,0),baseline.slice(2));
 for(let i=0;i<100;i++){
  const h=(x,z)=>30+.2*Math.sin(i)*x+.1*Math.cos(i)*z;
  const clear=quadRootSegments(0,0,h,()=>false,i/10);
  assert.equal(clear.length,10);
  assert(clear.every(([a,b])=>[...a,...b].every(Number.isFinite)));
 }
}


// Photo-guided limb bends keep fork/tip coordinates and branch count fixed.
// Both sides of the fan curve, but insufficient terrain or building
// clearance retains the original joint only if that span is also clear.
{
 const {quadArchJoint}=await import('./index.js');
 const fork=[0,32.1,0],joint=[2,33,0],tip=[4,34,0],flat=()=>30;
 const left=quadArchJoint(fork,joint,tip,0,1,flat),right=quadArchJoint(fork,joint,tip,0,-1,flat);
 assert(Math.abs(left[2]-.3)<1e-9);
 assert(Math.abs(right[2]+.3)<1e-9);
 assert.equal(left[1],33.1);
 assert.deepEqual(fork,[0,32.1,0]);assert.deepEqual(tip,[4,34,0]);
 assert.deepEqual(joint,[2,33,0]);
 assert.equal(quadArchJoint(fork,joint,tip,0,1,flat,(x,z)=>z>.1),joint);
 assert.equal(quadArchJoint(fork,joint,tip,0,1,(x,z)=>z>.1?NaN:30),joint);
 assert.equal(quadArchJoint(fork,joint,tip,0,1,()=>32),null);
 assert.equal(quadArchJoint(fork,joint,tip,0,1,flat,(x,z)=>x>1&&x<3),null);
 assert.equal(quadArchJoint(fork,joint,tip,0,1,(x,z)=>x>1&&x<3?NaN:30),null);
 for(let i=0;i<100;i++){
  const angle=i*Math.PI/50,side=i%2?1:-1;
  const a=[0,32.1,0],b=[2*Math.cos(angle),33,2*Math.sin(angle)],c=[4*Math.cos(angle),34,4*Math.sin(angle)];
  const bent=quadArchJoint(a,b,c,angle,side,flat);
  assert(Math.abs(Math.hypot(bent[0]-b[0],bent[2]-b[2])-.3)<1e-8);
  assert(Math.abs((bent[0]-b[0])*Math.cos(angle)+(bent[2]-b[2])*Math.sin(angle))<1e-8);
  assert.equal(bent[1],33.1);
 }
}


// Fuller mature branch shoulders retain both end caps and the clearance envelope.
{
 const {quadBarkShoulder}=await import('./index.js');
 assert.equal(quadBarkShoulder(-.5),1);
 assert.equal(quadBarkShoulder(.5),1);
 assert(quadBarkShoulder(-.25)>1.06);
 for(let i=0;i<=1000;i++){
  const t=i/1000,k=quadBarkShoulder(t-.5);
  assert(k>=1&&k<=1.067);
  assert((1-.46*t)*k<=1+1e-12);
 }
}


// Extend the existing KAIST-derived site tint to summer and autumn without
// changing spring/winter, placement, geometry, or shared LOD buffers.
if(T){
 const {quadSeasonalCrownHues}=await import('./index.js');
 for(const [season,hues] of [['summer',[0x587e3e,0x76954b,0x426b37]],['autumn',[0xcf8848,0xb75236,0xf2ad59]]]){
  const before=hues.slice(),a=quadSeasonalCrownHues(T,hues,-20,10),b=quadSeasonalCrownHues(T,hues,20,-10);
  assert.notDeepEqual(a.map(c=>c.toArray()),b.map(c=>c.toArray()));
  assert.deepEqual(a.map(c=>c.toArray()),quadSeasonalCrownHues(T,hues,-20,10).map(c=>c.toArray()));
  assert.deepEqual(hues,before);
  const left=createQuadDistrict(T,w,{heightAt:slope,season,crownLod:true}),right=createQuadDistrict(T,{...w,trees:[...w.trees].reverse()},{heightAt:slope,season,crownLod:true});
  const lc=left.getObjectByName('Yoshino seasonal crowns'),rc=right.getObjectByName(lc.name);
  assert.equal(lc.count,rc.count);
  assert.equal(lc.instanceColor,left.getObjectByName(lc.name+' distant').instanceColor);
  const byPosition=new Map(),matrix=new T.Matrix4(),color=new T.Color();
  for(let i=0;i<lc.count;i++){lc.getMatrixAt(i,matrix);lc.getColorAt(i,color);byPosition.set(matrix.elements.slice(12,15).join(','),color.toArray());}
  for(let i=0;i<rc.count;i++){rc.getMatrixAt(i,matrix);rc.getColorAt(i,color);assert.deepEqual(color.toArray(),byPosition.get(matrix.elements.slice(12,15).join(',')));}
 }
 assert.deepEqual(quadSeasonalCrownHues(T,[],0,0),[]);
 console.log('Summer/autumn site-seeded crown hues: stable across map order and shared LODs');
}

// Preserve the existing stock Quad's shorter southwest crowns while keeping
// the mapped site, fork, terrain and seed sequence. No new planted locations.
{
 const {quadUpperCrownScale}=await import('./index.js');
 assert.equal(quadUpperCrownScale(34.04,-208.26),.69/.95);
 assert.equal(quadUpperCrownScale(40.34,-199.62),1);
 assert.equal(quadUpperCrownScale(110.6,-268.95),1);
 assert.equal(quadUpperCrownScale(-20,10),1);
 if(T){
  const x=34.04,z=-208.26,point=[x,z],factor=.69/.95;
  const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[x-12,z-12],[x+12,z-12],[x+12,z+12],[x-12,z+12],[x-12,z-12]]}],trees:[{id:7797158569,point,tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[]};
  const h=5+2.2*((Math.imul(quadSiteSeed(x,z),1664525)+1013904223)>>>0)/4294967296;
  const position=new T.Vector3(),rotation=new T.Quaternion(),size=new T.Vector3(),matrix=new T.Matrix4();
  for(const season of ['spring','summer','autumn']){
   const group=createQuadDistrict(T,map,{heightAt:()=>30,season,crownLod:true});
   assert.deepEqual(group.userData.sites,[point]);
   const crown=group.getObjectByName('Yoshino seasonal crowns');
   crown.getMatrixAt(crown.count-1,matrix);matrix.decompose(position,rotation,size);
   assert(Math.abs(position.y-(32.1+(h-2.1)*factor))<1e-5);
   assert(Math.abs(size.x-2.05*factor)<1e-5);
   assert(Math.abs(size.y-.95*factor)<1e-5);
   assert(Math.abs(size.z-1.9*factor)<1e-5);
   assert.equal(crown.instanceMatrix,group.getObjectByName(crown.name+' distant').instanceMatrix);
  }
 }
 console.log('Stock southwest crown scale preserved in all leafy seasons');
}


// Pendant branches and flower clusters follow the already established
// southwest crown scale; mature trees and the fixed ground-clearance
// rule remain unchanged.
{
 const factor=.69/.95,p=[0,5,0],base=quadHangingTwigs(p,0,()=>0);
 const scaled=quadHangingTwigs(p,0,()=>0,()=>false,factor);
 assert.equal(base.length,2);assert.equal(scaled.length,2);
 assert.deepEqual(quadHangingTwigs(p,0,()=>0,()=>false,1),base);
 for(let i=0;i<base.length;i++)for(const key of ['joint','end'])for(let axis=0;axis<3;axis++){
  assert(Math.abs(scaled[i][key][axis]-p[axis]-(base[i][key][axis]-p[axis])*factor)<1e-8);
 }
 assert.equal(quadHangingTwigs(p,0,()=>4,()=>false,factor).length,0);
 assert.equal(quadHangingTwigs(p,0,()=>0,()=>true,factor).length,0);
 assert.equal(quadHangingTwigs(p,0,()=>0,()=>false,NaN).length,0);
 if(T){
  const point=[34.04,-208.26], [x,z]=point;
  const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[x-12,z-12],[x+12,z-12],[x+12,z+12],[x-12,z+12],[x-12,z-12]]}],trees:[{point,tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[]};
  const matrix=new T.Matrix4(),v=new T.Vector3(),rot=new T.Quaternion(),s=new T.Vector3();
  for(const season of ['spring','summer','autumn','winter']){
   const group=createQuadDistrict(T,map,{heightAt:()=>30,season});
   const wood=group.getObjectByName('Yoshino trunks and branches');
   let fine=0;
   for(let i=0;i<wood.count;i++){wood.getMatrixAt(i,matrix);matrix.decompose(v,rot,s);if(s.x<.025){assert(Math.min(Math.abs(s.x-.023*factor),Math.abs(s.x-.012*factor))<1e-6);fine++;}}
   assert(fine>0);
   const crown=group.getObjectByName('Yoshino seasonal crowns');
   if(season==='winter'){assert.equal(crown,undefined);continue;}
   let pendant=0;
   for(let i=0;i<crown.count;i++){crown.getMatrixAt(i,matrix);matrix.decompose(v,rot,s);if(s.x<.3){assert(Math.abs(s.x-(season==='autumn'?.22:.28)*factor)<1e-6);pendant++;}}
   assert(pendant>0);
  }
 }
 console.log('Proportional southwest branchlets: fixed DEM clearance and seasonal scale');
}


// Central crown support is tapered, connected, terrain checked and seasonal.
{
 const {quadCrownLeader}=await import('./index.js');
 const fork=[0,32.1,0],tip=[0,36,0],flat=()=>30;
 const rows=quadCrownLeader(fork,tip,0,flat);
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0][0],fork);
 assert.deepEqual(rows[0][1],rows[1][0]);
 assert.deepEqual(rows[1][1],tip);
 assert(rows[0][2]>rows[1][2]);
 assert.equal(quadCrownLeader(fork,tip,0,flat,x=>x>.1).length,0);
 assert.equal(quadCrownLeader(fork,tip,0,x=>x>.1?NaN:30).length,0);
 assert.equal(quadCrownLeader(fork,tip,0,flat,()=>false,NaN).length,0);
 const small=quadCrownLeader(fork,tip,0,flat,()=>false,.69/.95);
 assert(Math.abs(small[0][2]-.12*.69/.95)<1e-9);
 if(T){
  const a=createQuadDistrict(T,w,{heightAt:flat,season:'spring',crownLod:true});
  const b=createQuadDistrict(T,w,{heightAt:flat,season:'winter',crownLod:true});
  const wood=a.getObjectByName('Yoshino trunks and branches'),winter=b.getObjectByName(wood.name);
  assert.deepEqual(wood.instanceMatrix.array,winter.instanceMatrix.array);
  const crown=a.getObjectByName('Yoshino seasonal crowns'),m=new T.Matrix4(),axis=new T.Vector3(),tip=new T.Vector3(),p=new T.Vector3();
  let leaders=0;
  for(let i=0;i<wood.count;i++){
   wood.getMatrixAt(i,m);
   if(Math.abs(axis.setFromMatrixColumn(m,0).length()-.065)>1e-6)continue;
   axis.setFromMatrixColumn(m,1);
   tip.setFromMatrixPosition(m).addScaledVector(axis,.5);
   let match=false;
   for(let j=0;j<crown.count;j++){crown.getMatrixAt(j,m);if(p.setFromMatrixPosition(m).distanceTo(tip)<1e-5){match=true;break;}}
   assert(match);leaders++;
  }
  assert.equal(leaders,2);
 }
}


// A missing DEM sample or corrupt instance must not contaminate the grove
// bounding sphere. The shared factory can restore the same slot next frame.
{
 const {quadHideUnsupportedPetal,quadScaleAirbornePetal}=await import('./index.js');
 const make=()=>new Float32Array([.05,0,0,0,0,.05,0,0,0,0,1,0,10,32,20,1]);
 let m=make();
 assert.equal(quadHideUnsupportedPetal(m,30),false);
 assert(quadScaleAirbornePetal(m));
 assert(Math.abs(m[10]-.05)<1e-7);
 for(const height of [NaN,Infinity,-Infinity,undefined,null]){
  m=make();assert(quadHideUnsupportedPetal(m,height));
  assert(m.every(Number.isFinite));
  assert.equal(m[0]+m[5]+m[10],0);
  assert.deepEqual(Array.from(m.slice(12,15)),[10,32,20]);
 }
 for(let i=0;i<16;i++){
  m=make();m[i]=NaN;
  assert(quadHideUnsupportedPetal(m,30));
  assert(m.every(Number.isFinite));
  assert.equal(m[0]+m[5]+m[10],0);assert.equal(m[15],1);
 }
 m=make();assert.equal(quadHideUnsupportedPetal(m,30),false);assert(m[0]>0);
 console.log('Airborne petals: unsupported terrain and nonfinite transforms isolated');
}


// Main supporting branches use the same existing southwest scale as the
// crown, terminal twigs and central leader. The mapped tree site and
// season-independent wood batches are preserved.
if(T){
 for(const [point,factor] of [[[34.04,-208.26],.69/.95],[[40.34,-199.62],1]]){
  const [x,z]=point;
  const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[x-12,z-12],[x+12,z-12],[x+12,z+12],[x-12,z+12],[x-12,z-12]]}],trees:[{point,tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[]};
  const spring=createQuadDistrict(T,map,{heightAt:()=>30,season:'spring',crownLod:true});
  const winter=createQuadDistrict(T,map,{heightAt:()=>30,season:'winter',crownLod:true});
  assert.deepEqual(spring.userData.sites,[point]);
  const wood=spring.getObjectByName('Yoshino trunks and branches');
  assert.deepEqual(wood.instanceMatrix.array,winter.getObjectByName(wood.name).instanceMatrix.array);
  assert.equal(wood.instanceMatrix,spring.getObjectByName(wood.name+' distant').instanceMatrix);
  const matrix=new T.Matrix4(),axis=new T.Vector3(),color=new T.Color();
  for(const [shade,min,max,count] of [[0x52443c,.16,.21,5],[0x63534a,.08,.115,5],[0x806a5e,.04,.04,10]]){
   const target=new T.Color(shade);let found=0;
   // The two central leader pieces are tested separately above and share these tints.
   for(let i=0;i<wood.count-2;i++){
    wood.getColorAt(i,color);
    if(Math.abs(color.r-target.r)+Math.abs(color.g-target.g)+Math.abs(color.b-target.b)>1e-6)continue;
    wood.getMatrixAt(i,matrix);
    const radius=axis.setFromMatrixColumn(matrix,0).length();
    assert(radius>=min*factor-1e-6&&radius<=max*factor+1e-6);found++;
   }
   assert.equal(found,count);
  }
 }
 console.log('Southwest supporting limbs: proportional radius, stable sites and shared seasonal wood');
}


// A rotated, curled airborne petal straddling a real overlay-height step
// needs vertex clearance even when its centre meets the shared 13 cm floor.
if(T){
 const {quadAirborneFloorLift,quadPetalGeometry}=await import('./index.js');
 const geo=quadPetalGeometry(T,true),o=new T.Object3D(),v=new T.Vector3(),matrix=new T.Matrix4();
 const surface=x=>x>0?.123:0;
 o.position.set(-.002,.13,0);o.rotation.z=Math.PI/2;o.scale.setScalar(.062);o.updateMatrix();matrix.copy(o.matrix);
 const p=geo.attributes.position;
 let min=Infinity;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);min=Math.min(min,v.y-surface(v.x));}
 assert(min<0);
 const lift=quadAirborneFloorLift(T,geo,matrix,surface,0);
 assert(lift>0);
 const before=matrix.elements.slice();
 matrix.elements[13]+=lift;
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);assert(v.y>=surface(v.x)+.002-1e-8);}
 assert.deepEqual(matrix.elements.filter((_,i)=>i!==13),before.filter((_,i)=>i!==13));
 assert.equal(quadAirborneFloorLift(T,geo,matrix,surface,0),0);
 matrix.elements[13]=.01;assert(Math.abs(quadAirborneFloorLift(T,geo,matrix,()=>0,0)-.12)<1e-8);
 matrix.elements[13]=1;
 let calls=0;
 assert.equal(quadAirborneFloorLift(T,geo,matrix,()=>{calls++;return 0;},0,v,()=>0),0);
 assert.equal(calls,0);
 assert(Number.isNaN(quadAirborneFloorLift(T,geo,matrix,()=>0,NaN)));
 geo.dispose();
 console.log('Airborne petal vertex clearance: raised overlay, centre floor, no high-altitude surface queries');
}


// The shared factory emits 11 consecutive slots per tree. Fit only the
// smaller southwest crowns, preserving petal dimensions and the DEM floor.
{
 const {quadAirborneCrownPosition}=await import('./index.js');
 const e=[1,0,0,0,0,1,0,0,0,0,1,0,4,35,6,1];
 assert.equal(quadAirborneCrownPosition(e,[0,0],()=>30,30,.5),30);
 assert.deepEqual(e.slice(0,12),[1,0,0,0,0,1,0,0,0,0,1,0]);
 assert.equal(e[12],2);assert.equal(e[14],3);
 assert(Math.abs(e[13]-32.565)<1e-5);
 const before=e.slice();
 assert(Number.isNaN(quadAirborneCrownPosition(e,[0,0],()=>NaN,30,.5)));
 assert.deepEqual(e,before);
 assert.equal(quadAirborneCrownPosition(e,[0,0],()=>{throw Error('unexpected sample')},30,1),30);
 assert.deepEqual(e,before);
}


// Fallen petals use the same stock southwest stature rule as the crown.
// Preserve the seeded count, mapped site, and local DEM rather than flattening.
if(T){
 const {quadUpperCrownScale}=await import('./index.js');
 for(const point of [[34.04,-208.26],[40.34,-199.62]]){
  const [x,z]=point,scale=quadUpperCrownScale(x,z),heightAt=(u,v)=>30+(u-x)*.1-(v-z)*.05;
  const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[x-12,z-12],[x+12,z-12],[x+12,z+12],[x-12,z+12],[x-12,z-12]]}],trees:[{point,tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[]};
  const group=createQuadDistrict(T,map,{heightAt,season:'spring'});
  const petals=group.getObjectByName('Fallen cherry petals'),matrix=new T.Matrix4(),p=new T.Vector3();
  assert.deepEqual(group.userData.sites,[point]);assert.equal(petals.count,80);
  let max=0;
  for(let i=0;i<petals.count;i++){
   petals.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
   const r=Math.hypot(p.x-x,p.z-z);max=Math.max(max,r);
   assert(r>=.5-1e-4&&r<=.5+4.2*scale+1e-4);
   assert(matrix.elements.every(Number.isFinite));assert(p.y>=heightAt(p.x,p.z));
  }
  assert(max>.5+4.2*scale*.9);
 }
 console.log('Fallen petals: southwest crown-scaled scatter, stable count and DEM contact');
}


// Rotate the stock bark pattern around each existing limb axis, without
// reseeding the geometry when a neighbouring inventory record moves.
if(T){
 const woodName='Yoshino trunks and branches';
 const build=(map,season)=>createQuadDistrict(T,map,{heightAt:slope,season}).getObjectByName(woodName);
 const a=build(w,'spring'),b=build(w,'winter'),c=build({...w,trees:w.trees.slice().reverse()},'spring');
 assert.equal(a.count,b.count);assert.deepEqual(a.instanceMatrix.array,b.instanceMatrix.array);
 assert.deepEqual(a.instanceColor.array,b.instanceColor.array);
 const sortedRows=mesh=>Array.from({length:mesh.count},(_,i)=>Array.from(mesh.instanceMatrix.array.slice(i*16,i*16+16)).join(',')).sort();
 assert.deepEqual(sortedRows(a),sortedRows(c));
 const up=new T.Vector3(0,1,0),x=new T.Vector3(1,0,0),matrix=new T.Matrix4(),axis=new T.Vector3(),radial=new T.Vector3(),baseline=new T.Vector3(),q=new T.Quaternion();
 let rotated=0;
 for(let i=0;i<a.count;i++){
  a.getMatrixAt(i,matrix);
  axis.setFromMatrixColumn(matrix,1).normalize();
  radial.setFromMatrixColumn(matrix,0).normalize();
  baseline.copy(x).applyQuaternion(q.setFromUnitVectors(up,axis));
  assert(Math.abs(axis.dot(radial))<1e-6);
  if(radial.distanceTo(baseline)>1e-4)rotated++;
 }
 assert.equal(rotated,a.count);
 console.log('Quad bark axial roll: distinct radial orientation, unchanged seasonal geometry and map order');
}


// Static draped surface broad phase must preserve exact nearest hits, including
// transformed meshes, coincident edges and the vertical ray interval.
if(T){
 const {quadSurfaceSampler}=await import('./index.js');
 const make=(y,x)=>{const mesh=new T.Mesh(new T.PlaneGeometry(4,4).rotateX(-Math.PI/2),new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.position.set(x,y,0);return mesh;};
 const lawn=make(.075,0),brick=make(.123,0),remote=make(.123,20);
 const root=new T.Group();root.position.set(2,3,4);root.rotation.y=.3;root.add(lawn,brick,remote);
 let remoteCalls=0;const raycast=remote.raycast;remote.raycast=function(...args){remoteCalls++;return raycast.apply(this,args);};
 const sample=quadSurfaceSampler(T,[lawn,brick,remote]);
 const near=new T.Vector3(0,0,0).applyMatrix4(root.matrixWorld);
 assert(Math.abs(sample(near.x,near.z,3)-3.123)<1e-6);
 assert.equal(remoteCalls,0);
 assert.equal(sample(near.x,near.z,8),null);
 assert.equal(remoteCalls,0);
 const far=new T.Vector3(20,0,0).applyMatrix4(root.matrixWorld);
 assert(Math.abs(sample(far.x,far.z,3)-3.123)<1e-6);
 assert.equal(remoteCalls,1);
 assert.equal(sample(NaN,0,0),null);
 console.log('Quad overlay broad phase: exact transformed surface and vertical interval');
}


// At an exact fade endpoint, the stock factory retains unit depth despite
// zero planar area. The invisible instance must not trigger a DEM sample
// or enlarge the rendered bounds; its next nonzero frame must reappear.
if(T){
 const {quadCollapseFadedPetal}=await import('./index.js');
 const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[-28,-65],[28,-65],[28,65],[-28,65],[-28,-65]]}],trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[],treeRows:[]};
 const scene=new T.Scene();let remoteQueries=0,mesh,phase=0;
 const heightAt=(x,z)=>{if(x>100)remoteQueries++;return 30;};
 const addQuadLandscape=(t,s,w)=>({stats:{trees:0,replacedTreeNodes:0,petals:0},landcoverData:w,update(){}});
 const addFallingPetals=(t,g)=>{
  mesh=new t.InstancedMesh(new t.BoxGeometry(1,1,1),new t.MeshStandardMaterial(),2);
  mesh.name='Falling Yoshino petals';g.add(mesh);
  const o=new t.Object3D();
  const write=()=>{
   o.position.set(-20,32,10);o.scale.set(.04,.04,1);o.updateMatrix();mesh.setMatrixAt(0,o.matrix);
   o.position.set(phase===0?300:-19,32,10);o.scale.set(phase===0?0:.04,phase===0?0:.04,1);o.updateMatrix();mesh.setMatrixAt(1,o.matrix);
  };
  write();return {count:2,update(dt){if(dt>0)phase++;write();}};
 };
 const res=replaceQuadLandscapeTrees(T,scene,map,{heightAt,ground:{},crownLod:false,addQuadLandscape,addFallingPetals});
 assert.equal(remoteQueries,0);
 assert(mesh.boundingSphere.radius<1);
 assert.equal(res.stats.quadYoshino,1);assert.equal(res.stats.quadAirbornePetals,2);
 const mat=new T.Matrix4();mesh.getMatrixAt(1,mat);
 assert(mat.elements.slice(0,11).every(v=>v===0));
 res.update(.1,{x:-20,z:10});mesh.getMatrixAt(1,mat);
 assert(mat.elements[0]>.03&&mat.elements[10]>.03);
 assert(mesh.boundingSphere.radius>.4&&mesh.boundingSphere.radius<2);
 for(let i=0;i<16;i++){
  const e=new T.Matrix4().elements;e[0]=e[5]=0;e[i]=NaN;
  assert.equal(quadCollapseFadedPetal(e),false);
 }
 console.log('Exact petal fade: no remote DEM lookup or invisible bounds; next frame restored');
}


// A terminal branch supports its own crown and pendant twigs. Reject a
// missing/obstructed DEM sample even between clear endpoints, including
// the embedded branch start. The actual placement uses the original seed.
{
 const {quadTerminalClear}=await import('./index.js');
 const a=[2,5,3],b=[3,5.7,3.2],flat=()=>0;
 assert(quadTerminalClear(a,b,flat));
 assert(!quadTerminalClear(a,b,()=>NaN));
 assert(!quadTerminalClear(a,b,()=>5));
 assert(!quadTerminalClear(a,b,flat,()=>true));
 assert(!quadTerminalClear(a,b,flat,()=>false,0));
 assert(!quadTerminalClear(a,[3,NaN,3],flat));
 for(const scale of [1,.69/.95,.5]){
  const start=quadBranchStart(a,b,.04*scale);
  const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-start[0],b[2]-start[2])/.1));
  for(let i=0;i<=steps;i++){
   const x=start[0]+(b[0]-start[0])*i/steps,z=start[2]+(b[2]-start[2])*i/steps;
   const hit=(u,v)=>Math.hypot(u-x,v-z)<.00001;
   assert(!quadTerminalClear(a,b,flat,hit,scale));
   assert(!quadTerminalClear(a,b,(u,v)=>hit(u,v)?NaN:0,()=>false,scale));
   assert(!quadTerminalClear(a,b,(u,v)=>hit(u,v)?5:0,()=>false,scale));
  }
 }
 console.log('Terminal crown supports: embedded start, intermediate DEM and obstacle checks');
}


if(T){
 const map={...w,roads:[],buildings:[],trees:[{point:[-20,10],tags:{species:'Yoshino Cherry'}}]};
 const opts={heightAt:()=>30,season:'spring'};
 const a=createQuadDistrict(T,map,opts);
 // Synthetic predicate isolates the new terminal-support clearance only.
 const b=createQuadDistrict(T,map,{...opts,blocked:(x,z,r)=>Math.abs(r-.04*1.145)<1e-10});
 const wood='Yoshino trunks and branches',crown='Yoshino seasonal crowns',petals='Fallen cherry petals';
 assert.deepEqual(a.userData.sites,b.userData.sites);
 assert.equal(a.getObjectByName(wood).count-b.getObjectByName(wood).count,50);
 assert.equal(a.getObjectByName(crown).count,31);
 assert.equal(b.getObjectByName(crown).count,1);
 assert.deepEqual(a.getObjectByName(petals).instanceMatrix.array,b.getObjectByName(petals).instanceMatrix.array);
 console.log('Rejected terminal supports remove their dependent geometry without shifting fallen petals');
}


// A rejected central leader must suppress only its own crown; preserve
// mapped trees, the remaining branch/crown transforms and seeded petals.
if(T){
 const {quadUpperCrownScale}=await import('./index.js');
 const flat=()=>30,names=['Yoshino trunks and branches','Yoshino seasonal crowns','Fallen cherry petals'];
 const map={...w,roads:[],buildings:[],trees:w.trees.slice(0,1)};
 const scale=quadUpperCrownScale(...map.trees[0].point);
 const blocked=(x,z,r)=>Math.abs(r-.12*scale*1.145)<1e-9;
 for(const season of ['spring','summer','autumn','winter']){
  const original=createQuadDistrict(T,map,{heightAt:flat,season});
  const filtered=createQuadDistrict(T,map,{heightAt:flat,season,blocked});
  assert.deepEqual(filtered.userData.sites,original.userData.sites);
  assert.equal(filtered.userData.treeCount,1);
  const fullWood=original.getObjectByName(names[0]),wood=filtered.getObjectByName(names[0]);
  assert.equal(fullWood.count-wood.count,2);
  assert.deepEqual(wood.instanceMatrix.array,fullWood.instanceMatrix.array.slice(0,wood.count*16));
  if(season!=='winter'){
   const full=original.getObjectByName(names[1]),crown=filtered.getObjectByName(names[1]);
   assert.equal(full.count-crown.count,1);
   assert.deepEqual(crown.instanceMatrix.array,full.instanceMatrix.array.slice(0,crown.count*16));
   assert.deepEqual(crown.instanceColor.array,full.instanceColor.array.slice(0,crown.count*3));
  }else assert.equal(filtered.getObjectByName(names[1]),undefined);
  if(season==='spring'){
   const full=original.getObjectByName(names[2]),petals=filtered.getObjectByName(names[2]);
   assert.deepEqual(petals.instanceMatrix.array,full.instanceMatrix.array);
  }
 }
 console.log('Quad central leader: rejected support suppresses only its crown, preserves mapped sites and seeded petals');
}


// A rejected first pendant twig must not promote the second twig into the
// autumn crown. Preserve its original seeded side and every surviving transform.
{
 for(const scale of [1,.69/.95,.5]){
  const tip=[2,6,3],angle=0,flat=()=>0;
  const both=quadHangingTwigs(tip,angle,flat,()=>false,scale);
  assert.deepEqual(both.map(t=>t.index),[0,1]);
  for(const rejected of both){
   const [x,,z]=rejected.end;
   const remaining=quadHangingTwigs(tip,angle,flat,(u,v)=>Math.hypot(u-x,v-z)<.001,scale);
   assert.deepEqual(remaining,[both[1-rejected.index]]);
   assert.equal(remaining.filter(t=>t.index===0).length,rejected.index===0?0:1);
  }
 }
}
if(T){
 const map={...w,trees:[{point:[-20,10],tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[],treeRows:[]};
 const opts={heightAt:()=>30,season:'autumn'};
 const name='Yoshino seasonal crowns';
 const original=createQuadDistrict(T,map,opts).getObjectByName(name);
 // The first pendant cluster follows the first terminal lobe. The twig's
 // final 28 cm span is sampled in three steps with half-step clearance.
 const pendant=new T.Matrix4();
 original.getMatrixAt(1,pendant);
 assert(Math.abs(new T.Vector3().setFromMatrixScale(pendant).x-.22)<1e-6);
 const {x,z}=new T.Vector3().setFromMatrixPosition(pendant);
 const blocked=(u,v,r)=>Math.abs(r-(.12+.28/6))<1e-8&&Math.hypot(u-x,v-z)<.001;
 const filtered=createQuadDistrict(T,map,{...opts,blocked}).getObjectByName(name);
 const rows=m=>Array.from({length:m.count},(_,i)=>Array.from(m.instanceMatrix.array.slice(i*16,i*16+16)).join(','));
 assert.equal(original.count,21);
 assert.equal(filtered.count,20);
 assert.deepEqual(rows(filtered),rows(original).filter((_,i)=>i!==1));
 console.log('Autumn pendant crown: blocked first twig cannot promote the second seeded cluster');
}


// If both primary limb routes are blocked, omit their attached terminal
// branches and crown clusters but consume the same seeded random draws.
if(T){
 const map={...w,trees:[{point:[-20,10],tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[],treeRows:[]};
 const wood='Yoshino trunks and branches',crown='Yoshino seasonal crowns',petals='Fallen cherry petals';
 for(const season of ['spring','summer','autumn','winter']){
  const opts={heightAt:()=>30,season};
  // Primary inner spans add at most half a 10 cm sample step to 25 cm.
  const a=createQuadDistrict(T,map,opts),b=createQuadDistrict(T,map,{...opts,blocked:(x,z,r)=>r>=.25&&r<=.30+1e-9});
  assert.deepEqual(a.userData.sites,b.userData.sites);
  assert.equal(a.getObjectByName(wood).count-b.getObjectByName(wood).count,60);
  if(season!=='winter')assert.equal(b.getObjectByName(crown).count,1);
  if(season==='spring')assert.deepEqual(a.getObjectByName(petals).instanceMatrix.array,b.getObjectByName(petals).instanceMatrix.array);
 }
 console.log('Rejected primary limbs suppress their dependent geometry without changing mapped trees or petal scatter');
}


// Check the actual embedded start of each woody pendant segment, not just
// the nominal tip-to-joint and joint-to-end spans. Preserve all clear twigs.
{
 for(const scale of [1,.69/.95,.5]){
  const tip=[2,6,3],flat=()=>0;
  const base=quadHangingTwigs(tip,0,flat,()=>false,scale);
  assert.equal(base.length,2);
  for(const twig of base)for(const [a,b,r] of [[tip,twig.joint,.023*scale],[twig.joint,twig.end,.012*scale]]){
   const [x,,z]=quadBranchStart(a,b,r);
   const hit=(u,v)=>Math.hypot(u-x,v-z)<1e-7;
   const expected=[base[1-twig.index]];
   assert.deepEqual(quadHangingTwigs(tip,0,flat,hit,scale),expected);
   assert.deepEqual(quadHangingTwigs(tip,0,(u,v)=>hit(u,v)?NaN:0,()=>false,scale),expected);
   assert.deepEqual(quadHangingTwigs(tip,0,(u,v)=>hit(u,v)?5:0,()=>false,scale),expected);
  }
 }
 console.log('Pendant woody overlap: actual embedded spans reject blocked, missing or high DEM samples');
}


// Actual scaled primary cylinder cap and nominal joint regression.
{
 const {quadArchJoint}=await import('./index.js');

 const fork=[0,32.1,0],joint=[2,33,0],tip=[4,34,0],flat=()=>30;
 for(const scale of [1,.69/.95,.5]){
  const inner=.17*scale,outer=.09*scale;
  const bend=quadArchJoint(fork,joint,tip,0,1,flat,()=>false,inner,outer);
  for(const [a,b,r] of [[fork,bend,inner],[bend,tip,outer]]){
   const [x,,z]=quadBranchStart(a,b,r);
   const hit=(u,v)=>Math.hypot(u-x,v-z)<1e-8;
   assert.deepEqual(quadArchJoint(fork,joint,tip,0,1,flat,hit,inner,outer),joint);
   assert.deepEqual(quadArchJoint(fork,joint,tip,0,1,(u,v)=>hit(u,v)?NaN:30,()=>false,inner,outer),joint);
   assert.deepEqual(quadArchJoint(fork,joint,tip,0,1,(u,v)=>hit(u,v)?40:30,()=>false,inner,outer),joint);
  }
  const forkHit=(u,v)=>Math.hypot(u-fork[0],v-fork[2])<1e-8;
  assert.deepEqual(quadArchJoint(fork,joint,tip,0,1,flat,forkHit,inner,outer),null);
  assert.deepEqual(quadArchJoint(fork,joint,tip,0,1,(u,v)=>forkHit(u,v)?NaN:30,()=>false,inner,outer),null);
 }

 console.log('Primary limb caps and nominal connections checked at all crown scales');
}


// The embedded cylinder's sampling grid may skip its nominal connection.
// Check that point using the individual cylinder radius, including a central
// leader's second span whose parent uses a different clearance radius.
{
 const {quadCrownLeader,quadTerminalClear}=await import('./index.js');
 const a=[2,5,3],b=[3,5.7,3.2],tip=[2.4,8,3.5],flat=()=>0;
 for(const scale of [1,.69/.95,.5]){
  const leader=quadCrownLeader(a,tip,.5,flat,()=>false,scale);
  assert.equal(leader.length,2);
  assert(quadTerminalClear(a,b,flat,()=>false,scale));
  for(const [p,,radius] of leader){
   const hit=(x,z,r)=>Math.hypot(x-p[0],z-p[2])<1e-8&&Math.abs(r-radius*1.145)<1e-10;
   assert.equal(quadCrownLeader(a,tip,.5,flat,hit,scale).length,0);
  }
  const hit=(x,z)=>Math.hypot(x-a[0],z-a[2])<1e-8;
  for(const [height,blocked] of [[flat,hit],[(x,z)=>hit(x,z)?NaN:0,()=>false],[(x,z)=>hit(x,z)?5:0,()=>false]]){
   assert(!quadTerminalClear(a,b,height,blocked,scale));
   assert.equal(quadCrownLeader(a,tip,.5,height,blocked,scale).length,0);
  }
 }
 console.log('Central leader and terminal limb nominal connection clearance');
}


// A mapped Quad record rejected by the mature renderer must not leak into
// the legacy tree renderer or the generic landcover pass.
if(T){

 const cherry=(id,point)=>({id,point,tags:{species:'Yoshino Cherry'}});
 const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[-28,-65],[28,-65],[28,65],[-28,65],[-28,-65]]}],
  trees:[cherry(1,[-20,10]),cherry(2,[0,12]),cherry(3,[20,-10]),cherry(4,[85,10]),{id:5,point:[-19,10],tags:{species:'fir'}},cherry(6,[-10,-30])],
  roads:[{tags:{highway:'footway'},points:[[0,-90],[0,90]]}],buildings:[{points:[[-12,-32],[-8,-32],[-8,-28],[-12,-28],[-12,-32]]}],treeRows:[]};
 const heightAt=(x,z)=>x===20&&z===-10?NaN:30;
 const blocked=()=>false,ground={};
 const legacy=(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,lawns:0,petals:0}});
 const result=replaceQuadLandscapeTrees(T,new T.Scene(),map,{heightAt,blocked,ground,addQuadLandscape:legacy});
 assert.deepEqual(result.landcoverData.trees.map(t=>t.id),[4,5]);
 assert.equal(result.stats.quadYoshino,1);
 assert.equal(result.stats.quadRejectedTreeNodes,3);
 assert.equal(result.stats.replacedTreeNodes,4);
 assert.equal(result.landcoverBlocked(-19,10,.8),false);
 assert.equal(result.landcoverBlocked(-20,10,.8),true);
 assert.equal(result.landcoverData.roads,map.roads);
 assert.equal(result.landcoverData.buildings,map.buildings);
 assert.equal(result.landcoverData.treeRows,map.treeRows);
 assert.equal(map.trees.length,6);
 const emptyScene=new T.Scene();
 const empty=replaceQuadTrees(T,emptyScene,map,{heightAt:()=>NaN});
 assert.equal(empty.group.userData.treeCount,0);
 assert.equal(empty.group.userData.rejectedTreeNodes,4);
 assert.deepEqual(empty.world.trees.map(t=>t.id),[4,5]);
 assert.equal(emptyScene.children.length,0);
 const invalid={...map,areas:[]};
 assert.equal(replaceQuadTrees(T,new T.Scene(),invalid,{heightAt}).world,invalid);
 const fallback=replaceQuadLandscapeTrees(T,new T.Scene(),map,{heightAt,blocked,addQuadLandscape:legacy});
 assert.equal(fallback.landcoverData,map);
 assert.equal(fallback.landcoverBlocked,blocked);

 console.log('Quad rejected candidates: road/building/DEM guard survives legacy composition, inventory preserved');
}


// Even when all mapped cherries fail the DEM guard, estimated row/woodland
// proxies must not repopulate their locations. Exact neighbouring nodes win.
{
 const cherry=(id,point)=>({id,point,tags:{species:'Yoshino cherry'}});
 const map={...w,roads:[],buildings:[],trees:[cherry(1,[-20,10]),cherry(2,[20,-10]),
  {id:3,point:[-19,10],tags:{species:'fir'}}],
  treeRows:[{id:4,points:[[20,-14],[20,14]],tags:{genus:'Prunus'}}]};
 // The zero-tree path needs no GPU or Three.js dependency.
 const stub={Group:class{constructor(){this.userData={};}}};
 const scene={add(){throw Error('Invalid DEM must not create a cherry mesh');}};
 const result=replaceQuadTrees(stub,scene,map,{heightAt:()=>NaN});
 assert.equal(result.group.userData.treeCount,0);
 assert.equal(result.group.userData.rejectedTreeNodes,2);
 assert.deepEqual(result.world.trees.map(t=>t.id),[3]);
 assert.equal(result.world.treeRows,map.treeRows);
 assert.equal(map.trees.length,3);
 assert.equal(result.landcoverBlocked(20,-10,.8),true);
 assert.equal(result.landcoverBlocked(23.99,-10,.8),true);
 assert.equal(result.landcoverBlocked(24,-10,.8),false);
 assert.equal(result.landcoverBlocked(-19,10,.8),false);
 const placementUrl=new URL('../../systems/tree-placement.js',import.meta.url);
 const {selectTreeLocations}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(placementUrl)).toString('base64'));
 // Midpoint samples of the 28 m row at the shared 8 m spacing.
 const sampleRow=(points,spacing,place)=>{
  assert.equal(spacing,8);
  for(let z=points[0][1]+spacing/2;z<points[1][1];z+=spacing)place(20,z);
 };
 const placed=selectTreeLocations(result.world.trees,result.world.treeRows,result.landcoverBlocked,sampleRow);
 assert.deepEqual(placed.map(t=>t.point),[[-19,10],[20,-2],[20,6]]);
 console.log('Rejected Quad planting sites exclude estimated proxies without removing mapped neighbours');
}


// A DEM-rejected candidate cannot reserve a duplicate ID or the existing
// 5 cm exact-node clearance before a later usable mapped candidate.
{
 const cherry=(id,point)=>({id,point,tags:{species:'Yoshino cherry'}});
 const fixture={...w,roads:[],buildings:[],trees:[
  cherry(1,[-20,10]),cherry(1,[-20.02,10]),
  cherry(2,[20,-10]),cherry(3,[20.02,-10]),cherry(4,[10,30])
 ]};
 const expected=[[-20.02,10],[20.02,-10],[10,30]];
 for(const bad of [NaN,Infinity,-Infinity]){
  const heightAt=x=>x===-20||x===20?bad:30;
  assert.deepEqual(quadTreeSites(fixture,{heightAt}),expected);
 }
 assert.deepEqual(quadTreeSites(fixture,{heightAt:()=>30}),quadTreeSites(fixture));
 assert.deepEqual(quadTreeSites(fixture,{heightAt:()=>NaN}),[]);
 assert.deepEqual(quadTreeSites(fixture,{heightAt:x=>x===-20||x===20?NaN:30,blocked:x=>x===-20.02}),[[20.02,-10],[10,30]]);
 if(T){
  const grove=createQuadDistrict(T,fixture,{heightAt:x=>x===-20||x===20?NaN:30});
  assert.deepEqual(grove.userData.sites,expected);
  assert.deepEqual(grove.userData.osmTreeIds,[1,3,4]);
 }
 console.log('Quad DEM validation precedes duplicate ID and proximity reservation');
}


// Airborne particles must inherit the exact accepted record and order, not
// the first source node found at an accepted coordinate. The shared factory
// seeds its animation by OSM ID.
if(T){
 const cherry=(id,point)=>({id,point,tags:{species:'Yoshino cherry'}});
 const map={...w,roads:[],buildings:[],trees:[
  cherry(1,[-20,10]),cherry(1,[20,-10]),cherry(3,[10,30]),
  cherry(2,[20,-10]),cherry(undefined,[-10,-30])
 ]};
 let accepted;
 const legacy=(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,lawns:0,petals:0}});
 const result=replaceQuadLandscapeTrees(T,new T.Scene(),map,{
  heightAt:()=>30,ground:{},addQuadLandscape:legacy,
  addFallingPetals:(t,g,nodes)=>{accepted=nodes;return null;}
 });
 assert.deepEqual(accepted,[map.trees[0],map.trees[2],map.trees[3],map.trees[4]]);
 assert.equal(result.stats.quadYoshino,4);
 assert.equal(map.trees.length,5);
 assert.equal(result.landcoverData.trees.length,0);
 console.log('Airborne petals preserve accepted OSM record identity and order');
}

// Compare the Quad adapter against the actual shared street renderer's
// side-tag precedence and directed right normal, including reversed ways.
{
 const streetSource=readFileSync(new URL('../../systems/streets.js',import.meta.url),'utf8');
 const start=streetSource.indexOf('export function sidewalkSigns(');
 const end=streetSource.indexOf('\n}',start)+2;
 const {sidewalkSigns}=await import('data:text/javascript;base64,'+Buffer.from(streetSource.slice(start,end)).toString('base64'));
 const values=[undefined,'yes','no','left','right','both','separate'];
 for(const side of values)for(const both of values)for(const left of values)for(const right of values){
  const tags={highway:'residential',sidewalk:side,'sidewalk:both':both,'sidewalk:left':left,'sidewalk:right':right};
  for(const [a,b] of [[[0,0],[0,20]],[[0,20],[0,0]],[[-10,0],[10,0]],[[10,0],[-10,0]]]){
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   const offset=(p,sign,d)=>[p[0]-dz/len*sign*d,p[1]+dx/len*sign*d];
   const expected=[[a,b,3,.055]];
   for(const sign of sidewalkSigns(tags)){
    expected.push([offset(a,sign,3.85),offset(b,sign,3.85),.85,.085]);
    expected.push([offset(a,sign,3.075),offset(b,sign,3.075),.075,.11]);
   }
   assert.deepEqual(quadRoadSegments({roads:[{tags,points:[a,b]}]},[0,0],50,true),expected);
  }
 }
 console.log('Quad sidewalk strips match shared SNU-derived direction and tag precedence');
}


// The shared renderer fills the outside of a curved road with a DEM fan.
// Fallen petals at those corners must use the fan, not the underlying turf.
{
 const source=readFileSync(new URL('../../systems/streets.js',import.meta.url),'utf8');
 const start=source.indexOf('function addRibbonBend('),end=source.indexOf('\n}',start)+2;
 const code='let ring;const appendStreetTriangles=(dest,p)=>{ring=p;};'+source.slice(start,end)+';export function expected(a,b,c,r){ring=undefined;addRibbonBend(null,a,b,c,r,null,null,null);return ring;}';
 const {expected}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
 for(const angle of [0,.01,.03,.25,.8,Math.PI/2,2,3,Math.PI-.02,-.01,-.03,-.25,-.8,-Math.PI/2,-2,-3,-Math.PI+.02]){
  for(const kind of ['footway','service','residential']){
   const a=[-10,0],b=[0,0],c=[10*Math.cos(angle),10*Math.sin(angle)];
   const world={roads:[{tags:{highway:kind,width:'4',sidewalk:'no'},points:[a,b,c]}]};
   const rows=quadRoadSegments(world,[0,0],50,true),fan=expected(a,b,c,2);
   assert.deepEqual(rows.filter(v=>v[4]).map(v=>v[4]),fan?[fan]:[]);
   assert.equal(quadRoadSegments(world,[0,0],50).length,2);
   const local=quadGroveRoadSurfaces(world,[[0,0]])[0];
   for(let x=-2.5;x<=2.5;x+=.25)for(let z=-2.5;z<=2.5;z+=.25){
    assert(quadPetalLift(x,z,rows)>=quadPetalLift(x,z,rows.filter(v=>!v[4])));
    assert.equal(quadPetalLift(x,z,local),quadPetalLift(x,z,rows));
   }
  }
 }
 const fixture={roads:[{tags:{highway:'footway',width:'4'},points:[[-10,0],[0,0],[0,10]]}]};
 const rows=quadRoadSegments(fixture,[0,0],50,true);
 assert.equal(quadPetalLift(1.3,-1.3,rows.filter(v=>!v[4])),.045);
 assert.equal(quadPetalLift(1.3,-1.3,rows),.065);
 assert.equal(quadPetalLift(2,-2,rows),.045);
 console.log('Quad fallen petals follow shared street bend fan and preserve placement clearance');
}


// The actual curled petal vertices can overlap the shared pavement even
// when the centre has only turf clearance. Retain the centre bias and
// check the existing road/curb/fan support at each vertex.
{
 const {quadPetalSupportLift}=await import('./index.js');
 const vertex={fromBufferAttribute(p,i){[this.x,this.y,this.z]=p.rows[i];return this;},applyMatrix4(){return this;}};
 const geometry={attributes:{position:{count:2,rows:[[1.99,30.065,0],[2.07,30.065,0]]}}};
 const strips=quadRoadSegments({roads:[{tags:{highway:'footway',width:'4'},points:[[0,-10],[0,10]]}]},[0,0],50,true);
 const center=quadPetalLift(2.03,0,strips),height=()=>30;
 assert.equal(center,.045);
 assert.equal(quadPetalSupportLift(null,geometry,null,height,center,vertex),0);
 assert(Math.abs(quadPetalSupportLift(null,geometry,null,height,(x,z)=>Math.max(center,quadPetalLift(x,z,strips)),vertex)-.002)<1e-9);
 for(const type of ['footway','service','residential'])for(const angle of [0,.25,.8,Math.PI/2,2,-.25,-.8,-Math.PI/2]){
  const world={roads:[{tags:{highway:type,width:'4'},points:[[-10,0],[0,0],[10*Math.cos(angle),10*Math.sin(angle)]]}]};
  const all=quadRoadSegments(world,[0,0],50,true),local=quadGroveRoadSurfaces(world,[[0,0]])[0];
  for(let x=-3;x<=3;x+=.25)for(let z=-3;z<=3;z+=.25){
   const center=quadPetalLift(x,z,local),bias=(px,pz)=>Math.max(center,quadPetalLift(px,pz,local));
   const rows=[[x-.04,30+center+.01,z],[x+.04,30+center+.01,z],[x,30+center+.01,z-.04],[x,30+center+.01,z+.04]];
   const geo={attributes:{position:{count:4,rows}}};
   const prev=quadPetalSupportLift(null,geo,null,height,center,vertex),lift=quadPetalSupportLift(null,geo,null,height,bias,vertex);
   assert(lift+1e-9>=prev);
   for(const [px,py,pz] of rows)assert(py+lift+1e-5>=30+Math.max(center,quadPetalLift(px,pz,all))+.002);
  }
 }
 console.log('Quad petal vertices follow raised road edges without reducing existing clearance');
}


// Compare the bark normals with numerical tangents of the existing
// tapered radial profile, at both near and far detail levels.
if(T){
 const grove=createQuadDistrict(T,w,{heightAt:()=>30,crownLod:true});
 const lod=grove.getObjectByName('Yoshino wood LOD');
 const surface=(a,y)=>{
  const t=y+.5,r=(1-.46*t)*(1+.45*t*(1-t)*(1-t))*
   (1+.10*Math.cos(a*5)+.045*Math.sin(a*9+y*13));
  return new T.Vector3(r*Math.cos(a),y,r*Math.sin(a));
 };
 const eps=1e-5;
 for(const [mesh,radial,vertical] of [[lod.levels[0].object,12,4],[lod.levels[1].object,6,1]]){
  const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;
  for(let i=0;i<(radial+1)*(vertical+1);i++){
   const a=Math.atan2(p.getZ(i),p.getX(i)),y=p.getY(i);
   const ta=surface(a+eps,y).sub(surface(a-eps,y)).normalize();
   const ty=surface(a,y+eps).sub(surface(a,y-eps)).normalize();
   const normal=new T.Vector3().fromBufferAttribute(n,i);
   assert(Math.abs(normal.dot(ta))<1e-5);
   assert(Math.abs(normal.dot(ty))<1e-5);
   assert(Math.abs(normal.length()-1)<1e-6);
   assert(normal.x*Math.cos(a)+normal.z*Math.sin(a)>0);
  }
 }
 console.log('Quad bark normals match the existing tapered radial surface at both LODs');
}

// The Seattle terrain sampler clamps outside the DEM. Exact mesh grade
// failure must reject a petal rather than accept a fabricated edge normal.
{
 const points=[[0,50,0],[4,51,0],[0,52,4],[4,53,4]];
 const ground={parameters:{widthSegments:1,heightSegments:1},attributes:{position:{
  count:4,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]
 }}};
 const grade=quadTerrainGrade(ground);
 const height=(x,z)=>50+Math.max(0,Math.min(4,x))/4+Math.max(0,Math.min(4,z))/2;
 for(const [x,z] of [[-.01,2],[4.01,2],[2,-.01],[2,4.01],[-.01,-.01],[4.01,4.01]]){
  assert.equal(grade(x,z),null);
  assert.equal(quadPetalFrame(x,z,height,()=>false,.065,grade),null);
 }
 for(const [x,z] of [[0,0],[0,4],[4,0],[4,4],[2,2]]){
  const frame=quadPetalFrame(x,z,height,()=>false,.065,grade);
  assert(frame);
  assert(Math.abs(frame.normal[0]/frame.normal[1]+.25)<1e-9);
  assert(Math.abs(frame.normal[2]/frame.normal[1]+.5)<1e-9);
 }
 assert.equal(quadPetalFrame(2,2,height,()=>false,.065,()=>null),null);
 assert(quadPetalFrame(2,2,height,()=>false,.065));
 console.log('Exact DEM grade: clamped out-of-bounds samples rejected; valid edges and legacy fallback preserved');
}


 // A clamped shared navigation height is not evidence of rendered ground.
 // Apply the exact existing mesh support guard to tree records, roots and
 // the airborne factory, without changing the legacy height callback.
 {
  const {quadSupportedHeight}=await import('./index.js');
  const points=[[0,30,0],[4,31,0],[0,32,4],[4,33,4]];
  const ground={parameters:{widthSegments:1,heightSegments:1},attributes:{position:{
   count:4,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]
  }}};
  const height=(x,z)=>30+Math.max(0,Math.min(4,x))/4+Math.max(0,Math.min(4,z))/2;
  const supported=quadSupportedHeight(height,quadTerrainGrade(ground));
  for(const [x,z] of [[-1,2],[5,2],[2,-1],[2,5],[NaN,2],[2,Infinity]])assert(Number.isNaN(supported(x,z)));
  for(const [x,z] of [[0,0],[4,4],[0,4],[4,0],[2,2]])assert.equal(supported(x,z),height(x,z));
  assert.equal(quadSupportedHeight(height,null),height);
  const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[-2,-2],[6,-2],[6,6],[-2,6],[-2,-2]]}],trees:[
   {id:1,point:[-1,2],tags:{species:'Yoshino cherry'}},{id:2,point:[2,2],tags:{species:'Yoshino cherry'}}
  ]};
  assert.deepEqual(quadTreeSites(map,{heightAt:height}),[[-1,2],[2,2]]);
  assert.deepEqual(quadTreeSites(map,{heightAt:supported}),[[2,2]]);
  assert(quadRootSegments(.1,2,height,()=>false,Math.PI).length>quadRootSegments(.1,2,supported,()=>false,Math.PI).length);
  points[3][1]=NaN;assert(Number.isNaN(supported(2,2)));points[3][1]=33;
  if(T){
   const scene=new T.Scene();
   const grove=createQuadDistrict(T,map,{heightAt:height,ground,season:'winter'});
   assert.deepEqual(grove.userData.sites,[[2,2]]);
   let sampled=false;
   const result=replaceQuadLandscapeTrees(T,scene,map,{heightAt:height,ground,
    addQuadLandscape:(_T,_scene,data,h)=>{
     assert.equal(h,height);
     assert.deepEqual(data.trees,[]);
     return {landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}};
    },
    addFallingPetals:(_T,_group,nodes,h)=>{
     assert.deepEqual(nodes,[map.trees[1]]);
     assert(Number.isNaN(h(-1,2)));
     assert.equal(h(2,2),height(2,2));sampled=true;
     return null;
    }
   });
   assert(sampled);
   assert.equal(result.stats.quadYoshino,1);
   assert.equal(result.stats.quadRejectedTreeNodes,1);
  }
  console.log('Quad grove support: clamped heights cannot create unsupported trees, roots or airborne particles');
 }


// Airborne petals share the existing street/curb and fan support as well
// as the Quad lawn/brick meshes. No turf offset is added to bare DEM.
{
 const {quadAirborneSurfaceHeight}=await import('./index.js');
 const fixture={roads:[
  {tags:{highway:'residential',width:'6',sidewalk:'both'},points:[[0,-10],[0,10]]},
  {tags:{highway:'footway',width:'4'},points:[[10,0],[20,0],[20,10]]}
 ]};
 const strips=quadRoadSegments(fixture,[0,0],60,true);
 for(const [x,z,expected] of [[0,0,.055],[3.075,0,.11],[3.85,0,.085],[8,0,0],[21.3,-1.3,.065]]){
  assert(Math.abs(quadAirborneSurfaceHeight(x,z,30,strips,null)-(30+expected))<1e-9);
  assert(Math.abs(quadAirborneSurfaceHeight(x,z,30,strips,()=>30.123)-30.123)<1e-9);
  assert(Number.isNaN(quadAirborneSurfaceHeight(x,z,NaN,strips,()=>31)));
 }
 const edge={roads:[{tags:{highway:'footway',width:'2'},points:[[8.5,-10],[8.5,10]]}]};
 assert.equal(quadGroveRoadSurfaces(edge,[[0,0]])[0].length,0);
 assert.equal(quadGroveRoadSurfaces(edge,[[0,0]],8)[0].length,1);
 console.log('Quad airborne street support: curb, bend, overlay precedence, DEM fallback, flight envelope');
}


 // Preserve the factory's local fall height on both rising and falling
 // DEM, without moving X/Z, changing size, or inventing missing heights.
 {
  const {quadAirborneTerrainFollow}=await import('./index.js');
  for(const [spawn,local] of [[30,31],[31,30],[30,30],[30,30.021],[30,29.986],[NaN,30],[30,Infinity]]){
   const e=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,12,35,-8,1]),old=e.slice();
   const expected=Number.isFinite(spawn)&&Number.isFinite(local)?Math.fround(old[13]+local-spawn):old[13];
   assert.equal(quadAirborneTerrainFollow(e,spawn,local),expected!==old[13]);
   assert.equal(e[13],expected);
   for(let j=0;j<16;j++)if(j!==13)assert.equal(e[j],old[j]);
  }
  console.log('Quad airborne terrain-relative drift preserves all nonvertical matrix components');
 }

 // Verify the existing factory's sampled spawn order against a sloping
 // mapped fixture, including downhill motion above the floor-lift zone.
 if(T){
  const {cherryPetals}=await import('../../tests/fixtures/legacy-petals.mjs');
  const world={...w,roads:[],buildings:[],trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}},{id:2,point:[20,-10],tags:{species:'Yoshino Cherry'}}]};
  const h=(x,z)=>30+.25*x-.15*z,scene=new T.Scene();
  const effect=replaceQuadLandscapeTrees(T,scene,world,{heightAt:h,ground:{},
   addQuadLandscape:(t,s,data)=>({landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}}),addFallingPetals:cherryPetals});
  const mesh=scene.getObjectByName('Falling Yoshino petals'),rawGroup=new T.Group(),spawn=[];
  const raw=cherryPetals(T,rawGroup,world.trees,(x,z)=>{const y=h(x,z);spawn.push(y);return y;});
  const rawMesh=rawGroup.children[0],camera={x:0,z:0};
  assert.equal(spawn.length,mesh.count);
  let down=0,up=0;
  for(let frame=0;frame<100;frame++){
   effect.update(.1,camera);raw.update(.1,camera);
   for(let i=0;i<mesh.count;i++){
    const e=mesh.instanceMatrix.array.subarray(i*16,i*16+16),q=rawMesh.instanceMatrix.array.subarray(i*16,i*16+16);
    const local=h(q[12],q[14]),expected=Math.fround(q[13]+local-spawn[i]);
    if(expected<local+.5||Math.hypot(q[0],q[1],q[2])===0)continue;
    assert(Math.abs(e[13]-expected)<1e-5);
    assert.equal(e[12],q[12]);assert.equal(e[14],q[14]);
    if(expected<q[13])down++;if(expected>q[13])up++;
   }
  }
  assert(down>0);assert(up>0);
  const paused=mesh.instanceMatrix.array.slice();
  effect.update(0,camera);assert.deepEqual(mesh.instanceMatrix.array,paused);
  console.log('Shared factory follows sloping DEM in both directions and preserves paused matrices');
 }

 // Match the KAIST-derived streetVisualWidth in UW systems/streets.js
 // (blob 81d8b3942e96fa32e0c0a9b762722c2799d98196).
 {
  const road=tags=>({roads:[{tags,points:[[0,-10],[0,10]]}]});
  for(const [tags,width] of [
   [{highway:'service',service:'driveway'},3.35],
   [{highway:'service',service:'parking_aisle'},4.5],
   [{highway:'service',service:'alley'},4.2],
   [{highway:'service_link',service:'driveway'},4.2],
   [{highway:'service',service:'driveway',width:'6 ft'},1.8288],
   [{highway:'service',service:'parking_aisle',width:'3'},3],
   [{highway:'service',service:'parking_aisle',width:'0'},4.5]
  ]){
   const rows=quadRoadSegments(road(tags),[0,0],50,true);
   assert.equal(rows.length,1);assert(Math.abs(rows[0][2]-width/2)<1e-9);
  }
  assert.equal(quadRoadSegments(road({highway:'footway',tunnel:'building_passage'}),[0,0],50,true).length,0);
  const tree=(tags,point)=>({...w,buildings:[],...road(tags),trees:[{id:1,point,tags:{species:'Yoshino cherry'}}]});
  assert.deepEqual(quadTreeSites(tree({highway:'service',service:'driveway'},[2.3,0])),[[2.3,0]]);
  assert.deepEqual(quadTreeSites(tree({highway:'service',service:'parking_aisle'},[2.65,0])),[]);
  assert.deepEqual(quadTreeSites(tree({highway:'footway',tunnel:'building_passage'},[.1,0])),[[.1,0]]);
  const driveway=quadRoadSegments(road({highway:'service',service:'driveway'}),[0,0],50,true);
  const aisle=quadRoadSegments(road({highway:'service',service:'parking_aisle'}),[0,0],50,true);
  assert.equal(quadPetalLift(1.9,0,driveway,0),0);
  assert.equal(quadPetalLift(2.2,0,aisle,0),.047);
 }

 // Use the actual KAIST-derived separately mapped sidewalk widths and
 // explicit sidewalk tags even on service / living-street motor roads.
 {
  const road=tags=>({roads:[{tags,points:[[0,-10],[0,10]]}]});
  for(const [tags,width] of [
   [{highway:'footway',footway:'sidewalk'},2.35],
   [{highway:'footway',footway:'sidewalk',segregated:'yes'},3.5],
   [{highway:'footway',footway:'sidewalk',segregated:'no'},2.35],
   [{highway:'footway',footway:'sidewalk',segregated:'yes',width:'2'},2],
   [{highway:'footway'},2.1]
  ]){
   const strips=quadRoadSegments(road(tags),[0,0],50,true);
   assert.equal(strips.length,1);
   assert(Math.abs(strips[0][2]-width/2)<1e-9);
  }
  for(const highway of ['service','living_street','unclassified','trunk']){
   for(const [tags,count] of [[{},1],[{sidewalk:'both'},5],[{sidewalk:'left'},3],[{sidewalk:'no'},1],[{'sidewalk:right':'yes'},3],[{sidewalk:'both','sidewalk:left':'no'},3]]){
    const strips=quadRoadSegments(road({highway,...tags}),[0,0],50,true);
    assert.equal(strips.length,count);
   }
  }
  const wide=quadRoadSegments(road({highway:'footway',footway:'sidewalk',segregated:'yes'}),[0,0],50,true);
  assert.equal(quadPetalLift(1.5,0,wide,0),.065);
  const explicit=quadRoadSegments(road({highway:'service',service:'driveway',sidewalk:'left'}),[0,0],50,true);
  assert.equal(quadPetalLift(2.3,0,explicit,0),.085);
  assert.equal(quadPetalLift(-2.3,0,explicit,0),0);
  const tree=(tags,point)=>({...w,buildings:[],...road(tags),trees:[{id:1,point,tags:{species:'Yoshino cherry'}}]});
  assert.deepEqual(quadTreeSites(tree({highway:'footway',footway:'sidewalk',segregated:'yes'},[2,0])),[]);
  assert.deepEqual(quadTreeSites(tree({highway:'service',service:'driveway',sidewalk:'left'},[2.7,0])),[]);
  assert.deepEqual(quadTreeSites(tree({highway:'service',service:'driveway',sidewalk:'left'},[-2.7,0])),[[-2.7,0]]);
 }

 // The shared factory starts above the sampled rendered surface, not just
 // the DEM. Its original curb/brick lift must not persist high in the air;
 // the existing current-surface floor still wins near contact.
 if(T){
  const {cherryPetals}=await import('../../tests/fixtures/legacy-petals.mjs');
  const world={...w,roads:[],buildings:[],trees:[{id:1,point:[-20,10],tags:{species:'Yoshino Cherry'}}]};
  const h=()=>30,scene=new T.Scene();
  const effect=replaceQuadLandscapeTrees(T,scene,world,{heightAt:h,ground:{},
   addQuadLandscape:(t,s,data)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(40,40).rotateX(-Math.PI/2),new T.MeshStandardMaterial({side:T.DoubleSide}));
    mesh.position.set(-20,30.123,10);mesh.name='Liberal Arts Quad brick walks';s.add(mesh);
    return {landcoverData:data,stats:{trees:0,replacedTreeNodes:0,petals:0}};
   },addFallingPetals:cherryPetals});
  const mesh=scene.getObjectByName('Falling Yoshino petals'),rawGroup=new T.Group();
  const raw=cherryPetals(T,rawGroup,world.trees,()=>30.123),rawMesh=rawGroup.children[0];
  let high=0,near=0;
  for(let i=0;i<160;i++){
   effect.update(.1,{x:-20,z:10});raw.update(.1,{x:-20,z:10});
   for(let slot=0;slot<mesh.count;slot++){
    const e=mesh.instanceMatrix.array.subarray(slot*16,slot*16+16),q=rawMesh.instanceMatrix.array.subarray(slot*16,slot*16+16);
    if(Math.hypot(q[0],q[1],q[2])===0)continue;
    if(q[13]>30.7){assert(Math.abs(e[13]-Math.fround(q[13]-.123))<1e-5);high++;}
    if(q[13]<30.33){assert(e[13]>=30.253-2e-5);near++;}
    assert.equal(e[12],q[12]);assert.equal(e[14],q[14]);
   }
  }
  assert(high>0);assert(near>0);
  console.log('Quad airborne petals release spawn pavement bias while clearing the actual current surface');
 }


 // UW Brockman tree tour: individual flowers are grouped in fives or sixes.
 // The existing leaf shader uses a 0.55 tile/m repeat; keep the cluster
 // plan deterministic, bounded, and seamless at both tile edges.
 {
  const {quadBlossomClusters}=await import('./index.js');
  const clusters=quadBlossomClusters(256);
  assert.equal(clusters.length,224);
  assert.equal(clusters.flat().length,1232);
  assert.deepEqual(quadBlossomClusters(256),clusters);
  let edgeFlowers=0;
  for(const cluster of clusters){
   assert([5,6].includes(cluster.length));
   for(const flower of cluster){
    const {x,y,r,light}=flower;
    assert(x>=0&&x<256&&y>=0&&y<256);
    assert(r>=1.6&&r<=2.3);
    assert(light>=210&&light<=245);
    const dx=Math.min(Math.abs(x-cluster[0].x),256-Math.abs(x-cluster[0].x));
    const dy=Math.min(Math.abs(y-cluster[0].y),256-Math.abs(y-cluster[0].y));
    assert(Math.hypot(dx,dy)<=5.1000001);
    if(x<r*1.65||x>256-r*1.65||y<r*1.65||y>256-r*1.65)edgeFlowers++;
   }
  }
  assert(edgeFlowers>0);
  console.log('Yoshino flower cluster size, toroidal spacing, palette, and deterministic seed passed');
 }


 // KAIST-derived connector widths landed in UW main (#157). The planting
 // and petal support strips must use the same rendered width and exclusions.
 {
  const tags={highway:'primary_link',oneway:'yes',lanes:'1',sidewalk:'no'};
  const road=tags=>({roads:[{tags,points:[[0,-10],[0,10]]}]});
  const strips=tags=>quadRoadSegments(road(tags),[0,0],50,true);
  for(const [overrides,width] of [
   [{},3.45],[{lanes:'2'},6.5],[{oneway:'-1'},3.45],
   [{oneway:'no'},11],[{lanes:'3'},11],[{width:'bad'},11],
   [{width:'4.2'},4.2],[{highway:'residential_link'},6],
   [{bridge:'no'},3.45]
  ]){
   assert.equal(strips({...tags,...overrides}).length,1);
   assert(Math.abs(strips({...tags,...overrides})[0][2]-width/2)<1e-9);
  }
  assert.equal(strips({...tags,bridge:'yes'}).length,0);
  assert.equal(strips({...tags,indoor:'yes'}).length,0);
  assert.equal(strips({...tags,tunnel:'building_passage'}).length,0);
  assert.equal(quadPetalLift(1,0,strips(tags),0),.055);
  assert.equal(quadPetalLift(2.5,0,strips(tags),0),0);
  const tree={...w,buildings:[],...road(tags),
   trees:[{id:1,point:[2.5,0],tags:{species:'Yoshino cherry'}}]};
  assert.deepEqual(quadTreeSites(tree),[[2.5,0]]);
  assert.deepEqual(quadTreeSites({...tree,...road({...tags,lanes:'2'})}),[]);
  console.log('Quad ramp widths match the current KAIST-derived Seattle street renderer');
 }


// Main #158-era pedestrian polygons are filled DEM surfaces, not edge ribbons.
// Keep the concave outline, exact surface offset, and existing fallback for
// unsupported polygons. Do not create any new planting coordinates.
{
 const points=[[-12,-12],[12,-12],[12,-4],[-4,-4],[-4,12],[-12,12],[-12,-12]];
 const tags={highway:'pedestrian',area:'yes'};
 const road={tags,points};
 const map={...w,buildings:[],roads:[road],trees:[
  {id:1,point:[-8,0],tags:{species:'Yoshino cherry'}},
  {id:2,point:[4,4],tags:{species:'Yoshino cherry'}}
 ]};
 const surfaces=quadRoadSegments(map,[-8,0],1,true);
 assert.equal(surfaces.length,1);
 assert.equal(quadPetalLift(-8,0,surfaces,0),.062);
 assert.equal(quadPetalLift(4,4,surfaces,0),0);
 assert.equal(quadPetalLift(-4,0,surfaces,0),.062);
 assert.deepEqual(quadTreeSites(map),[[4,4]]);
 assert.equal(quadGroveRoadSurfaces(map,[[-8,0]],.1)[0].length,1);
 for(const overrides of [{area:'no'},{indoor:'yes'},{footway:'crossing'},{bridge:'yes'},
  {tunnel:'building_passage'},{highway:'residential'}]){
  const excluded={roads:[{tags:{...tags,...overrides},points}]};
  assert(!quadRoadSegments(excluded,[0,0],40,true).some(s=>s[2]===0&&s[4]));
 }
 assert(!quadRoadSegments({roads:[{tags,points:points.slice(0,-1)}]},[0,0],40,true)
  .some(s=>s[2]===0&&s[4]));
 console.log('Quad clearance follows filled mapped pedestrian areas and concave gaps');
}


// Crown fitting reuses the existing OSM footprint distance and actual
// KAIST-derived crown envelope; no new planting sites or collision changes.
if(T){
 const rect=(x,z,X,Z)=>[[x,z],[X,z],[X,Z],[x,Z],[x,z]];
 const map={...w,trees:[{id:1,point:[0,0],tags:{species:'Yoshino Cherry'}}],roads:[],buildings:[]};
 const options={heightAt:()=>30,season:'spring',crownLod:true};
 const group=createQuadDistrict(T,map,options);
 assert.deepEqual(group.userData.crownFootprintFit,{fitted:0,omitted:0});
 const crownName='Yoshino seasonal crowns';
 const mesh=group.getObjectByName(crownName);
 const maxRadius=g=>{
  const p=g.attributes.position;let radius=0;
  for(let i=0;i<p.count;i++)radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
  return radius;
 };
 assert(maxRadius(mesh.geometry)>=maxRadius(group.getObjectByName(crownName+' distant').geometry));
 let fitted=0;
 for(const x of [2.5,3,3.5,4,4.5,5,5.5,6]){
  const wall={points:rect(x,-9,x+5,9),tags:{building:'yes'}};
  const layout={...map,buildings:[wall]};
  const result=createQuadDistrict(T,layout,options);
  const winter=createQuadDistrict(T,layout,{...options,season:'winter'});
  assert.deepEqual(result.userData.sites,[[0,0]]);
  assert.deepEqual(result.getObjectByName('Yoshino trunks and branches').instanceMatrix.array,
    winter.getObjectByName('Yoshino trunks and branches').instanceMatrix.array);
  fitted+=result.userData.crownFootprintFit.fitted;
  for(const name of [crownName,crownName+' distant']){
   const m=result.getObjectByName(name),matrix=new T.Matrix4(),v=new T.Vector3(),p=m.geometry.attributes.position;
   for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,matrix);
    for(let j=0;j<p.count;j++){
     v.fromBufferAttribute(p,j).applyMatrix4(matrix);
     assert(!(v.x>=x&&v.x<=x+5&&v.z>=-9&&v.z<=9));
    }
   }
  }
 }
 assert(fitted>0);
 console.log('Quad crown meshes stay outside mapped building footprints at both LODs');
}


// Current main's ordinary one-way lane estimates also govern planting and
// petal clearance. Do not widen explicitly mapped one-lane streets.
{
 const tags={highway:'residential',oneway:'yes',lanes:'1',sidewalk:'no'};
 const road=tags=>({roads:[{tags,points:[[0,-10],[0,10]]}]});
 const strips=tags=>quadRoadSegments(road(tags),[0,0],50,true);
 for(const [overrides,width] of [
  [{},3.45],[{lanes:'2'},6.5],[{oneway:'-1'},3.45],
  [{oneway:'no'},6],[{lanes:'3'},6],[{width:'bad'},6],[{width:'4.2'},4.2],
  [{tunnel:'culvert'},6],[{area:'yes'},6],
  [{covered:'yes'},6],[{layer:'1'},6],[{'parking:lane:both':'parallel'},6],
  [{shoulder:'yes'},6],[{'width:lanes':'3'},6],[{'lanes:forward':'1'},6],
  [{highway:'service',service:'driveway'},3.35],
  [{highway:'service',service:'parking_aisle'},4.5]
 ]){
  assert.equal(strips({...tags,...overrides}).length,1);
  assert(Math.abs(strips({...tags,...overrides})[0][2]-width/2)<1e-9);
 }
 assert.equal(strips({...tags,bridge:'yes'}).length,0);
 assert.equal(strips({...tags,indoor:'yes'}).length,0);
 assert.equal(strips({...tags,tunnel:'building_passage'}).length,0);
 assert.equal(quadPetalLift(2.5,0,strips(tags),0),0);
 assert.equal(quadPetalLift(2.5,0,strips({...tags,lanes:'2'}),0),.055);
 const map={...w,buildings:[],...road(tags),
  trees:[{id:1,point:[2.5,0],tags:{species:'Yoshino cherry'}}]};
 assert.deepEqual(quadTreeSites(map),[[2.5,0]]);
 assert.deepEqual(quadTreeSites({...map,...road({...tags,lanes:'2'})}),[]);
 console.log('Quad ordinary one-way width and tree/petal clearance match current Seattle streets');
}

// Compare the live shared renderer rather than keeping another pinned width table.
{
 const {streetVisualWidth,sidewalkSigns,exteriorStreet}=await import('../../systems/streets.js');
 const url=new URL('../../data/world.json',import.meta.url);
 if(existsSync(url)){
  const world=JSON.parse(readFileSync(url,'utf8'));
  let checked=0;
  for(const road of world.roads){
   const tags=road.tags||{},kind=tags.highway;
   const rows=quadRoadSegments({roads:[{tags,points:[[0,-10],[0,10]]}]},[0,0],50,true);
   if(!kind||!exteriorStreet(tags)||(tags.bridge&&tags.bridge!=='no')||['proposed','construction','raceway','corridor','elevator'].includes(kind)){
    assert.equal(rows.length,0);continue;
   }
   assert.equal(rows[0][2],streetVisualWidth(tags)/2);
   const motor=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/.test(kind);
   const signs=motor?sidewalkSigns(tags,/primary|secondary|tertiary|residential/.test(kind)):[];
   assert.equal(rows.length,1+2*signs.length);
   checked++;
  }
  console.log('Quad live street width/sidewalk policy: '+checked+' OSM road tag records');
 }
}


// Match the actual existing brick overlay rather than re-copying its widths.
if(T){
 const {quadBrickWalkBlocker,quadRootTouchesWalk,quadHideWalkRoots}=await import('./index.js');
 const heightAt=(x,z)=>45+.04*x-.02*z;
 const group=createQuadDistrict(T,w,{heightAt,season:'winter',crownLod:true});
 const wood=group.getObjectByName('Yoshino trunks and branches');
 const far=group.getObjectByName('Yoshino trunks and branches distant');
 const before=wood.instanceMatrix.array.slice();
 const first=group.userData.rootPairs[0],tip=first.segments[1][1];
 // A narrow translated, indexed brick patch clips a root beyond the generic road.
 const patch=new T.Mesh(new T.PlaneGeometry(.22,.22).rotateX(-Math.PI/2));
 patch.position.set(tip[0],heightAt(tip[0],tip[2])+.123,tip[2]);
 const blocked=quadBrickWalkBlocker(T,[patch]);
 assert(blocked(tip[0],tip[2],0));
 assert(!blocked(tip[0]+10,tip[2],.2));
 assert(quadRootTouchesWalk(first.segments,blocked));
 const pairs=group.userData.rootPairs.filter(pair=>quadRootTouchesWalk(pair.segments,blocked));
 const selected=new Set(pairs.flatMap(pair=>[pair.first,pair.first+1]));
 assert.equal(quadHideWalkRoots(T,group,blocked),pairs.length);
 assert.equal(wood.instanceMatrix,far.instanceMatrix);
 for(let i=0;i<wood.count;i++){
  const a=before.slice(i*16,i*16+16),b=wood.instanceMatrix.array.slice(i*16,i*16+16);
  if(!selected.has(i))assert.deepEqual(b,a);
  else{
   for(const j of [0,1,2,4,5,6,8,9,10])assert.equal(b[j],0);
   for(const j of [12,13,14,15])assert.equal(b[j],a[j]);
  }
 }
 assert.equal(group.userData.treeCount,2);
 patch.geometry.dispose();
 console.log('Quad root pairs clear projected brick triangles without moving trees or changing shared LOD buffers');
}


// The shared UW renderer closes only the outside seam at a repeated
// motor-junction endpoint (#166); petals must follow that actual fan.
{
 const points=[[0,0],[10,0],[10,10],[0,10],[0,0]];
 const tags={highway:'service',width:'4',junction:'roundabout'};
 const rows=(t=tags,p=points,withSurfaces=true)=>quadRoadSegments({roads:[{tags:t,points:p}]},[0,0],50,withSurfaces);
 for(const junction of ['roundabout','circular']){
  const surfaces=rows({...tags,junction});
  assert.equal(surfaces.filter(s=>s[4]).length,4);
  assert.equal(quadPetalLift(-1,-1,surfaces,0),.047);
  assert.equal(quadPetalLift(5,5,surfaces,0),0);
 }
 for(const [t,p] of [[{...tags,junction:'yes'},points],[{...tags,area:'yes'},points],
  [{...tags,highway:'footway'},points],[tags,points.slice(0,-1)],
  [{...tags,bridge:'yes'},points]]){
  assert.equal(quadPetalLift(-1,-1,rows(t,p),0),0);
 }
 assert(!rows(tags,points,false).some(s=>s[4]));
 console.log('Quad circular junction seam: outside fan only, exact loop, no island or bridge support');
}

// Keep the exact original 3D silhouette and test the same affine outline
// used for the canopy texture, independently of a Canvas or WebGL context.
{
 const {quadTracePetal}=await import('./index.js');
 const trace=map=>{const ops=[],path={};
  for(const name of ['moveTo','bezierCurveTo','quadraticCurveTo'])path[name]=(...v)=>ops.push([name,...v]);
  quadTracePetal(path,map);return ops;};
 const expected=[['moveTo',0,-.5],['bezierCurveTo',-.52,-.35,-.62,.22,-.32,.46],
  ['quadraticCurveTo',-.12,.60,0,.36],['quadraticCurveTo',.12,.60,.32,.46],
  ['bezierCurveTo',.62,.22,.52,-.35,0,-.5]];
 assert.deepEqual(trace(),expected);
 assert.deepEqual(trace((x,y)=>[10+2*x,20-3*y]),expected.map(([name,...v])=>[name,...v.map((n,i)=>i%2?20-3*n:10+2*n)]));
 console.log('Shared notched petal silhouette and affine canvas path passed');
}


// Contact shade is computed from the same lobe envelopes at both LODs.
// Preserve exposed highlights, soften seams, and keep the vertex-only cost.
{
 const {quadCrownContactShade}=await import('./index.js');
 const lobes=[[0,0,0,1,1,1],[1,0,0,1,1,1]];
 assert.equal(quadCrownContactShade(1,0,0,lobes,0),.84);
 assert.equal(quadCrownContactShade(-1,0,0,lobes,0),1);
 assert.equal(quadCrownContactShade(1,0,0,lobes.slice(0,1),0),1);
 let previous=.84;
 for(let i=0;i<=100;i++){
  const q=.85+.33*i/100;
  const factor=quadCrownContactShade(1+q,0,0,lobes,0);
  assert(factor>=.84&&factor<=1&&factor+1e-12>=previous);
  previous=factor;
 }
 assert.equal(previous,1);
 if(T){
  const group=createQuadDistrict(T,w,{heightAt:()=>30,crownLod:true});
  const near=group.getObjectByName('Yoshino seasonal crowns'),far=group.getObjectByName('Yoshino seasonal crowns distant');
  assert.equal(near.instanceMatrix,far.instanceMatrix);
  assert.equal(near.instanceColor,far.instanceColor);
  const a=near.geometry.toNonIndexed().attributes,b=far.geometry.toNonIndexed().attributes;
  assert.equal(a.position.count,1140);assert.equal(b.position.count,420);
  // Shared lobe vertices must have the same shade despite tessellation.
  let compared=0;
  for(let lobe=0,offset=0;lobe<7;lobe++){
   const end=offset+(lobe<4?240:60);
   for(let i=lobe*60;i<(lobe+1)*60;i++){
    const j=Array.from({length:end-offset},(_,k)=>offset+k).find(j=>
     Math.hypot(a.position.getX(j)-b.position.getX(i),a.position.getY(j)-b.position.getY(i),a.position.getZ(j)-b.position.getZ(i))<1e-5);
    assert(j!==undefined);
    assert(Math.abs(a.color.getX(j)-b.color.getX(i))<1e-6);
    compared++;
   }
   offset=end;
  }
  assert.equal(compared,420);
  assert(a.color.array.every(c=>Number.isFinite(c)&&c>0&&c<=1.1));
 }
 console.log('Quad crown contact shade: smooth bounded occlusion and consistent near/far vertices');
}

// Indexed crown draw preserves every original triangle corner, including
// normal/color discontinuities. Exercise the exact helper without WebGL.
{
 const {quadCrownIndex}=await import('./index.js');
 const p=new Float32Array([0,0,0,1,0,0,0,1,0,0,0,0,1,0,0,0,1,0]);
 const n=new Float32Array([0,0,1,0,0,1,0,0,1,0,0,1,0,1,0,0,0,1]);
 const c=new Float32Array([1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,.5,.5,.5]);
 const index=quadCrownIndex(p,n,c);
 assert.deepEqual([...index],[0,1,2,0,4,5]);
 for(let i=0;i<index.length;i++)for(const a of [p,n,c])
  assert.deepEqual(a.slice(i*3,i*3+3),a.slice(index[i]*3,index[i]*3+3));
 const large=new Float32Array(65536*3);
 assert(quadCrownIndex(large,large,large) instanceof Uint32Array);
}


// The compact GPU upload must reproduce every previously indexed corner.
{
 const {quadCompactCrown,quadCrownIndex}=await import('./index.js');
 const p=new Float32Array([0,0,0,1,0,0,0,1,0,0,0,0,1,0,0,0,1,0]);
 const n=new Float32Array([0,0,1,0,0,1,0,0,1,0,0,1,0,1,0,0,0,1]);
 const c=new Float32Array([1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,.5,.5,.5]);
 const packed=quadCompactCrown(p,n,c),original=quadCrownIndex(p,n,c);
 assert.deepEqual([...packed.index],[0,1,2,0,3,4]);
 assert.equal(packed.attributes[0].length,15);
 for(let i=0;i<original.length;i++)for(const [k,a] of [p,n,c].entries())
  assert.deepEqual(packed.attributes[k].slice(packed.index[i]*3,packed.index[i]*3+3),a.slice(original[i]*3,original[i]*3+3));
 const large=new Float32Array(65537*3);
 for(let i=0;i<65537;i++)large[i*3]=i;
 assert(quadCompactCrown(large,large,large).index instanceof Uint32Array);
 assert(quadCompactCrown(large.subarray(0,65536*3),large.subarray(0,65536*3),large.subarray(0,65536*3)).index instanceof Uint16Array);
}


// Ensure the ridged bark's duplicated side seam and cap rim share exact
// positions and colors, while the original sharp cap normals and UV split
// survive. Run the same geometry checks for both shared-buffer LODs.
if(T){
 const group=createQuadDistrict(T,w,{heightAt:()=>30,crownLod:true});
 for(const name of ['Yoshino trunks and branches','Yoshino trunks and branches distant']){
  const geo=group.getObjectByName(name).geometry;
  const {radialSegments:r,heightSegments:h}=geo.parameters;
  const {position:p,color:c,normal:n,uv}=geo.attributes;
  const stride=r+1,top=stride*(h+1)+r,bottom=top+stride+r;
  const same=(a,b,attrs)=>{for(const attr of attrs)assert.deepEqual(
   attr.array.slice(a*3,a*3+3),attr.array.slice(b*3,b*3+3));};
  for(let row=0;row<=h;row++){
   const first=row*stride,last=first+r;
   same(first,last,[p,c,n]);
   assert.equal(uv.getX(first),0);assert.equal(uv.getX(last),1);
  }
  for(let i=0;i<stride;i++){
   same(i,top+i,[p,c]);same(h*stride+i,bottom+i,[p,c]);
   assert.equal(n.getY(top+i),1);assert.equal(n.getY(bottom+i),-1);
  }
 }
 console.log('Quad bark: exact side seam and cap rims at both LODs, distinct UVs and hard cap normals');
}


// The centre can be on the real DEM while a curled petal's edge is not.
// Required terrain rejects that complete rendered slot; optional overlays
// retain their established null-as-no-surface semantics.
{
 const {quadPetalSupportLift,quadHideUnsupportedPetal}=await import('./index.js');
 const vertex={fromBufferAttribute(p,i){[this.x,this.y,this.z]=p.rows[i];return this;},applyMatrix4(){return this;}};
 const geometry={attributes:{position:{count:3,rows:[[.02,30.065,0],[-.01,30.065,0],[.03,30.065,0]]}}};
 const height=x=>x<0?NaN:30;
 assert(Number.isNaN(quadPetalSupportLift(null,geometry,null,height,.045,vertex,true)));
 assert.equal(quadPetalSupportLift(null,geometry,null,height,.045,vertex),0);
 assert.equal(quadPetalSupportLift(null,geometry,null,()=>null,0,vertex),0);
 assert.equal(quadPetalSupportLift(null,geometry,null,()=>30,.045,vertex,true),0);
 assert(Math.abs(quadPetalSupportLift(null,geometry,null,()=>30.05,.045,vertex,true)-.032)<1e-9);
 const e=[.03,0,0,0,0,1,0,0,0,0,.02,0,.02,30.065,0,1];
 const before=e.slice();
 assert(quadHideUnsupportedPetal(e,NaN));
 for(const j of [0,1,2,4,5,6,8,9,10])assert.equal(e[j],0);
 for(const j of [3,7,11,12,13,14,15])assert.equal(e[j],before[j]);
 console.log('Quad fallen petal DEM edge: strict support, optional overlay, lift and hidden slot invariants');
}

 // Airborne petals require valid DEM support at every vertex, even when
 // the centre is well above the terrain. The high-flight path avoids overlays.
{
 const {quadAirborneFloorLift,quadHideUnsupportedPetal}=await import('./index.js');
 const vertex={fromBufferAttribute(p,i){[this.x,this.y,this.z]=p.rows[i];return this;},applyMatrix4(){return this;}};
 const geometry={attributes:{position:{count:3,rows:[[.02,30.13,0],[-.01,30.12,0],[.03,30.14,0]]}}};
 const matrix={elements:[.03,0,0,0,0,.03,0,0,0,0,.03,0,.02,30.13,0,1]};
 const sample=x=>x<0?NaN:30;
 const lift=quadAirborneFloorLift(null,geometry,matrix,sample,30,vertex);
 assert(Number.isNaN(lift));
 const e=matrix.elements,before=e.slice();
 assert(quadHideUnsupportedPetal(e,NaN));
 for(const j of [0,1,2,4,5,6,8,9,10])assert.equal(e[j],0);
 for(const j of [3,7,11,12,13,14,15])assert.equal(e[j],before[j]);
 matrix.elements=before.slice();
 assert.equal(quadAirborneFloorLift(null,geometry,matrix,()=>30,30,vertex),0);
 assert(Math.abs(quadAirborneFloorLift(null,geometry,matrix,x=>x<0?30.15:30,30,vertex)-.03201)<1e-9);
 matrix.elements[13]=31;
 geometry.attributes.position.rows=[[.02,31,0],[-.01,30.99,0],[.03,31.01,0]];
 let overlayCalls=0,demCalls=0;
 const overlay=()=>{overlayCalls++;return 30;};
 const dem=()=>{demCalls++;return 30;};
 assert.equal(quadAirborneFloorLift(null,geometry,matrix,overlay,30,vertex,dem),0);
 assert.equal(overlayCalls,0);
 assert.equal(demCalls,3);
 assert(Number.isNaN(quadAirborneFloorLift(null,geometry,matrix,overlay,30,vertex,sample)));
 assert.equal(overlayCalls,0);
 const raised=x=>x<0?31.05:30;
 const raisedOverlay=x=>x<0?31.17:30;
 assert(Math.abs(quadAirborneFloorLift(null,geometry,matrix,raisedOverlay,30,vertex,raised)-.18201)<1e-9);
 assert(Number.isNaN(quadAirborneFloorLift(null,geometry,matrix,()=>NaN,NaN,vertex,dem)));
 matrix.elements[13]=30.13;
 assert(Number.isNaN(quadAirborneFloorLift(null,geometry,matrix,()=>NaN,30,vertex,dem)));
 console.log('Quad airborne petals: strict vertex DEM support at every altitude, local crease clearance, and high-flight overlay bypass');
}


 // The airborne broad phase must preserve every existing surface height,
 // including negative cells, rotated strip tolerances, filled areas, bend
 // fans and large fallback footprints. Only the number of candidates changes.
{
 const {quadRoadSurfaceIndex,quadPetalLift}=await import('./index.js');
 const surfaces=[
  [[-8,-4],[12,8],.85,.085],
  [[-4,-4],[-4,4],.075,.11],
  [[4,4],[4,4],0,.062,[[4,4],[8,4],[8,8],[4,8]]],
  [[0,0],[0,0],2,.055,[[0,0],[2,0],[1.4,1.4]]],
  [[-1000,-1000],[-1000,-1000],0,.047,[[-1000,-1000],[1000,-1000],[1000,1000],[-1000,1000]]],
  ...Array.from({length:50},(_,i)=>[[40+i*4,0],[42+i*4,2],.8,.065])
 ];
 const candidates=quadRoadSurfaceIndex(surfaces);
 let samples=0;
 for(let x=-12;x<=16;x+=.125)for(let z=-12;z<=12;z+=.125){
  assert.equal(quadPetalLift(x,z,candidates(x,z),0),quadPetalLift(x,z,surfaces,0));
  samples++;
 }
 for(const [x,z] of [[3.975,4],[8.025,8],[-4.1,-4.025],[-4.1,4.025],[100,1],[-999,-999],[1001,1001]]){
  assert.equal(quadPetalLift(x,z,candidates(x,z),0),quadPetalLift(x,z,surfaces,0));
 }
 assert(candidates(0,0).length<surfaces.length/4);
 assert.equal(candidates(-999,-999).length,1);
 console.log('Quad road broad phase: '+samples+' grid samples and edge/fallback parity');
}


// Particle DEM support uses exactly the grade reader's cell validity checks,
// without allocating slope vectors for each airborne petal vertex.
{
 const {quadTerrainGrade,quadSupportedHeight}=await import('./index.js');
 let samples=0;
 for(const missing of [-1,0,31,62]){
  const nx=9,nz=7;
  const geometry={parameters:{widthSegments:nx-1,heightSegments:nz-1},attributes:{
   position:{count:nx*nz,getX:i=>-16+i%nx*4,getZ:i=>-12+Math.floor(i/nx)*4,
    getY:i=>i===missing?NaN:31+Math.sin(i*.7)*2}
  }};
  const grade=quadTerrainGrade(geometry);
  const height=(x,z)=>31+x*.2-z*.1;
  const supported=quadSupportedHeight(height,grade);
  for(let x=-17;x<=17;x+=.25)for(let z=-13;z<=13;z+=.25){
   const valid=grade(x,z)!=null;
   assert.equal(grade.supports(x,z),valid);
   assert.equal(supported(x,z),valid?height(x,z):NaN);
   samples++;
  }
  for(const [x,z] of [[NaN,0],[0,Infinity],[-16,-12],[16,12]]){
   assert.equal(grade.supports(x,z),grade(x,z)!=null);
  }
 }
 let slopeCalls=0,heightCalls=0;
 const grade=(x,z)=>{slopeCalls++;return x>=0?[0,0]:null;};
 grade.supports=(x,z)=>x>=0;
 const supported=quadSupportedHeight(()=>++heightCalls,grade);
 assert(Number.isNaN(supported(-1,0)));
 assert.equal(supported(1,0),1);
 assert.equal(slopeCalls,0);
 delete grade.supports;
 const fallback=quadSupportedHeight(()=>++heightCalls,grade);
 assert(Number.isNaN(fallback(-1,0)));
 assert.equal(fallback(1,0),2);
 assert.equal(slopeCalls,2);
 console.log('Quad DEM support: '+samples+' samples, missing cells, exact boundaries and custom grade fallback');
}


// Malformed transformed vertices or required surface biases must not
// silently report zero lift. Missing optional raycast hits remain normal.
{
 const {quadPetalSupportLift}=await import('./index.js');
 const vertex={fromBufferAttribute(p,i){[this.x,this.y,this.z]=p.rows[i];return this;},applyMatrix4(){return this;}};
 const run=(rows,h,bias,required)=>quadPetalSupportLift(null,{attributes:{position:{rows,count:rows.length}}},null,h,bias,vertex,required);
 for(const rows of [[[0,NaN,0]],[[Infinity,30,0]],[[0,30,-Infinity]]]){
  assert(Number.isNaN(run(rows,()=>30,.045,true)));
  assert(Number.isNaN(run(rows,()=>30,.045,false)));
 }
 for(const bias of [NaN,Infinity,()=>NaN,()=>Infinity]){
  assert(Number.isNaN(run([[0,30,0]],()=>30,bias,true)));
  assert.equal(run([[0,30,0]],()=>30,bias,false),0);
 }
 let calls=0;
 assert.equal(run([[0,30,0]],()=>null,()=>{calls++;return .045},false),0);
 assert.equal(calls,0);
 assert(Number.isNaN(run([[0,-Number.MAX_VALUE,0]],()=>Number.MAX_VALUE,0,true)));
 console.log('Quad petal support: malformed geometry/bias rejected, optional missing overlay preserved');
}


// Continuous root clearance: the nearest point of this small obstruction
// lies between the 5 cm centreline samples, inside the original bark radius.
// Reuse the conservative sampling margin of the actual brick overlay check.
{
 const flat=()=>30;
 const first=rows=>rows.some(([p])=>Math.abs(p[0]-.13)<1e-9&&Math.abs(p[2])<1e-9);
 const obstacle=[.154,Math.sqrt(.19**2-.0192**2)];
 const blocked=(x,z,r)=>Math.hypot(x-obstacle[0],z-obstacle[1])<r;
 assert(first(quadRootSegments(0,0,flat,()=>false,0)));
 assert(!first(quadRootSegments(0,0,flat,blocked,0)));
 assert.equal(quadRootSegments(0,0,flat,blocked,0).length,6);
 for(let i=0;i<360;i++){
  const phase=i*Math.PI/180, terrain=(x,z)=>30+.2*x-.1*z;
  const roots=quadRootSegments(0,0,terrain,()=>false,phase);
  assert.equal(roots.length,10);
  for(let j=0;j<12;j++){
   const a=j*Math.PI/6,px=.5*Math.cos(a),pz=.5*Math.sin(a);
   const clipped=quadRootSegments(0,0,terrain,(x,z,r)=>Math.hypot(x-px,z-pz)<r,phase);
   assert(clipped.length%2===0);
   assert(clipped.every(row=>roots.some(original=>JSON.stringify(original)===JSON.stringify(row))));
  }
 }
}


// Cover a narrow facade obstruction between terminal limb centreline samples.
// Use the same continuous half-step margin as the existing root flare.
{
 const {quadTerminalClear}=await import('./index.js');
 for(const scale of [1,.69/.95,.5])for(let j=0;j<72;j++){
  const theta=j*Math.PI/36,dx=Math.cos(theta),dz=Math.sin(theta);
  const a=[0,5,0],b=[dx,5.7,dz],radius=.04*scale;
  const start=quadBranchStart(a,b,radius),d=Math.hypot(b[0]-start[0],b[2]-start[2]);
  const n=Math.ceil(d/.1),t=5.5/n;
  const x=start[0]+(b[0]-start[0])*t,z=start[2]+(b[2]-start[2])*t;
  const ox=x-dz*radius*1.145*.92,oz=z+dx*radius*1.145*.92;
  const blocked=(x,z,r)=>Math.hypot(x-ox,z-oz)<r;
  assert(!quadTerminalClear(a,b,()=>0,blocked,scale));
  assert(quadTerminalClear(a,b,()=>0,()=>false,scale));
  assert(!quadTerminalClear(a,b,()=>NaN,()=>false,scale));
  assert(!quadTerminalClear(a,b,()=>5,()=>false,scale));
 }
}


// Continuous clearance for the two main canopy arches and central leader.
// The same half-step policy already protects terminal limbs and root flares.
{
 const {quadArchJoint,quadCrownLeader,quadBranchStart}=await import('./index.js');
 const flat=()=>0;
 const fork=[0,5,0],joint=[1,5.5,0],tip=[2,6,0];
 const narrow=(x,z,r)=>Math.hypot(x-.55,z-.249)<r;
 assert.equal(quadArchJoint(fork,joint,tip,0,0,flat,narrow),null);
 assert(quadArchJoint(fork,joint,tip,0,0,flat));
 const top=[2,8,0];
 for(const scale of [1,.69/.95,.5]){
  const leader=quadCrownLeader(fork,top,0,flat,()=>false,scale);
  assert.equal(leader.length,2);
  const [a,b,r]=leader[0],start=quadBranchStart(a,b,r);
  const d=Math.hypot(b[0]-start[0],b[2]-start[2]),n=Math.ceil(d/.10);
  const ox=start[0]+(b[0]-start[0])*5.5/n,oz=r*1.145*.99;
  const blocked=(x,z,rad)=>Math.hypot(x-ox,z-oz)<rad;
  assert.equal(quadCrownLeader(fork,top,0,flat,blocked,scale).length,0);
  assert.deepEqual(quadCrownLeader(fork,top,0,flat,()=>false,scale),leader);
 }
}


// Reject mapped centres whose widest trunk cap crosses the real DEM edge,
// before reserving their IDs. Keep valid coordinates and legacy fallback.
{
 const {quadTrunkSiteHeight,quadSupportedHeight,quadTreeSites}=await import('./index.js');
 const points=[[0,30,0],[4,31,0],[0,32,4],[4,33,4]];
 const ground={parameters:{widthSegments:1,heightSegments:1},attributes:{position:{
  count:4,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]
 }}};
 const grade=quadTerrainGrade(ground);
 const height=(x,z)=>30+Math.max(0,Math.min(4,x))/4+Math.max(0,Math.min(4,z))/2;
 const supported=quadSupportedHeight(height,grade),siteHeight=quadTrunkSiteHeight(supported,grade);
 const cherry=(id,point)=>({id,point,tags:{species:'Yoshino cherry'}});
 const map={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[-2,-2],[6,-2],[6,6],[-2,6],[-2,-2]]}],
  trees:[cherry(1,[.2,2]),cherry(1,[2,2]),cherry(2,[3.8,2]),cherry(3,[2,.2]),cherry(4,[2,3.8])]};
 assert.deepEqual(quadTreeSites(map,{heightAt:supported}),[[.2,2],[3.8,2],[2,.2],[2,3.8]]);
 assert.deepEqual(quadTreeSites(map,{heightAt:siteHeight}),[[2,2]]);
 for(const [x,z] of [[.2,2],[3.8,2],[2,.2],[2,3.8],[0,0],[4,4]])assert(Number.isNaN(siteHeight(x,z)));
 assert.equal(siteHeight(2,2),height(2,2));
 assert.equal(quadTrunkSiteHeight(height,null),height);
 points[3][1]=NaN;assert(Number.isNaN(siteHeight(2,2)));points[3][1]=33;
 const stub={Group:class{constructor(){this.userData={};}}};
 const rejected=createQuadDistrict(stub,{...map,trees:[map.trees[0]]},{heightAt:height,ground,season:'winter'});
 assert.equal(rejected.userData.treeCount,0);
 if(T){
  const group=createQuadDistrict(T,map,{heightAt:height,ground,season:'winter'});
  assert.deepEqual(group.userData.sites,[[2,2]]);
  assert.deepEqual(group.userData.siteTreeIds,[1]);
 }
 console.log('Quad trunk cap: DEM boundaries, missing cells and duplicate ID fallback checked');
}


// Match the continuous main-limb clearance on both pendant branchlet spans.
// A diagonal narrow facade intrusion can fall between the old .10 m samples.
{
 for(const scale of [1,.69/.95,.5])for(let j=0;j<72;j++){
  const theta=j*Math.PI/36,tip=[0,5,0],a=theta-.63,dx=Math.cos(a),dz=Math.sin(a);
  const d=.24*scale,n=Math.ceil(d/.10),mid=d/(2*n);
  const ox=dx*mid-dz*.119,oz=dz*mid+dx*.119;
  const blocked=(x,z,r)=>Math.hypot(x-ox,z-oz)<r;
  const clear=quadHangingTwigs(tip,theta,()=>0,()=>false,scale);
  assert.equal(clear.length,2);
  assert(!quadHangingTwigs(tip,theta,()=>0,blocked,scale).some(t=>t.index===0));
  assert.deepEqual(quadHangingTwigs(tip,theta,()=>0,()=>false,scale),clear);
 }
 console.log('Quad pendant branchlets: continuous clearance across 216 narrow-corner cases');
}

// Airborne facade corners: the shared game.js predicate only samples
// cardinal axes. Check diagonal clearance without hiding open courtyards.
{
 const {quadAirborneBuildingBlocker}=await import('./index.js');
 const r=.07,d=r*Math.SQRT1_2;
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const x=sx*d,z=sz*d,h=.008;
  const ring=[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h],[x-h,z-h]];
  const inWall=(px,pz)=>Math.abs(px-x)<h&&Math.abs(pz-z)<h;
  const cardinal=(px,pz,r)=>[[px,pz],[px+r,pz],[px-r,pz],[px,pz+r],[px,pz-r]].some(([a,b])=>inWall(a,b));
  assert(!cardinal(0,0,r));
  const world={buildings:[{points:ring}]};
  assert(quadAirborneBuildingBlocker(world,[[0,0]],cardinal)(0,0,r));
  const calls=[];
  const open=quadAirborneBuildingBlocker(world,[[0,0]],(...probe)=>{calls.push(probe);return false;});
  assert(!open(0,0,r));
  assert.deepEqual(calls.slice(0,5),[[0,0,r],[-d,-d,0],[-d,d,0],[d,-d,0],[d,d,0]]);
  // The two nearest edges now also project onto the corner, probing
  // each contact and three tangent offsets on both sides of the edge.
  const expected=5+2*(1+2*3);
  assert.equal(calls.length,expected);
  assert(calls.slice(5).every(([u,v,radius])=>radius===0&&Math.hypot(u,v)<=r));
  assert(!open(20,20,r));assert.equal(calls.length,expected);
  assert(!open(NaN,0,r));assert.equal(calls.length,expected);
 }
 console.log('Quad airborne diagonal facade clearance: four quadrants, live openings and broad-phase rejection');
}


// Match the shared KAIST-derived street renderer: a painted crossing
// has no raised path ribbon or bend fan. Keep the same tree/root clearance.
{
 const {quadRoadSurfaceIndex}=await import('./index.js');
 const points=[[0,-10],[0,0],[10,0]];
 const cases=[
  [{highway:'footway',footway:'crossing'},false],
  [{highway:'footway',footway:'crossing','crossing:markings':'zebra'},false],
  [{highway:'footway',footway:'crossing','crossing:markings':'lines'},false],
  [{highway:'footway',footway:'crossing','crossing:markings':'surface'},true],
  [{highway:'footway'},true],
  [{highway:'cycleway',cycleway:'crossing','crossing:markings':'zebra:double'},false],
  [{highway:'cycleway',cycleway:'crossing','crossing:markings':'lines'},false],
  [{highway:'cycleway',cycleway:'crossing','crossing:markings':'surface'},true],
  [{highway:'cycleway',cycleway:'crossing'},true]
 ];
 for(const [tags,ribbon] of cases){
  const world={roads:[{tags:{...tags,width:'2'},points}]};
  const strips=quadRoadSegments(world,[0,0],50,true);
  assert.equal(strips.filter(s=>s[4]).length,ribbon?1:0);
  assert.equal(strips.filter(s=>Number.isFinite(s[3])).length,ribbon?3:0);
  assert.equal(quadPetalLift(0,-5,strips,0),ribbon?.065:0);
  assert.equal(quadPetalLift(0,-5,quadRoadSurfaceIndex(strips)(0,-5),0),ribbon?.065:0);
  assert.deepEqual(quadRoadSegments(world,[0,0],50),[[points[0],points[1],1],[points[1],points[2],1]]);
 }
 console.log('Quad painted crossings: shared ribbon parity and unchanged placement clearance');
}


// Exact mapped outer rings supplement the live cardinal collision probes.
{
 const {quadWoodBlocker}=await import('./index.js');

for(let k=0;k<72;k++){
 const a=k*Math.PI/36,x=.11*Math.cos(a),z=.11*Math.sin(a),h=.003;
 const ring=[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h],[x-h,z-h]];
 const inWall=(a,b)=>Math.abs(a-x)<=h&&Math.abs(b-z)<=h;
 const cardinal=(a,b,r)=>[[a,b],[a+r,b],[a-r,b],[a,b+r],[a,b-r]].some(p=>inWall(...p));
 const block=quadWoodBlocker([ring],cardinal);
 assert(block(0,0,.12));
 assert(!block(0,0,.10));
 assert(!block(5,5,.12));
 assert(block(x,z,0));
 assert(quadWoodBlocker([],()=>true)(0,0,.12));
}
 console.log('Quad woody footprint clearance: 72 corner cases');
}


// Fallen petals share the woody grove's exact OSM facade clearance.
// A tiny facade corner inside the petal's 4 cm guard can fall between
// the live game's cardinal samples. Preserve unchanged clear placements.
{
 const {quadWoodBlocker}=await import('./index.js');
 const flat=()=>10,grade=()=>[0,0];
 for(let i=0;i<72;i++){
  const a=i*Math.PI/36,x=.038*Math.cos(a),z=.038*Math.sin(a),h=.0004;
  const ring=[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h],[x-h,z-h]];
  const inWall=(a,b)=>Math.abs(a-x)<=h&&Math.abs(b-z)<=h;
  const cardinal=(a,b,r)=>[[a,b],[a+r,b],[a-r,b],[a,b+r],[a,b-r]].some(p=>inWall(...p));
  const exact=quadWoodBlocker([ring],cardinal);
  assert(quadPetalFrame(0,0,flat,cardinal,.075,grade));
  assert.equal(quadPetalFrame(0,0,flat,exact,.075,grade),null);
  assert.deepEqual(quadPetalFrame(1,1,flat,exact,.075,grade),quadPetalFrame(1,1,flat,cardinal,.075,grade));
  assert.equal(quadPetalFrame(1,1,flat,quadWoodBlocker([ring],()=>true),.075,grade),null);
 }
 console.log('Quad fallen petal facade guard: 72 mapped corner cases');
}

// A detailed mapped pedestrian outline must not overflow the JavaScript
// argument stack during grove clearance or construction of its surface index.
{
 const {quadRoadSurfaceIndex}=await import('./index.js');
 const ring=Array.from({length:200000},(_,i)=>[8*Math.cos(i*2*Math.PI/200000),5*Math.sin(i*2*Math.PI/200000)]);
 ring.push(ring[0]);
 const roads=quadRoadSegments({roads:[{points:ring,tags:{area:'yes',highway:'pedestrian'}}]},[10,0],3,true);
 assert.equal(roads.length,1);
 const indexed=quadRoadSurfaceIndex(roads);
 assert.equal(quadPetalLift(0,0,indexed(0,0)),.062);
 assert.equal(quadPetalLift(12,0,indexed(12,0)),.045);
 console.log('Quad detailed pedestrian area: clearance and index without argument-stack overflow');
}

// Detailed OSM park/building rings and tree lists use the same bounded extent pass.
{
 const {quadTreeSites,quadWoodBlocker,quadAirborneBuildingBlocker,quadGroveRoadSurfaces,quadBuildingRings}=await import('./index.js');
 const circle=(x,z,rx,rz,n)=>{const ring=Array.from({length:n},(_,i)=>[x+rx*Math.cos(i*2*Math.PI/n),z+rz*Math.sin(i*2*Math.PI/n)]);ring.push(ring[0]);return ring;};
 const park=circle(0,0,28,65,200000),wall=circle(6,0,2,5,200000);
 const world={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:park}],buildings:[{points:wall}],roads:[],trees:[{id:1,point:[-12,0],tags:{species:'Yoshino cherry'}},{id:2,point:[6,0],tags:{species:'Yoshino cherry'}}]};
 assert.deepEqual(quadTreeSites(world),[[-12,0]]);
 assert.equal(quadBuildingRings(world,[-8,-8,8,8]).length,1);
 const wood=quadWoodBlocker([wall]);
 assert.equal(wood(3.9,0,.2),true);
 assert.equal(wood(3.7,0,.2),false);
 const live=(x,z,r)=>((x-6)/2)**2+(z/5)**2<=1;
 const flying=quadAirborneBuildingBlocker(world,[[0,0]],live);
 assert.equal(flying(6,0),true);
 assert.equal(flying(0,0),false);
 assert.equal(flying(20,20),false);
 const sites=Array.from({length:200001},()=>[0,0]);
 const roads=quadGroveRoadSurfaces({roads:[]},sites);
 assert.equal(roads.length,sites.length);
 assert.equal(roads[0].length,0);
}
console.log('Quad extent regression: detailed park, facade and grove inventory');

// Airborne facade corners: preserve live courtyard/pass-through decisions.
{
 const {quadAirborneBuildingBlocker}=await import('./index.js');

 // Narrow facade corners between the eight directional flight probes.
 // The exact mapped edge still needs a positive live collision sample.
 for(let i=0;i<72;i++){
  const a=(i+.5)*Math.PI/36,x=.055*Math.cos(a),z=.055*Math.sin(a),h=.001;
  const ring=[[x-h,z-h],[x+h,z-h],[x+h,z+h],[x-h,z+h],[x-h,z-h]];
  const world={buildings:[{points:ring}]};
  const inWall=(px,pz)=>px>=x-h&&px<x+h&&pz>=z-h&&pz<z+h;
  const live=(px,pz,r)=>[[px,pz],[px+r,pz],[px-r,pz],[px,pz+r],[px,pz-r]].some(p=>inWall(...p));
  assert(quadAirborneBuildingBlocker(world,[[0,0]],live)(0,0));
  assert(!quadAirborneBuildingBlocker(world,[[0,0]],live)(0,0,.04));
  assert(!quadAirborneBuildingBlocker(world,[[0,0]],()=>false)(0,0));
  assert(!quadAirborneBuildingBlocker(world,[[0,0]],live)(20,20));
 }

}


// A missing endpoint must not crash the district or close a circular fan
// across a gap in a partially refreshed OSM way. Valid fragments survive.
{
 const tags={highway:'residential',junction:'roundabout',sidewalk:'no'};
 const way=points=>({roads:[{tags,points}]});
 for(const invalid of [null,undefined,0,{},[NaN,0],[0,Infinity],[]]){
  const strips=quadRoadSegments(way([invalid,[0,0],[4,0],[4,4]]),[2,2],20,true);
  assert.equal(strips.length,3);
  assert(strips.every(s=>s.slice(0,2).flat().every(Number.isFinite)));
 }
 for(const gap of [null,undefined]){
  const strips=quadRoadSegments(way([[0,0],[4,0],[4,4],[0,0],gap,[9,9]]),[2,2],30,true);
  assert.equal(strips.filter(s=>s[4]).length,2);
 }
 const closed=quadRoadSegments(way([[0,0],[4,0],[4,4],[0,0]]),[2,2],30,true);
 assert.equal(closed.filter(s=>s[4]).length,3);
 assert.deepEqual(quadRoadSegments(way({length:4}),[2,2],30,true),[]);
}

// Match the current shared at-grade DEM ribbon's 1 mm cutoff; bend fans
// retain their separate 5 cm guard. No generated coordinates in production.
{
 const {quadRoadSurfaceIndex}=await import('./index.js');
 for(const kind of ['footway','service','residential','cycleway'])
  for(const length of [.0005,.002,.01,.049,.05,.1,2])
   for(const angle of [0,Math.PI/4,Math.PI/2]){
    const a=[0,0],b=[Math.cos(angle)*length,Math.sin(angle)*length],p=b.map(v=>v/2);
    const world={roads:[{tags:{highway:kind,sidewalk:'no'},points:[a,b]}]};
    const valid=length>=.001,bias=kind==='service'?.047:kind==='residential'?.055:.065;
    const strips=quadRoadSegments(world,p,5,true),expected=valid?bias:0;
    assert.equal(strips.length,valid?1:0);
    assert.equal(quadPetalLift(...p,strips,0),expected);
    assert.equal(quadPetalLift(...p,quadRoadSurfaceIndex(strips)(...p),0),expected);
   }
 console.log('At-grade millimetre ribbon and indexed petal support parity passed');
}


// OSM refreshes can serialize the same node ID as a number or string.
// Only the first supported record survives; an unsupported record does
// not reserve its ID. Preserve the accepted source object and coordinates.
{
 const {quadTreeRecords}=await import('./index.js');
 for(let i=0;i<32;i++){
  const id=1234567+i,tags={species:'Prunus × yedoensis'};
  for(const [first,second] of [[id,String(id)],[String(id),id]]){
   const one={id:first,point:[0,0],tags},two={id:second,point:[3,3],tags};
   const world={origin:[-122.308,47.655],areas:[{id:253552729,tags:{leisure:'park'},points:[[-10,-10],[10,-10],[10,10],[-10,10],[-10,-10]]}],trees:[one,two]};
   const found=quadTreeRecords(world);
   assert.equal(found.length,1);assert.equal(found[0],one);
   const fallback=quadTreeRecords(world,{heightAt:x=>x===0?NaN:10});
   assert.equal(fallback.length,1);assert.equal(fallback[0],two);
   assert.equal(quadTreeRecords({...world,trees:[{...one,id:null},{...two,id:null}]}).length,2);
  }
 }
 console.log('Mixed OSM ID representation preserves exact tree identity and fallback');
}


// A partial OSM refresh can lose species tags on a stale copy of a tree
// whose canonical numeric/string ID already has a mapped Yoshino model.
// Keep unrelated tree nodes and all records beyond the Quad park intact.
{
 const park=[[-10,-10],[10,-10],[10,10],[-10,10],[-10,-10]];
 for(let i=0;i<32;i++){
  const id=10001+i;
  for(const [a,b] of [[id,String(id)],[String(id),id]]){
   const chosen={id:a,point:[0,0],tags:{species:'Yoshino cherry'}};
   const stale={id:b,point:[2,2],tags:{}};
   const neighbor={id:id+1000,point:[2.2,2],tags:{}};
   const outside={id:b,point:[20,20],tags:{}};
   const unknown={point:[3,3],tags:{}};
   const trees=[chosen,stale,neighbor,outside,unknown];
   const remaining=quadRemainingTrees(trees,[[0,0]],[a],park);
   assert.equal(remaining.length,3);
   assert(remaining[0]===neighbor&&remaining[1]===outside&&remaining[2]===unknown);
   const block=quadLandcoverBlocker(remaining,[[0,0]]);
   assert(block(2,2));
   assert(!block(2.2,2));
   assert(quadRemainingTrees(trees,[[0,0]]).includes(stale));
   assert(trees.length===5&&chosen.point[0]===0);
  }
 }
 console.log('Quad generic visual inventory: stale mixed-ID copies suppressed without moving distinct nodes');
}


// Courtyard walls are part of the mapped footprint even when all eight
// radial probes fall on the open side. Reuse the actual live hole predicate.
{
 const {quadAirborneBuildingBlocker}=await import('./index.js');
 const {insideBuilding}=await import('../../systems/landmark-sites.js');
 for(let i=0;i<8;i++)for(const r of [.03,.07,.15,.5]){
  const angle=(i+.5)*Math.PI/4,c=Math.cos(angle),d=Math.sin(angle);
  const rotate=(a,b)=>[a*c-b*d,a*d+b*c];
  const outer=[[-5,-5],[5,-5],[5,5],[-5,5],[-5,-5]];
  for(const factor of [.95,1.05]){
   const hole=[[-2,-2],[factor*r,-2],[factor*r,2],[-2,2],[-2,-2]].map(p=>rotate(...p));
   const world={buildings:[{points:outer,holes:[hole]}]};
   const live=(x,z,w=0)=>[[x,z],[x+w,z],[x-w,z],[x,z+w],[x,z-w]]
    .some(p=>insideBuilding(...p,outer,[hole]));
   assert.equal(quadAirborneBuildingBlocker(world,[[0,0]],live)(0,0,r),factor<1);
   assert.equal(quadAirborneBuildingBlocker(world,[[0,0]],()=>false)(0,0,r),false);
   assert.equal(quadAirborneBuildingBlocker(world,[[0,0]],live)(0,0,0),false);
  }
 }
 console.log('Airborne petal clearance covers mapped courtyard walls and respects live passage decisions');
}



// A narrow brick/DEM ridge can lie inside an indexed petal triangle, not
// at any of its vertices. The static pass samples its actual triangle
// edges and centroid; the hot airborne path retains its vertex-only budget.
{
 const {quadPetalSupportLift}=await import('./index.js');
 const rows=[[0,0,0],[.04,0,0],[0,0,.04]];
 const position={count:rows.length,getX:i=>rows[i][0],getY:i=>rows[i][1],getZ:i=>rows[i][2]};
 const geometry={attributes:{position},index:{count:3,getX:i=>i}};
 const vertex={set(x,y,z){Object.assign(this,{x,y,z});return this;},
  fromBufferAttribute(p,i){return this.set(p.getX(i),p.getY(i),p.getZ(i));},applyMatrix4(){return this;}};
 for(const height of [.01,.025,.075]){
  for(const [cx,cz] of [[.02,0],[.02,.02],[0,.02],[.04/3,.04/3]]){
   const ridge=(x,z)=>Math.hypot(x-cx,z-cz)<.001?height:0;
   const old=quadPetalSupportLift(null,geometry,null,ridge,0,vertex,true);
   const lifted=quadPetalSupportLift(null,geometry,null,ridge,0,vertex,true,true);
   assert(Math.abs(old-.002)<1e-9);
   assert(Math.abs(lifted-height-.002)<1e-9);
   assert(Number.isNaN(quadPetalSupportLift(null,geometry,null,(x,z)=>Math.hypot(x-cx,z-cz)<.001?NaN:0,0,vertex,true,true)));
   assert(Math.abs(quadPetalSupportLift(null,geometry,null,(x,z)=>Math.hypot(x-cx,z-cz)<.001?null:0,0,vertex,false,true)-.002)<1e-9);
  }
 }
 console.log('Static indexed petal ridge and missing interior support checks passed');
}


// Static petal interior support shares the airborne surface index.
// The exact strip, fan and area support must equal the full list.
{
 const {quadRoadSurfaceIndex}=await import('./index.js');
 const roads=Array.from({length:20},(_,i)=>[[i*8-80,-5],[i*8-77,5],.6,.085]);
 roads.push([[-1,-1],[1,1],.075,.11]);
 roads.push([[0,0],[0,0],0,.062,[[-2,-2],[3,-2],[0,3],[-2,-2]]]);
 const query=quadRoadSurfaceIndex(roads);
 let full=0,indexed=0;
 for(let i=-32;i<=32;i++)for(let j=-12;j<=12;j++){
  const x=i*.25,z=j*.5,candidates=query(x,z);
  assert.equal(quadPetalLift(x,z,candidates),quadPetalLift(x,z,roads));
  full+=roads.length;indexed+=candidates.length;
 }
 assert(indexed<full,'static petal broad phase must reduce exact support checks');
 console.log('Static petal surface index preserves full-list support');
}
