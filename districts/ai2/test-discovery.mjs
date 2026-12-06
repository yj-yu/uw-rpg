import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ai2DiscoveryTargets as select,appendAi2DiscoveryTargets as append} from './discovery.mjs';
import {DISTRICT_JOBS} from '../../systems/progression.js';
// Flat terrain is an explicit unit-test stub, not a runtime default.
const ai2DiscoveryTargets=(w,b)=>select(w,b,()=>0);
const terrainStub=(height=()=>0,wet=()=>false)=>({grid:{nx:2,nz:2,dx:4,dz:4},height,wet,waterAt:(x,z)=>wet(x,z)?{level:5}:undefined});
const appendAi2DiscoveryTargets=(l,w,b)=>append(l,w,b,terrainStub());
// Exact excerpts from UW main data/world.json; not surveyed heights or synthetic roads.
const trail={id:163631482,tags:{name:'Burke-Gilman Trail',highway:'cycleway',foot:'designated'},points:[[-1311.61,21.75],[-1308.77,21.57],[-1244.81,3.09],[-1241.81,2.23],[-1235.37,.35],[-1204.39,-8.64],[-1146.94,-24.98],[-1106.98,-37.05]]};
const water={id:66775791,tags:{name:'Waterway 15 Path',highway:'footway',foot:'yes'},points:[[-1241.43,162.5],[-1240.38,160.63],[-1240.66,157.8],[-1242.87,155.3],[-1245.88,152.82],[-1246.71,150.13],[-1246.95,146.79],[-1245.53,144.27],[-1244.35,142.18],[-1242.38,140.38],[-1241.9,137.81]]};
const world={origin:[-122.308,47.655],bounds:[47.64,-122.34,47.67,-122.29],roads:[trail,water]};
const open=()=>false;
test('exact mapped ways produce two separate checkpoints without mutating data',()=>{
  const before=structuredClone(world), t=ai2DiscoveryTargets(world,open);
  assert.equal(t.length,2);assert.deepEqual(t.map(p=>p.osmId),[163631482,66775791]);
  assert(Math.hypot(t[0].x-t[1].x,t[0].z-t[1].z)>48);
  assert.equal(t[0].x,(-1308.77-1244.81)/2);assert.deepEqual(world,before);
});
test('demo, wrong origin, absent callback and missing ways fail closed',()=>{
  for(const w of [{roads:world.roads},{...world,origin:[0,0]},{...world,roads:[]}])assert.deepEqual(ai2DiscoveryTargets(w,open),[]);
  assert.deepEqual(ai2DiscoveryTargets(world),[]);
});
test('private, bridge, invalid and duplicate identities rejected',()=>{
  for(const tags of [{...trail.tags,access:'private'},{...trail.tags,foot:'no'},{...trail.tags,bridge:'yes'},{...trail.tags,layer:'1'},{...trail.tags,name:'other'}])assert.equal(ai2DiscoveryTargets({...world,roads:[{...trail,tags}]},open).length,0);
  assert.deepEqual(ai2DiscoveryTargets({...world,roads:[trail,trail]},open),[]);
  assert.deepEqual(ai2DiscoveryTargets({...world,roads:[{...trail,points:[[NaN,1],[2,3]]}]},open),[]);
});
test('shared collision callback excludes wet or obstructed points and requires clearance',()=>{
  const checks=[];const t=ai2DiscoveryTargets(world,(x,z,r)=>{checks.push(r);return z>100});
  assert.equal(t.length,1);assert.equal(t[0].osmId,trail.id);assert(checks.every(r=>r===1));
  assert.deepEqual(ai2DiscoveryTargets(world,()=>true),[]);
});
test('append keeps shared array identity, stable names and avoids duplicate rewards',()=>{
  const targets=[{name:'The Quad',x:0,z:0}];assert.equal(appendAi2DiscoveryTargets(targets,world,open).length,2);
  assert.equal(appendAi2DiscoveryTargets(targets,world,open).length,0);assert.equal(targets.length,3);
});

test('existing progression rewards each appended checkpoint exactly once and restores saves', async()=>{
  const {createProgress}=await import('../../systems/progression.js');
  const saved=new Map();globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  try{
    const targets=[],progress=createProgress(targets);
    appendAi2DiscoveryTargets(targets,world,open);
    for(const p of targets){progress.update(.1,p);progress.update(.1,p);}
    assert.equal(progress.state.xp,200);assert.equal(progress.state.cash,50);
    assert.equal(progress.state.visited.length,2);
    const restored=createProgress(targets);for(const p of targets)restored.update(.1,p);
    assert.equal(restored.state.xp,200);assert.equal(restored.state.cash,50);
  }finally{delete globalThis.localStorage;}
});

test('shoreline clearance probes reject a dry center with a wet shoulder',()=>{
  const [p]=ai2DiscoveryTargets(world,open);
  // A tiny wet region on the east shoulder, not at the original center.
  const wet=(x,z)=>Math.hypot(x-(p.x+1),z-p.z)<.1;
  assert.equal(wet(p.x,p.z),false);
  const [next]=ai2DiscoveryTargets(world,wet);
  assert(next);assert.notEqual(next.x,p.x);
  for(let i=0;i<8;i++)assert.equal(wet(next.x+Math.cos(i*Math.PI/4),next.z+Math.sin(i*Math.PI/4)),false);
});
test('conditional access and cycleways without explicit foot permission fail closed',()=>{
  for(const tags of [
    {...trail.tags,'foot:conditional':'no @ (sunset-sunrise)'},
    {...trail.tags,'access:conditional':'private @ (Mo-Fr)'},
    {...trail.tags,foot:undefined}
  ]) assert.deepEqual(ai2DiscoveryTargets({...world,roads:[{...trail,tags}]},open),[]);
});

test('isolated dry pocket is not a walkable checkpoint',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const blocked=(x,z)=>Math.hypot(x-10,z)>2;
  assert.deepEqual(ai2DiscoveryTargets(w,blocked),[]);
});
test('one unobstructed approach suffices even when the opposite direction is blocked',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const [p]=ai2DiscoveryTargets(w,x=>x>12);
  assert.equal(p.x,10);
});
test('approach follows short bent segments instead of crossing the corner',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[0,4],[0,4],[4,4],[4,8]]}]};
  // A narrow dry corridor follows the path; the diagonal shortcuts are wet.
  const blocked=(x,z)=>!(Math.abs(x)<=1.01&&z>=-1.01&&z<=5.01 || Math.abs(z-4)<=1.01&&x>=-1.01&&x<=5.01 || Math.abs(x-4)<=1.01&&z>=2.99&&z<=9.01);
  const [p]=ai2DiscoveryTargets(w,blocked);
  assert.deepEqual([p.x,p.z],[0,2]);
});
test('a way shorter than the required approach fails closed',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[3,0],[5,0]]}]};
  assert.deepEqual(ai2DiscoveryTargets(w,open),[]);
});

const gradeWorld={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
test('missing or nonfinite terrain fails closed',()=>{
  for(const h of [undefined,()=>NaN,()=>Infinity])assert.deepEqual(select(gradeWorld,open,h),[]);
  assert.deepEqual(append([],gradeWorld,open),[]);
});
test('steep dry approach rejected in both directions',()=>{
  for(const sign of [-1,1])assert.deepEqual(select(gradeWorld,open,x=>sign*x*.3),[]);
});
test('gentle dry approach remains valid in both directions',()=>{
  for(const sign of [-1,1])assert.equal(select(gradeWorld,open,x=>sign*x*.2)[0].x,10);
});
test('one gentle approach still works when other direction is steep',()=>{
  assert.equal(select(gradeWorld,open,x=>x<=10?0:(x-10)*.5)[0].x,10);
});
test('short segment grades are measured with actual sample spacing',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[.8,0],[1.6,0],[8,0],[9,0]]}]};
  assert.deepEqual(select(w,open,x=>x*.26),[]);
});

test('restricted through-access, directional tags and explicit non-walking foot tags fail closed',()=>{
  for(const tags of [
    {...water.tags,access:'destination'},
    {...water.tags,access:'delivery'},
    {...water.tags,access:'agricultural'},
    {...water.tags,foot:'use_sidepath'},
    {...water.tags,'foot:forward':'no'},
    {...water.tags,'access:backward:conditional':'no @ (sunset-sunrise)'}
  ]) assert.deepEqual(ai2DiscoveryTargets({...world,roads:[{...water,tags}]},open),[]);
  const tags={name:water.tags.name,highway:'footway'};
  assert.equal(ai2DiscoveryTargets({...world,roads:[{...water,tags}]},open).length,1);
});
test('reversing the actual OSM way excerpts leaves both discovery targets unchanged',()=>{
  const reverse={...world,roads:world.roads.map(r=>({...r,points:[...r.points].reverse()})).reverse()};
  assert.deepEqual(ai2DiscoveryTargets(reverse,open),ai2DiscoveryTargets(world,open));
});
test('equal-length segments and blocked midpoint keep deterministic fallback when reversed',()=>{
  const points=[[0,0],[20,0],[40,0]];
  const w={...world,roads:[{...trail,points}]};
  const reverse={...world,roads:[{...trail,points:[...points].reverse()}]};
  for(const blocked of [open,(x,z)=>Math.abs(x-10)<1.5 && Math.abs(z)<1.5]){
    const targets=ai2DiscoveryTargets(w,blocked);
    assert.equal(targets.length,1);
    assert.deepEqual(ai2DiscoveryTargets(reverse,blocked),targets);
  }
});

test('existing landmark reward circles cannot overlap new research checkpoints',()=>{
  const [first]=ai2DiscoveryTargets(world,open);
  const targets=[{name:'Existing research building',x:first.x,z:first.z}];
  const added=appendAi2DiscoveryTargets(targets,world,open);
  assert.equal(added.length,2);
  assert(added.every(p=>Math.hypot(p.x-first.x,p.z-first.z)>48));
  assert.equal(appendAi2DiscoveryTargets(targets,world,open).length,0);
});
test('a reserved reward circle suppresses a path with no disjoint candidate',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const targets=[{name:'Existing building',x:10,z:0}];
  assert.deepEqual(appendAi2DiscoveryTargets(targets,w,open),[]);
  assert.equal(targets.length,1);
});
test('already appended targets keep their original reward circle when selecting another site',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const targets=[{name:'Ai2 Research Walk — Burke-Gilman Trail',x:10,z:0}];
  assert.deepEqual(appendAi2DiscoveryTargets(targets,w,open),[]);
  assert.equal(targets.length,1);
});

test('dense fallback finds a clear approach when all preferred fractions are blocked',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[120,0]]}]};
  const blocked=(x,z)=>x>=28&&x<=92;
  const [p]=ai2DiscoveryTargets(w,blocked);
  assert(p);assert.equal(p.x,4);
  const reverse={...w,roads:[{...w.roads[0],points:[[120,0],[0,0]]}]};
  assert.deepEqual(ai2DiscoveryTargets(reverse,blocked),[p]);
  assert.equal(ai2DiscoveryTargets(w,open)[0].x,60);
});
test('dense fallback respects reserved reward circles even on a long segment',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[240,0]]}]};
  const reserved=[60,120,180].map(x=>({name:'Building '+x,x,z:0}));
  const [p]=select(w,open,()=>0,reserved);
  assert(p);assert(reserved.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>48));
});
test('dense fallback cannot bypass terrain and clearance requirements',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[120,0]]}]};
  assert.deepEqual(select(w,x=>x>=28&&x<=92,x=>x*.3),[]);
  assert.deepEqual(select(w,x=>x>=28&&x<=92,()=>NaN),[]);
});

test('internal mapped vertex can rescue a narrow gap between reserved reward circles',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0],[40,0]]}]};
  const reserved=[{name:'West building',x:-28.1,z:0},{name:'East building',x:68.1,z:0}];
  const [p]=select(w,open,()=>0,reserved);
  assert(p);assert.deepEqual([p.x,p.z],[20,0]);
  const reverse={...w,roads:[{...w.roads[0],points:[...w.roads[0].points].reverse()}]};
  assert.deepEqual(select(reverse,open,()=>0,reserved),[p]);
  assert.equal(select(w,open,()=>0)[0].x,10);
});
test('vertex fallback cannot bypass collision, terrain grade or missing height',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0],[40,0]]}]};
  const reserved=[{x:-28.1,z:0},{x:68.1,z:0}];
  assert.deepEqual(select(w,(x,z)=>Math.abs(x-20)<.1,()=>0,reserved),[]);
  assert.deepEqual(select(w,open,x=>x*.3,reserved),[]);
  assert.deepEqual(select(w,open,()=>NaN,reserved),[]);
});
test('vertex fallback does not select an unmapped continuation at a way endpoint',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  assert.deepEqual(select(w,open,()=>0,[{x:48.1,z:0}]),[]);
});

// Exact alternate same-name trail segment from main data/world.json.
const west={"id":163631468,"points":[[-1408.27,68.46],[-1393.35,57.52],[-1375.58,46.02],[-1352.26,33.71],[-1337.86,27.63]],"tags":{"bicycle":"designated","foot":"designated","highway":"cycleway","name":"Burke-Gilman Trail","railtrail":"yes","segregated":"no","surface":"asphalt"}};
test('primary trail is preferred even when an alternate mapped way is available',()=>{
  const w={...world,roads:[west,...world.roads]};
  assert.deepEqual(ai2DiscoveryTargets(w,open),ai2DiscoveryTargets(world,open));
});
test('unavailable primary trail falls back to the verified west segment without changing save identity',()=>{
  const w={...world,roads:[west,...world.roads]};
  const [primary]=ai2DiscoveryTargets(world,open);
  const [fallback]=ai2DiscoveryTargets(w,x=>x>-1330);
  assert(fallback);assert.equal(fallback.osmId,west.id);assert.equal(fallback.name,primary.name);
  assert.deepEqual(ai2DiscoveryTargets({...w,roads:[west,water]},open)[0],fallback);
});
test('alternate way obeys the same access, collision, height and reward spacing checks',()=>{
  const w={...world,roads:[west]};
  for(const tags of [{...west.tags,foot:'no'},{...west.tags,bridge:'yes'},{...west.tags,name:'Unknown'}])
    assert.deepEqual(ai2DiscoveryTargets({...w,roads:[{...west,tags}]},open),[]);
  assert.deepEqual(select(w,open,()=>NaN),[]);
  assert.deepEqual(select(w,()=>true,()=>0),[]);
  assert.deepEqual(select(w,open,()=>0,[{x:-1373,z:48}]),[]);
});
test('shared progression does not reward a previously visited trail after fallback relocation',async()=>{
  const {createProgress}=await import('../../systems/progression.js');
  const saved=new Map();globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  try{
    const primary=ai2DiscoveryTargets({...world,roads:[trail]},open);
    const fallback=ai2DiscoveryTargets({...world,roads:[west]},open);
    assert.equal(primary.length,1);assert.equal(fallback.length,1);
    const p=createProgress(primary);p.update(.1,primary[0]);
    const restored=createProgress(fallback);restored.update(.1,fallback[0]);
    assert.equal(restored.state.xp,100);assert.equal(restored.state.cash,25);
    assert.equal(restored.state.visited.length,1);
  }finally{delete globalThis.localStorage;}
});

test('crossings, fords and indoor or non-ground ways are not research destinations',()=>{
  for(const tag of [{crossing_link:'yes'},{footway:'crossing'},{cycleway:'crossing'},{crossing:'marked'},{ford:'yes'},{indoor:'yes'},{area:'yes'},{level:'1'},{location:'underground'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...tag}}]};
    assert.deepEqual(ai2DiscoveryTargets(w,open),[]);
  }
});
test('explicit pedestrian one-way restrictions fail closed without treating vehicle one-way as foot access',()=>{
  for(const tag of [{'oneway:foot':'yes'},{'oneway:foot':'-1'},{'foot:oneway':'yes'},{'oneway:foot:conditional':'yes @ (Mo-Fr)'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...tag}}]};
    assert.deepEqual(ai2DiscoveryTargets(w,open),[]);
  }
  const w={...world,roads:[{...trail,tags:{...trail.tags,oneway:'yes','oneway:foot':'no',level:'0',ford:'no',indoor:'no'}}]};
  assert.deepEqual(ai2DiscoveryTargets(w,open),ai2DiscoveryTargets({...world,roads:[trail]},open));
});
test('a retagged crossing cannot suppress the ordinary verified west trail alternative',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,crossing_link:'yes'}},west]};
  const [p]=ai2DiscoveryTargets(w,open);
  assert(p);assert.equal(p.osmId,west.id);
  assert.equal(p.name,ai2DiscoveryTargets({...world,roads:[trail]},open)[0].name);
});

