import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const asModule=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const read=p=>readFileSync(new URL('../systems/'+p,import.meta.url),'utf8');
const routerURL=asModule(read('npc-routing.js'));
const {createNpcRouter}=await import(routerURL);
const vehicleURL=asModule('export const createVehicle=()=>{};export const placeVehicleOnGround=()=>{};');
const {makeRoadGraph}=await import(asModule(read('seattle-traffic.js').replace("'./npc-routing.js'",JSON.stringify(routerURL)).replace("'./vehicles.js'",JSON.stringify(vehicleURL))));
const way=(points,tags={})=>({points,tags:{highway:'residential',...tags}});
const g=makeRoadGraph([way([[0,0],[10,0]],{oneway:'yes'}),way([[10,0],[20,0]]),way([[20,0],[30,0]],{access:'private'}),way([[20,0],[40,0]],{bridge:'yes'})],[0,0]);
assert.equal(g.points.length,3);
const route=createNpcRouter(g.adj);
assert.deepEqual(route.route(0,2),[0,1,2]);assert.equal(route.route(2,0),null);
const {appendSeattleCultureTargets}=await import(asModule(read('codex-targets.js')));
const targets=[];appendSeattleCultureTargets(targets,{roads:[way([[0,0],[10,0]],{name:'University Way NE'}),way([[0,30],[20,30]],{name:'Burke-Gilman Trail',highway:'cycleway'})]},()=>false,[0,0]);
assert.equal(targets.length,2);assert.equal(targets[1].z,30);
console.log('Imported Gwanak routing, directed OSM roads and real-name culture stops passed');

// Actual OSM identity: the Village target must be on a mapped pedestrian way.
const world=JSON.parse(readFileSync(new URL('../data/world.json',import.meta.url),'utf8'));
const village=[];
appendSeattleCultureTargets(village,world,()=>false,[0,-245]);
const vp=village.find(p=>p.name==='University Village Promenade');
assert.ok(vp,'missing mapped Village promenade');
assert.ok([861227964,934471502,1187499279].includes(Number(vp.roadId)));
const vr=world.roads.find(r=>r.id===vp.roadId);
assert.equal(vr.tags.highway,'footway');
assert.ok(vr.points.slice(1).some((b,i)=>Math.hypot(vp.x-(b[0]+vr.points[i][0])/2,vp.z-(b[1]+vr.points[i][1])/2)<1e-7));
const rejected=[];
appendSeattleCultureTargets(rejected,{roads:[...['private','no','customers'].map(foot=>way([[0,0],[10,0]],{name:'University Village Place Northeast',highway:'footway',foot})),way([[0,0],[10,0]],{name:'University Village Place Northeast',highway:'footway',indoor:'yes'})]},()=>false,[0,0]);
assert.equal(rejected.length,0);
const blockedVillage=[];appendSeattleCultureTargets(blockedVillage,{roads:[vr]},()=>true,[0,0]);assert.equal(blockedVillage.length,0);
console.log('University Village real OSM identity and blocked/private/indoor rejection passed');


