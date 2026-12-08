import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import * as streets from '../../systems/streets.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {rackSurfaceHeight,planRacks,paintRacks,rackGrounding,singleRackLift,rackFootSupport,rackFootprintsOverlap,replaceOverlappingGenericRacks,createRackTreeGuard,rackSegmentDistance,rackModelLift} from './bike-racks.mjs';
const origin=[-122.308,47.655],scale=111320*Math.cos(origin[1]*Math.PI/180);
const f=(id,x,z,cap,status='INSVC')=>({properties:{UNITID:id,CURRENT_STATUS:status,RACK_CAPACITY:cap},geometry:{type:'Point',coordinates:[origin[0]+x/scale,origin[1]-z/110574]}});
const w={origin,roads:[{id:1,tags:{highway:'residential',name:'University Way NE'},points:[[0,-50],[0,50]]}],buildings:[]};
const inventory={features:[f('a',4.5,0,2),f('b',5,10,10),f('c',0,15,2),f('d',30,0,2),f('a',4.5,0,2),f('e',5,20,2,'REMVD')]};
const plan=planRacks(w,inventory);
assert.equal(plan.sites.length,2);
assert.deepEqual(plan.sites.map(s=>s.model),['single-hoop','snu-five-hoop']);
assert.deepEqual(plan.rejected,{invalid:1,offAve:1,clearance:1,duplicate:1,trees:0});
assert.equal(planRacks(w,inventory,{wet:()=>true}).sites.length,0);
// A narrow mapped building can sit between all nine old sample points.
const rect={x:10,z:20,yaw:0,halfLength:1.85,halfDepth:.344};
assert.equal(rackSegmentDistance(rect,[10.9,19],[10.9,21]),0);
assert.ok(Math.abs(rackSegmentDistance(rect,[8,21],[12,21])-.656)<1e-9);
assert.ok(Math.abs(rackSegmentDistance(rect,[12,20],[12,20])-.15)<1e-9);
assert.equal(rackSegmentDistance({...rect,yaw:Math.PI/2},[9,20.9],[11,20.9]),0);
const thin={points:[[4.99,10.9],[5.01,10.9],[5.01,10.92],[4.99,10.92],[4.99,10.9]]};
const blocked=planRacks({...w,buildings:[thin]},inventory);
assert.deepEqual(blocked.sites.map(s=>s.id),['a']);
assert.equal(blocked.rejected.clearance,2);
const distant={points:thin.points.map(([x,z])=>[x+3,z])};
assert.deepEqual(planRacks({...w,buildings:[distant]},inventory).sites,plan.sites);
// New mapped tree inventory: preserve SDOT coordinates, reject only conflicts.
const s0={x:10,z:20,yaw:0,halfLength:.45,halfDepth:.07};
const node=p=>createRackTreeGuard({trees:[{point:p}]})(s0);
assert.equal(node([10,20]),true);
assert.equal(node([10.8,20]),true);
assert.equal(node([10.91,20]),false);
assert.equal(node([10,20.53]),false);
assert.equal(node([10.8,20.45]),false);
assert.equal(createRackTreeGuard({trees:[{point:[10,20.8]}]})({...s0,yaw:Math.PI/2}),true);
const row=p=>createRackTreeGuard({treeRows:[{points:p}]})(s0);
assert.equal(row([[10,-40],[10,80]]),true);
assert.equal(row([[-50,20.6],[80,20.6]]),false);
assert.equal(row([[10,20],[10,20]]),true);
assert.equal(row([[10,0],[10,1]]),false);
assert.equal(createRackTreeGuard({trees:[null,{point:[NaN,20]}],treeRows:[{points:[[0,0],null,[10,20]]}]})(s0),false);
assert.equal(createRackTreeGuard({})(s0),false);
const treePlan=planRacks({...w,trees:[{id:123,point:[plan.sites[0].x,plan.sites[0].z]}]},inventory);
assert.equal(treePlan.sites.length,1);
assert.equal(treePlan.rejected.trees,1);
assert.deepEqual(treePlan.sites[0],plan.sites[1]);
// A tree row near the corner of the rack's expanded AABB may still be clear.
assert.equal(row([[10.88,20.49],[10.88,20.51]]),false);
assert.equal(row([[10.76,20.29],[10.76,20.31]]),true);
// Two SDOT racks on parallel alignments can sit beside each other without
// overlapping; the former center-radius heuristic incorrectly discarded one.
const parallel=planRacks(w,{features:[f('p1',5,0,10),f('p2',6,0,10),f('p3',5,1,10)]});
assert.deepEqual(parallel.sites.map(s=>s.id),['p1','p2']);
assert.equal(parallel.rejected.duplicate,1);
assert.ok(Math.abs(parallel.sites[1].x-6)<1e-6);
assert.equal(rackFootprintsOverlap(parallel.sites[0],parallel.sites[1],.25),false);
// Each mount follows its own local sidewalk grade while retaining inventory X/Z.
const mountGrade=(x,z)=>17+.2*x-.1*z;
const mount=rackFootSupport(10,20,20,mountGrade);
const mountN=Math.hypot(1,.2,.1);
assert.ok(Math.abs(mount.plateNormal[0]+.2/mountN)<1e-9);
assert.ok(Math.abs(mount.plateNormal[1]-1/mountN)<1e-9);
assert.ok(Math.abs(mount.plateNormal[2]-.1/mountN)<1e-9);
assert.ok(Math.abs(mount.plateY-mountGrade(10,20)-.012*mountN)<1e-9);
assert.deepEqual([mount.x,mount.z],[10,20]);
assert.ok(mount.top>=mountGrade(10,20)+.024*mountN);
assert.deepEqual(rackFootSupport(10,20,20,(x,z)=>x===10&&z===20?17:NaN).plateNormal,[-0,1,-0]);
// A local DEM seam can rise between the four slope probes. The lower
// decagonal disk must not intersect a sampled high point; preserve X/Z.
const seam=(x,z)=>17+Math.max(0,Math.min(x-10,z-20))*2;
const seamMount=rackFootSupport(10,17.02,20,seam);
assert.ok(seamMount.plateLift>.05);
assert.deepEqual([seamMount.x,seamMount.z],[10,20]);
assert.ok(seamMount.top>=seamMount.plateY+.012);
assert.ok(Math.abs(mount.plateLift)<1e-9);

 // A raised interior spot is missed by the center, slope probes and rim.
 const interiorSeam=(x,z)=>Math.abs(x-10)<.001&&Math.abs(z-20.025)<.001?17.08:17;
 const interiorMount=rackFootSupport(10,17.02,20,interiorSeam);
 assert.ok(Math.abs(interiorMount.plateLift-.08)<1e-9);
 assert.deepEqual([interiorMount.x,interiorMount.z],[10,20]);
 assert.ok(interiorMount.top>=interiorMount.plateY+.012);
 assert.ok(Math.abs(interiorMount.sleeveHeight-(interiorMount.top-17))<1e-9);


 // Keep the existing review branch compatible with its older street
 // renderer. On current main exercise the exact shared width helper.
 if(typeof streets.streetVisualWidth==='function'){
  const widthFixture=(tags,x)=>planRacks({...w,roads:[{...w.roads[0],tags:{...w.roads[0].tags,...tags}}]},{features:[f('width',x,0,2)]});
  assert.equal(widthFixture({width:'30 ft'},5).sites.length,1);
  assert.equal(widthFixture({width:'30 ft'},4.5).sites.length,0);
  assert.equal(widthFixture({width:'20\' 6"'},4).sites.length,1);
  assert.equal(widthFixture({width:'8 m'},4.1).sites.length,0);
  assert.equal(widthFixture({oneway:'yes',lanes:'1'},2.5).sites.length,1);
 }


 // Outdoor racks must not be anchored to an indoor way or area boundary.
 const taggedRoad=tags=>({...w.roads[0],tags:{...w.roads[0].tags,...tags}});
 const anchorInventory={features:[f('anchor',5,0,10)]};
 for(const tags of [{indoor:'yes'},{area:'yes'},{location:'underground'},{location:'underwater'}]){
  assert.equal(planRacks({...w,roads:[taggedRoad(tags)]},anchorInventory).rejected.offAve,1);
 }
 assert.equal(planRacks({...w,roads:[taggedRoad({indoor:'no',area:'no'})]},anchorInventory).sites.length,1);
 // An invalid station must not crash the planner or connect across a gap.
 assert.equal(planRacks({...w,roads:[{...w.roads[0],points:[[0,-50],null,[0,50]]}]},anchorInventory).rejected.offAve,1);
 // A 49.9 m mapped carriageway is more than 25 m from the inventory
 // center, but its outer edge intersects the five-hoop footprint.
 const wideRoad={id:9,tags:{highway:'primary',width:'49.9'},points:[[30.1,-50],[30.1,50]]};
 const widePlan=planRacks({...w,roads:[...w.roads,wideRoad]},anchorInventory);
 assert.equal(widePlan.sites.length,0);
 assert.equal(widePlan.rejected.clearance,1);
 assert.equal(planRacks({...w,roads:[...w.roads,{...wideRoad,points:[[31,-50],[31,50]]}]},anchorInventory).sites.length,1);

