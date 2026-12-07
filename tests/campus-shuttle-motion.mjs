import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const asModule=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const src=readFileSync(new URL('../systems/campus-shuttle.js',import.meta.url),'utf8');
const vehicle=asModule(`export function createVehicle(){return {position:{x:0,z:0,toArray(){return [this.x,this.y,this.z]}},children:[],userData:{animate(dt,speed,steer){this.lastDt=dt;this.lastSpeed=speed;this.lastSteer=steer;}}}}
export function placeVehicleOnGround(mesh,x,z,yaw,height){Object.assign(mesh.position,{x,y:height(x,z),z});mesh.yaw=yaw;}`);
// Load the real shared road adapters; no duplicate width/lane rules in the fixture.
const streets=new URL('../systems/streets.js',import.meta.url).href;
const {advanceShuttleMotion,addCampusShuttle,sampleShuttleRoute,shuttleCruiseSpeed,shuttleLaneOffset,shuttleExitManeuver,shuttleWheelMotion,shuttleYieldHold,shuttleYieldContact}=await import(asModule(src.replace("'./vehicles.js'",JSON.stringify(vehicle)).replace("'./streets.js'",JSON.stringify(streets))));
let s={at:99.98,nextAt:100,nextIndex:0,speed:.05,waiting:0};
advanceShuttleMotion(s,.5,100,[0,40],7.2,false);
assert.equal(s.at,100);
assert.equal(s.waiting,7);
assert.equal(s.nextAt,140);
assert.equal(s.nextIndex,1);
advanceShuttleMotion(s,2,100,[0,40],7.2,false);
assert.deepEqual([s.at,s.waiting,s.speed],[100,5,0]);
advanceShuttleMotion(s,5,100,[0,40],7.2,false);
assert.deepEqual([s.at,s.waiting],[100,0]);
advanceShuttleMotion(s,.1,100,[0,40],7.2,false);
assert.ok(s.at>100&&s.speed>0);
let prev=s.at;
advanceShuttleMotion(s,.1,100,[0,40],7.2,true);
assert.deepEqual([s.at,s.speed],[prev,0]);
advanceShuttleMotion(s,.1,100,[0,40],7.2,false);
assert.ok(s.at>prev);
s={at:9.99,nextAt:10,nextIndex:0,speed:1,waiting:0};
advanceShuttleMotion(s,.1,100,[10],7.2,false);
assert.deepEqual([s.at,s.nextAt],[10,110]);
s={at:0,nextAt:Infinity,nextIndex:0,speed:0,waiting:0};
advanceShuttleMotion(s,.1,100,[],7.2,false);
assert.ok(s.at>0&&s.waiting===0);
prev=s.at;
advanceShuttleMotion(s,NaN,100,[],7.2,false);
assert.equal(s.at,prev);
// Integration fixture: preserve the existing ordered OSM way IDs, but use a
// synthetic closed ring; this checks the runtime module, not real geography.
const ids=src.match(/const loop = \[([\s\S]*?)\];/)[1].match(/\d+/g).map(Number);
const ring=ids.map((_,i)=>[215+40*Math.sin(2*Math.PI*i/ids.length),95-40*Math.cos(2*Math.PI*i/ids.length)]);
const roads=ids.map((id,i)=>({id,points:[ring[i],ring[(i+1)%ring.length]],tags:{highway:'residential',lanes:'2'}}));
const scene={children:[],add(x){this.children.push(x)}};
const shuttle=addCampusShuttle({},scene,roads,()=>2);
assert.ok(shuttle);
assert.equal(scene.children.length,1);
const pos=()=>shuttle.stats().position.slice();
const old=pos();
shuttle.update(.05,{x:old[0]+1000,z:old[2]+1000});
assert.equal(scene.children[0].visible,false);
assert.notDeepEqual(pos(),old,'culled shuttle transform should remain current');
const now=pos();
shuttle.update(.05,{x:now[0],z:now[2]},{x:now[0],z:now[2]});
assert.equal(scene.children[0].visible,true);
assert.deepEqual(pos(),now,'player at current vehicle position must trigger yield');
const flat=roads.map(r=>({...r,points:[[0,0],[0,0]]}));
assert.equal(addCampusShuttle({},scene,flat,()=>0),null);
console.log('Shuttle cursor, dwell, wrap, yield and culling regression passed');

