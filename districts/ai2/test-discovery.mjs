import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ai2DiscoveryTargets as select,appendAi2DiscoveryTargets as append} from './discovery.mjs';
// Flat terrain is an explicit unit-test stub, not a runtime default.
const ai2DiscoveryTargets=(w,b)=>select(w,b,()=>0);
const terrainStub=(height=()=>0,wet=()=>false)=>({grid:{nx:2,nz:2,dx:4,dz:4},height,wet,waterAt:(x,z)=>wet(x,z)?{level:5}:undefined});
const appendAi2DiscoveryTargets=(l,w,b)=>append(l,w,b,terrainStub());
// Exact excerpts from UW main data/world.json; not surveyed heights or synthetic roads.
const trail={id:163631482,tags:{name:'Burke-Gilman Trail',highway:'cycleway',foot:'designated'},points:[[-1311.61,21.75],[-1308.77,21.57],[-1244.81,3.09],[-1241.81,2.23],[-1235.37,.35],[-1204.39,-8.64],[-1146.94,-24.98],[-1106.98,-37.05]]};
const water={id:66775791,tags:{name:'Waterway 15 Path',highway:'footway',foot:'yes'},points:[[-1241.43,162.5],[-1240.38,160.63],[-1240.66,157.8],[-1242.87,155.3],[-1245.88,152.82],[-1246.71,150.13],[-1246.95,146.79],[-1245.53,144.27],[-1244.35,142.18],[-1242.38,140.38],[-1241.9,137.81]]};
const world={origin:[-122.308,47.655],bounds:[47.64,-122.34,47.67,-122.29],roads:[trail,water]};
const open=()=>false;
// Existing evidence assertions also cover desk-only model candidates.
// Assert the navigation contract independently whenever a candidate exists.
const modelEntry=p=>{
  if(p.localEntryCandidate){
    assert.equal(p.osmId,66775791);
    assert.notEqual(p.waterCheckStatus,'mapped-records');
    assert.equal(p.localEntryGuidance,null);
    return p.localEntryCandidate;
  }
  return p.localEntryGuidance;
};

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
    {url:'https://www.openstreetmap.org/way/163631482',surface:'asphalt',incline:'0.7%'},
    {url:'https://www.openstreetmap.org/way/66775791',surface:'gravel',width:'2'},
    {url:'https://www.openstreetmap.org/way/607520191',surface:'concrete'}
  ]);
  assert(targets.every(p=>p.observation.maxSampledGradePercent===0));
});
test('alternate trail exposes its own OSM evidence, never the primary way URL',()=>{
  const [p]=select({...world,roads:[west]},open,()=>0);
  assert.deepEqual(p.mapEvidence,{url:'https://www.openstreetmap.org/way/163631468',surface:'asphalt'});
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
  assert.deepEqual(p.waterEvidence,{waterBody:'Lake Union',verticalDatum:'NAVD88',
    modelWaterLevelMetres:5.669,mappedBoundaryDistanceMetres:8,
    nearestMappedBoundaryXZ:[10,8],boundaryKind:'outer',mappedBoundarySegmentXZ:[[0,8],[20,8]],mappedBoundaryAxisDegrees:90,boundaryBearingDegrees:180,modelGroundMinusWaterMetres:1.3,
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
  for(const polygons of [undefined,[],[{...lake,level:NaN}],[{...lake,holes:null}],[{...lake,outer:[[0,8],[20,8]]}],[lake,{...lake,level:6}]]){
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
  assert(!p.story.includes('Lake Union'));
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
  assert(flat.story.includes('no net elevation change toward the checkpoint.'));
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


test('repeated mapped segment keeps the same validated walking entries after OSM reversal',()=>{
  // Synthetic loop fixture: the same edge has different neighbouring legs.
  const road={...water,points:[[-4,0],[0,0],[8,0],[8,4],[0,4],[0,0],[8,0],[12,0]]};
  const w={...world,roads:[road]},before=structuredClone(w);
  const [p]=select(w,open,()=>7);
  const [q]=select({...w,roads:[{...road,points:road.points.slice().reverse()}]},open,()=>7);
  assert.deepEqual([p.x,p.z],[4,0]);
  assert.deepEqual(p.approach.points,[[-2,0],[0,0],[4,0]]);
  assert.deepEqual(p.alternativeApproach.points,[[8,2],[8,0],[4,0]]);
  assert.deepEqual(q,p);
  assert.deepEqual(w,before);
});
test('repeated mapped segment still evaluates the other occurrence when clearance fails',()=>{
  const road={...water,points:[[-4,0],[0,0],[8,0],[8,4],[0,4],[0,0],[8,0],[12,0]]};
  const w={...world,roads:[road]};
  const blocked=(x,z)=>x<-1 || (x>7&&z>1);
  const [p]=select(w,blocked,()=>7);
  const [q]=select({...w,roads:[{...road,points:road.points.slice().reverse()}]},blocked,()=>7);
  assert.deepEqual([p.x,p.z],[4,0]);
  assert.deepEqual(p.approach.points,[[0,2],[0,0],[4,0]]);
  assert.deepEqual(q,p);
});

test('sparse shoreline outer and hole rings omit evidence without losing research checkpoints',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]];
  const hole=[[0,-5],[20,-5],[20,5],[0,5],[0,-5]];
  const missingOuter=outer.slice();delete missingOuter[1];
  const missingHole=hole.slice();delete missingHole[1];
  const missingFirst=outer.slice();delete missingFirst[0];
  for(const lake of [
    {outer:missingOuter,holes:[]},{outer:missingFirst,holes:[]},{outer,holes:[missingHole]}
  ]){
    const landmarks=[];
    const [p]=append(landmarks,w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,...lake}]});
    assert(p);assert.equal(landmarks.length,1);assert.equal(p.osmId,66775791);
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('sparse water polygon arrays cannot present incomplete shoreline evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const polygons=[lake,lake];delete polygons[1];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
  assert(p);assert.equal(p.waterEvidence,undefined);
  const [valid]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(valid.waterEvidence.mappedBoundaryDistanceMetres,8);
});

test('explicit missing or invalid NHD records withhold shoreline evidence without losing a checkpoint',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const invalid of [null,false,0,'',[],undefined]){
    const landmarks=[];
    const [p]=append(landmarks,w,open,{...terrainStub(()=>7),polygons:[lake,invalid]});
    assert(p);assert.equal(landmarks.length,1);
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('valid unnamed NHD water does not suppress the Lake Union observation',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const other={level:7,outer:[[40,40],[50,40],[50,50],[40,50],[40,40]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[other,lake]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
});


test('rolling alternative reports its own cumulative effort and elevation range in the journal',()=>{
  const h=x=>x<=10?6:6+.1*Math.max(0,3-Math.abs(x-13));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert.equal(p.approach.netRiseMetres,0);
  assert.equal(p.alternativeApproach.netRiseMetres,0);
  assert(p.story.includes('Sampled cumulative ascent 0.0 m; descent 0.0 m.'));
  assert(p.story.includes('Alternative sampled cumulative ascent 0.3 m; descent 0.3 m.'));
  assert(p.story.includes('Alternative sampled model elevation range: 6.0–6.3 m NAVD88; interpolated, not surveyed.'));
  const reversed={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reversed,open,terrainStub(h)),[p]);
});
test('blocked alternative never contributes cumulative or elevation range journal notes',()=>{
  const [p]=append([],gradeWorld,x=>x>11.5,terrainStub(()=>7));
  assert(p);assert.equal(p.alternativeApproach,undefined);
  assert(!p.story.includes('Alternative sampled cumulative ascent'));
  assert(!p.story.includes('Alternative sampled model elevation range'));
});

test('partial object-shaped NHD records cannot masquerade as complete shoreline evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const outer=[[40,40],[50,40],[50,50],[40,50],[40,40]];
  const unnamed={level:7,outer,holes:[]};
  const sparse=outer.slice();delete sparse[2];
  const holes=new Array(1);
  for(const invalid of [{},{name:'Lake Washington'}, {...unnamed,level:NaN},
    {...unnamed,outer:sparse},{...unnamed,holes},{...unnamed,holes:[[[40,40],[41,40],[42,40],[40,40]]]}]){
    const landmarks=[];
    const [p]=append(landmarks,w,open,{...terrainStub(()=>7),polygons:[lake,invalid]});
    assert(p);assert.equal(landmarks.length,1);
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('complete unrelated water records including a valid interior ring preserve Lake Union evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const other={level:7,outer:[[40,40],[50,40],[50,50],[40,50],[40,40]],holes:[[[42,42],[44,42],[44,44],[42,44],[42,42]]]};
  const a=append([],w,open,{...terrainStub(()=>7),polygons:[lake]})[0];
  const b=append([],w,open,{...terrainStub(()=>7),polygons:[other,lake]})[0];
  assert.deepEqual(b,a);
});


test('a named water seam is not presented as the nearest dry shoreline',()=>{
  // Synthetic topology fixture; not Seattle survey coordinates.
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const outer of [
    [[5,6],[15,6],[15,10],[5,10],[5,6]],
    [[5,5],[15,5],[15,8],[5,8],[5,5]]
  ]){
    const other={name:'Other mapped water',level:5.669,outer,holes:[]};
    const landmarks=[];
    const [p]=append(landmarks,w,open,{...terrainStub(()=>7),polygons:[lake,other]});
    assert(p);assert.equal(landmarks.length,1);
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('nearest lake edge in a dry hole of another water part remains usable',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const other={level:5.669,outer:[[5,5],[15,5],[15,12],[5,12],[5,5]],
    holes:[[[7,7],[13,7],[13,10],[7,10],[7,7]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
});

test('journal locates independently sampled interior relief in walking order',()=>{
  const h=x=>x<=10?6+.08*Math.max(0,3-Math.abs(x-7)):6-.12*Math.max(0,3-Math.abs(x-13));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert(p.story.includes('Primary sampled crest: 6.2 m NAVD88 at 3.0 m from its entry.'));
  assert(p.story.includes('Alternative sampled depression: 5.6 m NAVD88 at 3.0 m from its entry.'));
  assert(p.story.includes('does not establish drainage, accessibility or flooding'));
  const reverse={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reverse,open,terrainStub(h)),[p]);
});
test('flat, monotonic, sub-display-threshold and blocked relief is not fabricated',()=>{
  for(const h of [()=>6,x=>6+x*.1,x=>6+.01*Math.max(0,3-Math.abs(x-7))]){
    const [p]=append([],gradeWorld,open,terrainStub(h));
    assert(!p.story.includes('sampled crest:'));
    assert(!p.story.includes('sampled depression:'));
  }
  const h=x=>x<=10?6:6-.12*Math.max(0,3-Math.abs(x-13));
  const [p]=append([],gradeWorld,x=>x>11.5,terrainStub(h));
  assert.equal(p.alternativeApproach,undefined);
  assert(!p.story.includes('sampled depression:'));
});

test('malformed overlapping water holes cannot turn a submerged seam into a dry shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const outer=[[5,5],[15,5],[15,12],[5,12],[5,5]];
  const crossing=[[7,7],[17,7],[17,10],[7,10],[7,7]];
  const valid=[[7,7],[13,7],[13,10],[7,10],[7,7]];
  const overlapping=[[9,7.5],[14,7.5],[14,11],[9,11],[9,7.5]];
  for(const holes of [[crossing],[valid,overlapping]]){
    const other={level:5.669,outer,holes};
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
    assert(p);assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('valid dry hole remains usable under ring reversal, and distant invalid topology does not hide the lake',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const other={level:5.669,outer:[[5,5],[15,5],[15,12],[5,12],[5,5]],
    holes:[[[7,7],[13,7],[13,10],[7,10],[7,7]]]};
  const distant={level:5.669,outer:[[40,40],[50,40],[50,50],[40,50],[40,40]],
    holes:[[[42,42],[52,42],[52,44],[42,44],[42,42]]]};
  const a=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert.equal(a[0].waterEvidence.mappedBoundaryDistanceMetres,8);
  const reversed={...other,outer:other.outer.slice().reverse(),holes:other.holes.map(h=>h.slice().reverse())};
  assert.deepEqual(append([],w,open,{...terrainStub(()=>7),polygons:[distant,reversed,lake]}),a);
});


test('waterfront journal compares validated route elevation ranges to the same model water level',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const h=x=>6+Math.abs(x-10)*.1;
  const [p]=append([],w,open,{...terrainStub(h),polygons:[lake]});
  assert(p.waterEvidence);
  assert(p.story.includes('Primary sampled ground minus model water: 0.3 to 0.9 m; lowest sample 6.0 m from its entry.'));
  assert(p.story.includes('Alternative sampled ground minus model water: 0.3 to 0.9 m; lowest sample 6.0 m from its entry.'));
  assert(p.story.includes('do not predict flooding or water depth'));
  const reverse={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reverse,open,{...terrainStub(h),polygons:[lake]}),[p]);
});
test('water-level comparison is omitted for unavailable shore evidence or a blocked alternate approach',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const [missing]=append([],w,open,{...terrainStub(()=>5.5),polygons:[]});
  assert(!missing.story.includes('sampled ground minus model water:'));
  const [p]=append([],w,x=>x>11.5,{...terrainStub(()=>5.5),polygons:[lake]});
  assert(p.waterEvidence);
  assert(p.story.includes('Primary sampled ground minus model water: -0.2 to -0.2 m'));
  assert(!p.story.includes('Alternative sampled ground minus model water:'));
  assert(p.story.includes('do not predict flooding or water depth'));
});

test('projected diagonal shared water edge is not a dry shoreline under floating-point roundoff',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,6],[20,7],[20,30],[0,30],[0,6]],holes:[]};
  // The nearest point lies on the oblique shared edge, not at an OSM vertex.
  for(const boundary of [
    [[0,3],[20,3],[20,7],[0,6],[0,3]],
    [[0,3],[20,3],[20,7],[10,6.5],[0,6],[0,3]]
  ]){
    for(const outer of [boundary,boundary.slice().reverse()]){
      const other={level:5.669,outer,holes:[]};
      const landmarks=[];
      const [p]=append(landmarks,w,open,{...terrainStub(()=>7),polygons:[lake,other]});
      assert(p);assert.equal(landmarks.length,1);
      assert.equal(p.waterEvidence,undefined);
      assert(p.story.includes('Mapped shoreline observation unavailable'));
    }
  }
});
test('a separate mapped edge two millimetres away is not treated as numerical roundoff',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,6],[20,7],[20,30],[0,30],[0,6]],holes:[]};
  const other={level:5.669,outer:[[0,6.002],[20,7.002],[20,20],[0,20],[0,6.002]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert(p.waterEvidence);
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,6.5);
});