// OSM line direction and import order must not rotate the physical rack.
const axisInventory={features:[f('axis',5,0,2)]};
const axisPlan=planRacks(w,axisInventory);
assert.deepEqual(planRacks({...w,roads:w.roads.map(r=>({...r,points:[...r.points].reverse()}))},axisInventory),axisPlan);
const jointWorld={...w,roads:[
 {id:8,tags:w.roads[0].tags,points:[[0,-20],[0,0]]},
 {id:9,tags:w.roads[0].tags,points:[[0,0],[0,20]]}
]};
const jointPlan=planRacks(jointWorld,axisInventory);
assert.equal(jointPlan.sites.length,1);
assert.deepEqual(planRacks({...jointWorld,roads:[...jointWorld.roads].reverse()},axisInventory),jointPlan);
assert.deepEqual(planRacks({...jointWorld,roads:jointWorld.roads.map(r=>({...r,points:[...r.points].reverse()})).reverse()},axisInventory),jointPlan);
assert.equal(planRacks(w,{features:[null,...axisInventory.features]}).rejected.invalid,1);
assert.deepEqual(planRacks(w,{features:[null,...axisInventory.features]}).sites,axisPlan.sites);

// Corrupt or sparse geometry must not crash the renderer or generate phantom racks.
assert.deepEqual(planRacks({...w,roads:[null,...w.roads],buildings:[null,{points:[[0,0],null,[1,1]]},{points:[[0,0],,[1,1]]}]},inventory),plan);
assert.equal(planRacks({...w,origin:[-122.308,NaN]},inventory).sites.length,0);
assert.equal(planRacks({...w,origin:[,-122.308]},inventory).sites.length,0);
const sparsePoint={...inventory.features[0],geometry:{type:'Point',coordinates:[,47.655]}};
assert.equal(planRacks(w,{features:[sparsePoint]}).rejected.invalid,1);
assert.deepEqual(planRacks({...w,trees:[{point:[,0]}],treeRows:[{points:[[0,0],[,0]]}]},inventory),plan);
assert.deepEqual(planRacks({...w,trees:{},treeRows:{}},inventory),plan);

