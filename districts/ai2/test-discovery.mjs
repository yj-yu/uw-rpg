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
  assert.deepEqual(p.mapEvidence,{url:'https://www.openstreetmap.org/way/163631468',surface:'asphalt',segregated:'no'});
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


test('mapped former railway is a heritage clue, not a closed highway',()=>{
  const mapped={...trail,tags:{...trail.tags,railway:'abandoned',bicycle:'designated',segregated:'no',surface:'asphalt',incline:'0.7%'}};
  const w={...world,roads:[mapped]};
  const [p]=append([],w,open,terrainStub(()=>7));
  const [baseline]=append([],{...world,roads:[trail]},open,terrainStub(()=>7));
  assert.equal(p.name,baseline.name);
  assert.deepEqual([p.x,p.z,p.osmId],[baseline.x,baseline.z,baseline.osmId]);
  assert(p.story.includes('railway=abandoned'));
  assert(p.story.includes('does not mean the cycleway is closed'));
  assert.deepEqual(select({...w,roads:[{...mapped,tags:{...mapped.tags,'abandoned:highway':'cycleway'}}]},open,()=>7),[]);
});
test('west rail-trail fallback exposes its own mapped heritage without changing reward identity',()=>{
  const [p]=append([],{...world,roads:[west]},open,terrainStub(()=>7));
  assert.equal(p.name,select({...world,roads:[trail]},open,()=>7)[0].name);
  assert.equal(p.osmId,west.id);
  assert(p.story.includes('railtrail=yes'));
  assert(!p.story.includes('railway=abandoned'));
});
test('no heritage claim when a mapped trail lacks affirmative rail tags',()=>{
  for(const tags of [{},{railtrail:'no',railway:'disused'},{railtrail:'unknown'}]){
    const [p]=append([],{...world,roads:[{...trail,tags:{...trail.tags,...tags}}]},open,terrainStub(()=>7));
    assert(!p.story.includes('railway=abandoned'));
    assert(!p.story.includes('railtrail=yes'));
  }
});


test('mapped shared trail supplies a field task without changing checkpoint or reward identity',()=>{
  const mapped={...trail,tags:{...trail.tags,bicycle:'designated',segregated:'no'}};
  const [p]=append([],{...world,roads:[mapped]},open,terrainStub(()=>7));
  const [baseline]=append([],{...world,roads:[trail]},open,terrainStub(()=>7));
  assert.deepEqual([p.name,p.osmId,p.x,p.z],[baseline.name,baseline.osmId,baseline.x,baseline.z]);
  assert.equal(p.mapEvidence.segregated,'no');
  assert(p.story.includes('mapped shared walking and cycling corridor'));
  assert(p.story.includes('does not establish current markings or traffic conditions'));
});
test('separated mapped trail describes evidence, not a physical barrier',()=>{
  const mapped={...trail,tags:{...trail.tags,bicycle:'designated',segregated:'yes'}};
  const [p]=append([],{...world,roads:[mapped]},open,terrainStub(()=>7));
  assert.equal(p.mapEvidence.segregated,'yes');
  assert(p.story.includes('mapped separation of walking and cycling space'));
  assert(!p.story.includes('mapped shared walking and cycling corridor'));
  assert(p.story.includes('does not establish current markings or physical barriers'));
});
test('unknown segregation or missing designations do not assert shared or separated layout',()=>{
  for(const tags of [{bicycle:'designated'},{bicycle:'designated',segregated:'unknown'},{bicycle:'yes',segregated:'no'},{bicycle:'designated',foot:'yes',segregated:'yes'}]){
    const [p]=append([],{...world,roads:[{...trail,tags:{...trail.tags,...tags}}]},open,terrainStub(()=>7));
    assert.equal(p.mapEvidence.segregated,undefined);
    assert(!p.story.includes('OSM segregated='));
  }
});
test('fallback mapped way carries its own shared-use observation',()=>{
  const mapped={...west,tags:{...west.tags,bicycle:'designated',foot:'designated',segregated:'no'}};
  const [p]=append([],{...world,roads:[mapped]},open,terrainStub(()=>7));
  assert.equal(p.osmId,west.id);
  assert.equal(p.mapEvidence.segregated,'no');
  assert(p.story.includes('mapped shared walking and cycling corridor'));
});