// Exact unnamed public sidewalk from UW main 67645ec data/world.json.
const sidewalk={id:607520191,tags:{footway:'sidewalk',highway:'footway',surface:'concrete'},points:[[-1237.43,120.7],[-1237.83,120.4],[-1237.73,111.06],[-1237.53,91.86],[-1236.88,27.67],[-1236.79,19.84],[-1239.33,19.81]]};
test('Northlake sidewalk adds a research walk checkpoint without relocating existing targets',()=>{
  const t=ai2DiscoveryTargets({...world,roads:[...world.roads,sidewalk]},open);
  assert.equal(t.length,3);assert.deepEqual(t.slice(0,2),ai2DiscoveryTargets(world,open));
  assert.deepEqual([t[2].osmId,t[2].x,t[2].z],[607520191,-1237.205,59.765]);
  assert(t.slice(0,2).every(p=>Math.hypot(p.x-t[2].x,p.z-t[2].z)>48));
});
test('unnamed sidewalk requires the exact OSM identity and sidewalk type',()=>{
  for(const changes of [{footway:'crossing'},{footway:undefined},{name:'Unverified road'},{access:'private'},{foot:'no'}])
    assert.deepEqual(ai2DiscoveryTargets({...world,roads:[{...sidewalk,tags:{...sidewalk.tags,...changes}}]},open),[]);
  assert.deepEqual(ai2DiscoveryTargets({...world,roads:[{...sidewalk,id:123}]},open),[]);
});
test('the third checkpoint uses the existing clearance, grade and reward separation',()=>{
  const w={...world,roads:[sidewalk]};
  assert.deepEqual(select(w,()=>true,()=>0),[]);assert.deepEqual(select(w,open,(x,z)=>z*.4),[]);
  assert.deepEqual(select(w,open,()=>0,[{x:-1237,z:70},{x:-1237,z:110},{x:-1237,z:30}]),[]);
});

test('half-metre approach samples reject a short rise and fall hidden by one-metre samples',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const ridge=x=>.28*Math.min(x-Math.floor(x),Math.ceil(x)-x);
  assert.deepEqual(select(w,open,ridge),[]);
  assert.equal(select(w,open,()=>0)[0].x,10);
});
test('research checkpoints provide unique English field tasks and source links without renaming saves',()=>{
  const t=select({...world,roads:[...world.roads,sidewalk]},open,()=>0);
  assert.deepEqual(t.map(p=>p.name),['Ai2 Research Walk — Burke-Gilman Trail','Ai2 Research Walk — Waterway 15','Ai2 Research Walk — Northlake Sidewalk']);
  assert.equal(new Set(t.map(p=>p.story)).size,3);
  assert(t.every(p=>p.story.length>40&&p.source.startsWith('https://')));
});

test('field observation reports the gentler validated approach, independent of OSM direction',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const h=x=>12+(x<=10?(x-10)*.04:(x-10)*.18);
  const [p]=select(w,open,h);
  assert.deepEqual(p.observation,{approachMetres:6,maxSampledGradePercent:4,groundElevationMetres:12,maxSampledUphillGradePercent:4,maxSampledDownhillGradePercent:0});
  const reverse={...w,roads:[{...w.roads[0],points:[[20,0],[0,0]]}]};
  assert.deepEqual(select(reverse,open,h),[p]);
});
test('field observation does not use a gentler approach if blocked',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const h=x=>12+(x<=10?(x-10)*.04:(x-10)*.18);
  const [p]=select(w,x=>x<8,h);
  assert.equal(p.x,10);
  assert.equal(p.observation.maxSampledGradePercent,18);
  assert.deepEqual(select(w,()=>true,h),[]);
});
test('flat ground is a valid zero-grade observation, not a failed approach',()=>{
  const [p]=select(gradeWorld,open,()=>5.678);
  assert.deepEqual(p.observation,{approachMetres:6,maxSampledGradePercent:0,groundElevationMetres:5.7,maxSampledUphillGradePercent:0,maxSampledDownhillGradePercent:0});
});


test('validated approach exports the actual bent mapped path in walking order',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[0,4],[0,4],[4,4],[4,8]]}]};
  const [p]=select(w,open,()=>5);
  assert.deepEqual(p.approach,{points:[[4,4],[0,4],[0,2]],entryElevationMetres:5,netRiseMetres:0,sampledAscentMetres:0,sampledDescentMetres:0,entryChordMetres:4.5,arrivalBearingDegrees:0});
  let metres=0;for(let i=1;i<p.approach.points.length;i++)metres+=Math.hypot(p.approach.points[i][0]-p.approach.points[i-1][0],p.approach.points[i][1]-p.approach.points[i-1][1]);
  assert.equal(metres,6);
  const reverse={...w,roads:[{...w.roads[0],points:[...w.roads[0].points].reverse()}]};
  assert.deepEqual(select(reverse,open,()=>5),[p]);
});
test('approach cue follows the gentler direction and reports signed net rise',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const h=x=>12+(x<=10?(x-10)*.04:(x-10)*.18);
  const [p]=select(w,open,h);
  assert.deepEqual(p.approach,{points:[[4,0],[10,0]],entryElevationMetres:11.8,netRiseMetres:.2,sampledAscentMetres:.2,sampledDescentMetres:0,entryChordMetres:6,arrivalBearingDegrees:90});
  const [other]=select(w,x=>x<8,h);
  assert.deepEqual(other.approach,{points:[[16,0],[10,0]],entryElevationMetres:13.1,netRiseMetres:-1.1,sampledAscentMetres:0,sampledDescentMetres:1.1,entryChordMetres:6,arrivalBearingDegrees:270});
});
test('flat approaches choose a stable entry coordinate and never emit negative zero',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const [p]=select(w,open,()=>0);
  assert.deepEqual(p.approach,{points:[[4,0],[10,0]],entryElevationMetres:0,netRiseMetres:0,sampledAscentMetres:0,sampledDescentMetres:0,entryChordMetres:6,arrivalBearingDegrees:90});
  const reverse={...w,roads:[{...w.roads[0],points:[[20,0],[0,0]]}]};
  assert.deepEqual(select(reverse,open,()=>0),[p]);
});

test('mapped way evidence distinguishes OSM attributes from terrain observations',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,surface:'asphalt',incline:'0.7%'}},{...water,tags:{...water.tags,surface:'gravel',width:'2'}},sidewalk]};
  const targets=select(w,open,()=>5);
  assert.deepEqual(targets.map(p=>p.mapEvidence),[
    {url:'https://www.openstreetmap.org/way/163631482',surface:'asphalt',incline:'0.7%',foot:'designated'},
    {url:'https://www.openstreetmap.org/way/66775791',surface:'gravel',width:'2',foot:'yes'},
    {url:'https://www.openstreetmap.org/way/607520191',surface:'concrete'}
  ]);
  assert(targets.every(p=>p.observation.maxSampledGradePercent===0));
});
test('alternate trail exposes its own OSM evidence, never the primary way URL',()=>{
  const [p]=select({...world,roads:[west]},open,()=>0);
  assert.deepEqual(p.mapEvidence,{url:'https://www.openstreetmap.org/way/163631468',surface:'asphalt',bicycle:'designated',foot:'designated',segregated:'no'});
  assert.equal(p.name,select({...world,roads:[trail]},open,()=>0)[0].name);
});
test('scheduled closure, seasonal restriction, impassability and construction fail closed',()=>{
  for(const tag of [{opening_hours:'Mo-Fr 09:00-17:00'},{seasonal:'yes'},{smoothness:'impassable'},{status:'closed'},{construction:'footway'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...tag}}]};
    assert.deepEqual(select(w,open,()=>0),[]);
  }
  const w={...world,roads:[{...trail,tags:{...trail.tags,opening_hours:'24/7',seasonal:'no',construction:'no'}}]};
  assert.deepEqual(select(w,open,()=>0),select({...world,roads:[trail]},open,()=>0));
});

test('runtime append refuses the flat height fallback and incomplete terrain objects',()=>{
  for(const terrain of [null,undefined,()=>0,{height:()=>0},{grid:{},height:()=>0,wet:()=>false}]){
    const landmarks=[{name:'Existing landmark',x:0,z:0}];
    assert.deepEqual(append(landmarks,world,open,terrain),[]);
    assert.equal(landmarks.length,1);
  }
});
test('runtime append uses the shared wet predicate even when collision omits water',()=>{
  const landmarks=[];
  const added=append(landmarks,world,open,terrainStub(()=>6,(x,z)=>z>100));
  assert.equal(added.length,1);
  assert.equal(added[0].osmId,trail.id);
  assert.equal(added[0].observation.groundElevationMetres,6);
  assert.deepEqual(landmarks,added);
});
test('runtime append respects both live collision and nonfinite DEM samples',()=>{
  assert.deepEqual(append([],world,()=>true,terrainStub(()=>6)),[]);
  assert.deepEqual(append([],world,open,terrainStub(()=>NaN)),[]);
  assert.deepEqual(append([],world,open,terrainStub(()=>6,()=>true)),[]);
});

test('waterfront evidence uses the nearest mapped edge and its own NAVD88 level',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const terrain={...terrainStub(()=>7),waterLevel:5.105,polygons:[
    {name:'Lake Washington',level:5.105,outer:[[0,2],[20,2],[20,4],[0,4],[0,2]],holes:[]},
    {name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]}
  ]};
  const [p]=append([],w,open,terrain);
  assert.deepEqual(p.waterEvidence,{primaryApproachBoundaryDistance:{minimumMetres:8,maximumMetres:8},
    primaryApproachBoundaryNetChangeMetres:0,
    primaryApproachClosestBoundarySample:{firstChainageMetres:0,lastChainageMetres:6,count:13},
    alternativeApproachBoundaryDistance:{minimumMetres:8,maximumMetres:8},
    alternativeApproachBoundaryNetChangeMetres:0,
    alternativeApproachClosestBoundarySample:{firstChainageMetres:0,lastChainageMetres:6,count:13},
    primaryApproachGroundMinusWater:{minimumMetres:1.3,maximumMetres:1.3},
    alternativeApproachGroundMinusWater:{minimumMetres:1.3,maximumMetres:1.3},
    waterBody:'Lake Union',verticalDatum:'NAVD88',
    modelWaterLevelMetres:5.669,mappedBoundaryDistanceMetres:8,
    nearestMappedBoundaryXZ:[10,8],boundaryKind:'outer',mappedBoundarySegmentXZ:[[0,8],[20,8]],boundaryBearingDegrees:180,modelGroundMinusWaterMetres:1.3,
    source:'Washington Ecology NHD / USACE Seattle District'});
});
test('waterfront evidence includes mapped polygon holes and does not infer depth',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const terrain={...terrainStub(()=>5),polygons:[{name:'Lake Union',level:5.669,
    outer:[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]],
    holes:[[[0,-5],[20,-5],[20,5],[0,5],[0,-5]]]}]};
  const [p]=append([],w,open,terrain);
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,5);
  assert.equal(p.waterEvidence.modelGroundMinusWaterMetres,-.7);
  assert.equal('depth' in p.waterEvidence,false);
});
test('missing, malformed or inconsistent lake polygons never invent water evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const polygons of [undefined,[],[{...lake,holes:null}],[{...lake,outer:[[0,8],[20,8]]}],[lake,{...lake,level:6}]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
  }
  const t=append([],world,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(t.find(p=>p.osmId===trail.id).waterEvidence,undefined);
});

test('waterfront observation projects onto the mapped edge, not only its vertices',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,-10],[20,-10],[20,-20],[0,-20],[0,-10]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.deepEqual(p.waterEvidence.nearestMappedBoundaryXZ,[10,-10]);
  assert.equal(p.waterEvidence.boundaryBearingDegrees,0);
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,10);
});
test('equidistant mapped edges remain stable under ring and polygon ordering',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,-8],[20,-8],[20,-20],[0,-20],[0,-8]],holes:[]};
  const other={...lake,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]]};
  const evidence=polygons=>append([],w,open,{...terrainStub(()=>7),polygons})[0].waterEvidence;
  const first=evidence([lake,other]);
  assert.deepEqual(first.nearestMappedBoundaryXZ,[10,-8]);
  assert.deepEqual(first,evidence([{...other,outer:[...other.outer].reverse()},{...lake,outer:[...lake.outer].reverse()}]));
});
test('an observation on a mapped boundary does not invent a compass bearing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,0],[20,0],[20,10],[0,10],[0,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,0);
  assert.deepEqual(p.waterEvidence.nearestMappedBoundaryXZ,[10,0]);
  assert.equal(p.waterEvidence.boundaryBearingDegrees,null);
});

// Geographic crop fixtures exercise the same Seattle projection as the importer.
const cropBounds=(x0,z0,x1,z1)=>{
  const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
  return [lat-z1/110574,lon+x0/scale,lat-z0/110574,lon+x1/scale];
};
const cropLake={name:'Lake Union',level:5.669,outer:[[-20,8],[30,8],[30,20],[-20,20],[-20,8]],holes:[]};
const cropTerrain={...terrainStub(()=>7),polygons:[cropLake]};
test('shoreline observation is withheld when the mapped extent is nearer than the lake edge',()=>{
  const w={...world,bounds:cropBounds(-20,-3,30,20),roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,cropTerrain);
  assert(p);assert.equal(p.waterEvidence,undefined);
  assert.equal(p.observation.groundElevationMetres,7);
});
test('shoreline observation survives clipping when every extent edge is farther away',()=>{
  const w={...world,bounds:cropBounds(-20,-25,30,20),roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,cropTerrain);
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
  assert.deepEqual(p.waterEvidence.nearestMappedBoundaryXZ,[10,8]);
});
test('tied coverage edge withholds shoreline; invalid geographic bounds withhold all observations',()=>{
  const base={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],{...base,bounds:cropBounds(-20,-8,30,20)},open,cropTerrain);
  assert(p);assert.equal(p.waterEvidence,undefined);
  for(const bounds of [undefined,[0,0,0,0],[47,-123,48,NaN]])
    assert.deepEqual(append([],{...base,bounds},open,cropTerrain),[]);
});

test('runtime quest story includes modeled field notes and reuses existing reward identity',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+x*.1));
  assert.equal(p.name,select(gradeWorld,open,()=>0)[0].name);
  assert(p.story.includes('Model field notes (NAVD88): ground 7.0 m; maximum sampled grade 10.0% along the 6 m approach.'));
  assert(!p.story.includes('Mapped Lake Union boundary:'));
  assert(!p.story.includes('model water level'));
});
test('runtime shoreline story describes available or missing evidence without inventing observations',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,cropTerrain);
  assert(p.story.includes('Mapped Lake Union boundary: 8.0 m away; model water level 5.669 m NAVD88.'));
  assert(p.story.includes('Not a walking route or live gauge reading.'));
  const [missing]=append([],w,open,terrainStub(()=>7));
  assert(missing.story.includes('Mapped shoreline observation unavailable'));
  assert(!missing.story.includes('model water level'));
  assert.equal(missing.name,p.name);
});
test('runtime refuses malformed grid dimensions even if callback stubs return valid elevations',()=>{
  for(const grid of [{},{nx:1,nz:2,dx:4,dz:4},{nx:2,nz:2,dx:0,dz:4},{nx:2,nz:2,dx:4,dz:Infinity}]){
    assert.deepEqual(append([],world,open,{...terrainStub(()=>7),grid}),[]);
  }
});


test('field notes distinguish plain mapped road attributes from sampled grades',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,surface:'paving_stones',width:'2.5 m',incline:'-0.7%'}}]};
  const [p]=append([],w,open,terrainStub(()=>6));
  assert(p.story.includes('OpenStreetMap way tags: surface paving stones; width 2.5 m; way incline -0.7%.'));
  assert(p.story.includes('maximum sampled grade 0.0%'));
  assert(p.story.includes('not field measurements'));
});
test('field notes omit ambiguous or markup-containing tags without losing raw map evidence',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,surface:'<img>',width:'2;3',incline:'up'}}]};
  const [p]=append([],w,open,terrainStub(()=>6));
  assert(!p.story.includes('OpenStreetMap way tags'));
  assert(!p.story.includes('<img>'));
  assert.equal(p.mapEvidence.width,'2;3');
});
test('shoreline notes give model bearing and signed elevation difference, never depth',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,{...cropTerrain,height:()=>5});
  assert(p.story.includes('180 degrees from north'));
  assert(p.story.includes('Model ground minus water elevation: -0.7 m. This is not water depth.'));
  const lake={...cropLake,outer:[[-20,0],[30,0],[30,20],[-20,20],[-20,0]]};
  const [onEdge]=append([],w,open,{...cropTerrain,polygons:[lake]});
  assert.equal(onEdge.waterEvidence.boundaryBearingDegrees,null);
  assert(!onEdge.story.includes('degrees from north'));
});