// Rigid imported base vertices stay above nonlinear ground without X/Z changes.
const liftSite={x:10,z:20,y:17,yaw:0,along:0,across:0};
const liftBase=[[-1.8,0,-.3],[1.8,0,.3],[0,0,0]];
assert.equal(rackModelLift(liftSite,()=>17,liftBase),0);
assert.ok(Math.abs(rackModelLift(liftSite,(x,z)=>17+.1*(x-10)**2,liftBase)-.304)<1e-9);
assert.equal(rackModelLift(liftSite,()=>NaN,liftBase),null);
const rotated={...liftSite,yaw:Math.PI/2};
assert.ok(Math.abs(rackModelLift(rotated,(x,z)=>17+.1*(z-20)**2,liftBase)-.304)<1e-9);
const plane={...liftSite,along:.2,across:-.1};
assert.equal(rackModelLift(plane,(x,z)=>17+.2*(x-10)-.1*(z-20),liftBase),0);
// A narrow transverse seam under the tube rim is invisible to center probes.
const rimSeam=(x,z)=>Math.abs(z-20.035)<.007&&Math.abs(x-10)>.35?17.12:17;
assert.equal(singleRackLift(liftSite,rimSeam),0);
assert.ok(Math.abs(rackModelLift(liftSite,rimSeam,[[-.4,0,.035],[.4,0,.035]])-.10)<1e-9);