// Direct samples on a synthetic closed 20m square, with a change in road width.
// The actual OSM route is unchanged; the lane offset joins must be continuous.
const square={distance:80,segments:[
  {x:0,z:0,ux:1,uz:0,length:20,distance:0,offset:2},
  {x:20,z:0,ux:0,uz:1,length:20,distance:20,offset:4},
  {x:20,z:20,ux:-1,uz:0,length:20,distance:40,offset:2},
  {x:0,z:20,ux:0,uz:-1,length:20,distance:60,offset:2}
]};
const point=d=>sampleShuttleRoute(square,d);
assert.deepEqual(point(10),[10,2]);
assert.deepEqual(point(30),[16,10]);
assert.deepEqual(point(20),[18,1]);
for(const vertex of [0,20,40,60,80]){
  const a=point(vertex-.0001),b=point(vertex+.0001);
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.001,'continuous lane join at '+vertex);
}
assert.deepEqual(point(-5),point(75));
assert.deepEqual(point(165),point(5));
// Short adjacent segments must not cause the two blending regions to overlap.
const short={distance:4,segments:[
  {x:0,z:0,ux:1,uz:0,length:1,distance:0,offset:1},
  {x:1,z:0,ux:0,uz:1,length:1,distance:1,offset:1},
  {x:1,z:1,ux:-1,uz:0,length:1,distance:2,offset:1},
  {x:0,z:1,ux:0,uz:-1,length:1,distance:3,offset:1}
]};
assert.deepEqual(sampleShuttleRoute(short,.5),[.5,1]);
for(const vertex of [0,1,2,3,4]){
  const a=sampleShuttleRoute(short,vertex-.0001),b=sampleShuttleRoute(short,vertex+.0001);
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.001);
}
console.log('Continuous lane joins, width changes, short segments and wrap passed');

// Wrapped angles and resumed background tabs must not cause a fast turn or
// a jump beyond the short forward player-yield envelope.
assert.equal(shuttleCruiseSpeed(0,0),7.2);
assert.ok(Math.abs(shuttleCruiseSpeed(0,Math.PI)-4.4)<1e-9);
assert.ok(shuttleCruiseSpeed(Math.PI-.01,-Math.PI+.01)>7);
assert.ok(shuttleCruiseSpeed(0,.4)<shuttleCruiseSpeed(0,.2));
const beforeInvalid=pos();
for(const dt of [NaN,Infinity,-1]){
  shuttle.update(dt,{x:beforeInvalid[0],z:beforeInvalid[2]});
  assert.deepEqual(pos(),beforeInvalid);
  assert.equal(scene.children[0].userData.lastDt,0);
}
shuttle.update(120,{x:beforeInvalid[0],z:beforeInvalid[2]});
assert.equal(scene.children[0].userData.lastDt,.1);
assert.ok(Math.hypot(pos()[0]-beforeInvalid[0],pos()[2]-beforeInvalid[2])<1);
console.log('Heading reversals, clock guards and resumed-frame movement passed');

 
// Match road paint for malformed counts and implicit one-way geometry.
const {streetVisualWidth,streetLaneCount}=await import(streets);
for(const tags of [
 {highway:'residential',lanes:'-1'},
 {highway:'residential',lanes:'3.5'},
 {highway:'residential',lanes:'Infinity'},
 {highway:'residential',lanes:'999'},
 {highway:'residential',lanes:'3;4'},
 {highway:'tertiary',oneway:'1',lanes:'1'},
 {highway:'tertiary',junction:'roundabout'},
 {highway:'primary',width:'30 ft',lanes:'4'},
 {highway:'service',service:'driveway'},
]){
 const offset=shuttleLaneOffset(tags),width=streetVisualWidth(tags);
 assert.ok(Number.isFinite(offset)&&offset>=0&&offset<width/2);
 assert.equal(offset,width*(.5-.5/streetLaneCount(tags)));
}
assert.equal(shuttleLaneOffset({highway:'tertiary',junction:'roundabout'}),0);
const reverse=roads.map((r,i)=>i? r:{...r,tags:{...r.tags,oneway:'-1'}});
assert.equal(addCampusShuttle({},scene,reverse,()=>0),null);