test('local field notes guide the player from the validated entry without promising a full route',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+x*.1));
  assert(p.story.includes('entry elevation 6.4 m NAVD88; net rise 0.6 m toward the checkpoint.'));
  assert(p.story.includes('Entry bearing from the checkpoint: 270° (north = 0°).'));
  assert(p.story.includes('Follow the mapped path, not a straight-line shortcut.'));
  const [reversed]=append([], {...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:[...r.points].reverse()}))},open,terrainStub(x=>6+x*.1));
  assert.equal(reversed.story,p.story);
});
test('local field notes distinguish net descent from a flat approach',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6-x*.1));
  const [flat]=append([],gradeWorld,open,terrainStub(()=>6));
  assert(p.story.includes('net descent 0.6 m toward the checkpoint.'));
  assert(flat.story.includes('no net elevation change at 0.1 m precision toward the checkpoint.'));
});
test('overflowing mapped width stays raw and is not displayed as a measured number',()=>{
  const width='9'.repeat(400);
  const w={...world,roads:[{...trail,tags:{...trail.tags,width}}]};
  const [p]=append([],w,open,terrainStub(()=>6));
  assert.equal(p.mapEvidence.width,width);
  assert(!p.story.includes('Infinity'));
  assert(!p.story.includes('width '));
});

test('DEM pixel-center coverage excludes a dry road in the clamped border strip',()=>{
  const w={...world,bounds:cropBounds(-20,-1,30,20),roads:[{...trail,points:[[0,0],[20,0]]}]};
  let samples=0;
  const terrain=terrainStub(()=>{samples++;return 7});
  assert.deepEqual(append([],w,open,terrain),[]);
  assert.equal(samples,0);
});
test('DEM coverage rejects a locally clear approach that leaves the sampled grid',()=>{
  const w={...world,bounds:cropBounds(-1,-10,8,10),roads:[{...trail,points:[[0,0],[20,0]]}]};
  const sampled=[];
  assert.deepEqual(append([],w,open,terrainStub((x,z)=>{sampled.push([x,z]);return 7})),[]);
  assert(sampled.length>0);
  assert(sampled.every(([x])=>x>=1.3-1e-6&&x<=5.7+1e-6));
});
test('independent pixel spacing permits a real in-grid approach beside a narrow z border',()=>{
  const w={...world,bounds:cropBounds(-20,-1.5,30,20),roads:[{...trail,points:[[0,0],[20,0]]}]};
  const terrain={...terrainStub(()=>7),grid:{nx:2,nz:2,dx:4,dz:2}};
  const [p]=append([],w,open,terrain);
  assert(p);assert.equal(p.observation.groundElevationMetres,7);
  assert.equal(p.approach.points[0][0],4);
});

test('rolling approach records climb and descent even when net rise is zero',()=>{
  const h=x=>6+.1*Math.max(0,3-Math.abs(Math.abs(x-10)-3));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert.equal(p.approach.netRiseMetres,0);
  assert.equal(p.approach.sampledAscentMetres,.3);
  assert.equal(p.approach.sampledDescentMetres,.3);
  assert(p.story.includes('Sampled cumulative ascent 0.3 m; descent 0.3 m.'));
  assert(p.story.includes('rendered terrain, including shoreline adjustments'));
});
test('cumulative ascent and descent follow the direction of walking, not sampling',()=>{
  const [up]=append([],gradeWorld,open,terrainStub(x=>6+x*.1));
  const [down]=append([],gradeWorld,open,terrainStub(x=>6-x*.1));
  assert.equal(up.approach.sampledAscentMetres,.6);
  assert.equal(up.approach.sampledDescentMetres,0);
  assert.equal(down.approach.sampledAscentMetres,0);
  assert.equal(down.approach.sampledDescentMetres,.6);
});
test('rolling cumulative observations are stable under OSM way reversal',()=>{
  const h=x=>6+.1*Math.max(0,3-Math.abs(Math.abs(x-10)-3));
  const reversed={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:[...r.points].reverse()}))};
  assert.deepEqual(append([],gradeWorld,open,terrainStub(h)),append([],reversed,open,terrainStub(h)));
});

test('bent approach reports the final mapped walking heading instead of the entry chord',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[0,4],[0,4],[4,4],[4,8]]}]};
  const [p]=append([],w,open,terrainStub(()=>7));
  assert.deepEqual([p.x,p.z],[0,2]);
  assert.equal(p.approach.arrivalBearingDegrees,0);
  assert.equal(p.approach.entryChordMetres,4.5);
  assert(p.story.includes('Mapped final-leg walking heading: 0°'));
  assert(p.story.includes('4.5 m straight-line separation versus 6 m along the path'));
});
test('final-leg heading is stable under mapped way reversal',()=>{
  const road={...water,points:[[0,0],[0,4],[0,4],[4,4],[4,8]]};
  const w={...world,roads:[road]};
  const reversed={...w,roads:[{...road,points:[...road.points].reverse()}]};
  assert.deepEqual(append([],w,open,terrainStub(()=>7)),append([],reversed,open,terrainStub(()=>7)));
});
test('straight approach keeps arrival heading opposite the checkpoint-to-entry bearing',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+x*.1));
  assert.equal(p.approach.arrivalBearingDegrees,90);
  assert.equal(p.approach.entryChordMetres,6);
  assert(p.story.includes('Mapped final-leg walking heading: 90°'));
  assert(!p.story.includes('straight-line separation versus'));
});

test('directional grades distinguish walking uphill and downhill',()=>{
  const [up]=append([],gradeWorld,open,terrainStub(x=>6+x*.1));
  const [down]=append([],gradeWorld,open,terrainStub(x=>6-x*.1));
  assert.equal(up.observation.maxSampledUphillGradePercent,10);
  assert.equal(up.observation.maxSampledDownhillGradePercent,0);
  assert.equal(down.observation.maxSampledUphillGradePercent,0);
  assert.equal(down.observation.maxSampledDownhillGradePercent,10);
  assert(up.story.includes('Sampled walking grades: uphill 10.0%; downhill 0.0%'));
});
test('rolling path has both directional grade magnitudes even with zero net change',()=>{
  const h=x=>6+.1*Math.max(0,3-Math.abs(Math.abs(x-10)-3));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert.equal(p.approach.netRiseMetres,0);
  assert.equal(p.observation.maxSampledUphillGradePercent,10);
  assert.equal(p.observation.maxSampledDownhillGradePercent,10);
  assert.equal(p.observation.maxSampledGradePercent,10);
});
test('directional grades remain stable when OSM way order reverses',()=>{
  const reversed={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:[...r.points].reverse()}))};
  const h=x=>6+.1*Math.max(0,3-Math.abs(Math.abs(x-10)-3));
  assert.deepEqual(append([],gradeWorld,open,terrainStub(h)),append([],reversed,open,terrainStub(h)));
});

test('two independent mapped approaches expose the steeper alternative without changing the preferred route',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+(x<=10?.05:.15)*(x-10)));
  assert.deepEqual(p.approach.points,[[4,0],[10,0]]);
  assert.deepEqual(p.alternativeApproach,{points:[[16,0],[10,0]],entryElevationMetres:6.9,netRiseMetres:-.9,sampledAscentMetres:0,sampledDescentMetres:.9,entryChordMetres:6,arrivalBearingDegrees:270,entryXZ:[16,0],entryBearingDegrees:90,maxSampledGradePercent:15,maxSampledUphillGradePercent:0,maxSampledDownhillGradePercent:15});
  assert(p.story.includes('Alternative validated local entry: 90° from the checkpoint; maximum sampled grade 15.0%'));
  assert(p.story.includes('Neither entry is a complete route.'));
});
test('an obstructed or excessively steep second approach never appears in field notes',()=>{
  for(const [blocked,h] of [[(x,z)=>x>13,()=>6],[open,x=>6+(x>10?.5:0)*(x-10)]]){
    const [p]=append([],gradeWorld,blocked,terrainStub(h));
    assert(p);assert.equal(p.alternativeApproach,undefined);
    assert(!p.story.includes('Alternative validated local entry'));
  }
});
test('alternative entry metadata is independent of OSM way direction',()=>{
  const reverse={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:[...r.points].reverse()}))};
  const h=x=>6+(x<=10?.05:.15)*(x-10);
  assert.deepEqual(append([],gradeWorld,open,terrainStub(h)),append([],reverse,open,terrainStub(h)));
});


test('alternative entry exposes the actual bent route, not the entry chord',()=>{
  const road={...water,points:[[-8,4],[-4,4],[-4,0],[4,0],[4,4],[8,4]]};
  const w={...world,roads:[road]};
  const [p]=append([],w,open,terrainStub(()=>7));
  assert.deepEqual([p.x,p.z],[0,0]);
  assert.deepEqual(p.approach.points,[[-4,2],[-4,0],[0,0]]);
  assert.deepEqual(p.alternativeApproach.points,[[4,2],[4,0],[0,0]]);
  const path=p.alternativeApproach.points;
  assert.equal(path.slice(1).reduce((sum,q,i)=>sum+Math.hypot(q[0]-path[i][0],q[1]-path[i][1]),0),6);
  assert(Math.hypot(path[0][0],path[0][1])<6);
});
test('alternative bent route points survive OSM node order reversal',()=>{
  const road={...water,points:[[-8,4],[-4,4],[-4,0],[4,0],[4,4],[8,4]]};
  const w={...world,roads:[road]};
  const reverse={...w,roads:[{...road,points:[...road.points].reverse()}]};
  assert.deepEqual(append([],w,open,terrainStub(()=>7)),append([],reverse,open,terrainStub(()=>7)));
});
test('alternate route point arrays are independent of source road nodes',()=>{
  const road={...water,points:[[-8,4],[-4,4],[-4,0],[4,0],[4,4],[8,4]]};
  const w={...world,roads:[road]};
  const [p]=append([],w,open,terrainStub(()=>7));
  p.alternativeApproach.points[1][0]=999;
  assert.equal(road.points[3][0],4);
  const [again]=append([],w,open,terrainStub(()=>7));
  assert.deepEqual(again.alternativeApproach.points,[[4,2],[4,0],[0,0]]);
});


test('field notes distinguish native terrain grid spacing from interpolated approach samples',()=>{
  const terrain=terrainStub(()=>7);
  terrain.grid.dx=3.98;terrain.grid.dz=4.02;
  const [p]=append([],gradeWorld,open,terrain);
  assert.deepEqual(p.elevationEvidence,{verticalDatum:'NAVD88',gridSpacingMetres:[3.98,4.02],maxApproachSampleSpacingMetres:.5,method:'interpolated rendered terrain (including shoreline adjustments)'});
  assert(p.story.includes('terrain grid spacing 3.98 × 4.02 m'));
  assert(p.story.includes('0.5 m apart are interpolated'));
  assert(p.story.includes('not independent elevation measurements'));
});
test('Waterway 15 fieldwork cites the documented bioswale without inventing hydrology',()=>{
  const w={...world,roads:[water]};
  const [p]=append([],w,open,terrainStub(()=>7));
  assert.equal(p.osmId,66775791);
  assert.equal(p.siteContext.source,'https://www.weberthompson.com/2026-wasla-award-winner-northlake-commons/');
  assert(p.story.includes('vegetated bioswale'));
  assert(p.story.includes('cannot establish runoff direction, treatment performance, or underwater depth'));
  assert.equal(p.waterEvidence,undefined);
  assert(p.story.includes('Mapped shoreline observation unavailable'));
});
test('site-specific documented stormwater context is not attached to other research walks',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(()=>7));
  assert.equal(p.siteContext,undefined);
  assert(!p.story.includes('vegetated bioswale'));
  assert.equal(p.elevationEvidence.maxApproachSampleSpacingMetres,.5);
});

test('collinear or repeated-point Lake Union rings cannot fabricate a shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,holes:[]};
  for(const outer of [
    [[0,2],[10,2],[20,2],[0,2]],
    [[0,2],[20,2],[0,2],[0,2]],
    [[0,2],[0,2],[0,2],[0,2]]
  ]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{...lake,outer}]});
    assert(p);assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('a degenerate hole or second lake part invalidates the whole shoreline observation',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const bad=[[0,2],[10,2],[20,2],[0,2]];
  for(const polygons of [[{...lake,holes:[bad]}],[lake,{...lake,outer:bad}]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.observation.groundElevationMetres,7);
  }
});
test('valid small shoreline rings retain repeated nodes and reversal invariance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[9,8],[11,8],[11,8],[11,8.01],[9,8.01],[9,8]];
  const lake={name:'Lake Union',level:5.669,outer,holes:[]};
  const evidence=outer=>append([],w,open,{...terrainStub(()=>7),polygons:[{...lake,outer}]})[0].waterEvidence;
  assert.equal(evidence(outer).mappedBoundaryDistanceMetres,8);
  assert.deepEqual(evidence(outer),evidence([...outer].reverse()));
});


test('detached Lake Union hole cannot become a fictitious closer shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[[[8,2],[12,2],[12,4],[8,4],[8,2]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(p);assert.equal(p.waterEvidence,undefined);
  assert(p.story.includes('Mapped shoreline observation unavailable'));
});
test('partially outside hole invalidates the water observation without removing the checkpoint',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[[[8,6],[12,6],[12,12],[8,12],[8,6]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(p.waterEvidence,undefined);assert.equal(p.observation.groundElevationMetres,7);
});
test('contained hole is retained after outer and inner ring reversal',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[-30,30],[-30,-30]],hole=[[0,-5],[20,-5],[20,5],[0,5],[0,-5]];
  const e=(outer,hole)=>append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[hole]}]})[0].waterEvidence;
  assert.equal(e(outer,hole).mappedBoundaryDistanceMetres,5);
  assert.deepEqual(e(outer,hole),e([...outer].reverse(),[...hole].reverse()));
});


test('concave outer ring rejects a detached hole inside its bounding box',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[5,30],[5,8],[-5,8],[-5,30],[-30,30],[-30,-30]];
  const hole=[[-2,10],[2,10],[2,12],[-2,12],[-2,10]];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[hole]}]});
  assert(p);assert.equal(p.waterEvidence,undefined);
  assert(p.story.includes('Mapped shoreline observation unavailable'));
});
test('hole vertices inside a concave lake cannot bridge an exterior cutout',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[5,30],[5,8],[-5,8],[-5,30],[-30,30],[-30,-30]];
  const hole=[[-10,10],[10,10],[10,12],[-10,12],[-10,10]];
  for(const o of [outer,[...outer].reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer:o,holes:[hole]}]});
    assert.equal(p.waterEvidence,undefined);assert.equal(p.observation.groundElevationMetres,7);
  }
});
test('valid hole in a concave lake is retained; boundary-touching hole is not',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[5,30],[5,8],[-5,8],[-5,30],[-30,30],[-30,-30]];
  const hole=[[0,-5],[20,-5],[20,5],[0,5],[0,-5]];
  const evidence=(outer,hole)=>append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[hole]}]})[0].waterEvidence;
  assert.equal(evidence(outer,hole).mappedBoundaryDistanceMetres,5);
  assert.deepEqual(evidence(outer,hole),evidence([...outer].reverse(),[...hole].reverse()));
  assert.equal(evidence(outer,[[10,-5],[30,-5],[30,5],[10,5],[10,-5]]),undefined);
});


test('overlapping Lake Union holes cannot create a false internal shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[-30,30],[-30,-30]];
  const a=[[0,-5],[20,-5],[20,5],[0,5],[0,-5]],b=[[15,-8],[25,-8],[25,8],[15,8],[15,-8]];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[a,b]}]});
  assert(p);assert.equal(p.waterEvidence,undefined);assert.equal(p.observation.groundElevationMetres,7);
});
test('nested and touching Lake Union holes fail closed independently of ordering',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[-30,30],[-30,-30]];
  const a=[[0,-5],[20,-5],[20,5],[0,5],[0,-5]];
  for(const b of [[[4,-2],[6,-2],[6,2],[4,2],[4,-2]],[[20,0],[25,0],[25,4],[20,4],[20,0]]]){
    for(const holes of [[a,b],[b.slice().reverse(),a.slice().reverse()]]){
      const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes}]});
      assert.equal(p.waterEvidence,undefined);assert(p.story.includes('Mapped shoreline observation unavailable'));
    }
  }
});
test('disjoint holes preserve the nearest boundary and tolerate ring reversal',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[-30,30],[-30,-30]];
  const a=[[0,-5],[20,-5],[20,5],[0,5],[0,-5]],b=[[-20,10],[-10,10],[-10,20],[-20,20],[-20,10]];
  const e=holes=>append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes}]})[0].waterEvidence;
  assert.equal(e([a,b]).mappedBoundaryDistanceMetres,5);
  assert.deepEqual(e([a,b]),e([b.slice().reverse(),a.slice().reverse()]));
});