test('retraced short OSM segments cannot manufacture a six-metre approach',()=>{
  const road={...water,points:[[0,0],[4,0],[0,0],[4,0],[0,0]]};
  const w={...world,roads:[road]};
  assert.deepEqual(select(w,open,()=>7),[]);
  assert.deepEqual(select({...w,roads:[{...road,points:road.points.slice().reverse()}]},open,()=>7),[]);
});
test('a retraced candidate falls back to a genuine continuous approach in either node order',()=>{
  const road={...water,points:[[0,0],[8,0],[5,0]]};
  const w={...world,roads:[road]};
  const [target]=select(w,open,()=>7);
  assert(target);
  assert.equal(target.x,2);
  assert.deepEqual(target.approach.points,[[8,0],[2,0]]);
  assert.equal(target.alternativeApproach,undefined);
  assert.deepEqual(select({...w,roads:[{...road,points:road.points.slice().reverse()}]},open,()=>7),[target]);
});

test('small closed mapped loops cannot manufacture a simple six-metre approach',()=>{
  // Synthetic geometry only; every possible 6 m walk revisits the loop.
  const road={...water,points:[[0,0],[1,0],[1,1],[0,1],[0,0],[1,0],[1,1],[0,1],[0,0]]};
  const w={...world,roads:[road]};
  assert.deepEqual(select(w,open,()=>7),[]);
  assert.deepEqual(select({...w,roads:[{...road,points:road.points.slice().reverse()}]},open,()=>7),[]);
});
test('a mapped loop beyond the validated six metres does not invalidate a straight entry',()=>{
  const road={...water,points:[[0,0],[20,0],[20,1],[21,1],[21,0],[20,0]]};
  const w={...world,roads:[road]};
  const [p]=select(w,open,()=>7);
  assert.equal(p.x,10);
  assert.deepEqual(p.approach.points,[[4,0],[10,0]]);
  assert.deepEqual(p.alternativeApproach.points,[[16,0],[10,0]]);
  assert.deepEqual(select({...w,roads:[{...road,points:road.points.slice().reverse()}]},open,()=>7),[p]);
});


test('crossing local entries are not presented as independent research approaches',()=>{
  // Synthetic OSM-like geometry: each six-metre route is simple, but
  // the two routes cross each other before reaching their checkpoint.
  const road={...water,points:[[-1,3],[-3,1],[1,1],[-1,0],[4,3],[3,2],[1,3]]};
  const w={...world,roads:[road]};
  const [p]=select(w,open,()=>7);
  assert(p);assert.deepEqual([p.x,p.z],[.25,.75]);
  assert(p.approach);assert.equal(p.alternativeApproach,undefined);
  assert.equal(p.alternativeApproachProfile,undefined);
  const [q]=select({...w,roads:[{...road,points:road.points.slice().reverse()}]},open,()=>7);
  assert.deepEqual(q,p);
});
test('straight opposing local entries may share the checkpoint itself',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=select(w,open,()=>7);
  assert.deepEqual(p.approach.points,[[4,0],[10,0]]);
  assert.deepEqual(p.alternativeApproach.points,[[16,0],[10,0]]);
});

test('waterfront journal compares the final walking heading with an interior mapped edge axis',()=>{
  // Synthetic topology only. The axis is undirected and not a route to water.
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[20,18],[20,30],[-20,30],[-20,18]],holes:[]};
  const w={...world,roads:[{...water,points:[[0,-10],[0,10]]}]};
  const terrain={...terrainStub(()=>7),polygons:[lake]};
  const [p]=append([],w,open,terrain);
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,90);
  assert(p.story.includes('Primary final-leg heading differs from this mapped edge axis by 90°.'));
  assert(p.story.includes('Alternative final-leg heading differs from this mapped edge axis by 90°.'));
  assert(p.story.includes('not shoreline access or water flow'));
  const reverse={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reverse,open,{...terrain,polygons:[{...lake,outer:lake.outer.slice().reverse()}]}),[p]);
  const parallel={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  assert(append([],parallel,open,terrain)[0].story.includes('Primary final-leg heading differs from this mapped edge axis by 0°.'));
});
test('a closest mapped vertex does not invent a single local shoreline axis',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[0,18],[20,18],[20,30],[0,30],[0,18]],holes:[]};
  const w={...world,roads:[{...water,points:[[0,-10],[0,10]]}]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(p.waterEvidence);
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,undefined);
  assert(!p.story.includes('Local mapped boundary segment axis:'));
  assert(!p.story.includes('heading differs from this mapped edge axis'));
});


test('equally near distinct Lake Union edges do not imply a unique shoreline axis',()=>{
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const north={name:'Lake Union',level:5.669,outer:[[-4,-18],[4,-18],[4,-8],[-4,-8],[-4,-18]],holes:[]};
  const east={name:'Lake Union',level:5.669,outer:[[8,-4],[18,-4],[18,4],[8,4],[8,-4]],holes:[]};
  const terrain={...terrainStub(()=>7),polygons:[north,east]};
  const [p]=append([],w,open,terrain);
  assert(p.waterEvidence);
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,undefined);
  assert(!p.story.includes('heading differs from this mapped edge axis'));
  assert.deepEqual(append([],w,open,{...terrain,polygons:[east,north].map(v=>({...v,outer:v.outer.slice().reverse()}))}),[p]);
});
test('a distinctly nearer interior edge retains its mapped axis',()=>{
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const north={name:'Lake Union',level:5.669,outer:[[-4,-18],[4,-18],[4,-8],[-4,-8],[-4,-18]],holes:[]};
  const east={name:'Lake Union',level:5.669,outer:[[8.002,-4],[18,-4],[18,4],[8.002,4],[8.002,-4]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[east,north]});
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,90);
  assert(p.story.includes('Local mapped boundary segment axis: 90°'));
});

test('equally near separate shoreline points do not give a unique compass direction',()=>{
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const north={name:'Lake Union',level:5.669,outer:[[-4,-18],[4,-18],[4,-8],[-4,-8],[-4,-18]],holes:[]};
  const east={name:'Lake Union',level:5.669,outer:[[8,-4],[18,-4],[18,4],[8,4],[8,-4]],holes:[]};
  const terrain={...terrainStub(()=>7),polygons:[north,east]};
  const [p]=append([],w,open,terrain);
  assert.equal(p.waterEvidence.boundaryBearingDegrees,null);
  assert(p.story.includes('no unique compass bearing'));
  assert(!p.story.includes('Model bearing to mapped boundary:'));
  assert.deepEqual(append([],w,open,{...terrain,polygons:[east,north].map(v=>({...v,outer:v.outer.slice().reverse()}))}),[p]);
});
test('a unique nearest vertex preserves its compass direction despite two touching edges',()=>{
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[8,-8],[18,-8],[18,-18],[8,-18],[8,-8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.deepEqual(p.waterEvidence.nearestMappedBoundaryXZ,[8,-8]);
  assert.equal(p.waterEvidence.boundaryBearingDegrees,45);
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,undefined);
  assert(!p.story.includes('no unique compass bearing'));
});