// Actual checked-in OSM world, not a synthetic ring. Flat elevation and a
// vehicle stub isolate route validity and motion; no WebGL claim.
const actual=JSON.parse(readFileSync(new URL('../data/world.json',import.meta.url),'utf8'));
const mappedScene={children:[],add(x){this.children.push(x)}};
const mapped=addCampusShuttle({},mappedScene,actual.roads,()=>0);
assert.ok(mapped,'all directed OSM ways must still form a continuous route');
assert.equal(mapped.stats().stops,3);
assert.ok(mapped.stats().distance>0);
const initial=mapped.stats().position.slice();
for(let i=0;i<1200;i++){
 mapped.update(.05,{x:215,z:55});
 assert.ok(mapped.stats().position.every(Number.isFinite));
}
assert.notDeepEqual(mapped.stats().position,initial);
console.log('Shared lane adapters and actual OSM route regression passed');

  
// Reject a partial or corrupt map refresh before creating a scene object.
// Keep exact duplicate vertices harmless and retain distinct sub-5cm edges.
const validateScene={children:[],add(x){this.children.push(x)}};
const attempt=rs=>addCampusShuttle({},validateScene,rs,()=>0);
const firstRoad=roads[0];
const change=patch=>[{...firstRoad,...patch},...roads.slice(1)];
for(const bad of [
 null, {}, roads.slice(1), [...roads,firstRoad],
 change({points:[firstRoad.points[0],[NaN,0],firstRoad.points[1]]}),
 change({points:[firstRoad.points[0],['1',2],firstRoad.points[1]]}),
 change({points:[firstRoad.points[0],null,firstRoad.points[1]]}),
 change({points:[firstRoad.points[0]]}),
 change({tags:null}),change({tags:{highway:'footway'}}),
 change({tags:{highway:'residential',area:'yes'}}),
 change({tags:{highway:'residential',oneway:'reversible'}}),
]){
 assert.equal(attempt(bad),null);
 assert.equal(validateScene.children.length,0);
}
const [a,b]=firstRoad.points;
const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
const tiny=[a[0]+(b[0]-a[0])*.01/length,a[1]+(b[1]-a[1])*.01/length];
const ordinary=attempt(roads), split=attempt(change({points:[a,a,tiny,b]}));
assert.ok(ordinary&&split);
assert.ok(Math.abs(ordinary.stats().distance-split.stats().distance)<1e-8);
console.log('Corrupt route refresh rejection and exact short-edge length passed');

 // OSM turn markings: the actual 15th Ave way 428097441 continues straight
 // from a right-only curb lane. Preserve the rightmost compatible through lane.
const mappedTurn=actual.roads.find(r=>Number(r.id)===428097441);
assert.ok(mappedTurn);
const turnWidth=streetVisualWidth(mappedTurn.tags),turnLanes=streetLaneCount(mappedTurn.tags);
assert.ok(Math.abs(shuttleLaneOffset(mappedTurn.tags,'through')-turnWidth*(.5-1.5/turnLanes))<1e-9);
assert.equal(shuttleLaneOffset(mappedTurn.tags,'right'),turnWidth*(.5-.5/turnLanes));
const turnTags={highway:'tertiary',oneway:'yes',lanes:'2','turn:lanes':'left;through|right'};
assert.equal(shuttleLaneOffset(turnTags,'through'),-streetVisualWidth(turnTags)/4);
assert.equal(shuttleLaneOffset(turnTags,'right'),streetVisualWidth(turnTags)/4);
assert.equal(shuttleLaneOffset({...turnTags,'turn:lanes':'left'},'through'),streetVisualWidth(turnTags)/4);
const twoWay={highway:'primary',lanes:'4','lanes:forward':'2','turn:lanes:backward':'left|right'};
assert.equal(shuttleLaneOffset(twoWay),streetVisualWidth(twoWay)*.375);
assert.equal(shuttleExitManeuver([[0,0],[1,0],[1,0]],[[1,0],[1,0],[2,0]]),'through');
assert.equal(shuttleExitManeuver([[0,0],[1,0]],[[1,0],[1,1]]),'right');
assert.equal(shuttleExitManeuver([[0,0],[1,0]],[[1,0],[1,-1]]),'left');
assert.equal(shuttleExitManeuver([[0,0],[1,0]],[[9,9],[10,10]]),'through');
console.log('Mapped through/right lane selection and route-exit heading passed');

 // Actual wheel animation must agree with the moved pose, not cruise speed.