test('nonzero-area self-crossing outer rings never supply shoreline evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[0,8],[25,25],[0,25],[20,8],[0,8]];
  for(const o of [outer,[...outer].reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer:o,holes:[]}]});
    assert(p);assert.equal(p.waterEvidence,undefined);assert.equal(p.observation.groundElevationMetres,7);
  }
});
test('self-touching and backtracking holes fail closed without removing the quest',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-30,-30],[30,-30],[30,30],[-30,30],[-30,-30]];
  for(const hole of [
    [[0,-5],[20,-5],[20,5],[10,5],[10,0],[10,5],[0,5],[0,-5]],
    [[0,-5],[20,-5],[20,5],[10,5],[0,-5],[0,5],[0,-5]]
  ]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[hole]}]});
    assert(p);assert.equal(p.waterEvidence,undefined);
  }
});
test('simple shoreline with collinear intermediate vertices and closing duplicates remains valid',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[0,8],[10,8],[10,8],[20,8],[20,20],[0,20],[0,8],[0,8]];
  const e=outer=>append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[]}]})[0].waterEvidence;
  assert.equal(e(outer).mappedBoundaryDistanceMetres,8);
  assert.deepEqual(e(outer),e([...outer].reverse()));
});

test('overlapping or duplicate Lake Union parts cannot imply an internal shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const overlap={...lake,outer:[[10,12],[30,12],[30,25],[10,25],[10,12]]};
  for(const polygons of [[lake,overlap],[overlap,lake],[lake,{...lake,outer:[...lake.outer].reverse()}]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert(p);assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('touching or nested Lake Union parts require a verified union before shoreline evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const outer of [
    [[20,8],[30,8],[30,20],[20,20],[20,8]],
    [[20,20],[30,20],[30,30],[20,30],[20,20]],
    [[5,10],[15,10],[15,15],[5,15],[5,10]]
  ]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,{...lake,outer}]});
    assert(p);assert.equal(p.waterEvidence,undefined);
  }
});
test('disjoint Lake Union parts still report the nearest mapped exterior edge',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const other={...lake,outer:[[30,8],[40,8],[40,20],[30,20],[30,8]]};
  const evidence=polygons=>append([],w,open,{...terrainStub(()=>7),polygons})[0].waterEvidence;
  assert.equal(evidence([lake,other]).mappedBoundaryDistanceMetres,8);
  assert.deepEqual(evidence([other,lake]),evidence([lake,other]));
});

test('alternative bent entry reports the final walking leg instead of the diagonal chord',()=>{
  const road={...water,points:[[-8,4],[-4,4],[-4,0],[4,0],[4,4],[8,4]]};
  const [p]=append([], {...world,roads:[road]},open,terrainStub(()=>7));
  const a=p.alternativeApproach;
  assert.equal(a.entryBearingDegrees,117);
  assert.equal(a.arrivalBearingDegrees,270);
  assert.equal(a.entryChordMetres,4.5);
  assert(p.story.includes('Alternative final-leg walking heading: 270°'));
});
test('alternative uphill and downhill remain distinct even when net rise is zero',()=>{
  const h=x=>x<=10?6:6+.1*Math.max(0,3-Math.abs(x-13));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  const a=p.alternativeApproach;
  assert.equal(a.netRiseMetres,0);
  assert.equal(a.sampledAscentMetres,.3);
  assert.equal(a.sampledDescentMetres,.3);
  assert.equal(a.maxSampledUphillGradePercent,10);
  assert.equal(a.maxSampledDownhillGradePercent,10);
  assert(p.story.includes('Alternative sampled walking grades: uphill 10.0%; downhill 10.0%'));
});
test('alternative direction describes entry-to-checkpoint uphill travel, not sampling direction',()=>{
  const h=x=>x<=10?6:6-.15*(x-10);
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert.equal(p.alternativeApproach.netRiseMetres,.9);
  assert.equal(p.alternativeApproach.maxSampledUphillGradePercent,15);
  assert.equal(p.alternativeApproach.maxSampledDownhillGradePercent,0);
});


test('walking profile contains the actual validated samples from entry to checkpoint',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+x*.1));
  const a=p.approachProfile;
  assert.equal(a.length,13);
  assert.deepEqual(a[0],{distanceMetres:0,xz:[4,0],modelElevationMetres:6.4});
  assert.deepEqual(a.at(-1),{distanceMetres:6,xz:[10,0],modelElevationMetres:7});
  for(let i=1;i<a.length;i++)assert.equal(a[i].distanceMetres-a[i-1].distanceMetres,.5);
  assert(p.story.includes('Sampled model elevation range: 6.4–7.0 m NAVD88'));
});
test('bent approach profile follows the mapped bend, with independent alternate samples',()=>{
  const road={...water,points:[[-8,4],[-4,4],[-4,0],[4,0],[4,4],[8,4]]};
  const w={...world,roads:[road]};
  const [p]=append([],w,open,terrainStub(()=>7));
  for(const [path,profile] of [[p.approach,p.approachProfile],[p.alternativeApproach,p.alternativeApproachProfile]]){
    assert.deepEqual(profile[0].xz,path.points[0]);
    assert.deepEqual(profile.at(-1).xz,path.points.at(-1));
    for(const vertex of path.points)assert(profile.some(s=>JSON.stringify(s.xz)===JSON.stringify(vertex)));
    assert.equal(profile.at(-1).distanceMetres,6);
  }
  assert.notEqual(p.approachProfile,p.alternativeApproachProfile);
});
test('profile preserves a sampled crest even when the endpoints are level',()=>{
  const h=x=>6+.1*Math.max(0,3-Math.abs(x-7));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  const a=p.approachProfile, b=p.alternativeApproachProfile;
  const crest=[a,b].find(profile=>profile.some(s=>s.modelElevationMetres===6.3));
  assert(crest);
  assert.equal(crest[0].modelElevationMetres,6);
  assert.equal(crest.at(-1).modelElevationMetres,6);
  assert.equal(Math.max(...crest.map(s=>s.modelElevationMetres)),6.3);
});

test('steepest field interval uses walking chainage and unrounded model heights',()=>{
  const h=x=>6+.08*Math.max(0,Math.min(1,x-7))+.15*Math.max(0,Math.min(1,x-12));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert.deepEqual(p.approachSteepestSection,{startDistanceMetres:3,endDistanceMetres:3.5,startXZ:[7,0],endXZ:[7.5,0],signedGradePercent:8});
  assert.equal(p.alternativeApproachSteepestSection.signedGradePercent,-15);
});
test('independent alternative interval reports descent in walking order',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+.12*Math.max(0,Math.min(1,x-12))));
  assert.equal(p.approachSteepestSection,null);
  assert.deepEqual(p.alternativeApproachSteepestSection,{startDistanceMetres:3,endDistanceMetres:3.5,startXZ:[13,0],endXZ:[12.5,0],signedGradePercent:-12});
});
test('flat approaches omit steep intervals and reversed ways preserve evidence',()=>{
  const [flat]=append([],gradeWorld,open,terrainStub(()=>7));
  assert.equal(flat.approachSteepestSection,null);
  assert.equal(flat.alternativeApproachSteepestSection,null);
  const h=x=>6+.08*Math.max(0,Math.min(1,x-7))+.15*Math.max(0,Math.min(1,x-12));
  const reversed={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  const [a]=append([],gradeWorld,open,terrainStub(h)),[b]=append([],reversed,open,terrainStub(h));
  assert.deepEqual(a.approachSteepestSection,b.approachSteepestSection);
  assert.deepEqual(a.alternativeApproachSteepestSection,b.alternativeApproachSteepestSection);
});

test('journal exposes independently sampled steep intervals with walking chainage and direction',()=>{
  const h=x=>6+.08*Math.max(0,Math.min(1,x-7))+.15*Math.max(0,Math.min(1,x-12));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert(p.story.includes('Primary steepest sampled interval: 3.0–3.5 m from its entry, 8.0% uphill'));
  assert(p.story.includes('Alternative steepest sampled interval: 3.0–3.5 m from its entry, 15.0% downhill'));
  assert(p.story.includes('Field task: compare the two validated local entries'));
});
test('flat primary route does not fabricate a steep interval in the journal',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+.12*Math.max(0,Math.min(1,x-12))));
  assert(!p.story.includes('Primary steepest sampled interval'));
  assert(p.story.includes('Alternative steepest sampled interval: 3.0–3.5 m from its entry, 12.0% downhill'));
});
test('flat terrain and blocked alternate omit steep interval comparison',()=>{
  const [flat]=append([],gradeWorld,open,terrainStub(()=>7));
  assert(!flat.story.includes('steepest sampled interval'));
  const [p]=append([],gradeWorld,(x)=>x>11.5,terrainStub(x=>6+x*.1));
  assert(p);
  assert(p.story.includes('Primary steepest sampled interval'));
  assert(!p.story.includes('Alternative steepest sampled interval'));
  assert(!p.story.includes('Field task: compare the two validated local entries'));
});


test('sub-millimetre mapped segment cannot evade the sampled grade limit',()=>{
  const w={...world,roads:[{...trail,points:[[-5,0],[0,0],[.000001,0],[5,0]]}]};
  const height=x=>.0000008*Math.max(0,Math.min(1,x/.000001));
  assert.deepEqual(select(w,open,height),[]);
  const reversed={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(select(reversed,open,height),[]);
});
test('short segments with ordinary grades remain eligible in both node orders',()=>{
  const w={...world,roads:[{...trail,points:[[-5,0],[0,0],[.000001,0],[5,0]]}]};
  const height=x=>.2*x;
  const [a]=select(w,open,height);
  assert(a);assert.equal(a.observation.maxSampledGradePercent,20);
  const reversed={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(select(reversed,open,height),[a]);
});
test('grade threshold remains inclusive without admitting excessive model slopes',()=>{
  const [p]=select(gradeWorld,open,x=>.25*x);
  assert(p);assert.equal(p.observation.maxSampledGradePercent,25);
  assert.deepEqual(select(gradeWorld,open,x=>.25001*x),[]);
});

test('empty or malformed conditional access is not evidence of unrestricted walking',()=>{
  for(const changes of [{'access:conditional':''},{'foot:conditional':null},{'foot:conditional':' '},{'access:conditional:forward':'no'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...changes}}]};
    assert.deepEqual(select(w,open,()=>7),[]);
  }
});
test('ambiguous ground-level tags cannot silently coerce to numeric zero',()=>{
  for(const key of ['level','layer']){
    for(const value of ['', ' ', '0;1',false,[], '0x0']){
      const w={...world,roads:[{...trail,tags:{...trail.tags,[key]:value}}]};
      assert.deepEqual(select(w,open,()=>7),[]);
    }
  }
});
test('explicit ground-level zero still allows ordinary public mapped approaches',()=>{
  for(const value of [0,'0','0.0','-0','+0']){
    const w={...world,roads:[{...trail,tags:{...trail.tags,level:value,layer:value,oneway:'yes'}}]};
    assert.deepEqual(select(w,open,()=>7),select({...world,roads:[trail]},open,()=>7));
  }
});

test('waterfront evidence retains the actual outer boundary segment without mutating source geometry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const before=structuredClone(lake);
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(p.waterEvidence.boundaryKind,'outer');
  assert.deepEqual(p.waterEvidence.mappedBoundarySegmentXZ,[[0,8],[20,8]]);
  p.waterEvidence.mappedBoundarySegmentXZ[0][0]=999;
  assert.deepEqual(lake,before);
});
test('nearest interior dry-area boundary is distinguished from mainland shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]],
    holes:[[[0,-5],[20,-5],[20,5],[0,5],[0,-5]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(p.waterEvidence.boundaryKind,'hole');
  assert.deepEqual(p.waterEvidence.mappedBoundarySegmentXZ,[[0,-5],[20,-5]]);
  assert(p.story.includes('interior dry area'));
  assert.equal('depth' in p.waterEvidence,false);
});
test('closest vertex retains a canonical segment under ring rotation and reversal',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[14,8],[24,8],[24,18],[14,18],[14,8]];
  const rotated=[[24,8],[24,18],[14,18],[14,8],[24,8]];
  const evidence=outer=>append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[]}]})[0].waterEvidence;
  const a=evidence(outer);
  assert.deepEqual(a.nearestMappedBoundaryXZ,[14,8]);
  assert.deepEqual(a.mappedBoundarySegmentXZ,[[14,8],[14,18]]);
  assert.deepEqual(evidence(rotated),a);
  assert.deepEqual(evidence([...outer].reverse()),a);
});

test('stale highway tags on retired or proposed ways cannot create research checkpoints',()=>{
  for(const changes of [{disused:'yes'},{abandoned:'yes'},{proposed:'cycleway'},{demolished:'yes'},{removed:'yes'},{'disused:highway':'cycleway'},{'proposed:highway':'cycleway'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...changes}}]};
    assert.deepEqual(select(w,open,()=>7),[]);
  }
  const w={...world,roads:[{...trail,tags:{...trail.tags,disused:'no',abandoned:'no',proposed:'no'}}]};
  assert.deepEqual(select(w,open,()=>7),select({...world,roads:[trail]},open,()=>7));
});
test('a retired primary trail falls back to the mapped west trail without changing reward identity',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,'abandoned:highway':'cycleway'}},west]};
  const [p]=select(w,open,()=>7);
  assert(p);assert.equal(p.osmId,west.id);
  assert.equal(p.name,select({...world,roads:[trail]},open,()=>7)[0].name);
});
test('malformed unrelated road entries and sparse mapped nodes never crash other research walks',()=>{
  const missingNode=trail.points.slice();delete missingNode[1];
  const missingCoordinate=trail.points.map(p=>p.slice());delete missingCoordinate[1][0];
  for(const points of [missingNode,missingCoordinate]){
    const w={...world,roads:[null,{...trail,points},water]};
    assert.deepEqual(select(w,open,()=>7),select({...world,roads:[water]},open,()=>7));
  }
});

test('paired field tasks compare only independently validated checkpoints and retain their reward names',()=>{
  const [a,b]=append([],world,open,terrainStub((x,z)=>z>100?8:17));
  assert.equal(a.name,'Ai2 Research Walk — Burke-Gilman Trail');
  assert.equal(b.name,'Ai2 Research Walk — Waterway 15');
  assert.equal(a.comparisonEvidence.peerName,b.name);assert.equal(a.comparisonEvidence.peerOsmId,b.osmId);assert.equal(a.comparisonEvidence.differenceMetres,9);
  assert.equal(b.comparisonEvidence.peerName,a.name);assert.equal(b.comparisonEvidence.peerOsmId,a.osmId);assert.equal(b.comparisonEvidence.differenceMetres,-9);
  assert(a.story.includes('9.0 m higher than'));assert(b.story.includes('9.0 m lower than'));
  assert(a.story.includes('not a walking route or surveyed grade'));
});
test('a missing peer is never advertised and level peers do not invent an elevation difference',()=>{
  const [only]=append([],world,(x,z)=>z>100,terrainStub(()=>7));
  assert.equal(only.comparisonEvidence,undefined);
  assert(!only.story.includes('compare this model elevation with'));
  const [a,b]=append([],world,open,terrainStub(()=>7));
  assert.equal(a.comparisonEvidence.differenceMetres,0);
  assert.equal(b.comparisonEvidence.differenceMetres,0);
  assert(a.story.includes('within the 0.1 m comparison precision of'));
});
test('sparse NHD boundary nodes suppress shoreline evidence but preserve valid discoveries',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[0,8],[20,8],[20,20],[0,20],[0,8]];
  const sparse=outer.slice();delete sparse[1];
  const hole=[[3,10],[5,10],[5,12],[3,12],[3,10]];delete hole[2];
  for(const lake of [{name:'Lake Union',level:5.669,outer:sparse,holes:[]},{name:'Lake Union',level:5.669,outer,holes:[hole]}]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
    assert(p);assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});

test('three validated field markers form a comparison loop with model bearings and no route claim',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const t=append([],w,open,terrainStub(()=>7));
  assert.equal(t.length,3);
  assert.deepEqual(t.map(p=>p.comparisonEvidence.peerXZ),[[110,0],[10,0],[10,100]]);
  assert.deepEqual(t.map(p=>p.comparisonEvidence.bearingDegrees),[90,0,225]);
  assert.deepEqual(t.map(p=>p.comparisonEvidence.separationMetres),[100,100,141.4]);
  for(const p of t){
    assert(p.story.includes('straight-line separation'));
    assert(p.story.includes('not a navigation route'));
  }
});
test('peer coordinates follow the actual relocated trail checkpoint and survive OSM reversal',()=>{
  const w={...world,roads:[trail,water]};
  const baseline=append([],w,open,terrainStub(()=>7));
  const old=baseline[0], blocked=(x,z)=>Math.hypot(x-old.x,z-old.z)<2;
  const t=append([],w,blocked,terrainStub(()=>7));
  assert.equal(t.length,2);assert.notEqual(t[0].x,old.x);
  assert.deepEqual(t[1].comparisonEvidence.peerXZ,[t[0].x,t[0].z]);
  const reverse=append([],{...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))},blocked,terrainStub(()=>7));
  assert.deepEqual(reverse.map(p=>p.comparisonEvidence),t.map(p=>p.comparisonEvidence));
});
test('a reserved checkpoint never supplies a stale comparison location',()=>{
  const [a,b]=append([],world,open,terrainStub(()=>7));
  const t=append([{name:a.name,x:a.x,z:a.z}],world,open,terrainStub(()=>7));
  assert.equal(t.length,1);assert.equal(t[0].name,b.name);
  assert.equal(t[0].comparisonEvidence,undefined);
  assert(!t[0].story.includes('Peer checkpoint:'));
});