const fakeScene={children:[{isMesh:true,name:'DEM-draped street walk',y:17.085},{isMesh:true,name:'DEM-draped street curb',y:17.11},{isMesh:true,name:'Street curb',y:17.12},{isMesh:true,name:'Building roof',y:17.2},{isMesh:false,name:'Street curb',y:17.24}],updateMatrixWorld(){}};
const fakeT={Vector3:class{constructor(x,y,z){this.set(x,y,z)}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}},Raycaster:class{set(o){this.o=o}intersectObjects(objects){return objects.filter(o=>this.o.x===10).map(o=>({point:{y:o.y}}))}}};
const fakeSurface=rackSurfaceHeight(fakeT,fakeScene,()=>17);
assert.equal(fakeSurface(10,20),17.12);
assert.equal(fakeSurface(15,20),17);
assert.equal(rackSurfaceHeight(fakeT,{children:[fakeScene.children[2]],updateMatrixWorld(){}},()=>17)(10,20),17.12);
assert.equal(rackSurfaceHeight(fakeT,fakeScene,()=>NaN)(10,20),NaN);


// Preserve filled mapped travel surfaces, including their interiors.
const areaInventory={features:[f('area',5,0,10)]};
const areaBase=planRacks(w,areaInventory);
const polygon=[[4,-3],[6,-3],[6,3],[4,3],[4,-3]];
const mappedArea=(tags,points=polygon)=>({tags,points});
assert.equal(areaBase.sites.length,1);
for(const tags of [
 {'area:highway':'cycleway'},
 {'area:highway':'footway',footway:'crossing'},
 {'area:highway':'pedestrian',junction:'yes'},
 {'area:highway':'path',footway:'access_aisle'},
 {'area:highway':'footway',bicycle:'designated'}
]){
 const blocked=planRacks({...w,areas:[mappedArea(tags)]},areaInventory);
 assert.equal(blocked.sites.length,0);
 assert.equal(blocked.rejected.clearance,1);
}
const roadArea=mappedArea({highway:'pedestrian',area:'yes',junction:'yes'});
assert.equal(planRacks({...w,roads:[...w.roads,roadArea]},areaInventory).rejected.clearance,1);
const narrow=[[4.99,.9],[5.01,.9],[5.01,.92],[4.99,.92],[4.99,.9]];
assert.equal(planRacks({...w,areas:[mappedArea({'area:highway':'cycleway'},narrow)]},areaInventory).rejected.clearance,1);
for(const tags of [
 {'area:highway':'footway',footway:'sidewalk'},
 {'area:highway':'pedestrian'},
 {'area:highway':'cycleway',bridge:'yes'},
 {'area:highway':'cycleway',tunnel:'yes'},
 {'area:highway':'cycleway',layer:'1'},
 {'area:highway':'cycleway',indoor:'yes'},
 {'area:highway':'cycleway',location:'roof'}
])assert.deepEqual(planRacks({...w,areas:[mappedArea(tags)]},areaInventory),areaBase);
assert.deepEqual(planRacks({...w,areas:[mappedArea({'area:highway':'cycleway'},polygon.map(([x,z])=>[x+4,z]))]},areaInventory),areaBase);
assert.deepEqual(planRacks({...w,areas:[mappedArea({'area:highway':'cycleway'},polygon.slice(0,-1)),null,mappedArea({'area:highway':'cycleway'},[[4,0],,[6,0],[4,0]])]},areaInventory),areaBase);
assert.equal(planRacks({...w,roads:[{...w.roads[0],tags:{...w.roads[0].tags,location:'rooftop'}}]},areaInventory).rejected.offAve,1);