const straight=shuttleWheelMotion({x:0,z:0,yaw:0},{x:0,z:-.5,yaw:0},.1);
assert.deepEqual(straight,{speed:5,steer:0});
const right=shuttleWheelMotion({x:0,z:0,yaw:0},{x:1,z:-1,yaw:-.2},.1);
const left=shuttleWheelMotion({x:0,z:0,yaw:0},{x:-1,z:-1,yaw:.2},.1);
assert.ok(right.steer>0&&right.steer<=1);
assert.equal(left.steer,-right.steer);
assert.ok(Math.abs(shuttleWheelMotion({x:0,z:0,yaw:Math.PI-.01},{x:1,z:0,yaw:-Math.PI+.01},.1).steer)<.3);
assert.deepEqual(shuttleWheelMotion({x:1,z:1,yaw:0},{x:1,z:1,yaw:1},.1),{speed:0,steer:0});
assert.deepEqual(shuttleWheelMotion({x:0,z:0,yaw:0},{x:1,z:0,yaw:0},0),{speed:0,steer:0});
const wheelScene={children:[],add(x){this.children.push(x)}};
const wheelShuttle=addCampusShuttle({},wheelScene,actual.roads,()=>0);
assert.ok(wheelShuttle);
let turningFrames=0;
for(let i=0;i<1800;i++){
 const before=wheelShuttle.stats().position.slice();
 wheelShuttle.update(.05,{x:before[0],z:before[2]});
 const after=wheelShuttle.stats().position;
 const {lastSpeed,lastSteer}=wheelScene.children[0].userData;
 assert.ok(Math.abs(lastSpeed-Math.hypot(after[0]-before[0],after[2]-before[2])/.05)<1e-5);
 assert.ok(Number.isFinite(lastSteer)&&Math.abs(lastSteer)<=1);
 if(Math.abs(lastSteer)>.01)turningFrames++;
}
assert.ok(turningFrames>0,'front wheels should turn on the mapped campus loop');
const yieldAt=wheelShuttle.stats().position;
wheelShuttle.update(.05,{x:yieldAt[0],z:yieldAt[2]},{x:yieldAt[0],z:yieldAt[2]});
assert.equal(wheelScene.children[0].userData.lastSpeed,0);
assert.equal(wheelScene.children[0].userData.lastSteer,0);
console.log('Displacement-based wheel rolling and bounded mapped steering passed',turningFrames,'turning frames');

 // Brake lights must follow motion on the procedural vehicle and on an
 // asynchronously loaded authored chassis, without mutating shared materials.