test('complete fieldwork follows the existing dispatch order and can earn its reward once',async()=>{
  const {createProgress}=await import('../../systems/progression.js');
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const points=append([],w,open,terrainStub(()=>7));
  const job=DISTRICT_JOBS.find(j=>j.id==='ai2-field-notes');
  const byName=new Map(points.map(p=>[p.name,p]));
  for(let i=0;i<job.stops.length-1;i++){
    const p=byName.get(job.stops[i]);
    assert.equal(p.comparisonEvidence.peerName,job.stops[i+1]);
    assert.equal(p.comparisonEvidence.dispatchId,job.id);
    assert(p.story.includes(job.title));
  }
  const saved=new Map();globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  try{
    const progress=createProgress(points);
    assert(progress.available(job));
    const run=()=>{
      assert(progress.startJob(job.id));
      let last=null;
      for(const n of job.stops){
        const p=byName.get(n);
        if(last){
          const steps=Math.ceil(Math.hypot(p.x-last.x,p.z-last.z)/20);
          for(let i=1;i<steps;i++)progress.update(1,{x:last.x+(p.x-last.x)*i/steps,z:last.z+(p.z-last.z)*i/steps});
        }
        progress.update(1,p);last=p;
      }
      assert.equal(progress.job,null);assert(Number.isFinite(progress.state.dispatch[job.id]));
    };
    run();assert.equal(progress.state.xp,300+job.xp);assert.equal(progress.state.cash,75+job.cash);
    run();assert.equal(progress.state.xp,300+job.xp);assert.equal(progress.state.cash,75+job.cash);
    assert.equal(createProgress(points).state.xp,300+job.xp);
  }finally{delete globalThis.localStorage;}
});
test('incomplete dispatch never appears in standalone comparison notes',()=>{
  const t=append([],world,open,terrainStub(()=>7));
  assert.equal(t.length,2);
  for(const p of t){
    assert.equal(p.comparisonEvidence.dispatchId,undefined);
    assert(!p.story.includes('Optional dispatch:'));
  }
});
test('blocked third checkpoint falls back to independent comparison without changing markers',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const full=append([],w,open,terrainStub(()=>7));
  const partial=append([],w,(x,z)=>x>90,terrainStub(()=>7));
  assert.deepEqual(partial.map(p=>[p.name,p.x,p.z]),full.slice(0,2).map(p=>[p.name,p.x,p.z]));
  assert.equal(partial[0].comparisonEvidence.peerName,partial[1].name);
  assert.equal(partial[1].comparisonEvidence.peerName,partial[0].name);
  assert(partial.every(p=>!p.comparisonEvidence.dispatchId));
});

test('validated waterfront observation supplies a common vertical datum without inventing inland shoreline distances',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const points=append([],w,open,{...terrainStub((x,z)=>z>50?7:x>50?9:12),polygons:[lake]});
  const [a,b,c]=points;
  assert(b.waterEvidence);assert.equal(b.waterReferenceEvidence,undefined);
  for(const [p,delta] of [[a,6.3],[c,3.3]]){
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.waterReferenceEvidence.referenceOsmId,66775791);
    assert.equal(p.waterReferenceEvidence.verticalDatum,'NAVD88');
    assert.equal(p.waterReferenceEvidence.modelWaterLevelMetres,5.669);
    assert.equal(p.waterReferenceEvidence.roundedGroundMinusWaterMetres,delta);
    assert(p.story.includes('not a local shoreline distance, flood prediction or water depth'));
    assert(!Object.hasOwn(p.waterReferenceEvidence,'mappedBoundaryDistanceMetres'));
  }
});
test('missing or invalid NHD observation never propagates a common water reference',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  for(const [blocked,polygons] of [[open,[]],[open,[{...lake,level:NaN}]],[(x,z)=>z>50,[lake]]]){
    const points=append([],w,blocked,{...terrainStub(()=>7),polygons});
    assert(points.length>0);
    assert(points.every(p=>!p.waterReferenceEvidence&&!p.story.includes('water-level reference')));
  }
});
test('a negative model datum difference is reported as such, not a water depth',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const [a,b]=append([],w,open,{...terrainStub((x,z)=>z>50?7:5),polygons:[lake]});
  assert(b.waterEvidence);
  assert.equal(a.waterReferenceEvidence.roundedGroundMinusWaterMetres,-0.7);
  assert(a.story.includes('reference: -0.7 m'));
});

test('common datum differences use the same unrounded height as waterfront observations',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  for(const [height,expected] of [[7.02,1.4],[5.64,0],[5.61,-0.1]]){
    const [a,b]=append([],w,open,{...terrainStub(()=>height),polygons:[lake]});
    assert.equal(a.waterReferenceEvidence.roundedGroundMinusWaterMetres,expected);
    assert.equal(b.waterEvidence.modelGroundMinusWaterMetres,expected);
    assert(a.story.includes('reference: '+expected.toFixed(1)+' m'));
  }
});

test('peer comparisons subtract unrounded model heights and round reciprocal magnitudes consistently',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  for(const [first,second,expected] of [[7.04,7.06,0],[7.06,7.14,-0.1],[7,7.25,-0.3]]){
    const [a,b]=append([],w,open,terrainStub((x,z)=>z>50?second:first));
    assert.equal(a.comparisonEvidence.differenceMetres,expected);
    assert.equal(b.comparisonEvidence.differenceMetres,-expected||0);
    if(!expected)assert(a.story.includes('within the 0.1 m comparison precision of'));
  }
});

test('peer fieldwork compares validated local approach grades rather than a straight-line route grade',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const [a,b]=append([],w,open,terrainStub((x,z)=>z>50?7+x*.15:7+x*.04));
  assert.equal(a.comparisonEvidence.localMaxGradePercent,4);
  assert.equal(a.comparisonEvidence.peerMaxGradePercent,15);
  assert.equal(b.comparisonEvidence.localMaxGradePercent,15);
  assert.equal(b.comparisonEvidence.peerMaxGradePercent,4);
  assert(a.story.includes('4.0% here versus 15.0% at the peer'));
  assert(b.story.includes('15.0% here versus 4.0% at the peer'));
  assert(a.story.includes('not route-wide or surveyed accessibility grades'));
  assert.equal(a.comparisonEvidence.peerName,b.name);
});
test('equal or missing peer grades retain the existing evidence boundaries',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const points=append([],w,open,terrainStub(()=>7));
  for(const p of points){
    assert.equal(p.comparisonEvidence.localMaxGradePercent,0);
    assert.equal(p.comparisonEvidence.peerMaxGradePercent,0);
    assert(p.story.includes('0.0% here versus 0.0% at the peer'));
  }
  const [only]=append([],w,(x,z)=>z>50,terrainStub(()=>7));
  assert.equal(only.comparisonEvidence,undefined);
  assert(!only.story.includes('Compare the two validated 6 m entries'));
});

test('peer field notes distinguish uphill and downhill in each independently validated walking direction',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  // Restrict each checkpoint to a west-side entry, with opposite slopes.
  const block=x=>x>12;
  const h=(x,z)=>z>50?7-x*.15:7+x*.04;
  const [a,b]=append([],w,block,terrainStub(h));
  assert(a&&b);
  assert.deepEqual([a.comparisonEvidence.localUphillGradePercent,a.comparisonEvidence.localDownhillGradePercent,a.comparisonEvidence.peerUphillGradePercent,a.comparisonEvidence.peerDownhillGradePercent],[4,0,0,15]);
  assert.deepEqual([b.comparisonEvidence.localUphillGradePercent,b.comparisonEvidence.localDownhillGradePercent,b.comparisonEvidence.peerUphillGradePercent,b.comparisonEvidence.peerDownhillGradePercent],[0,15,4,0]);
  assert(a.story.includes('4.0% / 0.0% here versus 0.0% / 15.0% at '+b.name));
  const reversed={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reversed,block,terrainStub(h)).map(p=>p.comparisonEvidence),[a,b].map(p=>p.comparisonEvidence));
});

test('construction and other lifecycle-prefixed stale highway tags fail closed without inventing a detour',()=>{
  for(const prefix of ['construction','planned','razed','destroyed','was']){
    const stale={...trail,tags:{...trail.tags,[prefix+':highway']:'cycleway'}};
    assert.deepEqual(select({...world,roads:[stale]},open,()=>7),[]);
    const [fallback]=select({...world,roads:[stale,west]},open,()=>7);
    assert(fallback);assert.equal(fallback.osmId,west.id);
    assert.equal(fallback.name,select({...world,roads:[trail]},open,()=>7)[0].name);
  }
  // A lifecycle tag describing another feature is not evidence that this
  // mapped highway itself is unavailable.
  const unrelated={...trail,tags:{...trail.tags,'construction:amenity':'bench'}};
  assert.deepEqual(select({...world,roads:[unrelated]},open,()=>7),select({...world,roads:[trail]},open,()=>7));
});

test('Ai2 peer fieldwork compares actual Seattle OSM surface tags in dispatch order',()=>{
  // Surface values from UW data/world.json: 163631482, 66775791, 607520191.
  const w={...world,roads:[
    {...trail,tags:{...trail.tags,surface:'asphalt'},points:[[0,0],[20,0]]},
    {...water,tags:{...water.tags,surface:'gravel'},points:[[0,100],[20,100]]},
    {...sidewalk,points:[[100,0],[120,0]]}
  ]};
  const points=append([],w,open,terrainStub(()=>7));
  assert.equal(points.length,3);
  const [a,b,c]=points;
  assert.deepEqual(points.map(p=>[p.comparisonEvidence.localMappedSurface,p.comparisonEvidence.peerMappedSurface]),[['asphalt','concrete'],['gravel','asphalt'],['concrete','gravel']]);
  assert(a.story.includes('asphalt here versus concrete at '+c.name));
  assert(b.story.includes('gravel here versus asphalt at '+a.name));
  assert(c.story.includes('surface tags do not establish current conditions, traction, or accessibility'));
});
test('peer surface evidence distinguishes missing and malformed tags and does not claim an unmapped surface',()=>{
  const w={...world,roads:[
    {...trail,tags:{...trail.tags,surface:'paving_stones'},points:[[0,0],[20,0]]},
    {...water,tags:{...water.tags,surface:'<img>'},points:[[0,100],[20,100]]}
  ]};
  const [a,b]=append([],w,open,terrainStub(()=>7));
  assert.equal(a.comparisonEvidence.localMappedSurface,'paving stones');
  assert.equal(a.comparisonEvidence.peerMappedSurface,null);
  assert(a.story.includes('paving stones here versus not recorded at '+b.name));
  assert(b.story.includes('not recorded here versus paving stones at '+a.name));
  assert(!b.story.includes('<img>'));
  const [only]=append([],w,(x,z)=>z>50,terrainStub(()=>7));
  assert(!only.story.includes('compare OpenStreetMap way surfaces'));
  const noTags={...w,roads:w.roads.map(r=>({...r,tags:{...r.tags,surface:undefined}}))};
  assert(append([],noTags,open,terrainStub(()=>7)).every(p=>!p.story.includes('compare OpenStreetMap way surfaces')));
});

test('peer width notes use the mapped Waterway 15 width and do not invent missing trail or sidewalk widths',()=>{
  const w={...world,roads:[
    {...trail,points:[[0,0],[20,0]]},
    {...water,tags:{...water.tags,width:'2'},points:[[0,100],[20,100]]},
    {...sidewalk,points:[[100,0],[120,0]]}
  ]};
  const [a,b,c]=append([],w,open,terrainStub(()=>7));
  assert.deepEqual([a,b,c].map(p=>[p.comparisonEvidence.localMappedWidthMetres,p.comparisonEvidence.peerMappedWidthMetres]),[[null,null],[2,null],[null,2]]);
  assert(!a.story.includes('compare OpenStreetMap way widths'));
  assert(b.story.includes('2 m here versus not recorded at '+a.name));
  assert(c.story.includes('not recorded here versus 2 m at '+b.name));
  assert(c.story.includes('mapped widths do not establish usable clearance or accessibility'));
});
test('peer width notes accept explicit metric tags and reject ambiguous or nonpositive widths',()=>{
  for(const width of ['0','-2','2;3','2 ft','<img>','9'.repeat(400),undefined]){
    const w={...world,roads:[
      {...trail,tags:{...trail.tags,width:'2.5 m'},points:[[0,0],[20,0]]},
      {...water,tags:{...water.tags,width},points:[[0,100],[20,100]]}
    ]};
    const [a,b]=append([],w,open,terrainStub(()=>7));
    assert.deepEqual([a.comparisonEvidence.localMappedWidthMetres,a.comparisonEvidence.peerMappedWidthMetres],[2.5,null]);
    assert.equal(b.comparisonEvidence.localMappedWidthMetres,null);
    assert(b.story.includes('not recorded here versus 2.5 m at '+a.name));
    assert(!b.story.includes('<img>'));
  }
});

test('mapped shared-use trail gives a research cue without assuming other paths share it',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,bicycle:'designated',segregated:'no'}},water]};
  const [a,b]=append([],w,open,terrainStub(()=>7));
  assert.equal(a.mapEvidence.bicycle,'designated');
  assert.equal(a.mapEvidence.foot,'designated');
  assert.equal(a.mapEvidence.segregated,'no');
  assert(a.story.includes('designated walking and cycling without separate lanes'));
  assert(a.story.includes('do not establish current traffic or safe passing clearance'));
  assert(!b.story.includes('observe shared use'));
});
test('shared-use evidence distinguishes mapped separation from missing or ambiguous tags',()=>{
  for(const [bicycle,foot,segregated,expected] of [
    ['designated','designated','yes','observe the mapped separation'],
    ['designated','designated',undefined,null],
    ['designated','designated','unknown',null],
    ['yes','designated','no',null],
    ['designated','yes','no',null]
  ]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,bicycle,foot,segregated}}]};
    const [a]=append([],w,open,terrainStub(()=>7));
    assert(a);
    if(expected)assert(a.story.includes(expected));
    else assert(!a.story.includes('observe the mapped separation')&&!a.story.includes('observe shared use'));
  }
});

test('mapped numeric incline is interpreted in the independently validated walking direction',()=>{
  const road={...trail,tags:{...trail.tags,incline:'0.7%'},points:[[0,0],[20,0]]};
  const w={...world,roads:[road]};
  const [a]=append([],w,open,terrainStub(()=>7));
  assert.deepEqual(a.mappedInclineEvidence,{primaryWalkingPercent:0.7,alternativeWalkingPercent:-0.7});
  assert(a.story.includes('primary entry 0.7% uphill; alternative entry 0.7% downhill'));
  assert(a.story.includes('not a measurement of either 6 m approach'));
  assert.equal(a.observation.maxSampledGradePercent,0);
  // Reversing OSM nodes requires reversing a signed incline tag too.
  const reversed={...road,points:road.points.slice().reverse(),tags:{...road.tags,incline:'-0.7%'}};
  const [b]=append([],{...w,roads:[reversed]},open,terrainStub(()=>7));
  assert.deepEqual(b.mappedInclineEvidence,a.mappedInclineEvidence);
  assert.deepEqual(b.approach,a.approach);
  const [c]=append([],w,x=>x<8,terrainStub(()=>7));
  assert.deepEqual(c.mappedInclineEvidence,{primaryWalkingPercent:-0.7});
  assert(c.story.includes('primary entry 0.7% downhill'));
  assert(!c.story.includes('alternative entry 0.7%'));
});
test('mapped incline notes distinguish level, missing, ambiguous and nonfinite values',()=>{
  for(const incline of ['up','down','0.7','1;2%','9'.repeat(400)+'%',undefined]){
    const [a]=append([],{...world,roads:[{...trail,tags:{...trail.tags,incline}}]},open,terrainStub(()=>7));
    assert.equal(a.mappedInclineEvidence,undefined);
    assert(!a.story.includes('mapped way incline in walking order'));
    assert(!a.story.includes('way incline '+incline));
  }
  const [level]=append([],{...world,roads:[{...trail,tags:{...trail.tags,incline:'-0%'}}]},open,terrainStub(()=>7));
  assert.deepEqual(level.mappedInclineEvidence,{primaryWalkingPercent:0,alternativeWalkingPercent:0});
  assert(level.story.includes('0% (level tag)'));
});