test('equally near water seam cannot be hidden by the canonical dry boundary tie-break',()=>{
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const north={name:'Lake Union',level:5.669,outer:[[-4,-18],[4,-18],[4,-8],[-4,-8],[-4,-18]],holes:[]};
  const east={name:'Lake Union',level:5.669,outer:[[8,-4],[18,-4],[18,4],[8,4],[8,-4]],holes:[]};
  const seam={name:'Other mapped water',level:5.669,outer:[[6,-3],[8,-3],[8,3],[6,3],[6,-3]],holes:[]};
  for(const polygons of [[north,east,seam],[seam,east,north].map(v=>({...v,outer:v.outer.slice().reverse()}))]){
    const landmarks=[];
    const [p]=append(landmarks,w,open,{...terrainStub(()=>7),polygons});
    assert(p);assert.equal(landmarks.length,1);
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('a seam on a distinctly farther water edge does not hide the nearer dry boundary',()=>{
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const north={name:'Lake Union',level:5.669,outer:[[-4,-18],[4,-18],[4,-8],[-4,-8],[-4,-18]],holes:[]};
  const east={name:'Lake Union',level:5.669,outer:[[8.002,-4],[18,-4],[18,4],[8.002,4],[8.002,-4]],holes:[]};
  const seam={level:5.669,outer:[[6,-3],[8.002,-3],[8.002,3],[6,3],[6,-3]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[seam,east,north]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
  assert.equal(p.waterEvidence.boundaryBearingDegrees,0);
});

test('construction and razed lifecycle prefixes override a stale public highway',()=>{
  // Synthetic tag variants only; do not change the real OSM ways.
  for(const changes of [{'construction:highway':'cycleway'},{'construction:highway':null},{razed:'yes'},{'razed:highway':'cycleway'},{construction:'cycleway'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...changes}}]};
    assert.deepEqual(select(w,open,()=>7),[]);
  }
  const ordinary={...trail,tags:{...trail.tags,construction:'no',razed:'no'}};
  assert.deepEqual(select({...world,roads:[ordinary]},open,()=>7),select({...world,roads:[trail]},open,()=>7));
});
test('construction-prefixed primary way falls back to the verified west trail with the same reward name',()=>{
  const w={...world,roads:[{...trail,tags:{...trail.tags,'construction:highway':'cycleway'}},west]};
  const [p]=select(w,open,()=>7);
  assert(p);assert.equal(p.osmId,west.id);
  assert.equal(p.name,select({...world,roads:[trail]},open,()=>7)[0].name);
});

test('journal turns validated approaches into a reproducible grade comparison',()=>{
  const h=x=>x<=10?6+(x-10)*.05:6+(x-10)*.15;
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert(p.story.includes('primary maximum sampled grade is 10.0 percentage points lower.'));
  assert(p.story.includes('compare cumulative ascent as well as maximum grade; neither determines accessibility'));
  const [tie]=append([],gradeWorld,open,terrainStub(x=>6+x*.1));
  assert(tie.story.includes('maximum sampled grades match at the displayed precision.'));
  assert(!tie.story.includes('percentage points lower'));
});
test('journal explicitly distinguishes an unavailable independent second entry',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>x<=10?6:6+(x-10)*.5));
  assert(p);assert.equal(p.alternativeApproach,undefined);
  assert(p.story.includes('no second independent six-metre approach was validated.'));
  assert(!p.story.includes('percentage points lower'));
});

test('waterfront fieldwork compares distances to one fixed finite mapped edge on both local paths',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[20,18],[20,30],[-20,30],[-20,18]],holes:[]};
  const w={...world,roads:[{...water,points:[[0,-10],[0,10]]}]};
  const terrain={...terrainStub(()=>7),polygons:[lake]};
  const [p]=append([],w,open,terrain);
  assert(p.story.includes('Primary sampled distance to this same mapped edge: 18.0–24.0 m.'));
  assert(p.story.includes('Alternative sampled distance to this same mapped edge: 12.0–18.0 m.'));
  assert(p.story.includes('not a nearest-shoreline survey or water-access route'));
  const reverse={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reverse,open,{...terrain,polygons:[{...lake,outer:lake.outer.slice().reverse()}]}),[p]);
});
test('fixed-edge distance uses the finite segment and omits ambiguous shoreline axes',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[-2,18],[2,18],[2,30],[-2,30],[-2,18]],holes:[]};
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(p.story.includes('Primary sampled distance to this same mapped edge: 18.0–18.4 m.'));
  assert(p.story.includes('Alternative sampled distance to this same mapped edge: 18.0–18.4 m.'));
  const corner={...lake,outer:[[0,18],[2,18],[2,30],[0,30],[0,18]]};
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[corner]});
  assert(!q.story.includes('sampled distance to this same mapped edge'));
});

test('fixed-edge field task distinguishes entries that finish nearer and farther',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[20,18],[20,30],[-20,30],[-20,18]],holes:[]};
  const w={...world,roads:[{...water,points:[[0,-10],[0,10]]}]};
  const terrain={...terrainStub(()=>7),polygons:[lake]};
  const [p]=append([],w,open,terrain);
  assert(p.story.includes('Primary entry-to-checkpoint distance to this edge: 6.0 m closer.'));
  assert(p.story.includes('Alternative entry-to-checkpoint distance to this edge: 6.0 m farther.'));
  assert(p.story.includes('not continuous movement toward or away from water'));
  const reversed={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reversed,open,{...terrain,polygons:[{...lake,outer:lake.outer.slice().reverse()}]}),[p]);
});
test('parallel local entries report unchanged fixed-edge distance and never imply shoreline travel',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[20,18],[20,30],[-20,30],[-20,18]],holes:[]};
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(p.story.includes('Primary entry-to-checkpoint distance to this edge: unchanged at 0.1 m precision.'));
  assert(p.story.includes('Alternative entry-to-checkpoint distance to this edge: unchanged at 0.1 m precision.'));
  assert(!p.story.includes('0.0 m closer'));assert(!p.story.includes('0.0 m farther'));
});

test('explicit indoor or overhead location cannot become an outdoor research checkpoint',()=>{
  for(const tag of [{location:'indoor'},{outdoor:'no'},{location:'overhead'},{location:'indoor',indoor:'no',level:'0'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...tag}}]};
    assert.deepEqual(select(w,open,()=>7),[]);
  }
});
test('explicit outdoor location preserves the mapped trail and its stable reward name',()=>{
  const expected=select({...world,roads:[trail]},open,()=>7);
  assert(expected.length===1);
  for(const tag of [{location:'outdoor'},{outdoor:'yes'},{indoor:'no',level:'0'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...tag}}]};
    assert.deepEqual(select(w,open,()=>7),expected);
  }
});

test('a dry nearest point on a partially shared water edge does not authorize fixed-edge tasks',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[20,18],[20,30],[-20,30],[-20,18]],holes:[]};
  const other={name:'Other mapped water',level:5.669,outer:[[10,16],[14,16],[14,20],[10,20],[10,16]],holes:[]};
  const w={...world,roads:[{...water,points:[[0,-10],[0,10]]}]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,18);
  assert.equal(p.waterEvidence.boundaryBearingDegrees,180);
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,undefined);
  assert(!p.story.includes('sampled distance to this same mapped edge'));
  assert.deepEqual(append([],w,open,{...terrainStub(()=>7),polygons:[other,lake].map(v=>({...v,outer:v.outer.slice().reverse()}))}),[p]);
});
test('an unrelated disjoint water part preserves valid fixed-edge tasks',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[20,18],[20,30],[-20,30],[-20,18]],holes:[]};
  const other={name:'Other mapped water',level:5.669,outer:[[22,16],[26,16],[26,20],[22,20],[22,16]],holes:[]};
  const w={...world,roads:[{...water,points:[[0,-10],[0,10]]}]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,90);
  assert(p.story.includes('Primary sampled distance to this same mapped edge'));
});

test('a gentler absolute approach may still have a steeper uphill interval',()=>{
  const h=x=>x<=10?6+(x-10)*.05:6+(x-10)*.15;
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert.equal(p.observation.maxSampledUphillGradePercent,5);
  assert.equal(p.alternativeApproach.maxSampledUphillGradePercent,0);
  assert(p.story.includes('Directional comparison: the alternative has a 5.0 percentage point lower maximum sampled uphill grade'));
  const reverse={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reverse,open,terrainStub(h)),[p]);
});
test('directional tradeoff is not asserted when the primary also has the gentler climb',()=>{
  const h=x=>x<=10?6+(x-10)*.05:6-(x-10)*.15;
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert.equal(p.observation.maxSampledUphillGradePercent,5);
  assert.equal(p.alternativeApproach.maxSampledUphillGradePercent,15);
  assert(!p.story.includes('Directional comparison:'));
});

test('research journal compares cumulative climbing separately from maximum grade',()=>{
  const h=x=>x<=10?6+(x-10)*.05:6+(x-10)*.15;
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert(p.story.includes('Cumulative ascent comparison: Alternative entry has 0.3 m less sampled climbing over the same 6 m path length.'));
  const reversed={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.deepEqual(append([],reversed,open,terrainStub(h)),[p]);
});
test('equal and unavailable cumulative climb comparisons are distinguished',()=>{
  const [flat]=append([],gradeWorld,open,terrainStub(()=>7));
  assert(flat.story.includes('Cumulative ascent comparison: both entries match at 0.1 m precision.'));
  const [one]=append([],gradeWorld,x=>x>11.5,terrainStub(()=>7));
  assert(one);assert(!one.story.includes('Cumulative ascent comparison:'));
});
test('existing Ai2 dispatch requires all three research walks and pays its first completion only',async()=>{
  const {createProgress,DISTRICT_JOBS}=await import('../../systems/progression.js');
  const saved=new Map();
  globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
  try{
    const targets=[],p=createProgress(targets);
    const job=DISTRICT_JOBS.find(j=>j.id==='ai2-field-notes');
    assert(job);append(targets,{...world,roads:[trail,water]},open,terrainStub());
    assert.equal(p.startJob(job.id),false);
    append(targets,{...world,roads:[trail,water,sidewalk]},open,terrainStub());
    assert.equal(targets.length,3);
    const run=progress=>{
      assert.equal(progress.startJob(job.id),true);
      let prev=null;
      for(const name of job.stops){
        const next=targets.find(t=>t.name===name);assert(next);
        if(prev){
          const steps=Math.ceil(Math.hypot(next.x-prev.x,next.z-prev.z)/10);
          for(let i=1;i<=steps;i++)progress.update(.1,{x:prev.x+(next.x-prev.x)*i/steps,z:prev.z+(next.z-prev.z)*i/steps});
        }else progress.update(.1,next);
        prev=next;
      }
      assert.equal(progress.job,null);
      assert(Number.isFinite(progress.state.dispatch[job.id]));
    };
    run(p);
    assert.equal(p.state.xp,300+job.xp);assert.equal(p.state.cash,75+job.cash);
    const restored=createProgress(targets);run(restored);
    assert.equal(restored.state.xp,p.state.xp);assert.equal(restored.state.cash,p.state.cash);
  }finally{delete globalThis.localStorage;}
});

test('model-dry checkpoint strictly inside mapped Lake Union cannot report shoreline datum (ported from #170)',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{...lake,outer}]});
    assert(p);assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('valid dry hole and exact mapped edge preserve the existing shoreline observation',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]],holes:[[[0,-5],[20,-5],[20,5],[0,5],[0,-5]]]};
  const [dry]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(dry.waterEvidence.boundaryKind,'hole');
  const [edge]=append([],w,open,{...terrainStub(()=>7),polygons:[{...lake,outer:[[0,0],[20,0],[20,10],[0,10],[0,0]],holes:[]}]});
  assert.equal(edge.waterEvidence.mappedBoundaryDistanceMetres,0);
  assert.equal(edge.waterEvidence.boundaryBearingDegrees,null);
});