function testLampMaterial(name){
 return {name,emissiveIntensity:0,emissive:{setHex(hex){this.hex=hex}},
  clone(){return testLampMaterial(this.name)},dispose(){this.disposed=(this.disposed??0)+1}};
}
function testNode(name,children=[],material=null){
 return {name,children,material,isMesh:!!material,isObject3D:true,
  traverse(fn){fn(this);for(const child of this.children)child.traverse(fn)},
  add(child){if(!this.children.includes(child))this.children.push(child)},
  remove(child){this.children=this.children.filter(x=>x!==child)}};
}
const brakeScene={children:[],add(x){this.children.push(x)}};
const fallbackMaterial=testLampMaterial('tail');
const fallbackLamp=testNode('Tail light',[],fallbackMaterial);
const wheelGroups=Array.from({length:4},()=>testNode('Wheel'));
const brakeVehicle=testNode('Shuttle',[fallbackLamp,...wheelGroups]);
brakeVehicle.position={x:0,z:0,toArray(){return [this.x,this.y,this.z]}};
brakeVehicle.userData={animate(){}};
const brakeModule=await import(asModule(src.replace("'./vehicles.js'",JSON.stringify(asModule(
 'export function createVehicle(T){return T.vehicle} export function placeVehicleOnGround(mesh,x,z,yaw,height){Object.assign(mesh.position,{x,y:height(x,z),z});}'
))).replace("'./streets.js'",JSON.stringify(streets))));
const brakeShuttle=brakeModule.addCampusShuttle({vehicle:brakeVehicle},brakeScene,actual.roads,()=>0);
assert.ok(brakeShuttle);
assert.equal(fallbackLamp.material.emissiveIntensity,.25);
assert.equal(fallbackMaterial.emissiveIntensity,0);
const brakePos=brakeShuttle.stats().position;
brakeShuttle.update(.05,{x:brakePos[0],z:brakePos[2]},{x:brakePos[0],z:brakePos[2]});
assert.equal(fallbackLamp.material.emissiveIntensity,1.8);
const sharedLens=testLampMaterial('Red lamp lens');
const headMaterial=testLampMaterial('Headlamp glass');
const redA=testNode('Red brake and tail light',[],sharedLens);
const redB=testNode('Red brake and tail light.001',[],sharedLens);
const head=testNode('Front headlight',[],headMaterial);
const bodyA=testNode('Authored chassis',[redA,redB,head]);
assert.equal(brakeShuttle.setBody(null),false);
assert.ok(brakeVehicle.children.includes(fallbackLamp));
assert.equal(brakeShuttle.setBody(bodyA),true);
assert.equal(redA.material,redB.material);
assert.equal(redA.material.emissiveIntensity,1.8);
assert.equal(sharedLens.emissiveIntensity,0);
assert.equal(head.material,headMaterial);
assert.ok(!brakeVehicle.children.includes(fallbackLamp));
assert.ok(wheelGroups.every(w=>brakeVehicle.children.includes(w)));
assert.equal(brakeShuttle.setBody(bodyA),true);
assert.equal(brakeVehicle.children.filter(x=>x===bodyA).length,1);
// A player briefly crossing the edge of the envelope must not cause
// visible stop/start or brake-light flicker. A second obstruction resets it.
const brakeViewer={x:brakePos[0],z:brakePos[2]};
for(let i=0;i<3;i++)brakeShuttle.update(.05,brakeViewer);
assert.deepEqual(brakeShuttle.stats().position,brakePos);
assert.equal(redA.material.emissiveIntensity,1.8);
brakeShuttle.update(.05,brakeViewer,brakeViewer);
for(let i=0;i<3;i++)brakeShuttle.update(.05,brakeViewer);
assert.deepEqual(brakeShuttle.stats().position,brakePos);
assert.equal(redA.material.emissiveIntensity,1.8);
brakeShuttle.update(NaN,brakeViewer);
assert.deepEqual(brakeShuttle.stats().position,brakePos);
for(let i=0;i<10;i++)brakeShuttle.update(.05,brakeViewer);
assert.notDeepEqual(brakeShuttle.stats().position,brakePos);
assert.equal(redA.material.emissiveIntensity,.25);
const redC=testNode('Red_brake_and_tail_light_002',[],sharedLens);
const bodyB=testNode('Replacement chassis',[redC]);
assert.equal(brakeShuttle.setBody(bodyB),true);
assert.ok(!brakeVehicle.children.includes(bodyA));
assert.equal(brakeVehicle.children.length,5);
assert.equal(redC.material.emissiveIntensity,.25);
brakeShuttle.update(.05,{x:brakePos[0]+1000,z:brakePos[2]+1000},{x:brakePos[0],z:brakePos[2]});
assert.equal(redC.material.emissiveIntensity,1.8);
assert.equal(brakeVehicle.visible,false);
console.log('Brake lights, cloned materials, culled yielding and authored body replacement passed');

 
// A cached chassis can be reused without cloning an already-owned material
// or leaking the previous emissive material. Shared source textures and
// materials remain caller-owned; only the per-shuttle clones are disposed.
const ownedB=redC.material;
assert.notEqual(ownedB,sharedLens);
assert.equal(redA.material,sharedLens,'detached body restores its source lens');
assert.equal(fallbackLamp.material,fallbackMaterial);
assert.equal(brakeShuttle.setBody(wheelGroups[0]),false,'do not reparent a wheel');
const nested=testNode('Wheel child');
nested.parent=wheelGroups[0];wheelGroups[0].parent=brakeVehicle;
assert.equal(brakeShuttle.setBody(nested),false,'do not reparent nested wheel parts');
const ancestor=testNode('Scene parent');
brakeVehicle.parent=ancestor;
assert.equal(brakeShuttle.setBody(ancestor),false,'do not introduce a scene graph cycle');
assert.equal(brakeShuttle.setBody(bodyA),true);
assert.equal(ownedB.disposed,1);
assert.equal(redC.material,sharedLens);
assert.equal(sharedLens.disposed,undefined);
assert.notEqual(redA.material,sharedLens);
assert.equal(redA.material,redB.material);
assert.equal(redA.material.emissiveIntensity,1.8);
const ownedA=redA.material;
assert.equal(brakeShuttle.setBody(bodyA),true);
assert.equal(ownedA.disposed,undefined);
assert.equal(brakeShuttle.setBody(bodyB),true);
assert.equal(ownedA.disposed,1,'two lenses sharing a clone dispose it once');
assert.equal(redA.material,sharedLens);
assert.equal(redB.material,sharedLens);
assert.equal(head.material,headMaterial);
assert.equal(headMaterial.disposed,undefined);
assert.ok(wheelGroups.every(w=>brakeVehicle.children.includes(w)));
console.log('Cached GLB reuse, clone ownership and scene graph guards passed');