test('a dry callback conflicting with mapped Lake Union water suppresses the shared waterfront datum',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const outer=[[-20,80],[40,80],[40,120],[-20,120],[-20,80]];
  const lake={name:'Lake Union',level:5.669,outer,holes:[]};
  for(const polygon of [lake,{...lake,outer:outer.slice().reverse()}]){
    const [a,b]=append([],w,open,{...terrainStub(()=>7),polygons:[polygon]});
    assert(a&&b);
    assert.equal(b.waterEvidence,undefined);
    assert.equal(a.waterReferenceEvidence,undefined);
    assert(b.story.includes('Mapped shoreline observation unavailable'));
    assert.equal(a.comparisonEvidence,undefined);
    assert.equal(b.comparisonEvidence,undefined);
    assert(b.story.includes('peer elevation and grade comparison withheld'));
  }
});
test('a mapped interior dry area remains an eligible shoreline reference',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,80],[40,80],[40,120],[-20,120],[-20,80]],holes:[[[0,92],[20,92],[20,108],[0,108],[0,92]]]};
  const [a,b]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(b.waterEvidence.boundaryKind,'hole');
  assert.equal(b.waterEvidence.mappedBoundaryDistanceMetres,8);
  assert.equal(a.waterReferenceEvidence.modelWaterLevelMetres,5.669);
});

test('mapped incline comparison includes signed mean model grade calculated before rounding',()=>{
  const road={...trail,tags:{...trail.tags,incline:'0.7%'},points:[[0,0],[20,0]]};
  const w={...world,roads:[road]};
  // Net rise 0.042 m rounds to 0.0 m for the older elevation note.
  // The signed mean should retain 0.7%, independently of that display.
  const height=x=>7+x*.007;
  const [a]=append([],w,open,terrainStub(height));
  assert.deepEqual(a.modelMeanGradeEvidence,{primaryWalkingPercent:0.7,alternativeWalkingPercent:-0.7});
  assert.equal(a.approach.netRiseMetres,0);
  assert(a.story.includes('Signed mean model grade over 6 m (net rise divided by path length): primary entry 0.7% uphill; alternative entry 0.7% downhill'));
  const reverse={...road,points:road.points.slice().reverse(),tags:{...road.tags,incline:'-0.7%'}};
  const [b]=append([],{...w,roads:[reverse]},open,terrainStub(height));
  assert.deepEqual(b.modelMeanGradeEvidence,a.modelMeanGradeEvidence);
});
test('mean grade is distinct from steepest sample and missing alternate entry',()=>{
  const road={...trail,tags:{...trail.tags,incline:'0.7%'},points:[[0,0],[20,0]]};
  const w={...world,roads:[road]};
  const [a]=append([],w,x=>x>12,terrainStub(x=>7+Math.max(0,3-Math.abs(x-7))*.1));
  assert.deepEqual(a.modelMeanGradeEvidence,{primaryWalkingPercent:0});
  assert.equal(a.observation.maxSampledGradePercent,10);
  assert(a.story.includes('primary entry 0.0% net grade (rounded)'));
  const [b]=append([],{...w,roads:[{...road,tags:{...road.tags,incline:'up'}}]},open,terrainStub(()=>7));
  assert.deepEqual(b.modelMeanGradeEvidence,{primaryWalkingPercent:0,alternativeWalkingPercent:0});
  assert(b.story.includes('Signed mean model grade'));
  assert.equal(b.mappedInclineEvidence,undefined);
});


test('grade cross-check subtracts unrounded model and mapped grades in the same walking direction',()=>{
  const road={...trail,tags:{...trail.tags,incline:'0.66%'},points:[[0,0],[20,0]]};
  const w={...world,roads:[road]};
  const height=x=>7+x*.0074;
  const [a]=append([],w,open,terrainStub(height));
  // Both values round to 0.7% but their difference rounds to +0.1 pp.
  assert.deepEqual(a.modelMinusMappedGradeEvidence,{primaryPercentagePoints:0.1,alternativePercentagePoints:-0.1});
  assert(a.story.includes('primary entry +0.1; alternative entry -0.1'));
  assert(a.story.includes('a difference does not establish which source is more accurate'));
  const reverse={...road,points:road.points.slice().reverse(),tags:{...road.tags,incline:'-0.66%'}};
  const [b]=append([],{...w,roads:[reverse]},open,terrainStub(height));
  assert.deepEqual(b.modelMinusMappedGradeEvidence,a.modelMinusMappedGradeEvidence);
});
test('grade cross-check preserves a single validated entry and does not invent missing numeric incline',()=>{
  const road={...trail,tags:{...trail.tags,incline:'0.7%'},points:[[0,0],[20,0]]};
  const w={...world,roads:[road]};
  const [a]=append([],w,x=>x>12,terrainStub(x=>7+x*.007));
  assert.deepEqual(a.modelMinusMappedGradeEvidence,{primaryPercentagePoints:0});
  assert(a.story.includes('percentage points): primary entry 0.0.'));
  for(const incline of [undefined,'up','1;2%']){
    const [b]=append([],{...w,roads:[{...road,tags:{...road.tags,incline}}]},open,terrainStub(()=>7));
    assert.equal(b.modelMinusMappedGradeEvidence,undefined);
    assert(!b.story.includes('signed model mean minus mapped way incline'));
  }
});


test('independent model means remain available when OSM incline is missing or ambiguous',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  for(const incline of [undefined,'up','1;2%']){
    const road={...w.roads[0],tags:{...trail.tags,incline}};
    const [a]=append([],{...w,roads:[road]},open,terrainStub(x=>7+x*.015));
    assert.deepEqual(a.modelMeanGradeEvidence,{primaryWalkingPercent:1.5,alternativeWalkingPercent:-1.5});
    assert.equal(a.mappedInclineEvidence,undefined);
    assert.equal(a.modelMinusMappedGradeEvidence,undefined);
    assert(a.story.includes('primary entry 1.5% uphill; alternative entry 1.5% downhill'));
    assert(!a.story.includes('mapped way incline in walking order'));
  }
});


test('peer field notes compare signed primary mean grades independently of mapped incline',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  // Force opposite entry directions without inventing any OSM incline tags.
  const blocked=(x,z)=>z<50?x>12:x<8;
  const [a,b]=append([],w,blocked,terrainStub(x=>7+x*.02));
  assert(a&&b);
  assert.equal(a.comparisonEvidence.localMeanGradePercent,2);
  assert.equal(a.comparisonEvidence.peerMeanGradePercent,-2);
  assert.equal(b.comparisonEvidence.localMeanGradePercent,-2);
  assert.equal(b.comparisonEvidence.peerMeanGradePercent,2);
  assert(a.story.includes('2.0% uphill here versus 2.0% downhill'));
  assert(b.story.includes('2.0% downhill here versus 2.0% uphill'));
  assert.equal(a.mappedInclineEvidence,undefined);
  assert.equal(b.mappedInclineEvidence,undefined);
});

test('peer mean grade distinguishes net level from steep local intervals',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const [a,b]=append([],w,(x,z)=>z<50&&x>12,terrainStub((x,z)=>z<50?7+Math.max(0,3-Math.abs(x-7))*.1:7));
  assert(a&&b);
  assert.equal(a.comparisonEvidence.localMeanGradePercent,0);
  assert.equal(a.comparisonEvidence.peerMeanGradePercent,0);
  assert.equal(a.comparisonEvidence.localMaxGradePercent,10);
  assert.equal(a.comparisonEvidence.peerMaxGradePercent,0);
  assert(a.story.includes('0.0% net grade (rounded) here versus 0.0% net grade (rounded)'));
  const [only]=append([],{...w,roads:[w.roads[0]]},open,terrainStub(()=>7));
  assert.equal(only.comparisonEvidence,undefined);
  assert(!only.story.includes('Compare signed mean model grades of the primary entries'));
});

test('shoreline and shared NAVD88 datum differences round negative half-tenths symmetrically',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  for(const [delta,expected] of [[-.25,-.3],[.25,.3],[-.125,-.1],[.125,.1]]){
    const [a,b]=append([],w,open,{...terrainStub(()=>lake.level+delta),polygons:[lake]});
    assert.equal(a.waterReferenceEvidence.roundedGroundMinusWaterMetres,expected);
    assert.equal(b.waterEvidence.modelGroundMinusWaterMetres,expected);
    assert(a.story.includes('reference: '+expected.toFixed(1)+' m'));
    assert(b.story.includes('Model ground minus water elevation: '+expected.toFixed(1)+' m.'));
  }
});
test('opposite dry model differences use equal magnitudes and do not imply depth',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const [a,b]=append([],w,open,{...terrainStub((x,z)=>lake.level+(z<50?.25:-.25)),polygons:[lake]});
  assert.equal(a.waterReferenceEvidence.roundedGroundMinusWaterMetres,.3);
  assert.equal(b.waterEvidence.modelGroundMinusWaterMetres,-.3);
  assert(a.story.includes('not a local shoreline distance, flood prediction or water depth'));
  assert(b.story.includes('This is not water depth.'));
});

test('opposite local approach rises use symmetric signed decimetres',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>(x-4)/24));
  assert.equal(p.approach.netRiseMetres,.3);
  assert.equal(p.alternativeApproach.netRiseMetres,-.3);
  assert(p.story.includes('net rise 0.3 m'));
});
test('opposite steepest model intervals round signed half-tenths consistently',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>x/16));
  assert.equal(p.approachSteepestSection.signedGradePercent,6.3);
  assert.equal(p.alternativeApproachSteepestSection.signedGradePercent,-6.3);
  assert(p.story.includes('6.3% uphill'));
  assert(p.story.includes('6.3% downhill'));
});


test('field notes compare cumulative climb and descent of two independent local entries',()=>{
  const [a]=append([],gradeWorld,open,terrainStub(x=>7+x*.1));
  assert.equal(a.approach.sampledAscentMetres,.6);
  assert.equal(a.approach.sampledDescentMetres,0);
  assert.equal(a.alternativeApproach.sampledAscentMetres,0);
  assert.equal(a.alternativeApproach.sampledDescentMetres,.6);
  assert(a.story.includes('0.6 / 0.0 m on the primary entry; 0.0 / 0.6 m on the alternative'));
  assert(a.story.includes('not accessibility or energy estimates'));
  const [single]=append([],gradeWorld,x=>x>12,terrainStub(x=>7+x*.1));
  assert(single&&!single.alternativeApproach);
  assert(!single.story.includes('compare cumulative model climb / descent on the two'));
});
test('peer cumulative model changes distinguish a level net rise from a climb and descent',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const [a,b]=append([],w,(x,z)=>z<50&&x>12,terrainStub((x,z)=>z<50?7+Math.max(0,3-Math.abs(x-7))*.1:7));
  assert(a&&b);
  assert.equal(a.approach.netRiseMetres,0);
  assert.equal(a.comparisonEvidence.localAscentMetres,.3);
  assert.equal(a.comparisonEvidence.localDescentMetres,.3);
  assert.equal(a.comparisonEvidence.peerAscentMetres,0);
  assert.equal(a.comparisonEvidence.peerDescentMetres,0);
  assert.equal(b.comparisonEvidence.peerAscentMetres,.3);
  assert.equal(b.comparisonEvidence.peerDescentMetres,.3);
  assert(a.story.includes('0.3 / 0.3 m here versus 0.0 / 0.0 m at'));
  assert(b.story.includes('0.0 / 0.0 m here versus 0.3 / 0.3 m at'));
  assert(a.story.includes('not the climb between checkpoints'));
  const [only]=append([],{...w,roads:[w.roads[0]]},open,terrainStub(()=>7));
  assert(!only.story.includes('compare cumulative model climb / descent of the primary entries'));
});


test('equally near distinct mapped edges withhold an arbitrary compass bearing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const north={name:'Lake Union',level:5.669,outer:[[0,-20],[20,-20],[20,-8],[0,-8],[0,-20]],holes:[]};
  const south={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const polygons of [[north,south],[south,north],[{...north,outer:north.outer.slice().reverse()},south]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
    assert.equal(p.waterEvidence.boundaryBearingDegrees,null);
    assert.equal(p.waterEvidence.boundaryBearingAmbiguous,true);
    assert(p.story.includes('no unique compass bearing'));
    assert(!p.story.includes('Model bearing to mapped boundary'));
  }
});
test('a shared nearest corner or strictly nearer edge retains a unique compass bearing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const corner={name:'Lake Union',level:5.669,outer:[[18,8],[30,8],[30,20],[18,20],[18,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[corner]});
  assert.equal(p.waterEvidence.boundaryBearingDegrees,135);
  assert.equal(p.waterEvidence.boundaryBearingAmbiguous,undefined);
  const near={...corner,outer:[[0,5],[20,5],[20,7],[0,7],[0,5]]};
  const far={...corner,outer:[[0,-20],[20,-20],[20,-8],[0,-8],[0,-20]]};
  for(const polygons of [[corner,far,near],[near,far,corner]]){
    const [q]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(q.waterEvidence.mappedBoundaryDistanceMetres,5);
    assert.equal(q.waterEvidence.boundaryBearingDegrees,180);
    assert.equal(q.waterEvidence.boundaryBearingAmbiguous,undefined);
  }
});


test('numerical shoreline ties are evaluated against the final minimum, independent of traversal order',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  // Synthetic numerical regression, not Seattle survey coordinates.
  // The south edge is outside the final tolerance. Two north samples are
  // within tolerance of each other and refer to the same numerical point.
  const north={name:'Lake Union',level:5.669,outer:[[0,-20],[0,-8.00000075],[10,-8.00000075],[10,-8],[20,-8],[20,-20],[0,-20]],holes:[]};
  const south={name:'Lake Union',level:5.669,outer:[[0,8.0000015],[20,8.0000015],[20,20],[0,20],[0,8.0000015]],holes:[]};
  for(const polygons of [[south,north],[north,south],[south,{...north,outer:north.outer.slice().reverse()}]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
    assert.equal(p.waterEvidence.boundaryBearingDegrees,0);
    assert.equal(p.waterEvidence.boundaryBearingAmbiguous,undefined);
  }
});

test('waterfront fieldwork compares independently validated local entry elevations with one water datum',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(x=>lake.level+(x-10)/16),polygons:[lake]});
  const ranges=[p.waterEvidence.primaryApproachGroundMinusWater,p.waterEvidence.alternativeApproachGroundMinusWater];
  assert.deepEqual(ranges.sort((a,b)=>a.minimumMetres-b.minimumMetres),[
    {minimumMetres:-.4,maximumMetres:0},{minimumMetres:0,maximumMetres:.4}]);
  assert(p.story.includes('sampled dry-ground elevation minus the same model water datum'));
  assert(p.story.includes('not flood extent, clearance, or water depth'));
});
test('waterfront datum range is omitted for invalid shoreline evidence or blocked alternative',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const [p]=append([],w,x=>x>12,{...terrainStub(()=>lake.level+.25),polygons:[lake]});
  assert.deepEqual(p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:.3,maximumMetres:.3});
  assert.equal(p.waterEvidence.alternativeApproachGroundMinusWater,undefined);
  const [q]=append([],w,open,{...terrainStub(()=>lake.level+.25),polygons:[]});
  assert.equal(q.waterEvidence,undefined);
  assert(!q.story.includes('sampled dry-ground elevation minus the same model water datum'));
});


test('inland fieldwork compares local entry profiles with the validated waterfront datum',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const [a,b]=append([],w,open,{...terrainStub((x,z)=>z<50?lake.level+(x-10)/16:7),polygons:[lake]});
  assert(b.waterEvidence);assert(a.waterReferenceEvidence);
  const r=a.waterReferenceEvidence;
  assert.deepEqual([r.primaryApproachGroundMinusWater,r.alternativeApproachGroundMinusWater].sort((a,b)=>a.minimumMetres-b.minimumMetres),[
    {minimumMetres:-.4,maximumMetres:0},{minimumMetres:0,maximumMetres:.4}]);
  assert(a.story.includes('Compare the sampled inland 6 m entry elevations'));
  assert(a.story.includes('do not imply local water, flood extent, or depth'));
  assert.equal(a.waterEvidence,undefined);
});
test('inland datum ranges withhold a blocked alternate or missing reference',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const h=()=>lake.level+.25;
  const [a]=append([],w,(x,z)=>z<50&&x>12,{...terrainStub(h),polygons:[lake]});
  assert.deepEqual(a.waterReferenceEvidence.primaryApproachGroundMinusWater,{minimumMetres:.3,maximumMetres:.3});
  assert.equal(a.waterReferenceEvidence.alternativeApproachGroundMinusWater,undefined);
  const [b]=append([],w,open,{...terrainStub(h),polygons:[]});
  assert.equal(b.waterReferenceEvidence,undefined);
  assert(!b.story.includes('Compare the sampled inland 6 m entry elevations'));
});