const studentURL=asModule('export const createStudent=()=>({visible:true,position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{},scale:{setScalar(){}},userData:{animate(){}}});');
const {districtPedestrianPlaces,addCampusPedestrians}=await import(asModule(read('campus-pedestrians.js').replace("'./student.js'",JSON.stringify(studentURL))));

 // Fictional district pedestrian anchors and proximity chatter; no DOM/WebGL.
 class GroupStub {constructor(){this.children=[];}add(child){this.children.push(child);}}
 const walk=(id,points,tags={})=>({id,points,tags:{highway:'footway',...tags}});
 const roadFixtures=[
   walk(1,[[500,500],[530,500]]),
   walk(2,[[800,800],[830,800]]),
   walk(3,[[1100,1100],[1130,1100]],{highway:'cycleway',foot:'designated'}),
   walk(607520191,[[1400,1400],[1430,1400]],{footway:'sidewalk'})
 ];
 const anchorFixtures=[{name:'The Ave',x:515,z:500},{name:'University Village Promenade',x:815,z:800},{name:'Burke-Gilman Trail',x:1115,z:1100}];
 const clear=()=>false;
 assert.equal(districtPedestrianPlaces(roadFixtures,anchorFixtures,clear).length,4);
 assert.equal(districtPedestrianPlaces(roadFixtures,anchorFixtures,()=>true).length,0);
 assert.equal(districtPedestrianPlaces([walk(607520191,[[1400,1400],[1430,1400]],{footway:'sidewalk',access:'private'})],[],clear).length,0);
 const sceneStub=new GroupStub();
 const crowd=addCampusPedestrians({Group:GroupStub},sceneStub,roadFixtures,()=>2,clear,anchorFixtures);
 assert.equal(crowd.count,4);
 assert.equal(crowd.banter({x:0,z:0}),'');
 for(const [i,name] of ['The Ave','University Village Promenade','Burke-Gilman Trail','Ai2 Northlake'].entries()){
   const walker=sceneStub.children[0].children[i], a=roadFixtures[i].points[0];
   crowd.update(0,{x:a[0],z:a[1]});
   assert.ok(walker.visible);
   const p={x:walker.position.x,z:walker.position.z};
   const label=['Maya (Barista)','Robin (Shopper)','Casey (Trail runner)','Sam (Researcher)'][i];
   assert.ok(walker.name.startsWith(name+' pedestrian'));
   assert.ok(crowd.banter(p).startsWith(label+':'));
   assert.ok(crowd.banter({x:p.x,z:p.z+9}).startsWith(label+':'));
   assert.equal(crowd.banter({x:p.x,z:p.z+11}),'');
   assert.equal(crowd.banter({x:NaN,z:p.z}),'');
 }
 assert.equal(addCampusPedestrians({Group:GroupStub},new GroupStub(),roadFixtures,()=>2,()=>true,anchorFixtures).count,0);
 console.log('District pedestrian mapped anchors and fictional proximity chatter passed');

 // Current checked-in Seattle map identity, without a fabricated Northlake point.
 const mappedDistricts=districtPedestrianPlaces(world.roads,village,()=>false);
 assert.equal(mappedDistricts.length,4);
 const ai2=mappedDistricts.find(p=>p[0]==='Ai2 Northlake');
 const ai2Way=world.roads.find(r=>String(r.id)==='607520191');
 assert.ok(ai2&&ai2Way);
 assert.ok(ai2Way.points.slice(1).some((b,i)=>Math.hypot(ai2[1]-(b[0]+ai2Way.points[i][0])/2,ai2[2]-(b[1]+ai2Way.points[i][1])/2)<1e-7));
 // Flat fallback must not introduce district crowds.
 assert.equal(addCampusPedestrians({Group:GroupStub},new GroupStub(),roadFixtures,()=>2,clear).count,0);
 assert.equal(districtPedestrianPlaces([walk(607520191,[[1400,1400],[1430,1400]],{footway:'sidewalk','oneway:foot':'yes'})],[],clear).length,0);
 console.log('Actual OSM district anchors and no-DEM fallback guard passed');

// Codex and district dispatch share public ground-level discovery targets.
// Keep the existing Seattle OSM identities while rejecting unavailable ways.
const {appendCodexTargets}=await import(asModule(read('codex-targets.js')));
const stopWorld={origin:[-122.3,47.6],buildings:[{id:26447602,tags:{name:'Odegaard Undergraduate Library'},points:[[0,0],[10,0],[10,10],[0,10]]}]};
const validStop={id:42,tags:{highway:'footway',name:'University Village Place Northeast'},points:[[0,-4],[10,-4]]};
for(const tags of [{status:'closed'},{construction:'yes'},{'disused:highway':'footway'},{foot:'destination'},{access:'private'},{level:'1'},{indoor:'room'},{'foot:conditional':'no @ (sunset-sunrise)'},{seasonal:'yes'},{opening_hours:'Mo-Fr'},{smoothness:'impassable'}]){
 const roads=[{...validStop,tags:{...validStop.tags,...tags}}],a=[],b=[];
 appendCodexTargets(a,{...stopWorld,roads},()=>false);
 appendSeattleCultureTargets(b,{roads},()=>false,[0,0]);
 assert.equal(a.length,0);assert.equal(b.length,0);
}
for(const points of [[[NaN,0],[10,0]],[null,[10,0]],[[0,0],[Infinity,0]]]){
 const roads=[{...validStop,points}],a=[],b=[];
 appendCodexTargets(a,{...stopWorld,roads},()=>false);
 appendSeattleCultureTargets(b,{roads},()=>false,[0,0]);
 assert.equal(a.length,0);assert.equal(b.length,0);
}
const positive=[],positiveCulture=[];
appendCodexTargets(positive,{...stopWorld,roads:[validStop]},()=>false);
appendSeattleCultureTargets(positiveCulture,{roads:[validStop]},()=>false,[0,0]);
assert.equal(positive[0].roadId,42);assert.equal(positiveCulture[0].roadId,42);
const actualStops=[];
appendCodexTargets(actualStops,world,()=>false);
assert.deepEqual(actualStops.map(s=>[s.name,s.roadId]),[["Odegaard Undergraduate Library",446019015],["Husky Union Building",475716379],["Paul G. Allen Center",459456117],["Bill & Melinda Gates Center",438077626],["Allen Library",430666192],["Mary Gates Hall",436978998],["Meany Hall",447083067],["Art Building",445392913],["Life Sciences Building",1164290736],["Hitchcock Hall",490999797],["IMA Building",1375121683],["Conibear Shellhouse",1159782808]]);
assert.deepEqual(village.map(s=>s.roadId),[335690397,537610611,861227964]);
console.log('Public ground-level codex and district stops: 28 negative assertions, two positive fixtures and fifteen pinned Seattle OSM way IDs passed');