// Continuous-clear timer unit checks: blocked frames renew the hold, invalid
// clocks cannot age it, and a clear frame never creates a negative hold.
assert.equal(shuttleYieldHold(0,true,.05),.4);
assert.equal(shuttleYieldHold(.2,true,.05),.4);
assert.equal(shuttleYieldHold(.2,false,NaN),.2);
assert.equal(shuttleYieldHold(.2,false,-1),.2);
assert.equal(shuttleYieldHold(.2,false,.3),0);
assert.ok(Math.abs(shuttleYieldHold(.4,false,.1)-.3)<1e-12);
console.log('Continuous-clear pedestrian yielding and brake-lamp stability passed');

 // The old circular envelope stopped for people safely beside the route and
 // missed the outer corners of a long chassis. Test both axes and rotation.
const yieldSpec={width:2.38,length:6.6};
const originPose={x:0,z:0,yaw:0};
assert.equal(shuttleYieldContact(originPose,{x:0,z:0},yieldSpec),true);
assert.equal(shuttleYieldContact(originPose,{x:0,z:-4.5},yieldSpec),true);
assert.equal(shuttleYieldContact(originPose,{x:3,z:0},yieldSpec),false);
assert.equal(shuttleYieldContact(originPose,{x:2.4,z:-4.5},yieldSpec),true);
assert.equal(shuttleYieldContact(originPose,{x:0,z:-4.7},yieldSpec),false);
assert.equal(shuttleYieldContact({...originPose,yaw:Math.PI/2},{x:4.5,z:2.4},yieldSpec),true);
assert.equal(shuttleYieldContact({...originPose,yaw:Math.PI/2},{x:0,z:3},yieldSpec),false);
assert.equal(shuttleYieldContact(originPose,{x:NaN,z:0},yieldSpec),false);
assert.equal(shuttleYieldContact(originPose,null,yieldSpec),false);
assert.equal(shuttleYieldContact(originPose,{x:2.4,z:0},undefined),true);
assert.equal(shuttleYieldContact(originPose,{x:3,z:0},{width:4,length:8}),true);
console.log('Oriented shuttle yielding: lateral clearance, chassis corners and rotated poses passed');


 // Height-separated paths must not block a shuttle on the road below.
const roadLevel=()=>10;
const heightSpec={width:2.38,length:6.6,height:2.62};
assert.equal(shuttleYieldContact(originPose,{x:0,z:0,y:10.85},heightSpec,roadLevel),true);
assert.equal(shuttleYieldContact(originPose,{x:0,z:0,y:15},heightSpec,roadLevel),false);
assert.equal(shuttleYieldContact(originPose,{x:0,z:0,y:7},heightSpec,roadLevel),false);
assert.equal(shuttleYieldContact(originPose,{x:0,z:0,y:14},heightSpec,roadLevel),true);
assert.equal(shuttleYieldContact(originPose,{x:0,z:-4,y:15},heightSpec,(x,z)=>10-z),true);
assert.equal(shuttleYieldContact(originPose,{x:0,z:0,y:100},heightSpec,()=>NaN),true);
assert.equal(shuttleYieldContact(originPose,{x:0,z:0},heightSpec,roadLevel),true);
assert.equal(shuttleYieldContact(originPose,{x:0,z:0,y:100},heightSpec),true);
assert.equal(shuttleYieldContact(originPose,{x:3,z:0,y:10},heightSpec,()=>{throw Error('unneeded height sample')}),false);
const elevatedScene={children:[],add(x){this.children.push(x)}};
const elevatedShuttle=addCampusShuttle({},elevatedScene,actual.roads,roadLevel);
assert.ok(elevatedShuttle);
const elevatedStart=elevatedShuttle.stats().position.slice();
const elevatedView={x:elevatedStart[0],z:elevatedStart[2]};
elevatedShuttle.update(.05,elevatedView,{...elevatedView,y:18});
assert.notDeepEqual(elevatedShuttle.stats().position,elevatedStart,'bridge deck above road must not halt shuttle');
const roadStart=elevatedShuttle.stats().position.slice();
elevatedShuttle.update(.05,elevatedView,{x:roadStart[0],z:roadStart[2],y:10.85});
assert.deepEqual(elevatedShuttle.stats().position,roadStart,'same-grade pedestrian must still trigger yield');
console.log('Height-separated route and same-grade pedestrian yielding passed');