test('waterfront entries compare sampled boundary distance along the mapped walking path',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[12,8],[30,8],[30,20],[12,20],[12,8]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[{...lake,outer}]});
    assert.deepEqual(p.waterEvidence.primaryApproachBoundaryDistance,{minimumMetres:8.2,maximumMetres:11.3});
    assert.deepEqual(p.waterEvidence.alternativeApproachBoundaryDistance,{minimumMetres:8,maximumMetres:8.2});
    assert(p.story.includes('sampled straight-line distances to the mapped NHD boundary'));
    assert(p.story.includes('not a walking route or waterfront clearance survey'));
  }
});
test('waterfront boundary range rejects a mapped-water sample despite a dry callback',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[13,-2],[20,-2],[20,2],[13,2],[13,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,3);
  assert.deepEqual(p.waterEvidence.primaryApproachBoundaryDistance,{minimumMetres:3,maximumMetres:9});
  assert.equal(p.waterEvidence.alternativeApproachBoundaryDistance,undefined);
  assert(!p.story.includes('alternative entry 0.0 to'));
  const [q]=append([],w,open,{...terrainStub(()=>8),polygons:[]});
  assert.equal(q.waterEvidence,undefined);
  assert(!q.story.includes('sampled straight-line distances to the mapped NHD boundary'));
});

test('waterfront dry-ground offsets exclude an entry contradicted by mapped water',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[13,-2],[20,-2],[20,2],[13,2],[13,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert.equal(p.waterEvidence.alternativeApproachGroundMinusWater,undefined);
  assert(p.story.includes('sampled dry-ground elevation minus the same model water datum'));
});
test('a contradicted primary entry does not hide the independent dry alternative',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,-2],[7,-2],[7,2],[0,2],[0,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(p.waterEvidence.primaryApproachGroundMinusWater,undefined);
  assert.deepEqual(p.waterEvidence.alternativeApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  const note=p.story.split('Field task: sampled dry-ground elevation minus the same model water datum')[1];
  assert(note.includes('alternative entry 2.3 to 2.3 m'));
  assert(!note.includes('primary entry'));
});

test('a narrow NHD inlet between dry samples invalidates only the crossed entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  // Synthetic topology regression: the mapped strip lies between samples
  // at x=12 and x=12.5, so a dry height callback cannot detect the crossing.
  const lake={name:'Lake Union',level:5.669,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[{...lake,outer}]});
    assert(p.waterEvidence);
    assert.equal(p.waterEvidence.alternativeApproachBoundaryDistance,undefined);
    assert.equal(p.waterEvidence.alternativeApproachGroundMinusWater,undefined);
    assert(p.waterEvidence.primaryApproachBoundaryDistance);
    assert.deepEqual(p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  }
});
test('a mapped edge touching an interval between samples is not verified dry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[12.25,0],[13,2],[11,2],[12.25,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert(p.waterEvidence.primaryApproachBoundaryDistance);
  assert.equal(p.waterEvidence.alternativeApproachBoundaryDistance,undefined);
  assert.equal(p.waterEvidence.alternativeApproachGroundMinusWater,undefined);
});

test('inland datum omits the mapped-water crossing but retains the dry alternative',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const shore={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  // Synthetic narrow strip between two inland half-metre samples.
  const inlet={name:'Lake Union',level:shore.level,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  for(const outer of [inlet.outer,inlet.outer.slice().reverse()]){
    const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[shore,{...inlet,outer}]});
    assert(b.waterEvidence);
    assert.equal(a.waterReferenceEvidence.primaryApproachGroundMinusWater,undefined);
    assert.deepEqual(a.waterReferenceEvidence.alternativeApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
    const note=a.story.split('Compare the sampled inland 6 m entry elevations')[1];
    assert(note.includes('alternative 2.3 to 2.3 m'));
    assert(!note.includes('primary '));
  }
});
test('inland marker inside or touching mapped water cannot claim a dry datum comparison',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const shore={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  for(const left of [9,10]){
    const inlet={name:'Lake Union',level:shore.level,outer:[[left,-2],[12,-2],[12,2],[left,2],[left,-2]],holes:[]};
    const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[shore,inlet]});
    assert(b.waterEvidence);
    assert.equal(a.waterReferenceEvidence,undefined);
    assert(!a.story.includes('Rounded model ground minus that reference'));
  }
});


test('boundary marker keeps distance evidence but cannot supply dry ground or a shared datum',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,100],[20,100],[20,120],[0,120],[0,100]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[{...lake,outer}]});
    assert.equal(b.waterEvidence.mappedBoundaryDistanceMetres,0);
    assert.equal(b.waterEvidence.boundaryBearingDegrees,null);
    assert.equal(b.waterEvidence.modelGroundMinusWaterMetres,undefined);
    assert.equal(a.waterReferenceEvidence,undefined);
    assert(b.story.includes('a dry-ground datum comparison is unavailable'));
    assert(!b.story.includes('Model ground minus water elevation:'));
  }
});
test('a positive dry boundary distance rounded to zero retains the valid datum',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,100.02],[20,100.02],[20,120],[0,120],[0,100.02]] ,holes:[]};
  const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(b.waterEvidence.mappedBoundaryDistanceMetres,0);
  assert.equal(b.waterEvidence.modelGroundMinusWaterMetres,2.3);
  assert.equal(a.waterReferenceEvidence.roundedGroundMinusWaterMetres,2.3);
});


test('waterfront fieldwork reports signed boundary distance change in walking order',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[12,8],[30,8],[30,20],[12,20],[12,8]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[{...lake,outer}]});
    assert.equal(p.waterEvidence.primaryApproachBoundaryNetChangeMetres,-3.1);
    assert.equal(p.waterEvidence.alternativeApproachBoundaryNetChangeMetres,.2);
    assert(p.story.includes('primary 3.1 m closer to the mapped boundary'));
    assert(p.story.includes('alternative 0.2 m farther from the mapped boundary'));
  }
});
test('boundary change is withheld on a crossed entry and can be level on a dry entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[30,8],[30,20],[0,20],[0,8]],holes:[]};
  const inlet={name:'Lake Union',level:lake.level,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(p.waterEvidence.primaryApproachBoundaryNetChangeMetres,0);
  assert(p.story.includes('no net change at 0.1 m precision'));
  const [q]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,inlet]});
  assert.equal(q.waterEvidence.alternativeApproachBoundaryNetChangeMetres,undefined);
  assert(Number.isFinite(q.waterEvidence.primaryApproachBoundaryNetChangeMetres));
  const [r]=append([],w,open,{...terrainStub(()=>8),polygons:[]});
  assert.equal(r.waterEvidence,undefined);
  assert(!r.story.includes('Net change while walking from entry to checkpoint'));
});


test('closest waterfront sample can be inside the entry rather than at its checkpoint',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[6.9,8],[7.1,8],[7.1,20],[6.9,20],[6.9,8]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[{...lake,outer}]});
    assert.deepEqual(p.waterEvidence.primaryApproachClosestBoundarySample,{firstChainageMetres:3,lastChainageMetres:3,count:1});
    assert.deepEqual(p.waterEvidence.alternativeApproachClosestBoundarySample,{firstChainageMetres:6,lastChainageMetres:6,count:1});
    assert(p.story.includes('primary 3.00 m from entry'));
    assert(p.story.includes('unsampled points may be closer'));
  }
});
test('parallel shoreline reports tied samples without inventing a unique station; crossed paths omit stations',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[30,8],[30,20],[0,20],[0,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.waterEvidence.primaryApproachClosestBoundarySample,{firstChainageMetres:0,lastChainageMetres:6,count:13});
  assert(p.story.includes('13 equally close samples'));
  const inlet={name:'Lake Union',level:lake.level,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  const [q]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,inlet]});
  assert.equal(q.waterEvidence.alternativeApproachClosestBoundarySample,undefined);
  assert(q.waterEvidence.primaryApproachClosestBoundarySample);
});


test('peer comparison excludes a primary entry crossing a narrow mapped inlet without removing discoveries',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const inlet={name:'Lake Union',level:lake.level,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  for(const outer of [inlet.outer,inlet.outer.slice().reverse()]){
    const markers=[];
    const [a,b,c]=append(markers,w,open,{...terrainStub(()=>8),polygons:[lake,{...inlet,outer}]});
    assert.equal(markers.length,3);
    assert.equal(a.comparisonEvidence,undefined);
    assert(a.story.includes('peer elevation and grade comparison withheld'));
    assert.equal(b.comparisonEvidence.peerName,c.name);
    assert.equal(c.comparisonEvidence.peerName,b.name);
    assert.equal(b.comparisonEvidence.dispatchId,undefined);
    assert.equal(c.comparisonEvidence.dispatchId,undefined);
    assert(!b.story.includes('Optional dispatch:'));
    assert(b.waterEvidence);
    assert(a.waterReferenceEvidence.alternativeApproachGroundMinusWater);
  }
});
test('a valid primary entry remains comparable if only its alternative crosses mapped water',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const inlet={name:'Lake Union',level:lake.level,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,inlet]});
  assert.equal(a.comparisonEvidence.peerName,b.name);
  assert.equal(b.comparisonEvidence.peerName,a.name);
  assert.equal(a.waterReferenceEvidence.alternativeApproachGroundMinusWater,undefined);
  assert(!a.story.includes('peer elevation and grade comparison withheld'));
});

test('inland peer comparison cross-checks NHD even when Waterway 15 is absent',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const markers=[];
    const [a,b]=append(markers,w,open,{...terrainStub(()=>8),polygons:[{...lake,outer}]});
    assert.equal(markers.length,2);
    assert.equal(a.comparisonEvidence,undefined);
    assert.equal(b.comparisonEvidence,undefined);
    assert(a.story.includes('peer elevation and grade comparison withheld'));
    assert.equal(a.waterReferenceEvidence,undefined);
  }
});
test('NHD cross-check survives a reserved waterfront checkpoint without inventing a shared datum',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const reserved={name:'Ai2 Research Walk — Waterway 15',x:10,z:100};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  const markers=[reserved];
  const [a,b]=append(markers,w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(markers.length,3);
  assert.equal(markers[0],reserved);
  assert.equal(a.comparisonEvidence,undefined);
  assert.equal(b.comparisonEvidence,undefined);
  assert.equal(b.waterReferenceEvidence,undefined);
});


test('missing water level does not bypass independently mapped dry-route checks',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const outer=[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]];
  for(const level of [undefined,null,NaN,Infinity]){
    const markers=[];
    const [a,b]=append(markers,w,open,{...terrainStub(()=>8),polygons:[{name:'Lake Union',level,outer,holes:[]}]});
    assert.equal(markers.length,2);
    assert.equal(a.comparisonEvidence,undefined);
    assert.equal(b.comparisonEvidence,undefined);
    assert(a.story.includes('peer elevation and grade comparison withheld'));
    assert.equal(a.waterReferenceEvidence,undefined);
  }
});
test('disjoint lake parts with conflicting levels still exclude crossed entries without sharing a datum',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,108],[20,108],[20,120],[0,120],[0,108]],holes:[]};
  const inlet={name:'Lake Union',level:6,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  for(const polygons of [[lake,inlet],[inlet,lake]]){
    const [a,b,c]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert.equal(a.comparisonEvidence,undefined);
    assert.equal(b.comparisonEvidence.peerName,c.name);
    assert.equal(c.comparisonEvidence.peerName,b.name);
    assert.equal(b.waterEvidence.modelWaterLevelMetres,null);
    assert.equal(b.waterEvidence.mappedBoundaryDistanceMetres,8);
    assert.equal(b.waterEvidence.modelGroundMinusWaterMetres,undefined);
    assert([a,b,c].every(p=>!p.waterReferenceEvidence));
    assert(b.story.includes('model water level unavailable'));
  }
});

test('missing or nonfinite level preserves horizontal NHD observations but no vertical offsets',()=>{
  const w={...world,roads:[{...trail,points:[[0,100],[20,100]]},{...water,points:[[0,0],[20,0]]}]};
  const outer=[[0,8],[30,8],[30,20],[0,20],[0,8]];
  for(const level of [undefined,null,NaN,Infinity]){
    const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[{name:'Lake Union',level,outer,holes:[]}]});
    assert.equal(b.waterEvidence.mappedBoundaryDistanceMetres,8);
    assert.equal(b.waterEvidence.modelWaterLevelMetres,null);
    assert.equal(b.waterEvidence.boundaryBearingDegrees,180);
    assert.deepEqual(b.waterEvidence.primaryApproachBoundaryDistance,{minimumMetres:8,maximumMetres:8});
    assert.equal(b.waterEvidence.primaryApproachGroundMinusWater,undefined);
    assert.equal(b.waterEvidence.modelGroundMinusWaterMetres,undefined);
    assert.equal(a.waterReferenceEvidence,undefined);
    assert(b.story.includes('record horizontal evidence only'));
    assert(!b.story.includes('Model ground minus water elevation:'));
    assert(!b.story.includes('model water level null'));
  }
});
test('unknown water level at exact boundary retains zero distance without a dry datum',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[{name:'Lake Union',outer:[[0,0],[20,0],[20,20],[0,20],[0,0]],holes:[]}]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,0);
  assert.equal(p.waterEvidence.boundaryBearingDegrees,null);
  assert.equal(p.waterEvidence.primaryApproachBoundaryDistance,undefined);
  assert.equal(p.waterEvidence.modelGroundMinusWaterMetres,undefined);
  assert(p.story.includes('vertical datum comparison is unavailable'));
});

test('journal withholds contradictory primary local grades but retains the dry alternative',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,incline:'2%'},points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(x=>8+x*.02),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
  assert(p.story.includes('Primary entry conflicts with mapped NHD water'));
  assert(!p.story.includes('Local model approach:'));
  assert(!p.story.includes('Signed mean model grade over 6 m'));
  assert(!p.story.includes('compare the two validated local entries'));
  assert(p.story.includes('Alternative validated local entry:'));
});
test('journal keeps primary cues but withholds contradictory alternative comparisons',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,incline:'2%'},points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(x=>8+x*.02),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:false});
  assert(p.story.includes('Alternative entry conflicts with mapped NHD water'));
  assert(p.story.includes('Local model approach:'));
  assert(!p.story.includes('Alternative validated local entry:'));
  assert(!p.story.includes('alternative entry 2%'));
  assert(!p.story.includes('compare cumulative model climb / descent on the two'));
});


test('dry alternative retains its signed model and mapped incline when primary conflicts',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,incline:'2%'},points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  for(const points of [w.roads[0].points,w.roads[0].points.slice().reverse()]){
    const tags={...w.roads[0].tags,incline:points[0][0]===0?'2%':'-2%'};
    const [p]=append([],{...w,roads:[{...w.roads[0],points,tags}]},open,{...terrainStub(x=>8+x*.02),polygons:[lake]});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
    assert(p.story.includes('Alternative-only field task: signed mean model grade over 6 m: 2.0% downhill'));
    assert(p.story.includes('Alternative mapped way incline in walking order: 2% downhill'));
    assert(p.story.includes('Alternative model mean minus mapped incline: 0.0 percentage points'));
    assert(!p.story.includes('primary entry 2%'));
  }
});
test('dry alternative reports model grade without inventing a missing way incline',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert(p.story.includes('Alternative-only field task: signed mean model grade over 6 m: 0.0% net grade (rounded)'));
  assert(!p.story.includes('Alternative mapped way incline in walking order:'));
  assert(!p.story.includes('Alternative model mean minus mapped incline:'));
});


test('dry alternative retains complete elevation log when primary crosses mapped water',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  for(const points of [w.roads[0].points,w.roads[0].points.slice().reverse()]){
    const [p]=append([],{...w,roads:[{...w.roads[0],points}]},open,{...terrainStub(x=>8+x*.02),polygons:[lake]});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
    assert(p.story.includes('Alternative-only elevation log (NAVD88): entry 8.3 m; sampled range 8.2–8.3 m; signed net rise -0.1 m.'));
    assert(p.story.includes('Alternative-only sampled cumulative ascent 0.0 m; descent 0.1 m.'));
    assert(!p.story.includes('Local model approach:'));
  }
});
test('alternative-only elevation log distinguishes rounded flat values and withholds wet entries',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  const other={...lake,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]]};
  const [dry]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert(dry.story.includes('signed net rise 0.0 m (rounded)'));
  const [wet]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,other]});
  assert.deepEqual(wet.localNhdEvidence,{primaryDry:false,alternativeDry:false});
  assert(!wet.story.includes('Alternative-only elevation log'));
  assert(!wet.story.includes('Alternative-only sampled cumulative ascent'));
});