// The real pedestrian module rotates local jokes on simulation time, retains
// hysteresis, and never changes walking paths, crowd size or persistence.
{
 const scene=new GroupStub();
 const crowd=addCampusPedestrians({Group:GroupStub},scene,[walk(101,[[500,500],[530,500]])],()=>2,clear,[anchorFixtures[0]]);
 const walker=scene.children[0].children[0];
 const camera={x:515,z:500};
 const pos=()=>({x:walker.position.x,z:walker.position.z});
 crowd.update(0,camera);
 const first=crowd.banter(pos());
 assert.ok(first.startsWith('Maya (Barista):'));
 // Live simulation clamps large deltas; use exact fractional frame steps.
 const advance=seconds=>{for(let i=0;i<seconds*16;i++)crowd.update(1/16,camera);};
 crowd.update(0,camera);assert.equal(crowd.banter(pos()),first);
 advance(5);assert.equal(crowd.banter(pos()),first);
 advance(1);const second=crowd.banter(pos());assert.notEqual(second,first);
 assert.equal(crowd.banter(pos()),second);
 advance(6);const third=crowd.banter(pos());assert.notEqual(third,second);assert.notEqual(third,first);
 advance(6);assert.equal(crowd.banter(pos()),first);
 const p=pos();assert.equal(crowd.banter({x:p.x,z:p.z+9}),first);
 assert.equal(crowd.banter({x:p.x,z:p.z+11}),'');
 // Leaving the radius or culling the walker must not bypass their cooldown.
 assert.equal(crowd.banter(pos()),first);
 crowd.update(0,{x:0,z:0});assert.equal(crowd.banter(pos()),'');
 crowd.update(0,camera);assert.equal(crowd.banter(pos()),first);
 advance(6);assert.equal(crowd.banter(pos()),second);
 const quadScene=new GroupStub();
 const quad=addCampusPedestrians({Group:GroupStub},quadScene,[walk(102,[[41,-264],[71,-264]])],()=>2,clear);
 quad.update(0,{x:41,z:-264});const q=quadScene.children[0].children[0].position;
 assert.ok(quad.banter(q).includes('attendance record'));
 console.log('Pedestrian dialogue rotation, pause, hysteresis, re-entry and Quad-specific banter passed');
}


 // Ground-level motor access is conservative: retain Gwanak's directed
 // router but do not send fictional cars onto unverified restricted roads.
{
 const rejected=[{vehicle:'no'},{motorcar:'permit'},{access:'delivery'},{indoor:'yes'},{level:'1'},{layer:'bad'},{ford:'yes'},{area:'yes'},{status:'closed'},{construction:'yes'},{seasonal:'yes'},{opening_hours:'Mo-Fr'},{smoothness:'impassable'},{'disused:highway':'residential'},{'motor_vehicle:conditional':'no @ (Mo-Fr)'},{'motorcar:forward':'no'},{'oneway:conditional':'yes @ (Mo-Fr)'},{oneway:'reversible'},{junction:'circular'},{'oneway:motorcar':'no'}];
 for(const tags of rejected)assert.equal(makeRoadGraph([way([[0,0],[10,0]],tags)],[0,0]).points.length,0,JSON.stringify(tags));
 for(const points of [[null,[10,0]],[[0,0],[10]],[[0,0],[10,0,1]],[[0,0],[Infinity,0]],[Array(2),[10,0]]])assert.equal(makeRoadGraph([way(points)],[0,0]).points.length,0);
 assert.equal(makeRoadGraph([null,{},way(null)],[0,0]).points.length,0);
 assert.deepEqual(makeRoadGraph([way([[0,0],[10,0]],{oneway:'-1'})],[0,0]).adj,[[],[[0,10]]]);
 assert.deepEqual(makeRoadGraph([way([[0,0],[10,0]],{oneway:'yes'})],[0,0]).adj,[[[1,10]],[]]);
 assert.deepEqual(makeRoadGraph([way([[0,0],[10,0]],{layer:'0.0',level:'0',foot:'no',motor_vehicle:'yes',opening_hours:'24/7'})],[0,0]).adj,[[[1,10]],[[0,10]]]);
 console.log('29 focused ground-level motor graph assertions passed');
 const realGraph=makeRoadGraph(world.roads,[0,-245]);
 assert.ok(realGraph.points.length>100);
 assert.ok(realGraph.adj.some(edges=>edges.length>1));
 console.log('Seattle motor graph remains connected at junctions:',realGraph.points.length,'nodes');
}