// Match the DEM-draped shared street segment threshold, including short ways.
const shortRackInventory={features:[f('short',5,0,2)]};
const shortCrossing={id:901,tags:{highway:'footway',footway:'crossing'},points:[[5,-.025],[5,.025]]};
const shortWorld=road=>({...w,roads:[...w.roads,road]});
assert.equal(planRacks(w,shortRackInventory).sites.length,1);
assert.equal(planRacks(shortWorld(shortCrossing),shortRackInventory).rejected.clearance,1);
assert.equal(planRacks(shortWorld({...shortCrossing,points:[...shortCrossing.points].reverse()}),shortRackInventory).rejected.clearance,1);
assert.equal(planRacks(shortWorld({...shortCrossing,points:[[5,0],[5,.0005]]}),shortRackInventory).sites.length,1);
assert.equal(planRacks(shortWorld({...shortCrossing,points:[[9,-.025],[9,.025]]}),shortRackInventory).sites.length,1);
assert.equal(planRacks(shortWorld({...shortCrossing,tags:{...shortCrossing.tags,bridge:'yes'}}),shortRackInventory).sites.length,1);
assert.equal(planRacks(shortWorld({...shortCrossing,tags:{...shortCrossing.tags,highway:'steps'},points:[[5,0],[5,.0011]]}),shortRackInventory).rejected.clearance,1);
assert.equal(planRacks(shortWorld({...shortCrossing,points:[[5,0],[5,0]]}),shortRackInventory).sites.length,1);