test('inland journal distinguishes missing NHD geometry from an independent dry check',()=>{
  const [missing]=append([],gradeWorld,open,terrainStub(()=>8));
  const lake={name:'Lake Union',level:5.669,outer:[[40,-2],[41,-2],[41,2],[40,2],[40,-2]],holes:[]};
  const [valid]=append([],gradeWorld,open,{...terrainStub(()=>8),polygons:[lake]});
  const [invalid]=append([],gradeWorld,open,{...terrainStub(()=>8),polygons:[{...lake,outer:lake.outer.slice(0,-1)}]});
  for(const p of [missing,invalid]){
    assert.equal(p.localNhdEvidence,undefined);
    assert(p.story.includes('Independent Lake Union NHD geometry check unavailable'));
    assert(p.story.includes('model-only observations'));
    assert(p.story.includes('Local model approach:'));
  }
  assert.deepEqual(valid.localNhdEvidence,{primaryDry:true,alternativeDry:true});
  assert(!valid.story.includes('Independent Lake Union NHD geometry check unavailable'));
});
test('primary net rise rounded to zero is not a claim of exactly flat terrain',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>8+x*.005));
  assert.equal(p.approach.netRiseMetres,0);
  assert(p.story.includes('no net elevation change at 0.1 m precision toward the checkpoint.'));
  assert(!p.story.includes('no net elevation change toward the checkpoint.'));
});

test('research journal leads with the existing dispatch and next marker before measurements',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]},{...sidewalk,points:[[100,0],[120,0]]}]};
  const job=DISTRICT_JOBS.find(j=>j.id==='ai2-field-notes');
  const points=append([],w,open,terrainStub(()=>8));
  assert.equal(points.length,3);
  for(const p of points){
    assert(p.story.startsWith('Field objective: record local model observations and compare them at '+p.comparisonEvidence.peerName));
    assert(p.story.indexOf('Optional dispatch: '+job.title)<p.story.indexOf('Model field notes (NAVD88)'));
    assert(p.story.indexOf('Peer checkpoint:')<p.story.indexOf('Model field notes (NAVD88)'));
    assert.equal(p.story.split('Optional dispatch:').length,2);
    assert.equal(p.story.split('Peer checkpoint:').length,2);
    assert(p.story.indexOf('Independent Lake Union NHD geometry check unavailable')<p.story.indexOf('Peer checkpoint:'));
  }
});
test('incomplete or contradictory entries get a clear standalone objective before detailed observations',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  const other={...lake,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]]};
  const [local]=append([],w,open,terrainStub(()=>8));
  assert(local.story.startsWith('Field objective: record local model observations only; no independent peer checkpoint is available.'));
  const [alternative]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert(alternative.story.startsWith('Field objective: record the independently dry alternative entry only'));
  assert(!alternative.story.includes('Optional dispatch:'));
  const [conflict]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,other]});
  assert(conflict.story.startsWith('Field objective: record the NHD/model disagreement; no independently dry local entry is available.'));
  assert(!conflict.story.includes('Peer checkpoint:'));
  assert(!conflict.story.includes('Alternative validated local entry:'));
});

test('journal elevation extrema round raw NAVD88 samples once, not the millimetre profile',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,terrainStub(()=>8.0496));
  assert.equal(p.approachProfile[0].modelElevationMetres,8.05);
  assert.equal(p.observation.groundElevationMetres,8);
  assert(p.story.includes('Sampled model elevation range: 8.0–8.0 m NAVD88'));
  assert.deepEqual(p.approachElevationRange,{minimumMetres:8,maximumMetres:8});
});
test('dry alternative journal rounds raw extrema consistently with its entry elevation',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.2,-2],[7.3,-2],[7.3,2],[7.2,2],[7.2,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>-0.0496),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
  assert(p.story.includes('Alternative-only elevation log (NAVD88): entry 0.0 m; sampled range 0.0–0.0 m'));
  assert.deepEqual(p.alternativeApproachElevationRange,{minimumMetres:0,maximumMetres:0});
});

test('cropped nearest-boundary range does not erase an independently dry entry datum',()=>{
  const w={...world,bounds:cropBounds(-1,-25,40,25),roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-1,8],[40,8],[40,20],[-1,20],[-1,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
  assert.equal(p.waterEvidence.primaryApproachBoundaryDistance,undefined);
  assert.deepEqual(p.waterEvidence.alternativeApproachBoundaryDistance,{minimumMetres:8,maximumMetres:8});
  assert.deepEqual(p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert.deepEqual(p.waterEvidence.alternativeApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert(p.story.includes('Nearest mapped boundary distance range unavailable for primary entry.'));
});
test('both clipped distance ranges may be absent while the dry NAVD88 profiles remain valid',()=>{
  const w={...world,bounds:cropBounds(-1,-25,21,25),roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-1,8],[21,8],[21,20],[-1,20],[-1,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(p.waterEvidence.primaryApproachBoundaryDistance,undefined);
  assert.equal(p.waterEvidence.alternativeApproachBoundaryDistance,undefined);
  assert.deepEqual(p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert.deepEqual(p.waterEvidence.alternativeApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert(p.story.includes('Nearest mapped boundary distance range unavailable for primary entry and alternative entry.'));
  assert(!p.story.includes('sampled straight-line distances to the mapped NHD boundary along the 6 m local entries'));
});


test('missing water datum does not hide a clipped horizontal approach range',()=>{
  const w={...world,bounds:cropBounds(-1,-25,40,25),roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',outer:[[-1,8],[40,8],[40,20],[-1,20],[-1,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
  assert.equal(p.waterEvidence.modelWaterLevelMetres,null);
  assert.equal(p.waterEvidence.primaryApproachBoundaryDistance,undefined);
  assert.deepEqual(p.waterEvidence.alternativeApproachBoundaryDistance,{minimumMetres:8,maximumMetres:8});
  assert.equal(p.waterEvidence.primaryApproachGroundMinusWater,undefined);
  assert(p.story.includes('Nearest mapped boundary distance range unavailable for primary entry.'));
  assert(p.story.includes('without estimating its boundary-distance range or water datum'));
  assert(!p.story.includes('Retain the independently dry model datum offsets'));
});
test('both clipped horizontal ranges are explained when the vertical datum is missing',()=>{
  const w={...world,bounds:cropBounds(-1,-25,21,25),roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',outer:[[-1,8],[21,8],[21,20],[-1,20],[-1,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
  assert.equal(p.waterEvidence.primaryApproachBoundaryDistance,undefined);
  assert.equal(p.waterEvidence.alternativeApproachBoundaryDistance,undefined);
  assert(p.story.includes('Nearest mapped boundary distance range unavailable for primary entry and alternative entry.'));
  assert(!p.story.includes('sampled straight-line distances to the mapped NHD boundary along the 6 m local entries'));
  assert(!p.story.includes('Retain the independently dry model datum offsets'));
});

test('cropped checkpoint keeps local NAVD88 datum without inventing nearest shoreline',()=>{
  const w={...world,bounds:cropBounds(-20,-3,30,20),roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,cropTerrain);
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterDatumEvidence.modelWaterLevelMetres,5.669);
  assert.equal(p.waterDatumEvidence.modelGroundMinusWaterMetres,1.3);
  assert.deepEqual(p.waterDatumEvidence.primaryApproachGroundMinusWater,{minimumMetres:1.3,maximumMetres:1.3});
  assert.deepEqual(p.waterDatumEvidence.alternativeApproachGroundMinusWater,{minimumMetres:1.3,maximumMetres:1.3});
  assert(p.story.includes('Independent vertical datum only: Lake Union model water level 5.669 m NAVD88'));
  assert(!p.story.includes('Model bearing to mapped boundary'));
  assert(!Object.hasOwn(p.waterDatumEvidence,'mappedBoundaryDistanceMetres'));
});
test('cropped checkpoint without a valid water datum or dry marker has no vertical fallback',()=>{
  const w={...world,bounds:cropBounds(-20,-3,30,20),roads:[{...water,points:[[0,0],[20,0]]}]};
  for(const lake of [{...cropLake,level:null},{...cropLake,outer:[[-20,-1],[30,-1],[30,20],[-20,20],[-20,-1]]}]){
    const [p]=append([],w,open,{...cropTerrain,polygons:[lake]});
    assert(p);
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.waterDatumEvidence,undefined);
    assert(!p.story.includes('Independent vertical datum only:'));
  }
});
test('cropped checkpoint datum only retains the independently dry alternative profile',()=>{
  const w={...world,bounds:cropBounds(-20,-2.5,30,20),roads:[{...water,points:[[0,0],[20,0]]}]};
  const obstruction={name:'Lake Union',level:5.669,outer:[[7.2,-.5],[7.3,-.5],[7.3,.5],[7.2,.5],[7.2,-.5]],holes:[]};
  const [p]=append([],w,open,{...cropTerrain,polygons:[cropLake,obstruction]});
  assert.equal(p.localNhdEvidence.primaryDry,false);
  assert.equal(p.localNhdEvidence.alternativeDry,true);
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterDatumEvidence.primaryApproachGroundMinusWater,undefined);
  assert.deepEqual(p.waterDatumEvidence.alternativeApproachGroundMinusWater,{minimumMetres:1.3,maximumMetres:1.3});
});

test('cropped shoreline explicitly reports coverage even when water level is missing',()=>{
  const w={...world,bounds:cropBounds(-20,-3,30,20),roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,{...cropTerrain,polygons:[{...cropLake,level:null}]});
  assert.equal(p.shorelineCoverageLimited,true);
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterDatumEvidence,undefined);
  assert(p.story.includes('The loaded map extent cannot establish the nearest NHD shoreline.'));
  assert(p.story.includes('Water level is unavailable'));
  assert(!p.story.includes('Model bearing to mapped boundary'));
});
test('coverage warning does not claim missing water level when a local datum is available',()=>{
  const w={...world,bounds:cropBounds(-20,-3,30,20),roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,cropTerrain);
  assert.equal(p.shorelineCoverageLimited,true);
  assert(p.story.includes('The loaded map extent cannot establish the nearest NHD shoreline.'));
  assert(p.story.includes('Independent vertical datum only:'));
  assert(!p.story.includes('Water level is unavailable'));
});
test('missing geometry is not misreported as a clipped shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,terrainStub(()=>7));
  assert.equal(p.shorelineCoverageLimited,undefined);
  assert(!p.story.includes('The loaded map extent cannot establish the nearest NHD shoreline.'));
});

test('peer comparison explicitly distinguishes missing NHD cross-check from independently dry entries',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[40,-2],[41,-2],[41,2],[40,2],[40,-2]],holes:[]};
  const model=append([],w,open,terrainStub(()=>8));
  const dry=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(model.length,2);assert.equal(dry.length,2);
  for(const p of model){
    assert.equal(p.comparisonEvidence.localPrimaryNhdDryVerified,false);
    assert.equal(p.comparisonEvidence.peerPrimaryNhdDryVerified,false);
    assert(p.story.includes('independent NHD dry check unavailable for at least one'));
    assert(!p.story.includes('independently NHD-checked dry 6 m entries'));
  }
  for(const p of dry){
    assert.equal(p.comparisonEvidence.localPrimaryNhdDryVerified,true);
    assert.equal(p.comparisonEvidence.peerPrimaryNhdDryVerified,true);
    assert(p.story.includes('independently NHD-checked dry 6 m entries'));
    assert(!p.story.includes('independent NHD dry check unavailable for at least one'));
  }
});

test('two dry entries retain their distinct elevation ranges and walking net rises in the journal',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[40,-2],[41,-2],[41,2],[40,2],[40,-2]],holes:[]};
  const terrain={...terrainStub(x=>8+x*.1),polygons:[lake]};
  for(const roads of [w.roads,[{...w.roads[0],points:w.roads[0].points.slice().reverse()}]]){
    const [p]=append([],{...w,roads},open,terrain);
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
    const a=p.alternativeApproach, range=p.alternativeApproachElevationRange;
    assert.notEqual(a.entryElevationMetres,p.approach.entryElevationMetres);
    const rise=a.netRiseMetres;
    assert.notEqual(rise,0);
    assert(p.story.includes('Alternative model elevation log (NAVD88): entry '+a.entryElevationMetres.toFixed(1)+' m; sampled range '+range.minimumMetres.toFixed(1)+'–'+range.maximumMetres.toFixed(1)+' m; signed net rise '+(rise>0?'+':'')+rise.toFixed(1)+' m.'));
  }
});
test('alternative journal elevation log is withheld for a contradictory mapped water entry',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[12.7,-2],[12.8,-2],[12.8,2],[12.7,2],[12.7,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:false});
  assert(!p.story.includes('Alternative model elevation log'));
  assert(p.story.includes('Sampled model elevation range: 8.0–8.0 m NAVD88'));
});
test('model-only alternative entry labels a rounded zero net rise without claiming flatness',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,terrainStub(x=>8+x*.001));
  assert(p.story.includes('Independent Lake Union NHD geometry check unavailable'));
  assert(p.story.includes('Alternative model elevation log (NAVD88):'));
  assert(p.story.includes('signed net rise 0.0 m (rounded). Interpolated, not surveyed.'));
});

test('cropped waterfront marker supplies only a shared vertical reference to dry inland entries',()=>{
  const w={...world,bounds:cropBounds(-20,-100,21,30),roads:[{...trail,points:[[0,-70],[20,-70]]},{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,15],[21,15],[21,25],[-20,25],[-20,15]],holes:[]};
  const [a,b]=append([],w,open,{...terrainStub((x,z)=>z< -50?8:7),polygons:[lake]});
  assert.equal(b.waterEvidence,undefined);
  assert.equal(b.waterDatumEvidence.modelWaterLevelMetres,5.669);
  assert.equal(a.waterReferenceEvidence.referenceKind,'vertical-only');
  assert.equal(a.waterReferenceEvidence.roundedGroundMinusWaterMetres,2.3);
  assert.deepEqual(a.waterReferenceEvidence.primaryApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert(!Object.hasOwn(a.waterReferenceEvidence,'mappedBoundaryDistanceMetres'));
  assert(a.story.includes('Waterfront nearest shoreline unavailable'));
});
test('cropped reference with unavailable water level never propagates a shared vertical datum',()=>{
  const w={...world,bounds:cropBounds(-20,-100,21,30),roads:[{...trail,points:[[0,-70],[20,-70]]},{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:null,outer:[[-20,15],[21,15],[21,25],[-20,25],[-20,15]],holes:[]};
  const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(b.shorelineCoverageLimited,true);
  assert.equal(b.waterDatumEvidence,undefined);
  assert.equal(a.waterReferenceEvidence,undefined);
});

test('incomplete NHD polygon collections cannot certify local dry entries or shared water datum',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[40,-2],[41,-2],[41,2],[40,2],[40,-2]],holes:[]};
  const sparse=[lake,lake];delete sparse[1];
  for(const polygons of [sparse,[lake,null],[lake,undefined],[lake,42]]){
    const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert(a&&b);
    for(const p of [a,b]){
      assert.equal(p.localNhdEvidence,undefined);
      assert.equal(p.waterEvidence,undefined);
      assert.equal(p.waterDatumEvidence,undefined);
      assert.equal(p.waterReferenceEvidence,undefined);
      assert.equal(p.comparisonEvidence.localPrimaryNhdDryVerified,false);
      assert(p.story.includes('Independent Lake Union NHD geometry check unavailable'));
    }
  }
});
test('a complete collection with another named lake preserves Lake Union field evidence',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[40,-2],[41,-2],[41,2],[40,2],[40,-2]],holes:[]};
  const other={name:'Lake Washington',level:5.105,outer:[[45,-2],[46,-2],[46,2],[45,2],[45,-2]],holes:[]};
  const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[other,lake]});
  assert.equal(a.localNhdEvidence.primaryDry,true);
  assert.equal(b.localNhdEvidence.primaryDry,true);
  assert.equal(b.waterEvidence.modelWaterLevelMetres,5.669);
  assert.equal(a.waterReferenceEvidence.modelWaterLevelMetres,5.669);
});

test('missing or noncanonical NHD waterbody names cannot silently hide a Lake Union part',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,100],[20,100]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[40,-2],[41,-2],[41,2],[40,2],[40,-2]],holes:[]};
  const ambiguous={...lake,outer:[[12.7,-2],[12.8,-2],[12.8,2],[12.7,2],[12.7,-2]]};
  for(const name of [undefined,null,'','   ',' Lake Union ','Lake Union ',42]){
    const [a,b]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,{...ambiguous,name}]});
    assert(a&&b);
    for(const p of [a,b]){
      assert.equal(p.localNhdEvidence,undefined);
      assert.equal(p.waterEvidence,undefined);
      assert.equal(p.waterDatumEvidence,undefined);
      assert.equal(p.waterReferenceEvidence,undefined);
      assert.equal(p.comparisonEvidence.localPrimaryNhdDryVerified,false);
      assert(p.story.includes('Independent Lake Union NHD geometry check unavailable'));
    }
  }
});