test('a model-dry checkpoint inside another NHD water body cannot report Lake Union shoreline evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const other={name:'Other mapped water',level:5.669,outer:[[5,-5],[15,-5],[15,5],[5,5],[5,-5]],holes:[]};
  for(const polygons of [[lake,other],[other,lake].map(p=>({...p,outer:p.outer.slice().reverse()}))]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert(p);assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('a valid dry island in other NHD water preserves Lake Union evidence; a malformed island cannot',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const other={name:'Other mapped water',level:5.669,outer:[[5,-5],[15,-5],[15,5],[5,5],[5,-5]],holes:[[[7,-2],[13,-2],[13,2],[7,2],[7,-2]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,18);
  const bad={...other,holes:[[[4,-2],[13,-2],[13,2],[4,2],[4,-2]]]};
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,bad]});
  assert(q);assert.equal(q.waterEvidence,undefined);
});

test('dry checkpoint keeps its mapped shoreline datum but withholds a conflicting sampled approach',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,-20],[7,-20],[7,20],[-20,20],[-20,-20]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{...lake,outer}]});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,3);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(p.story.includes('Primary waterfront approach comparison unavailable'));
    assert(!p.story.includes('Primary sampled ground minus model water:'));
    assert(!p.story.includes('Primary sampled distance to this same mapped edge:'));
    assert(!p.story.includes('Primary final-leg heading differs from this mapped edge axis'));
    assert(p.story.includes('Alternative sampled ground minus model water:'));
    assert(p.story.includes('Alternative sampled distance to this same mapped edge:'));
  }
});
test('another NHD water part can contradict the local route without concealing the Lake Union checkpoint',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const other={name:'Other mapped water',level:5.669,outer:[[2,-5],[7,-5],[7,5],[2,5],[2,-5]],holes:[]};
  for(const polygons of [[lake,other],[other,lake]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,18);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(!p.story.includes('Primary sampled ground minus model water:'));
    assert(p.story.includes('Alternative sampled ground minus model water:'));
  }
});

test('sub-sample mapped water crossing with dry DEM samples withholds only the conflicting approach',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={name:'Other mapped water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  for(const polygons of [[lake,narrow],[narrow,lake].map(p=>({...p,outer:p.outer.slice().reverse()}))]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,18);
    assert(p.approachProfile.every(s=>s.xz[0]<=6.2||s.xz[0]>=6.3));
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(!p.story.includes('Primary sampled ground minus model water:'));
    assert(p.story.includes('Alternative sampled ground minus model water:'));
  }
});
test('sub-sample water boundary-only contact does not prove a wet approach',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const tangent={name:'Other mapped water',level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  for(const outer of [tangent.outer,tangent.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,{...tangent,outer}]});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,18);
    assert.equal(p.waterApproachConflicts,undefined);
    assert(p.story.includes('Primary sampled ground minus model water:'));
  }
});

test('an ambiguous nearest shoreline does not hide a mapped approach crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const seam={name:'Other mapped water',level:5.669,outer:[[9,17],[11,17],[11,19],[9,19],[9,17]],holes:[]};
  const narrow={name:'Other mapped water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  for(const polygons of [[lake,seam,narrow],[narrow,seam,lake].map(p=>({...p,outer:p.outer.slice().reverse()}))]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(p.story.includes('Primary waterfront approach comparison unavailable'));
    assert(p.story.includes('not evidence of a dry or walkable path'));
    assert(p.story.includes('Mapped shoreline observation unavailable'));
    assert(!p.story.includes('Alternative waterfront approach comparison unavailable'));
  }
});
test('a model-dry checkpoint inside Lake Union marks both local routes as conflicting',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(p.waterEvidence,undefined);
  assert.deepEqual(p.waterApproachConflicts,['Primary','Alternative']);
  assert(p.story.includes('Primary waterfront approach comparison unavailable'));
  assert(p.story.includes('Alternative waterfront approach comparison unavailable'));
  assert(!p.story.includes('sampled ground minus model water:'));
});

test('inconsistent Lake Union levels do not conceal a mapped route crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={name:'Lake Union',level:5.7,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  for(const polygons of [[lake,narrow],[narrow,lake].map(p=>({...p,outer:p.outer.slice().reverse()}))]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(p.story.includes('Primary waterfront approach comparison unavailable'));
    assert(!p.story.includes('Alternative waterfront approach comparison unavailable'));
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('unnamed mapped water can conflict with a local route without Lake Union evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const narrow={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[narrow]});
  assert.equal(p.waterEvidence,undefined);
  assert.deepEqual(p.waterApproachConflicts,['Primary']);
  assert(p.story.includes('not evidence of a dry or walkable path'));
  const far={...narrow,outer:narrow.outer.map(([x,z])=>[x,z+20])};
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[far]});
  assert.equal(q.waterEvidence,undefined);
  assert.equal(q.waterApproachConflicts,undefined);
});

test('water-conflicting primary approach keeps model notes but never directs the player onto it',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={name:'Other mapped water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,narrow]});
  assert.deepEqual(p.waterApproachConflicts,['Primary']);
  assert(!p.story.includes('Follow the mapped path'));
  assert(!p.story.includes('Entry bearing from the checkpoint:'));
  assert(!p.story.includes('Mapped final-leg walking heading:'));
  assert(p.story.includes('Alternative validated local entry:'));
  assert(p.story.includes('Sampled cumulative ascent'));
  assert(!p.story.includes('Cumulative ascent comparison:'));
  assert(p.story.includes('Local entry comparison withheld'));
});
test('water-conflicting alternative approach does not advertise a validated alternative entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={name:'Other mapped water',level:5.669,outer:[[13.7,-1],[13.8,-1],[13.8,1],[13.7,1],[13.7,-1]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,narrow]});
  assert.deepEqual(p.waterApproachConflicts,['Alternative']);
  assert(p.story.includes('Follow the mapped path'));
  assert(!p.story.includes('Alternative validated local entry:'));
  assert(!p.story.includes('Alternative final-leg walking heading:'));
  assert(p.story.includes('Alternative model sample:'));
  assert(p.story.includes('entry guidance withheld'));
  assert(!p.story.includes('Cumulative ascent comparison:'));
  assert(p.story.includes('Local entry comparison withheld'));
});

test('mapped water without a level still contradicts the primary local route',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={name:'Other mapped water',outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  for(const level of [undefined,null,NaN,Infinity,'5.669']){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,{...narrow,level}]});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.story.includes('Alternative validated local entry:'));
  }
});
test('missing Lake Union level cannot conceal another mapped route crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={level:5.669,outer:[[13.7,-1],[13.8,-1],[13.8,1],[13.7,1],[13.7,-1]],holes:[]};
  for(const polygons of [[lake,narrow],[narrow,lake].map(p=>({...p,outer:p.outer.slice().reverse()}))]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Alternative']);
    assert.equal(p.researchMode,'journal');
    assert.equal(p.localEntryGuidance,null);
    assert.equal(p.localEntryCandidate.label,'Primary');
    assert(!p.story.includes('Follow the mapped path'));
    assert(!p.story.includes('Alternative validated local entry:'));
  }
});

test('missing NHD records cannot hide a crossing of a usable mapped water polygon',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const sparse=[lake,narrow,null];delete sparse[2];
  for(const polygons of [sparse,[null,narrow,lake],[lake,{name:'Missing geometry'},narrow]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.story.includes('Alternative validated local entry:'));
  }
});
test('overlapping Lake Union parts cannot hide an independently mapped route crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={level:5.669,outer:[[13.7,-1],[13.8,-1],[13.8,1],[13.7,1],[13.7,-1]],holes:[]};
  for(const polygons of [[lake,lake,narrow],[narrow,lake,lake]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Alternative']);
    assert.equal(modelEntry(p)?.label,'Primary');
    assert(p.story.includes('Model orientation only; not field directions.'));
    assert(!p.story.includes('Follow the mapped path'));
    assert(!p.story.includes('Alternative validated local entry:'));
  }
});


test('usable exterior with missing or malformed holes withholds only overlapping route guidance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow={name:'Other mapped water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]]};
  for(const holes of [undefined,null,[null],new Array(1),[[[6.21,0],[6.22,0],[6.23,0],[6.21,0]]]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,{...narrow,holes}]});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.story.includes('unresolved local NHD topology'));
    assert(p.story.includes('Alternative validated local entry:'));
  }
});
test('distant unresolved water holes do not suppress local dry route guidance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const distant={name:'Other mapped water',level:5.669,outer:[[6.2,10],[6.3,10],[6.3,12],[6.2,12],[6.2,10]],holes:null};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[distant]});
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterApproachConflicts,undefined);
  assert.equal(modelEntry(p)?.label,'Primary');
  assert(p.story.includes('Model orientation only; not field directions.'));
  assert(!p.story.includes('Follow the mapped path'));
  assert(p.story.includes('Alternative validated local entry:'));
});


test('open or zero-area mapped exteriors withhold overlapping local guidance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  for(const outer of [
    [[6.2,-1],[6.3,-1],[6.3,1],[6.2,1]],
    [[6.2,-1],[6.3,1],[6.2,1],[6.3,-1],[6.2,-1]]
  ]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,{outer,holes:[],level:5.669}]});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.story.includes('unresolved local NHD topology'));
    assert(p.story.includes('Alternative validated local entry:'));
  }
});
test('distant malformed finite exterior does not suppress unrelated local guidance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[6.2,10],[6.3,12],[6.2,12],[6.3,10],[6.2,10]];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{outer,holes:[],level:5.669}]});
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterApproachConflicts,undefined);
  assert.equal(modelEntry(p)?.label,'Primary');
  assert(p.story.includes('Model orientation only; not field directions.'));
  assert(!p.story.includes('Follow the mapped path'));
  assert(p.story.includes('Alternative validated local entry:'));
});


test('Burke-Gilman research route also withholds a contradictory mapped water entry',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const narrow={name:'Lake Union',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[narrow]});
  assert.deepEqual(p.waterApproachConflicts,['Primary']);
  assert(p.story.includes('Primary mapped approach comparison unavailable'));
  assert(!p.story.includes('Follow the mapped path'));
  assert(p.story.includes('Alternative validated local entry:'));
  assert.equal(p.waterEvidence,undefined);
  assert(!p.story.includes('Mapped Lake Union boundary:'));
});
test('Northlake sidewalk checks the alternate route without adding waterfront-only observations',()=>{
  const w={...world,roads:[{...sidewalk,points:[[0,0],[20,0]]}]};
  const narrow={level:5.669,outer:[[13.7,-1],[13.8,-1],[13.8,1],[13.7,1],[13.7,-1]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[narrow]});
  assert.deepEqual(p.waterApproachConflicts,['Alternative']);
  assert(p.story.includes('Follow the mapped path'));
  assert(!p.story.includes('Alternative validated local entry:'));
  assert(p.story.includes('Alternative mapped approach comparison unavailable'));
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.siteContext,undefined);
  const far={...narrow,outer:narrow.outer.map(([x,z])=>[x,z+20])};
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[far]});
  assert.equal(q.waterApproachConflicts,undefined);
  assert(q.story.includes('Alternative validated local entry:'));
});