test('Northlake surface comparison links only two validated mapped checkpoints',()=>{
  const mappedWater={...water,tags:{...water.tags,surface:'gravel',width:'2'}};
  const w={...world,roads:[mappedWater,sidewalk]};
  const targets=append([],w,open,terrainStub(()=>7));
  assert.equal(targets.length,2);
  const [a,b]=targets;
  assert(a.story.includes('mapped gravel surface with the concrete at the Northlake Sidewalk checkpoint'));
  assert(b.story.includes('mapped concrete surface with the gravel at the Waterway 15 checkpoint'));
  assert(a.story.includes('do not establish traction, accessibility, or a connecting route'));
  assert(b.story.includes('do not establish traction, accessibility, or a connecting route'));
  const baseline=select(w,open,()=>7);
  assert.deepEqual(targets.map(p=>[p.name,p.osmId,p.x,p.z]),baseline.map(p=>[p.name,p.osmId,p.x,p.z]));
  assert.deepEqual(append([], {...w,roads:[sidewalk,mappedWater]},open,terrainStub(()=>7)),targets);
});
test('surface comparison is absent if either mapped surface is unknown or changed',()=>{
  for(const roads of [[water,sidewalk],[{...water,tags:{...water.tags,surface:'paved'}},sidewalk],[{...water,tags:{...water.tags,surface:'gravel'}},{...sidewalk,tags:{...sidewalk.tags,surface:'unknown'}}]]){
    const targets=append([], {...world,roads},open,terrainStub(()=>7));
    assert.equal(targets.length,2);
    assert(targets.every(t=>!t.story.includes('Field comparison:')));
  }
});
test('surface comparison never references a blocked or reserved peer checkpoint',()=>{
  const w={...world,roads:[{...water,tags:{...water.tags,surface:'gravel'}},sidewalk]};
  const blocked=append([],w,(x,z)=>z<130,terrainStub(()=>7));
  assert.equal(blocked.length,1);
  assert.equal(blocked[0].osmId,66775791);
  assert(!blocked[0].story.includes('Field comparison:'));
  const [a,b]=select(w,open,()=>7);
  const reserved=append([{name:b.name,x:b.x,z:b.z}],w,open,terrainStub(()=>7));
  assert.equal(reserved.length,1);
  assert.equal(reserved[0].name,a.name);
  assert(!reserved[0].story.includes('Field comparison:'));
});

test('sparse Lake Union exterior or interior rings withhold shoreline evidence without losing quests',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[0,8],[20,8],[20,20],[0,20],[0,8]];
  const hole=[[2,10],[4,10],[4,12],[2,12],[2,10]];
  const sparseOuter=outer.slice(),sparseHole=hole.slice();delete sparseOuter[2];delete sparseHole[2];
  const lake={name:'Lake Union',level:5.669,outer,holes:[]};
  const sparseHoles=Array(1);
  for(const polygons of [[{...lake,outer:sparseOuter}],[{...lake,holes:[sparseHole]}],[{...lake,holes:sparseHoles}]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.osmId,water.id);
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
  assert.equal(append([],w,open,{...terrainStub(()=>7),polygons:[lake]})[0].waterEvidence.mappedBoundaryDistanceMetres,8);
});
test('incomplete polygon list cannot masquerade as a complete shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const sparse=[lake,,];
  for(const polygons of [sparse,[null,lake],[lake,undefined]]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert.equal(p.osmId,water.id);
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});

test('conditional bicycle access withholds shared-use interpretation but preserves the walking quest',()=>{
  const mapped={...trail,tags:{...trail.tags,bicycle:'designated',segregated:'no'}};
  const [baseline]=append([],{...world,roads:[mapped]},open,terrainStub(()=>7));
  assert(baseline.story.includes('mapped shared walking and cycling corridor'));
  for(const tags of [{'bicycle:conditional':'no @ (Mo-Fr 08:00-10:00)'},{'bicycle:conditional':null},{'bicycle:forward':'no'},{'bicycle:backward:conditional':'no @ (wet)'}]){
    const [p]=append([],{...world,roads:[{...mapped,tags:{...mapped.tags,...tags}}]},open,terrainStub(()=>7));
    assert.deepEqual([p.name,p.osmId,p.x,p.z],[baseline.name,baseline.osmId,baseline.x,baseline.z]);
    assert.equal(p.mapEvidence.segregated,undefined);
    assert(!p.story.includes('mapped shared walking and cycling corridor'));
  }
});
test('fallback with directional bicycle access remains a walking discovery without a separation claim',()=>{
  const mapped={...west,tags:{...west.tags,bicycle:'designated',foot:'designated',segregated:'yes','bicycle:backward':'no'}};
  const [p]=append([],{...world,roads:[mapped]},open,terrainStub(()=>7));
  assert.equal(p.osmId,west.id);
  assert.equal(p.mapEvidence.segregated,undefined);
  assert(!p.story.includes('mapped separation of walking and cycling space'));
  assert(p.story.includes('railtrail=yes'));
});