const file=fs.readFileSync('assets/cc0/lib/bike_rack.glb');
const gl=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
const scene=new T.Scene(),height=(x,z)=>17+x*.01+z*.02;
const g=paintRacks(T,scene,plan,height,gl.scene);
assert.equal(g.userData.count,2);
assert.equal(g.userData.snu,1);
assert.equal(g.userData.single,1);
// Real Three.js instance matrices: the entire lower disk lies on a planar
// grade, not only its center. The sleeve must stay vertical.
const mountPlates=g.children.find(c=>c.name==='Single hoop ground plates');
const mountSleeves=g.children.find(c=>c.name==='Single hoop ground sleeves');
const mountMatrix=new T.Matrix4(),mountVertex=new T.Vector3();
for(let i=0;i<mountPlates.count;i++){
 mountPlates.getMatrixAt(i,mountMatrix);
 for(const [x,z] of [[0,0],[.05,0],[-.05,0],[0,.05],[0,-.05]]){
  mountVertex.set(x,-.012,z).applyMatrix4(mountMatrix);
  assert.ok(Math.abs(mountVertex.y-height(mountVertex.x,mountVertex.z))<1e-5);
 }
 mountSleeves.getMatrixAt(i,mountMatrix);
 assert.ok(Math.abs(mountMatrix.elements[4])<1e-8&&Math.abs(mountMatrix.elements[6])<1e-8);
}
const m=new T.Matrix4(),v=new T.Vector3();
g.children.find(c=>c.name==='Original single hoop').getMatrixAt(0,m);v.setFromMatrixPosition(m);
assert(Math.abs(v.y-height(plan.sites[0].x,plan.sites[0].z)-.02)<1e-5);
// A rigid mesh follows the same sloping plane at its base, rather than floating
// over one end of the sidewalk. Test both local axes and four road headings.
for(const yaw of [0,Math.PI/2,-Math.PI/3,Math.PI]){
 const s={...plan.sites[0],yaw},dem=(x,z)=>19+.07*x-.04*z;
 const sample=rackGrounding(s,dem);
 assert(Math.abs(sample.along-(.07*Math.cos(yaw)+.04*Math.sin(yaw)))<1e-9);
 assert(Math.abs(sample.across-(.07*Math.sin(yaw)-.04*Math.cos(yaw)))<1e-9);
 const layer=paintRacks(T,new T.Scene(),{sites:[s],rejected:{}},dem);
 layer.children[0].getMatrixAt(0,m);
 for(const [u,w] of [[-.4,0],[.4,0],[0,-.07],[0,.07]]){
  v.set(u,0,w).applyMatrix4(m);
  assert(Math.abs(v.y-dem(v.x,v.z)-.02)<1e-5);
 }
 assert.equal(layer.userData.invalidGround,0);
}
// On a curved grade the rigid hoop remains unchanged, while each surface
// mount is anchored independently to the actual shared terrain sampler.
const curved=(x,z)=>17+.025*x*x+.06*z+.03*z*z;
const singleSite=plan.sites[0],curvedGroup=paintRacks(T,new T.Scene(),{sites:[singleSite],rejected:{}},curved);
assert.equal(curvedGroup.userData.groundPlates,2);
const hoop=curvedGroup.children.find(c=>c.name==='Original single hoop');
const plates=curvedGroup.children.find(c=>c.name==='Single hoop ground plates');
const sleeves=curvedGroup.children.find(c=>c.name==='Single hoop ground sleeves');
assert.equal(plates.count,2);assert.equal(sleeves.count,2);
const pmat=new T.Matrix4(),smat=new T.Matrix4(),pos=new T.Vector3(),tip=new T.Vector3(),base=new T.Vector3();
hoop.getMatrixAt(0,m);
for(let i=0;i<2;i++){
 tip.set(i===0?-.4:.4,0,0).applyMatrix4(m);
 plates.getMatrixAt(i,pmat);pos.setFromMatrixPosition(pmat);
 assert(Math.hypot(pos.x-tip.x,pos.z-tip.z)<1e-5);
 const expected=rackFootSupport(tip.x,tip.y,tip.z,curved);
 assert(Math.abs(pos.y-expected.plateY)<1e-5);
 sleeves.getMatrixAt(i,smat);
 base.set(0,-.5,0).applyMatrix4(smat);
 assert(Math.abs(base.y-curved(base.x,base.z))<1e-5);
 base.set(0,.5,0).applyMatrix4(smat);
 assert(base.y>=tip.y+.018-1e-5);
}
assert.equal(rackFootSupport(0,0,0,()=>NaN),null);
// A ridge at the tube endpoints must not bury the rigid loop; translate only
// vertically and retain independent ground sleeves on the actual grade.
const ridgeSite={...singleSite,x:10,z:20,yaw:0};
const ridge=(x,z)=>17+2*(x-10)**2;
const ridgeGround=rackGrounding(ridgeSite,ridge);
assert(Math.abs(singleRackLift({...ridgeSite,...ridgeGround},ridge)-.32)<1e-9);
const ridgeGroup=paintRacks(T,new T.Scene(),{sites:[ridgeSite],rejected:{}},ridge);
const ridgeHoop=ridgeGroup.children.find(c=>c.name==='Original single hoop');
ridgeHoop.getMatrixAt(0,m);
v.setFromMatrixPosition(m);
assert(Math.abs(v.x-10)<1e-6&&Math.abs(v.z-20)<1e-6);
for(const u of [-.4,.4]){
 v.set(u,0,0).applyMatrix4(m);
 assert(v.y>=ridge(v.x,v.z)+.02-1e-5);
}
assert.equal(ridgeGroup.userData.groundPlates,2);
// Actual lower vertices of the unchanged tube must clear a narrow rim seam.
// Check the existing mesh transform rather than only its centerline.
const rimLayer=paintRacks(T,new T.Scene(),{sites:[ridgeSite],rejected:{}},rimSeam);
const rimHoop=rimLayer.children.find(c=>c.name==='Original single hoop');
rimHoop.getMatrixAt(0,m);
const rimAttr=rimHoop.geometry.attributes.position;
let raisedRimVertices=0;
for(let i=0;i<rimAttr.count;i++){
 if(rimAttr.getY(i)>.05)continue;
 v.fromBufferAttribute(rimAttr,i).applyMatrix4(m);
 if(rimSeam(v.x,v.z)>17)raisedRimVertices++;
 assert.ok(v.y>=rimSeam(v.x,v.z)-1e-5,'Single hoop lower vertex penetrates seam');
}
assert.ok(raisedRimVertices>0,'Fixture must hit actual tube rim');
v.setFromMatrixPosition(m);
assert.ok(Math.abs(v.x-10)<1e-6&&Math.abs(v.z-20)<1e-6);
assert.equal(rimLayer.userData.groundPlates,2);
const missingFoot=(x,z)=>Math.abs(x-9.6)<.001?NaN:17;
assert.equal(paintRacks(T,new T.Scene(),{sites:[ridgeSite],rejected:{}},missingFoot).userData.invalidGround,1);
assert.equal(singleRackLift({...ridgeSite,...ridgeGround},missingFoot),null);