test('local entry guidance uses the existing non-conflicting polyline and keeps raw samples',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[40,18],[40,30],[-20,30],[-20,18]],holes:[]};
  const narrow=x=>({name:'Mapped water',level:5.669,outer:[[x,-1],[x+.1,-1],[x+.1,1],[x,1],[x,-1]],holes:[]});
  for(const [polygons,label] of [[[], 'Primary'],[[lake,narrow(6.2)],'Alternative'],[[lake,narrow(13.7)],'Primary']]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(modelEntry(p)?.label,label);
    const expected=label==='Primary'?p.approach.points:p.alternativeApproach.points;
    assert.deepEqual(modelEntry(p).points,expected);
    assert.notEqual(modelEntry(p).points,expected);
    assert(p.approachProfile.length>0);
    assert(p.alternativeApproachProfile.length>0);
    if(polygons.length)assert(p.story.includes('Local entry guidance: use only the '+label.toLowerCase()+' mapped approach'));
    const [q]=append([],{...w,roads:[{...w.roads[0],points:w.roads[0].points.slice().reverse()}]},open,{...terrainStub(()=>7),polygons});
    assert.deepEqual(modelEntry(q),modelEntry(p));
  }
});
test('all conflicting routes withhold guidance and waterfront comparison instructions but keep landmark',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[30,18],[30,30],[-20,30],[-20,18]],holes:[]};
  const narrow=x=>({name:'Mapped water',level:5.669,outer:[[x,-1],[x+.1,-1],[x+.1,1],[x,1],[x,-1]],holes:[]});
  const landmarks=[];
  const [p]=append(landmarks,w,open,{...terrainStub(()=>7),polygons:[lake,narrow(6.2),narrow(13.7)]});
  assert.deepEqual(p.waterApproachConflicts,['Primary','Alternative']);
  assert.equal(modelEntry(p),null);
  assert.equal(landmarks[0],p);
  assert(p.waterEvidence);
  assert(p.story.includes('Local entry guidance withheld for every sampled approach'));
  assert(!p.story.includes('Field task: compare path and mapped edge orientation'));
  assert(!p.story.includes('Field task: compare how the local dry paths'));
  assert(!p.story.includes('remaining candidate path'));
  assert(p.story.includes('without inferring a dry approach'));
});

test('conflicting route relief stays in the journal as model evidence without a field visit instruction',()=>{
  const h=x=>x<=10?6+.08*Math.max(0,3-Math.abs(x-7)):6-.12*Math.max(0,3-Math.abs(x-13));
  const narrow=x=>({level:5.669,outer:[[x,-1],[x+.1,-1],[x+.1,1],[x,1],[x,-1]],holes:[]});
  for(const polygons of [[narrow(6.2)],[narrow(13.7)],[narrow(6.2),narrow(13.7)]]){
    const [p]=append([],gradeWorld,open,{...terrainStub(h),polygons});
    assert(p.waterApproachConflicts.length>0);
    assert(p.story.includes('Primary sampled crest:'));
    assert(p.story.includes('Alternative sampled depression:'));
    assert(!p.story.includes('Field task: compare interior relief'));
    assert(p.story.includes('Do not investigate a conflicting entry on foot.'));
  }
});

test('every research district switches to a desk-based objective if all entries conflict',()=>{
  const narrow=x=>({name:'Mapped water',level:5.669,outer:[[x,-1],[x+.1,-1],[x+.1,1],[x,1],[x,-1]],holes:[]});
  for(const road of [trail,water,sidewalk]){
    const w={...world,roads:[{...road,points:[[0,0],[20,0]]}]};
    const t={...terrainStub(()=>7),polygons:[narrow(6.2),narrow(13.7)]};
    const [p]=append([],w,open,t);
    assert.deepEqual(p.waterApproachConflicts,['Primary','Alternative']);
    assert.equal(modelEntry(p),null);
    assert(p.story.startsWith('Desk-based field review: '+p.name));
    assert(!p.story.includes('Follow the former railway trail'));
    assert(!p.story.includes('visit the mapped sidewalk'));
    assert(!p.story.includes('Collect a virtual shoreline observation'));
    assert(p.story.includes('Model field notes (NAVD88)'));
    assert(p.approachProfile.length>0);
    assert(p.alternativeApproachProfile.length>0);
  }
});
test('a surviving mapped entry preserves the original district objective',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[40,18],[40,30],[-20,30],[-20,18]],holes:[]};
  const narrow={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  for(const [road,objective] of [[trail,'Map a commuting corridor.'],[water,'Collect a virtual shoreline observation.'],[sidewalk,'Practice reproducible research:']]){
    const w={...world,roads:[{...road,points:[[0,0],[20,0]]}]};
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,narrow]});
    assert.equal(modelEntry(p)?.label,'Alternative');
    assert(p.story.startsWith(objective));
    assert(!p.story.includes('Desk-based field review:'));
  }
});


test('sparse NHD exterior retains local uncertainty without fabricating water geometry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]];
  for(const invalid of [undefined,null,[NaN,1]]){
    const sparse=outer.slice();sparse[2]=invalid;
    if(invalid===undefined)delete sparse[2];
    const record={name:'Unresolved water',level:5.669,outer:sparse,holes:[]};
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[record]});
    assert.equal(p.waterEvidence,undefined);
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert.equal(modelEntry(p)?.label,'Alternative');
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.story.includes('unresolved local NHD topology'));
  }
});
test('remote sparse NHD exterior does not suppress unrelated candidate routes',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[6.2,10],[6.3,10],[6.3,12],[6.2,12],[6.2,10]];
  delete outer[2];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{outer,holes:[],level:5.669}]});
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterApproachConflicts,undefined);
  assert.equal(modelEntry(p)?.label,'Primary');
  assert.equal(modelEntry(p)?.label,'Primary');
  assert(p.story.includes('Model orientation only; not field directions.'));
  assert(!p.story.includes('Follow the mapped path'));
});

test('mapped OSM fragment length stays distinct from candidate chainage after water conflicts',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0],[20,15]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[40,18],[40,30],[-20,30],[-20,18]],holes:[]};
  const narrow=x=>({level:5.669,outer:[[x,-1],[x+.1,-1],[x+.1,1],[x,1],[x,-1]],holes:[]});
  for(const [polygons,count] of [[[],2],[[lake,narrow(6.2)],1],[[lake,narrow(6.2),narrow(13.7)],0]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.deepEqual(p.mappedWayExtent,{lengthMetres:35,validatedApproachMetres:6,localEntryCount:2,sampledWayChainageMetres:12});
    assert(p.story.includes('Mapped OSM way fragment: 35.0 m; 12 m of sampled way chainage'));
    assert(p.story.includes('Remaining local entry candidates '+(polygons.length?'after mapped-water checks':'from rendered terrain checks only')+': '+count+'; '+count*6+' m'));
    assert(p.story.includes('not unique ground coverage'));
    assert(p.story.includes('do not establish continuous clearance'));
    const [q]=append([],{...w,roads:[{...w.roads[0],points:w.roads[0].points.slice().reverse()}]},open,{...terrainStub(()=>7),polygons});
    assert.deepEqual(q.mappedWayExtent,p.mappedWayExtent);
    assert.equal(q.story,p.story);
  }
});
test('mapped fragment chainage counts only existing entries and excludes duplicate nodes from length',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[0,0],[20,0]]}]};
  const [p]=append([],w,x=>x>12,terrainStub(()=>7));
  assert.deepEqual(p.mappedWayExtent,{lengthMetres:20,validatedApproachMetres:6,localEntryCount:1,sampledWayChainageMetres:6});
  assert(p.story.includes('Remaining local entry candidates from rendered terrain checks only: 1; 6 m'));
});


test('absent or empty NHD records do not masquerade as independent water checks',()=>{
  for(const road of [trail,water,sidewalk]){
    const w={...world,roads:[{...road,points:[[0,0],[20,0]]}]};
    for(const polygons of [undefined,null,{},[]]){
      const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
      assert.equal(p.waterCheckStatus,'unavailable');
      assert.equal(modelEntry(p)?.label,'Primary');
      assert.equal(p.waterEvidence,undefined);
      assert(p.story.includes('Independent NHD polygon check unavailable'));
      assert(p.story.includes('Remaining local entry candidates from rendered terrain checks only: 2; 12 m'));
      assert(!p.story.includes('after mapped-water checks'));
    }
  }
});
test('unlocated NHD records qualify guidance but do not hide a known conflict',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const narrow={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  for(const missing of [null,{outer:[]},{outer:[[6,0],null]}]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[missing,narrow]});
    assert.equal(p.waterCheckStatus,'partial');
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert.equal(modelEntry(p)?.label,'Alternative');
    assert(p.story.includes('Independent NHD polygon check incomplete'));
    assert(p.story.includes('Remaining local entry candidates after partial mapped-water checks: 1; 6 m'));
    assert.equal(p.waterEvidence,undefined);
  }
});

test('boundary-only contact prefers a non-contact alternative without erasing model evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[40,18],[40,30],[-20,30],[-20,18]],holes:[]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  for(const outer of [tangent.outer,tangent.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,{...tangent,outer}]});
    assert.equal(p.waterApproachConflicts,undefined);
    assert.deepEqual(p.waterApproachBoundaryContacts,['Primary']);
    assert.equal(modelEntry(p).label,'Alternative');
    assert(p.story.includes('Mapped water boundary contact: Primary'));
    assert(p.story.includes('Local entry preference: alternative'));
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.approachProfile.length>0);
    const [q]=append([],{...w,roads:[{...w.roads[0],points:w.roads[0].points.slice().reverse()}]},open,{...terrainStub(()=>7),polygons:[lake,{...tangent,outer}]});
    assert.deepEqual(modelEntry(q),modelEntry(p));
  }
});
test('boundary-only candidates remain explicitly uncertain when neither is contact-free',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[tangent(6.2),tangent(13.7)]});
  assert.equal(p.waterApproachConflicts,undefined);
  assert.deepEqual(p.waterApproachBoundaryContacts,['Primary','Alternative']);
  assert.equal(modelEntry(p),null);
  assert(p.story.includes('unresolved boundary contact, not verified dry access'));
  assert(!p.story.includes('Follow the mapped path'));
});