test('rail heritage map audit compares the actual two records without creating a second checkpoint',()=>{
  const primary={...trail,tags:{...trail.tags,railway:'abandoned',bicycle:'designated',segregated:'no',surface:'asphalt',incline:'0.7%'}};
  const w={...world,roads:[primary,west]};
  const [a]=append([],w,open,terrainStub(()=>7));
  const [baseline]=select(w,open,()=>7);
  assert.deepEqual([a.name,a.osmId,a.x,a.z],[baseline.name,baseline.osmId,baseline.x,baseline.z]);
  assert.deepEqual(a.railHeritageComparison,[
    {osmId:163631482,tag:'railway',value:'abandoned',url:'https://www.openstreetmap.org/way/163631482'},
    {osmId:163631468,tag:'railtrail',value:'yes',url:'https://www.openstreetmap.org/way/163631468'}
  ]);
  assert(a.story.includes('not a second checkpoint, a connecting route or evidence of surviving rails'));
  assert.equal(append([],w,open,terrainStub(()=>7)).length,1);
  assert.deepEqual(append([],{...w,roads:[west,primary]},open,terrainStub(()=>7)),[a]);
});
test('rail heritage audit follows the fallback without treating blocked primary as a second checkpoint',()=>{
  const primary={...trail,tags:{...trail.tags,railway:'abandoned'}};
  const w={...world,roads:[primary,west]};
  const [p]=append([],w,(x)=>x>-1330,terrainStub(()=>7));
  assert.equal(p.osmId,west.id);
  assert.equal(p.railHeritageComparison.length,2);
  assert(p.story.includes('comparison of map records'));
});
test('rail heritage audit withholds incomplete, duplicate, retired or retagged records',()=>{
  const primary={...trail,tags:{...trail.tags,railway:'abandoned'}};
  for(const roads of [[primary],[primary,west,west],
    [primary,{...west,tags:{...west.tags,railtrail:'no'}}],
    [primary,{...west,tags:{...west.tags,name:'Other Trail'}}],
    [primary,{...west,tags:{...west.tags,'abandoned:highway':'cycleway'}}],
    [primary,{...west,points:[west.points[0],null]}]]){
    const [p]=append([],{...world,roads},open,terrainStub(()=>7));
    assert.equal(p.railHeritageComparison,undefined);
    assert(!p.story.includes('Map audit:'));
    assert(p.story.includes('railway=abandoned'));
  }
});

test('mapped 0.7 percent trail incline becomes a comparative field task without changing checkpoint identity',()=>{
  const mapped={...trail,tags:{...trail.tags,incline:'0.7%'}};
  const terrain=terrainStub(x=>40+x*.02);
  const [a]=append([],{...world,roads:[mapped]},open,terrain);
  const [b]=append([],{...world,roads:[trail]},open,terrain);
  assert.deepEqual([a.name,a.osmId,a.x,a.z,a.observation],[b.name,b.osmId,b.x,b.z,b.observation]);
  assert(b.observation.maxSampledGradePercent>0);
  assert(a.story.includes('mapped way incline magnitude 0.7%'));
  assert(a.story.includes('local model maximum '+b.observation.maxSampledGradePercent.toFixed(1)+'%'));
  assert(a.story.includes('neither value verifies the other'));
  assert(!b.story.includes('Incline field task:'));
});
test('signed incline compares only magnitude and is invariant to mapped node direction',()=>{
  const mapped={...trail,tags:{...trail.tags,incline:'-0.7%'}};
  const terrain=terrainStub(()=>7);
  const [a]=append([],{...world,roads:[mapped]},open,terrain);
  const [b]=append([],{...world,roads:[{...mapped,points:mapped.points.slice().reverse()}]},open,terrain);
  assert(a.story.includes('mapped way incline magnitude 0.7%'));
  assert(a.story.includes('local model maximum 0.0%'));
  assert.equal(a.story,b.story);
});
test('ambiguous incline values and non-trail way tags do not produce a trail comparison',()=>{
  for(const incline of ['up','down','0.7%;1%','unknown','7', '9'.repeat(400)+'%']){
    const [a]=append([],{...world,roads:[{...trail,tags:{...trail.tags,incline}}]},open,terrainStub(()=>7));
    assert(!a.story.includes('Incline field task:'));
  }
  const [a]=append([],{...world,roads:[{...water,tags:{...water.tags,incline:'0.7%'}}]},open,terrainStub(()=>7));
  assert(!a.story.includes('Incline field task:'));
});