// Mounts sit on the existing sidewalk mesh, not below its raised surface.
const pavedScene=new T.Scene();
const pavement=new T.Mesh(new T.PlaneGeometry(3,3),new T.MeshBasicMaterial());
pavement.rotation.x=-Math.PI/2;pavement.position.set(10,17.085,20);
pavement.name='DEM-draped street walk';pavedScene.add(pavement);
const unrelated=pavement.clone();unrelated.name='Building roof';unrelated.position.y=17.2;pavedScene.add(unrelated);
const surface=rackSurfaceHeight(T,pavedScene,()=>17);
assert(Math.abs(surface(10,20)-17.085)<1e-6);
assert.equal(surface(15,20),17);
assert.equal(rackSurfaceHeight(T,pavedScene,()=>NaN)(10,20),NaN);
const pavedRacks=paintRacks(T,pavedScene,{sites:[ridgeSite],rejected:{}},()=>17);
const pavedPlates=pavedRacks.children.find(c=>c.name==='Single hoop ground plates');
assert.equal(pavedPlates.count,2);
for(let i=0;i<2;i++){
 pavedPlates.getMatrixAt(i,m);v.setFromMatrixPosition(m);
 assert(Math.abs(v.y-17.097)<1e-5);
}

// The shared renderer's curb is higher than the adjacent walk. Sample the
// actual top, not the DEM or the nearby unrelated roof. This narrow strip
// touches one mount and leaves the other mount on its original pavement.
const curb=new T.Mesh(new T.PlaneGeometry(.16,.16),new T.MeshBasicMaterial());
curb.rotation.x=-Math.PI/2;curb.position.set(9.6,17.11,20);
curb.name='DEM-draped street curb';pavedScene.add(curb);
const curbSurface=rackSurfaceHeight(T,pavedScene,()=>17);
assert.ok(Math.abs(curbSurface(9.6,20)-17.11)<1e-6);
assert.ok(Math.abs(curbSurface(10.4,20)-17.085)<1e-6);
const curbRacks=paintRacks(T,pavedScene,{sites:[ridgeSite],rejected:{}},()=>17);
const curbPlates=curbRacks.children.find(c=>c.name==='Single hoop ground plates');
assert.equal(curbPlates.count,2);
curbPlates.getMatrixAt(0,m);v.setFromMatrixPosition(m);
assert.ok(v.y>=17.11+.012-1e-5);
curbPlates.getMatrixAt(1,m);v.setFromMatrixPosition(m);
assert.ok(Math.abs(v.y-17.097)<1e-5);