test('located malformed NHD records cannot imply a complete independent polygon check',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[6.2,10],[6.3,10],[6.3,12],[6.2,12],[6.2,10]];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{outer,level:5.669}]});
  assert.equal(p.waterCheckStatus,'partial');
  assert.equal(modelEntry(p).label,'Primary');
  assert.equal(p.waterApproachConflicts,undefined);
  assert(p.story.includes('Independent NHD polygon check incomplete'));
  assert(p.story.includes('Remaining local entry candidates after partial mapped-water checks: 2; 12 m'));
});
test('locally encountered invalid NHD topology qualifies the surviving candidate',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]];
  const detached=[[7,-.5],[8,-.5],[8,.5],[7,.5],[7,-.5]];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{outer,holes:[detached],level:5.669}]});
  assert.equal(p.waterCheckStatus,'partial');
  assert.deepEqual(p.waterApproachConflicts,['Primary']);
  assert.equal(modelEntry(p).label,'Alternative');
  assert(p.story.includes('Remaining local entry candidates after partial mapped-water checks: 1; 6 m'));
});

test('alternative boundary-only contact stays a model candidate rather than a validated entry',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const tangent={level:5.669,outer:[[13.7,0],[13.8,0],[13.8,1],[13.7,1],[13.7,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(x=>7+x*.1),polygons:[tangent]});
  assert.deepEqual(p.waterApproachBoundaryContacts,['Alternative']);
  assert.equal(modelEntry(p).label,'Primary');
  assert(p.story.includes('Alternative model candidate with unresolved mapped boundary contact'));
  assert(!p.story.includes('Alternative validated local entry:'));
  assert(p.story.includes('compare the two sampled profiles in the journal'));
  assert(!p.story.includes('compare the two validated local entries in walking order'));
});
test('both boundary-contact entries retain model profiles without a validated walking comparison',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const [p]=append([],w,open,{...terrainStub(x=>7+x*.1),polygons:[tangent(6.2),tangent(13.7)]});
  assert.deepEqual(p.waterApproachBoundaryContacts,['Primary','Alternative']);
  assert(p.approachProfile.length>0&&p.alternativeApproachProfile.length>0);
  assert(!p.story.includes('Alternative validated local entry:'));
  assert(p.story.includes('compare the two sampled profiles in the journal'));
  assert(!p.story.includes('compare the two validated local entries in walking order'));
});

test('distant invalid Lake Union topology qualifies independent shoreline checks without blocking clear entries',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const valid={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const detached=[[40,40],[42,40],[42,42],[40,42],[40,40]];
  const bad={...valid,holes:[detached]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[bad]});
  assert.equal(p.waterCheckStatus,'partial');
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterApproachConflicts,undefined);
  assert.equal(modelEntry(p).label,'Primary');
  assert(p.story.includes('Remaining local entry candidates after partial mapped-water checks: 2; 12 m'));
});
test('overlapping distant Lake Union parts qualify the evidence but keep local paths',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const a={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const b={...a,outer:[[10,25],[40,25],[40,35],[10,35],[10,25]]};
  for(const polygons of [[a,b],[b,a]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.waterApproachConflicts,undefined);
    assert.equal(modelEntry(p).label,'Primary');
  }
});

test('invalid non-Lake Union topology at the closest edge qualifies the independent water check',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const detached=[[40,40],[42,40],[42,42],[40,42],[40,40]];
  // The second body reaches the nearest mapped edge but neither local entry.
  const other={name:'Other water',level:5.669,outer:[[8,19],[12,19],[12,21],[8,21],[8,19]],holes:[detached]};
  for(const polygons of [[lake,other],[other,lake]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.waterApproachConflicts,undefined);
    assert.equal(modelEntry(p).label,'Primary');
    assert(p.story.includes('Remaining local entry candidates after partial mapped-water checks: 2; 12 m'));
  }
});
test('invalid topology touching the closest edge is not hidden by the boundary-contact early return',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const outer=[[10,19],[12,19],[12,21],[10,21],[10,19]];
  const hole=[[10,19.5],[11,19.5],[11,20.5],[10,20.5],[10,19.5]];
  const other={name:'Other water',level:5.669,outer,holes:[hole]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert.equal(p.waterCheckStatus,'partial');
  assert.equal(p.waterEvidence,undefined);
  assert.equal(p.waterApproachConflicts,undefined);
  assert.equal(modelEntry(p).label,'Primary');
});

test('unresolved topology at a distant part of the fixed edge qualifies its axis evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const other={name:'Other water',level:5.669,outer:[[25,19],[27,19],[27,21],[25,21],[25,19]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const polygons of [[lake,other],[other,lake]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,20);
    assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,undefined);
    assert.equal(p.waterApproachConflicts,undefined);
    assert(!p.story.includes('sampled distance to this same mapped edge'));
  }
});
test('known seam ordering cannot mask invalid topology on the same fixed edge',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const seam={name:'Other water',level:5.669,outer:[[1,19],[3,19],[3,21],[1,21],[1,19]],holes:[]};
  const bad={...seam,outer:[[25,19],[27,19],[27,21],[25,21],[25,19]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const polygons of [[lake,seam,bad],[bad,lake,seam]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,undefined);
    assert.equal(p.waterApproachConflicts,undefined);
  }
});

test('known sampled water crossing cannot hide another locally invalid polygon',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const wet={name:'Other water',level:5.669,outer:[[5.5,-1],[7.5,-1],[7.5,1],[5.5,1],[5.5,-1]],holes:[]};
  const invalid={...wet,holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const polygons of [[wet,invalid],[invalid,wet]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert.equal(modelEntry(p).label,'Alternative');
    assert(p.story.includes('after partial mapped-water checks'));
  }
});
test('between-sample water crossing cannot mask later unresolved local topology',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const wet={name:'Other water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const invalid={...wet,outer:[[8.2,-1],[8.3,-1],[8.3,1],[8.2,1],[8.2,-1]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const polygons of [[wet,invalid],[invalid,wet]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.deepEqual(p.waterApproachConflicts,['Primary']);
    assert.equal(modelEntry(p).label,'Alternative');
  }
});

test('known nearest shoreline seam cannot mask later invalid topology at the same point',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const seam={name:'Other water',level:5.669,outer:[[8,19],[12,19],[12,21],[8,21],[8,19]],holes:[]};
  const bad={...seam,holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const polygons of [[lake,seam,bad],[lake,bad,seam]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.waterApproachConflicts,undefined);
  }
});
test('a seam at one equally near point cannot mask invalid topology at another',()=>{
  const w={...world,roads:[{...water,points:[[-10,0],[10,0]]}]};
  const north={name:'Lake Union',level:5.669,outer:[[-4,-18],[4,-18],[4,-8],[-4,-8],[-4,-18]],holes:[]};
  const east={name:'Lake Union',level:5.669,outer:[[8,-4],[18,-4],[18,4],[8,4],[8,-4]],holes:[]};
  const seam={name:'Other water',level:5.669,outer:[[-2,-9],[2,-9],[2,-7],[-2,-7],[-2,-9]],holes:[]};
  const bad={name:'Other water',level:5.669,outer:[[7.9,-2],[9,-2],[9,2],[7.9,2],[7.9,-2]],holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const polygons of [[north,east,seam,bad],[east,north,bad,seam]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.waterApproachConflicts,undefined);
  }
});


test('numerical near-contact between DEM samples qualifies the mapped entry without inventing wet ground',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  // Synthetic numerical stress: the 0.05 micrometre offset is far below
  // the imported NHD millimetre scale, not a new real-world water width.
  const z=5e-8;
  const edge={name:'Other water',level:5.669,outer:[[6.2,z],[6.3,z],[6.3,1],[6.2,1],[6.2,z]],holes:[]};
  for(const outer of [edge.outer,edge.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{...edge,outer}]});
    assert.deepEqual(p.waterApproachBoundaryContacts,['Primary']);
    assert.equal(p.waterApproachConflicts,undefined);
    assert.equal(modelEntry(p).label,'Alternative');
  }
});
test('a separate mapped boundary two millimetres away remains contact-free',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const z=.002;
  const edge={name:'Other water',level:5.669,outer:[[6.2,z],[6.3,z],[6.3,1],[6.2,1],[6.2,z]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[edge]});
  assert.equal(p.waterApproachBoundaryContacts,undefined);
  assert.equal(p.waterApproachConflicts,undefined);
  assert.equal(modelEntry(p).label,'Primary');
});


test('nearest shoreline numerical near-seam is not reported as a dry edge',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const z=20-5e-8;
  const other={name:'Other water',level:5.669,outer:[[8,18],[12,18],[12,z],[8,z],[8,18]],holes:[]};
  for(const polygons of [[lake,other],[other,lake]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterEvidence,undefined);
    assert.equal(p.waterApproachConflicts,undefined);
  }
});
test('fixed shoreline edge uses the same numerical near-contact guard as walking profiles',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  for(const gap of [5e-8,.002]){
    const z=20-gap;
    const other={name:'Other water',level:5.669,outer:[[24,18],[26,18],[26,z],[24,z],[24,18]],holes:[]};
    for(const polygons of [[lake,other],[other,lake]]){
      const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
      assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,20);
      assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,gap<1e-7?undefined:90);
      assert.equal(p.waterApproachConflicts,undefined);
    }
  }
});

test('all boundary-contact entries use a desk-based objective while preserving model candidates',()=>{
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  for(const road of [trail,water,sidewalk]){
    const w={...world,roads:[{...road,points:[[0,0],[20,0]]}]};
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[tangent(6.2),tangent(13.7)]});
    assert.deepEqual(p.waterApproachBoundaryContacts,['Primary','Alternative']);
    assert.equal(modelEntry(p),null);
    assert(p.approachProfile.length>0&&p.alternativeApproachProfile.length>0);
    assert(p.story.startsWith('Desk-based field review: '+p.name));
    assert(p.story.includes('no contact-free local entry was identified'));
  }
});
test('remaining boundary-contact candidate after a crossing is for model review only',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const wet={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const tangent={level:5.669,outer:[[13.7,0],[13.8,0],[13.8,1],[13.7,1],[13.7,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[wet,tangent]});
  assert.deepEqual(p.waterApproachConflicts,['Primary']);
  assert.deepEqual(p.waterApproachBoundaryContacts,['Alternative']);
  assert.equal(modelEntry(p),null);
  assert(p.alternativeApproachProfile.length>0);
  assert(p.story.startsWith('Desk-based field review: '+p.name));
  assert(p.story.includes('retained for model review only'));
  assert(!p.story.includes('use only the alternative mapped approach'));
});

test('boundary-contact-only entries never expose a polyline for route consumers',()=>{
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  for(const polygons of [[tangent(6.2),tangent(13.7)],[tangent(13.7),tangent(6.2)]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(modelEntry(p),null);
    assert(p.approach.points.length>=2&&p.alternativeApproach.points.length>=2);
    assert(p.story.includes('Local entry guidance withheld: remaining model candidates'));
  }
});


test('boundary contact with a clear alternative preserves observations but withholds walking comparisons',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(x=>7+x*.1),polygons:[tangent]});
  assert.equal(modelEntry(p).label,'Alternative');
  assert(!p.story.includes('Mapped final-leg walking heading:'));
  assert(p.story.includes('Alternative final-leg walking heading:'));
  assert(!p.story.includes('Cumulative ascent comparison:'));
  assert(!p.story.includes('Field task: compare cumulative ascent'));
  assert(p.story.includes('Compare the sampled grades and ascent in the journal only.'));
  assert(p.approachProfile.length>0&&p.alternativeApproachProfile.length>0);
});
test('contact-only desk review cannot include interior relief walking tasks or arrival headings',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const [p]=append([],w,open,{...terrainStub(x=>7+.2*Math.cos((x-7)*Math.PI/3)),polygons:[tangent(6.2),tangent(13.7)]});
  assert.equal(modelEntry(p),null);
  assert(!p.story.includes('Mapped final-leg walking heading:'));
  assert(!p.story.includes('Alternative final-leg walking heading:'));
  assert(!p.story.includes('Field task: compare cumulative ascent'));
  assert(!p.story.includes('Field task: compare interior relief'));
  assert(p.story.includes('Interior relief is a model observation only.'));
  assert(p.approachProfile.length>0&&p.alternativeApproachProfile.length>0);
});