test('Waterway 15 width field task distinguishes mapped width from collision probe centers',()=>{
  const mapped={...water,tags:{...water.tags,width:'2',surface:'gravel'}};
  const w={...world,roads:[mapped]};
  const calls=[];
  const [a]=append([],w,(...args)=>{calls.push(args);return false},terrainStub(()=>7));
  const [b]=append([],{...world,roads:[water]},open,terrainStub(()=>7));
  assert.deepEqual([a.name,a.osmId,a.x,a.z,a.observation],[b.name,b.osmId,b.x,b.z,b.observation]);
  assert(a.story.includes('mapped path width 2 m with the 2 m span between opposite model clearance probe centers'));
  assert(a.story.includes('neither value establishes usable width or accessibility'));
  assert(calls.every(args=>args[2]===1));
  assert(!b.story.includes('Width field task:'));
});
test('width field task uses actual numeric metre tags and does not assume width from probes',()=>{
  for(const width of ['0.8','3.5 m']){
    const [p]=append([],{...world,roads:[{...water,tags:{...water.tags,width}}]},open,terrainStub(()=>7));
    assert(p.story.includes('mapped path width '+parseFloat(width)+' m with the 2 m span'));
  }
});
test('unknown, nonpositive, nonfinite or ambiguous widths do not create a width field task',()=>{
  for(const width of ['0','-2','2;3','2 ft','unknown','9'.repeat(400),null]){
    const [p]=append([],{...world,roads:[{...water,tags:{...water.tags,width}}]},open,terrainStub(()=>7));
    assert(!p.story.includes('Width field task:'));
  }
  const [p]=append([],{...world,roads:[{...trail,tags:{...trail.tags,width:'2'}}]},open,terrainStub(()=>7));
  assert(!p.story.includes('Width field task:'));
});

test('overflowing OSM incline stays raw evidence but is never published as a field observation',()=>{
  for(const road of [trail,water]){
    const incline='9'.repeat(400)+'%';
    const [p]=append([],{...world,roads:[{...road,tags:{...road.tags,incline}}]},open,terrainStub(()=>7));
    assert.equal(p.mapEvidence.incline,incline);
    assert(!p.story.includes('way incline'));
    assert(!p.story.includes(incline));
    assert(!p.story.includes('Incline field task:'));
  }
});
test('numeric incline presentation is bounded and consistent with the comparison',()=>{
  const incline='+'+'0'.repeat(400)+'0.7000%';
  const [p]=append([],{...world,roads:[{...trail,tags:{...trail.tags,incline}}]},open,terrainStub(()=>7));
  assert.equal(p.mapEvidence.incline,incline);
  assert(p.story.includes('way incline 0.7%.'));
  assert(p.story.includes('mapped way incline magnitude 0.7%'));
  assert(!p.story.includes(incline));
});

test('pedestrian field audit uses actual mapped tag distinctions at three validated checkpoints',()=>{
  const mapped={...world,roads:[trail,water,sidewalk]};
  const targets=append([],mapped,open,terrainStub(()=>7));
  assert.equal(targets.length,3);
  const [a,b,c]=targets;
  assert.deepEqual(a.pedestrianEvidence,{highway:'cycleway',foot:'designated',basis:'explicit-foot-tag'});
  assert.deepEqual(b.pedestrianEvidence,{highway:'footway',foot:'yes',basis:'explicit-foot-tag'});
  assert.deepEqual(c.pedestrianEvidence,{highway:'footway',foot:null,basis:'mapped-footway'});
  assert(a.story.includes('Pedestrian map evidence: foot=designated'));
  assert(b.story.includes('Pedestrian map evidence: foot=yes'));
  assert(c.story.includes('without an explicit foot tag'));
  assert(c.story.includes('Field audit: compare foot=designated'));
  assert(c.story.includes('not proof of a continuous accessible route or current legal access'));
  assert.deepEqual(targets.map(t=>[t.name,t.osmId,t.x,t.z]),select(mapped,open,()=>7).map(t=>[t.name,t.osmId,t.x,t.z]));
});
test('pedestrian field audit omits missing, reserved or differently tagged peer checkpoints',()=>{
  const mapped={...world,roads:[trail,water,sidewalk]};
  for(const roads of [[trail,sidewalk],[trail,{...water,tags:{...water.tags,foot:'permissive'}},sidewalk],
    [trail,water,{...sidewalk,tags:{...sidewalk.tags,foot:'yes'}}]]){
    const targets=append([],{...mapped,roads},open,terrainStub(()=>7));
    assert(targets.every(t=>!t.story.includes('Field audit: compare foot=')));
  }
  const [first]=select(mapped,open,()=>7);
  const reserved=append([{name:first.name,x:first.x,z:first.z}],mapped,open,terrainStub(()=>7));
  assert(reserved.every(t=>!t.story.includes('Field audit: compare foot=')));
});
test('pedestrian field audit follows an independently validated rail-trail fallback',()=>{
  const mapped={...world,roads:[west,water,sidewalk]};
  const targets=append([],mapped,open,terrainStub(()=>7));
  assert.equal(targets.length,3);
  assert.equal(targets[0].osmId,west.id);
  assert(targets[2].story.includes('Field audit: compare foot=designated'));
});