// Actual Three.js cylinder vertices: both mounts clear an oblique DEM seam.
const footSeam=(x,z)=>17+Math.max(0,Math.min(x-9.6,z-20))*2;
const seamGroup=paintRacks(T,new T.Scene(),{sites:[ridgeSite],rejected:{}},footSeam);
const seamPlates=seamGroup.children.find(c=>c.name==='Single hoop ground plates');
assert.equal(seamPlates.count,2);
const disk=seamPlates.geometry.attributes.position;
for(let i=0;i<seamPlates.count;i++){
 seamPlates.getMatrixAt(i,m);
 for(let j=0;j<disk.count;j++){
  if(Math.abs(disk.getY(j)+.012)>1e-6)continue;
  v.fromBufferAttribute(disk,j).applyMatrix4(m);
  assert.ok(v.y>=footSeam(v.x,v.z)-1e-5);
 }
}
// Simulate the exact existing addCampusFurniture instancing convention with
// independently loaded GLB buffers, not object-identity or guessed mesh names.
const overlapFixture=new T.Scene(),generic=new T.Group();
generic.name='SNU CC0 campus furniture';overlapFixture.add(generic);
const other=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial(),1);
generic.add(other);
const syntheticSource=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
syntheticSource.scene.updateMatrixWorld(true);
const genericBatches=[],keepMatrices=[];
const p=new T.Object3D(),mm=new T.Matrix4(),keep=new T.Matrix4();
syntheticSource.scene.traverse(src=>{
 if(!src.isMesh||!src.geometry?.attributes?.position?.count)return;
 const mesh=new T.InstancedMesh(src.geometry,src.material,3);
 for(let i=0;i<3;i++){
  p.position.set(singleSite.x+i*15,17,singleSite.z);p.rotation.y=singleSite.yaw;p.updateMatrix();
  mm.multiplyMatrices(p.matrix,src.matrixWorld);mesh.setMatrixAt(i,mm);
 }
 mesh.getMatrixAt(1,keep);keepMatrices.push(keep.clone());
 generic.add(mesh);genericBatches.push(mesh);
});
assert(genericBatches.length>0);
const replaced=paintRacks(T,overlapFixture,{sites:[singleSite],rejected:{}},()=>17,gl.scene);
assert.equal(replaced.userData.replacedGeneric,1);
assert.equal(other.count,1);
for(let i=0;i<genericBatches.length;i++){
 assert.equal(genericBatches[i].count,2);
 genericBatches[i].getMatrixAt(0,mm);
 assert.deepEqual(mm.elements,keepMatrices[i].elements);
}
assert.equal(replaceOverlappingGenericRacks(T,overlapFixture,[singleSite],gl.scene),0);
assert.equal(replaceOverlappingGenericRacks(T,overlapFixture,[singleSite],null),0);
assert.equal(rackFootprintsOverlap({x:0,z:0,yaw:0,halfLength:1.85,halfDepth:.344},{x:0,z:.6,yaw:0,halfLength:.45,halfDepth:.07}),false);
assert.equal(rackFootprintsOverlap({x:0,z:0,yaw:0,halfLength:1.85,halfDepth:.344},{x:0,z:.6,yaw:Math.PI/2,halfLength:.45,halfDepth:.07}),true);

const invalid=paintRacks(T,new T.Scene(),plan,()=>NaN,gl.scene);
assert.equal(invalid.userData.invalidGround,plan.sites.length);
assert.equal(invalid.userData.count,0);
// Verify actual pinned GLB lower vertices on a curved DEM after instancing.
const multiSite={...plan.sites[1],x:10,z:20,yaw:0};
const multiGrade=(x,z)=>17+.1*(x-10)**2;
const multiLayer=paintRacks(T,new T.Scene(),{sites:[multiSite],rejected:{}},multiGrade,gl.scene);
assert.equal(multiLayer.userData.snu,1);
const multiMat=new T.Matrix4(),multiVertex=new T.Vector3();
let minGap=Infinity;
for(const mesh of multiLayer.children){
 if(mesh.name!=='SNU CC0 five-hoop rack')continue;
 mesh.getMatrixAt(0,multiMat);
 const attr=mesh.geometry.attributes.position;
 for(let i=0;i<attr.count;i++){
  multiVertex.fromBufferAttribute(attr,i).applyMatrix4(multiMat);
  minGap=Math.min(minGap,multiVertex.y-multiGrade(multiVertex.x,multiVertex.z));
 }
}
// Lower vertices are checked explicitly; higher vertices should also clear
// this smooth fixture. Allow the ordinary Float32 matrix roundoff.
assert.ok(minGap>=-1e-5, 'Imported rack penetrates curved terrain: '+minGap);

const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
if(process.argv.includes('--real')){
 const real=planRacks(read('data/world.json'),read('districts/udistrict/bike-racks.geojson'));
 assert(real.sites.length>0,'No safely matched Ave bike racks');
 console.log(JSON.stringify({matched:real.sites.length,rejected:real.rejected,models:real.sites.reduce((o,s)=>(o[s.model]=(o[s.model]||0)+1,o),{})}));
}
console.log('Mapped rack fixture and pinned GLB geometry passed.');