test('shoreline comparisons exclude contact-only entry but retain its elevation profile',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const tangent={name:'Other water',level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  for(const polygons of [[lake,tangent],[tangent,lake]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(modelEntry(p).label,'Alternative');
    assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,90);
    assert(!p.story.includes('Primary final-leg heading differs from this mapped edge axis'));
    assert(!p.story.includes('Primary sampled distance to this same mapped edge'));
    assert(!p.story.includes('Primary entry-to-checkpoint distance to this edge'));
    assert(p.story.includes('Alternative final-leg heading differs from this mapped edge axis'));
    assert(p.story.includes('Alternative sampled distance to this same mapped edge'));
    assert(p.approachProfile.length>0);
    assert(p.story.includes('sampled elevations remain available for desk review'));
  }
});
test('desk-only shoreline review withholds both entries from directional comparisons',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,tangent(6.2),tangent(13.7)]});
  assert.equal(modelEntry(p),null);
  assert.equal(p.waterEvidence.mappedBoundaryAxisDegrees,90);
  assert(!p.story.includes('final-leg heading differs from this mapped edge axis'));
  assert(!p.story.includes('sampled distance to this same mapped edge'));
  assert(!p.story.includes('entry-to-checkpoint distance to this edge'));
  assert(p.story.includes('Model ground minus water elevation:'));
  assert(p.approachProfile.length>0&&p.alternativeApproachProfile.length>0);
});


test('mapped-way sample coverage is distinct from guideable chainage after boundary contact',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,18],[40,18],[40,30],[-20,30],[-20,18]],holes:[]};
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const crossing={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  for(const [polygons,count,label] of [[[tangent(6.2)],1,'Alternative'],[[tangent(13.7)],1,'Primary'],[[tangent(6.2),tangent(13.7)],0,null],[[crossing,tangent(13.7)],0,null]]){
    for(const ordered of [polygons,polygons.slice().reverse()]){
      const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,...ordered]});
      assert.equal(modelEntry(p)?.label??null,label);
      assert.equal(p.mappedWayExtent.localEntryCount,2);
      assert.equal(p.mappedWayExtent.sampledWayChainageMetres,12);
      assert(p.story.includes('Remaining local entry candidates after mapped-water checks: '+count+'; '+count*6+' m'));
    }
  }
});
test('alternative boundary-contact desk sample does not publish a compass direction',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const tangent={level:5.669,outer:[[13.7,0],[13.8,0],[13.8,1],[13.7,1],[13.7,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[tangent]});
  assert.equal(modelEntry(p).label,'Primary');
  assert(Number.isInteger(p.alternativeApproach.entryBearingDegrees));
  assert(p.story.includes('Alternative model candidate with unresolved mapped boundary contact: maximum sampled grade'));
  assert(!p.story.includes('Alternative final-leg walking heading:'));
});


test('waterfront datum exercise identifies samples on both sides without implying inundation',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const h=x=>5.4+Math.abs(x-10)*.1;
  const [p]=append([],w,open,{...terrainStub(h),polygons:[lake]});
  for(const label of ['Primary','Alternative'])assert(p.story.includes(label+' sampled elevations straddle the model water datum at 0.1 m precision; this does not establish inundation or water access.'));
  const [near]=append([],w,open,{...terrainStub(x=>5.65+Math.abs(x-10)*.1),polygons:[lake]});
  assert(!near.story.includes('straddle the model water datum'));
});
test('datum exercise labels boundary-contact profile as desk-only and excludes a crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  const crossing={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const h=x=>5.4+Math.abs(x-10)*.1;
  const [p]=append([],w,open,{...terrainStub(h),polygons:[lake,tangent]});
  assert.equal(modelEntry(p).label,'Alternative');
  assert(p.story.includes('Primary desk-only sampled elevations straddle'));
  assert(p.story.includes('Alternative sampled elevations straddle'));
  const [q]=append([],w,open,{...terrainStub(h),polygons:[lake,crossing]});
  assert(!q.story.includes('Primary sampled elevations straddle'));
  assert(!q.story.includes('Primary desk-only sampled elevations straddle'));
  assert(q.story.includes('Alternative sampled elevations straddle'));
});
test('datum transition brackets retain near-zero samples without inventing an exact crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const h=x=>5.669+Math.max(-.2,Math.min(.2,(Math.abs(x-10)-3)*.08));
  const [p]=append([],w,open,{...terrainStub(h),polygons:[lake]});
  for(const label of ['Primary','Alternative'])assert(p.story.includes(label+' first sampled datum-transition bracket: 2.0–4.0 m from its entry. The exact transition location is unresolved; this is not a shoreline position.'),p.story.match(/[^.]*first sampled datum-transition bracket:[^.]*\.[0-9]–[0-9.]+ m from its entry/g)?.join('; '));
});
test('datum transition bracket is desk-only on contact, absent for a conflicting or one-sided profile',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  const crossing={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const h=x=>5.4+Math.abs(x-10)*.1;
  const [a]=append([],w,open,{...terrainStub(h),polygons:[lake,tangent]});
  assert(a.story.includes('Primary desk-only first sampled datum-transition bracket:'));
  assert(a.story.includes('Alternative first sampled datum-transition bracket:'));
  const [b]=append([],w,open,{...terrainStub(h),polygons:[lake,crossing]});
  assert(!/Primary (desk-only )?first sampled datum-transition bracket:/.test(b.story));
  assert(b.story.includes('Alternative first sampled datum-transition bracket:'));
  const [c]=append([],w,open,{...terrainStub(()=>6),polygons:[lake]});
  assert(!c.story.includes('first sampled datum-transition bracket:'));
});


test('repeated datum reversals count nonzero observations, not near-zero runs',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const h=x=>5.669+.08*Math.cos((6-Math.abs(x-10))*Math.PI/2);
  const [p]=append([],w,open,{...terrainStub(h),polygons:[lake]});
  for(const label of ['Primary','Alternative'])assert(p.story.includes(label+' sampled datum reversals: 3.'),p.story);
  assert(p.story.includes('not a count of actual shoreline crossings'));
});
test('datum reversals preserve desk-only status and exclude conflicting entries',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  const crossing={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const h=x=>5.669+.08*Math.cos((6-Math.abs(x-10))*Math.PI/2);
  const [p]=append([],w,open,{...terrainStub(h),polygons:[lake,tangent]});
  assert(p.story.includes('Primary desk-only sampled datum reversals: 3.'));
  assert(p.story.includes('Alternative sampled datum reversals: 3.'));
  const [q]=append([],w,open,{...terrainStub(h),polygons:[lake,crossing]});
  assert(!/Primary (desk-only )?sampled datum reversals:/.test(q.story));
  assert(q.story.includes('Alternative sampled datum reversals: 3.'));
});

test('datum tally accounts for every interpolated observation at display precision',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(x=>5.669+(Math.abs(x-10)-3)*.04),polygons:[lake]});
  for(const [label,profile] of [['Primary',p.approachProfile],['Alternative',p.alternativeApproachProfile]]){
    const m=p.story.match(new RegExp(label+' datum sample tally: (\\d+) below, (\\d+) indistinguishable at 0.1 m precision, (\\d+) above'));
    assert(m,p.story);
    assert.equal(Number(m[1])+Number(m[2])+Number(m[3]),profile.length);
    assert(Number(m[1])>0&&Number(m[2])>0&&Number(m[3])>0);
  }
});
test('one-sided or datum-equal profiles retain tally; contact is desk-only and crossing excluded',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  const crossing={level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const [a]=append([],w,open,{...terrainStub(()=>5.669),polygons:[lake,tangent]});
  assert(a.story.includes('Primary desk-only datum sample tally: 0 below, '+a.approachProfile.length+' indistinguishable at 0.1 m precision, 0 above'));
  assert(a.story.includes('Alternative datum sample tally: 0 below, '+a.alternativeApproachProfile.length+' indistinguishable at 0.1 m precision, 0 above'));
  const [b]=append([],w,open,{...terrainStub(()=>6),polygons:[lake,crossing]});
  assert(!/Primary (desk-only )?datum sample tally:/.test(b.story));
  assert(b.story.includes('Alternative datum sample tally: 0 below, 0 indistinguishable at 0.1 m precision, '+b.alternativeApproachProfile.length+' above'));
});


test('journal compares descending grades separately from uphill and absolute grades',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+(x-10)*(x<=10?.05:.15)));
  assert(p.story.includes('Downhill comparison: Primary entry has a 15.0 percentage point lower maximum sampled downhill grade.'));
  const [q]=append([],gradeWorld,open,terrainStub(x=>6-(x-10)*(x<=10?.05:.15)));
  assert(q.story.includes('Downhill comparison: Alternative entry has a 5.0 percentage point lower maximum sampled downhill grade.'));
  const [tie]=append([],gradeWorld,open,terrainStub(()=>7));
  assert(tie.story.includes('Downhill comparison: maximum sampled downhill grades match at the displayed precision.'));
});
test('downhill comparison is withheld without two contact-free entries',()=>{
  const [one]=append([],gradeWorld,x=>x>11.5,terrainStub(()=>7));
  assert(one);assert(!one.story.includes('Downhill comparison:'));
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  const [contact]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,tangent]});
  assert(contact.waterApproachBoundaryContacts?.length);
  assert(!contact.story.includes('Downhill comparison:'));
});


test('bioswale research requires an available mapped water elevation reference',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,terrainStub(()=>7));
  assert(p.story.includes('vegetated bioswale'));
  assert(p.story.includes('Desk research: record the missing mapped water elevation reference'));
  assert(!p.story.includes('Compare the mapped land and water elevations;'));
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(q.waterEvidence);
  assert(q.story.includes('Compare the mapped land and water elevations;'));
});
test('bioswale research remains desk-only when both local entries touch mapped water',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,tangent(6.2),tangent(13.7)]});
  assert(p.waterEvidence);
  assert.equal(modelEntry(p),null);
  assert(p.story.includes('Desk research: compare the mapped land and water elevations in the journal only'));
  assert(!p.story.includes('Compare the mapped land and water elevations;'));
});