test('rail heritage audit omits a peer with restricted or unresolved mapped walking access',()=>{
  const primary={...trail,tags:{...trail.tags,railway:'abandoned'}};
  for(const tags of [{access:'private'},{foot:'no'},{foot:null},{'foot:conditional':'no @ (wet)'},{'access:forward':'no'},{bridge:'yes'},{layer:'1'},{'oneway:foot':'yes'}]){
    const secondary={...west,tags:{...west.tags,...tags}};
    const [p]=append([],{...world,roads:[primary,secondary]},open,terrainStub(()=>7));
    const [baseline]=select({...world,roads:[primary]},open,()=>7);
    assert.deepEqual([p.name,p.osmId,p.x,p.z],[baseline.name,baseline.osmId,baseline.x,baseline.z]);
    assert.equal(p.railHeritageComparison,undefined);
    assert(!p.story.includes('Map audit:'));
    assert(p.story.includes('railway=abandoned'));
  }
});
test('rail heritage audit rejects a collapsed peer centerline without losing the valid primary',()=>{
  const primary={...trail,tags:{...trail.tags,railway:'abandoned'}};
  for(const points of [[[0,0],[0,0]],[[0,0],[.1,0],[.2,0]]]){
    const [p]=append([],{...world,roads:[primary,{...west,points}]},open,terrainStub(()=>7));
    assert.equal(p.osmId,trail.id);
    assert.equal(p.railHeritageComparison,undefined);
  }
  const [p]=append([],{...world,roads:[primary,west]},open,terrainStub(()=>7));
  assert.equal(p.railHeritageComparison.length,2);
});


test('three-surface notebook uses actual mapped tags without adding checkpoints or rewards',()=>{
  const asphalt={...trail,tags:{...trail.tags,surface:'asphalt'}};
  const gravel={...water,tags:{...water.tags,surface:'gravel',width:'2'}};
  const w={...world,roads:[asphalt,gravel,sidewalk]};
  const targets=append([],w,open,terrainStub(()=>7));
  assert.equal(targets.length,3);
  const [a]=targets;
  assert.deepEqual(a.surfaceNotebook,targets.map(t=>({osmId:t.osmId,name:t.name,surface:t.mapEvidence.surface,url:t.mapEvidence.url})));
  assert(a.story.includes('Surface notebook: record the mapped asphalt here, gravel at Waterway 15, and concrete at the Northlake Sidewalk checkpoint'));
  assert(a.story.includes('not measured traction, current conditions, or a verified continuous route'));
  assert.deepEqual(targets.map(t=>[t.name,t.osmId,t.x,t.z]),select(w,open,()=>7).map(t=>[t.name,t.osmId,t.x,t.z]));
  assert.deepEqual(append([],{...w,roads:w.roads.slice().reverse()},open,terrainStub(()=>7)),targets);
});
test('surface notebook follows the mapped fallback and withholds missing or changed peers',()=>{
  const asphalt={...west,tags:{...west.tags,surface:'asphalt'}};
  const gravel={...water,tags:{...water.tags,surface:'gravel'}};
  const w={...world,roads:[asphalt,gravel,sidewalk]};
  const [a]=append([],w,open,terrainStub(()=>7));
  assert.equal(a.surfaceNotebook[0].osmId,west.id);
  for(const roads of [[asphalt,gravel],[asphalt,{...gravel,tags:{...gravel.tags,surface:'unknown'}},sidewalk],[{...asphalt,tags:{...asphalt.tags,surface:'paved'}},gravel,sidewalk]]){
    const [p]=append([],{...w,roads},open,terrainStub(()=>7));
    assert.equal(p.surfaceNotebook,undefined);
    assert(!p.story.includes('Surface notebook:'));
  }
  const reserved=select(w,open,()=>7).find(t=>t.osmId===sidewalk.id);
  const [p]=append([reserved],w,open,terrainStub(()=>7));
  assert.equal(p.surfaceNotebook,undefined);
});