test('bioswale task stays desk-only when a partial NHD check preserves a valid point observation',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const other={name:'Other water',level:5.669,outer:[[25,19],[27,19],[27,21],[25,21],[25,19]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert(p.waterEvidence);assert(modelEntry(p));
  assert.equal(p.waterCheckStatus,'partial');
  assert(p.story.includes('Desk research: the independent NHD polygon check is incomplete.'));
  assert(!p.story.includes('Compare the mapped land and water elevations;'));
});
test('bioswale task stays desk-only on incomplete local topology with an alternative entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const other={name:'Other water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert(p.waterEvidence);assert.equal(modelEntry(p).label,'Alternative');
  assert.equal(p.waterCheckStatus,'partial');
  assert(p.story.includes('Desk research: the independent NHD polygon check is incomplete.'));
  assert(!p.story.includes('Compare the mapped land and water elevations;'));
});

test('partial NHD evidence keeps fixed-edge research tasks in the journal',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const other={name:'Other water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,other]});
  assert(p.waterEvidence);assert(Number.isInteger(p.waterEvidence.mappedBoundaryAxisDegrees));
  assert.equal(modelEntry(p).label,'Alternative');
  assert.equal(p.waterCheckStatus,'partial');
  assert(p.story.includes('Desk research: compare the sampled path headings'));
  assert(p.story.includes('Desk research: examine the sampled distances'));
  assert(p.story.includes('Desk research: compare the model ground and water elevation references'));
  assert(!p.story.includes('Field task: compare contact-free candidate path headings'));
  assert(!p.story.includes('Field task: examine how contact-free candidate paths'));
  assert(!p.story.includes('Field task: compare the two elevation references'));
});
test('complete NHD evidence preserves the fixed-edge field tasks',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(p.waterCheckStatus,'mapped-records');
  assert(p.story.includes('Field task: compare contact-free candidate path headings'));
  assert(p.story.includes('Field task: examine how contact-free candidate paths'));
  assert(p.story.includes('Field task: compare the two elevation references'));
});

test('incomplete waterfront checks keep grade, relief and steep-interval tasks in the journal',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const h=x=>x<=10?6+.08*Math.max(0,3-Math.abs(x-7)):6-.12*Math.max(0,3-Math.abs(x-13));
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const unresolved={name:'Other water',level:5.669,outer:[[25,19],[27,19],[27,21],[25,21],[25,19]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const terrain of [terrainStub(h),{...terrainStub(h),polygons:[lake,unresolved]}]){
    const [p]=append([],w,open,terrain);
    assert(modelEntry(p));
    assert(p.approachProfile.length&&p.alternativeApproachProfile.length);
    assert(p.story.includes('Primary sampled crest:'));
    assert(p.story.includes('Desk research: compare cumulative ascent'));
    assert(p.story.includes('Desk research: compare interior relief'));
    assert(p.story.includes('Desk research: compare the two sampled steep intervals'));
    assert(!p.story.includes('Field task: compare cumulative ascent'));
    assert(!p.story.includes('Field task: compare interior relief'));
    assert(!p.story.includes('Field task: compare the two validated local entries'));
  }
  const [q]=append([],w,open,{...terrainStub(h),polygons:[lake]});
  assert(q.story.includes('Field task: compare cumulative ascent'));
  assert(q.story.includes('Field task: compare interior relief'));
  assert(q.story.includes('Field task: compare the two validated local entries'));
});
test('water elevation exercise is desk-only when all local entries touch the boundary',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,tangent(6.2),tangent(13.7)]});
  assert(p.waterEvidence);assert.equal(modelEntry(p),null);
  assert(p.story.includes('Desk research: record the model ground and water elevation references in the journal only'));
  assert(!p.story.includes('Field task:'));
});

test('incomplete waterfront evidence replaces the original visit objective even with a surviving model entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const unresolved={name:'Other water',level:5.669,outer:[[25,19],[27,19],[27,21],[25,21],[25,19]],holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const terrain of [terrainStub(()=>7),{...terrainStub(()=>7),polygons:[lake,unresolved]}]){
    const [p]=append([],w,open,terrain);
    assert(modelEntry(p));
    assert(p.story.startsWith('Desk-based waterfront review: '+p.name));
    assert(!p.story.includes('Collect a virtual shoreline observation'));
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.story.includes('Model field notes (NAVD88)'));
  }
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(q.story.startsWith('Collect a virtual shoreline observation'));
  assert(q.story.includes('Follow the mapped path'));
});
test('partial water check with a conflicting primary retains the alternative for model review without instructing a visit',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const unresolved={name:'Other water',level:5.669,outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,unresolved]});
  assert.equal(p.waterCheckStatus,'partial');
  assert.equal(modelEntry(p).label,'Alternative');
  assert(p.story.includes('Alternative local candidate retained for model review only'));
  assert(!p.story.includes('Local entry guidance: use only'));
  assert(p.approachProfile.length&&p.alternativeApproachProfile.length);
});

test('incomplete waterfront evidence never publishes a navigation polyline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const unresolved={name:'Other water',level:5.669,outer:[[25,19],[27,19],[27,21],[25,21],[25,19]],
    holes:[[[40,40],[42,40],[42,42],[40,42],[40,40]]]};
  for(const terrain of [terrainStub(()=>7),{...terrainStub(()=>7),polygons:[lake,unresolved]}]){
    const [p]=append([],w,open,terrain);
    assert.equal(p.localEntryGuidance,null);
    assert(p.localEntryCandidate?.points.length>=2);
    assert(p.approachProfile.length);
    assert(p.story.startsWith('Desk-based waterfront review:'));
  }
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(q.localEntryGuidance?.points.length>=2);
  assert.equal(q.localEntryCandidate,undefined);
});
test('non-waterfront discoveries retain their existing navigation interface',()=>{
  const [p]=append([], {...world,roads:[trail]},open,terrainStub());
  assert(p.localEntryGuidance?.points.length>=2);
  assert.equal(p.localEntryCandidate,undefined);
});


test('research mode distinguishes a journal landmark from a navigable field candidate',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const [desk]=append([],w,open,terrainStub(()=>7));
  assert.equal(desk.researchMode,'journal');
  assert.equal(desk.localEntryGuidance,null);
  assert(desk.localEntryCandidate.points.length>=2);
  assert(desk.approachProfile.length);
  const [field]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(field.researchMode,'field');
  assert(field.localEntryGuidance.points.length>=2);
  const [trailField]=append([],{...world,roads:[trail]},open,terrainStub());
  assert.equal(trailField.researchMode,'field');
  assert(trailField.localEntryGuidance);
  const tangent=x=>({level:5.669,outer:[[x,0],[x+.1,0],[x+.1,1],[x,1],[x,0]],holes:[]});
  const [contact]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,tangent(6.2),tangent(13.7)]});
  assert.equal(contact.researchMode,'journal');
  assert.equal(contact.localEntryGuidance,null);
  assert(contact.approachProfile.length&&contact.alternativeApproachProfile.length);
});

test('partial NHD with boundary contact labels the remaining entry as journal evidence only',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const tangent={level:5.669,outer:[[6.2,0],[6.3,0],[6.3,1],[6.2,1],[6.2,0]],holes:[]};
  const unresolved={level:5.669,outer:[[40,40],[42,40],[42,42],[40,42],[40,40]],holes:null};
  const [desk]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,tangent,unresolved]});
  assert.equal(desk.waterCheckStatus,'partial');
  assert.deepEqual(desk.waterApproachBoundaryContacts,['Primary']);
  assert.equal(desk.localEntryCandidate.label,'Alternative');
  assert.equal(desk.localEntryGuidance,null);
  assert(desk.story.includes('Local candidate for journal review: alternative'));
  assert(!desk.story.includes('Local entry preference:'));
  const [field]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,tangent]});
  assert.equal(field.waterCheckStatus,'mapped-records');
  assert.equal(field.localEntryGuidance.label,'Alternative');
  assert(field.story.includes('Local entry preference: alternative'));
});

test('Waterway 15 requires a named Lake Union polygon for field guidance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const other={name:'Other water',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[other]});
  assert.equal(p.waterCheckStatus,'partial');
  assert.equal(p.waterDatumIssue,'missing-lake-union');
  assert.equal(p.researchMode,'journal');
  assert.equal(p.localEntryGuidance,null);
  assert(p.localEntryCandidate.points.length>=2);
  assert(!p.waterEvidence);
  assert(p.story.includes('no named Lake Union polygon is available'));
  assert(!p.story.includes('Follow the mapped path'));
});
test('inconsistent Lake Union model levels retain evidence but withhold field guidance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const other={...lake,level:6,outer:lake.outer.map(([x,z])=>[x+50,z])};
  for(const polygons of [[lake,other],[{...lake,level:NaN}]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.waterCheckStatus,'partial');
    assert.equal(p.waterDatumIssue,'invalid-lake-union-level');
    assert.equal(p.researchMode,'journal');
    assert.equal(p.localEntryGuidance,null);
    assert(p.localEntryCandidate.points.length>=2);
    assert(p.story.includes('model water levels are missing or inconsistent'));
    assert(!p.waterEvidence);
  }
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(q.researchMode,'field');assert(q.waterEvidence);
});


test('missing level in a geometrically valid unrelated water record makes waterfront guidance journal-only',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const other={name:'Other water',outer:[[40,40],[42,40],[42,42],[40,42],[40,40]],holes:[]};
  for(const level of [undefined,null,NaN,Infinity,'7']){
    for(const polygons of [[lake,{...other,level}],[{...other,level},lake]]){
      const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
      assert.equal(p.waterCheckStatus,'partial');
      assert.equal(p.waterDatumIssue,'invalid-other-water-level');
      assert.equal(p.researchMode,'journal');
      assert.equal(p.localEntryGuidance,null);
      assert(p.localEntryCandidate.points.length>=2);
      assert(p.approachProfile.length);
      assert.equal(p.waterEvidence,undefined);
      assert(p.story.includes('another mapped water record lacks a finite model water level'));
      assert(!p.story.includes('Follow the mapped path'));
    }
  }
  const [q]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,{...other,level:7}]});
  assert.equal(q.researchMode,'field');assert(q.waterEvidence);
});
test('missing unrelated datum does not conceal its mapped crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,20],[30,20],[30,30],[0,30],[0,20]],holes:[]};
  const crossing={name:'Other water',outer:[[6.2,-1],[6.3,-1],[6.3,1],[6.2,1],[6.2,-1]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake,crossing]});
  assert.deepEqual(p.waterApproachConflicts,['Primary']);
  assert.equal(p.waterCheckStatus,'partial');
  assert.equal(p.localEntryCandidate.label,'Alternative');
  assert.equal(p.localEntryGuidance,null);
  assert.equal(p.researchMode,'journal');
  assert(p.approachProfile.length&&p.alternativeApproachProfile.length);
});
