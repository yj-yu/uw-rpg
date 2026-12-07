import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ai2DiscoveryTargets as select,appendAi2DiscoveryTargets as append} from './discovery.mjs';
// Flat terrain is an explicit unit-test stub, not a runtime default.
const ai2DiscoveryTargets=(w,b)=>select(w,b,()=>0);
const terrainStub=(height=()=>0,wet=()=>false)=>({grid:{nx:2,nz:2,dx:4,dz:4},height,wet,waterAt:(x,z)=>wet(x,z)?{level:5}:undefined});
// Synthetic far-away water polygon for tests of independently clear land routes.
const dryTerrainStub=(height,wet)=>({...terrainStub(height,wet),polygons:[{name:'Lake Union',level:5.669,outer:[[30,30],[40,30],[40,40],[30,40],[30,30]],holes:[]}]});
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
  assert.deepEqual(p.waterEvidence,{primaryApproachGroundMinusWater:{minimumMetres:1.3,maximumMetres:1.3},alternativeApproachGroundMinusWater:{minimumMetres:1.3,maximumMetres:1.3},waterBody:'Lake Union',verticalDatum:'NAVD88',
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
  const [p]=append([],gradeWorld,open,dryTerrainStub(x=>6+x*.1));
  assert(p.story.includes('entry elevation 6.4 m NAVD88; net rise 0.6 m toward the checkpoint.'));
  assert(p.story.includes('Entry bearing from the checkpoint: 270° (north = 0°).'));
  assert(p.story.includes('Follow the mapped path, not a straight-line shortcut.'));
  const [reversed]=append([], {...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:[...r.points].reverse()}))},open,dryTerrainStub(x=>6+x*.1));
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
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer:[[30,30],[40,30],[40,40],[30,40],[30,30]],holes:[]}]});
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
  const [p]=append([],gradeWorld,open,dryTerrainStub(x=>6+x*.1));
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
  const [p]=append([],gradeWorld,open,dryTerrainStub(x=>6+(x<=10?.05:.15)*(x-10)));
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
  const [p]=append([], {...world,roads:[road]},open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer:[[30,30],[40,30],[40,40],[30,40],[30,30]],holes:[]}]});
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
  const [p]=append([],gradeWorld,open,dryTerrainStub(h));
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


test('partial or ambiguously named NHD records cannot certify a shoreline on current main',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const sparse=[lake,lake];delete sparse[1];
  for(const polygons of [sparse,[lake,null],[lake,undefined],[lake,{...lake,name:''}],[lake,{...lake,name:'lake union'}],[lake,{...lake,name:'Lake  Union'}],[lake,{...lake,name:' Lake Union '}]]) {
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons});
    assert(p);assert.equal(p.waterEvidence,undefined);
  }
  const [valid]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert.equal(valid.waterEvidence.modelWaterLevelMetres,5.669);
});
test('sparse shoreline rings fail closed instead of crashing the discovery journal',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[0,8],[20,8],[20,20],[0,20],[0,8]];delete outer[1];
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[{name:'Lake Union',level:5.669,outer,holes:[]}]});
  assert(p);assert.equal(p.waterEvidence,undefined);
});
test('a model-dry marker strictly inside mapped Lake Union cannot report a shoreline datum',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
  assert(p);assert.equal(p.waterEvidence,undefined);
  assert(p.story.includes('Mapped shoreline observation unavailable'));
  const [dry]=append([],w,open,{...terrainStub(()=>7),polygons:[{...lake,holes:[[[0,-5],[20,-5],[20,5],[0,5],[0,-5]]]}]});
  assert.equal(dry.waterEvidence.boundaryKind,'hole');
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


test('outer and interior NHD boundaries retain distance but withhold dry-ground offset',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer={name:'Lake Union',level:5.669,outer:[[0,0],[20,0],[20,10],[0,10],[0,0]],holes:[]};
  const hole={...outer,outer:[[-50,-50],[50,-50],[50,50],[-50,50],[-50,-50]],holes:[[[0,0],[20,0],[20,10],[0,10],[0,0]]]};
  for(const lake of [outer,hole]){
    const [p]=append([],w,open,{...terrainStub(()=>7),polygons:[lake]});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,0);
    assert.equal(p.waterEvidence.boundaryBearingDegrees,null);
    assert.equal(p.waterEvidence.modelWaterLevelMetres,5.669);
    assert.equal('modelGroundMinusWaterMetres' in p.waterEvidence,false);
    assert(p.story.includes('a dry-ground elevation offset is not established'));
    assert(!p.story.includes('Model ground minus water elevation:'));
  }
});

test('independent alternative elevation log uses its own sampled entry, range and signed change',()=>{
  const h=x=>6+.08*Math.max(0,Math.min(1,x-7))+.15*Math.max(0,Math.min(1,x-12));
  const [p]=append([],gradeWorld,open,terrainStub(h));
  assert(p.story.includes('Alternative model elevation log (NAVD88): entry 6.2 m; sampled range 6.1–6.2 m; signed net rise -0.2 m. Interpolated, not surveyed.'));
  const reversed={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.equal(append([],reversed,open,terrainStub(h))[0].story,p.story);
  const [blockedAlt]=append([],gradeWorld,x=>x>11.5,terrainStub(h));
  assert(!blockedAlt.story.includes('Alternative model elevation log'));
});
test('rounded zero net elevation is not described as exact level terrain',()=>{
  const [p]=append([],gradeWorld,open,terrainStub(x=>6+.005*x));
  assert.equal(p.approach.netRiseMetres,0);
  assert(p.story.includes('no net elevation change at 0.1 m precision'));
  assert(p.story.includes('signed net rise 0.0 m (rounded)'));
});


test('alternative cumulative effort is compared using its own walking profile',()=>{
  // Synthetic rolling terrain only: primary flat, alternative climbs and descends.
  const h=x=>6+Math.max(0,.15*(2-Math.abs(x-13)));
  const [p]=append([],gradeWorld,open,dryTerrainStub(h));
  assert.equal(p.approach.sampledAscentMetres,0);
  assert.equal(p.alternativeApproach.sampledAscentMetres,.3);
  assert.equal(p.alternativeApproach.sampledDescentMetres,.3);
  assert(p.story.includes('Alternative sampled cumulative ascent 0.3 m; descent 0.3 m.'));
  assert(p.story.includes('the primary entry has 0.3 m less sampled ascent'));
  const reversed={...gradeWorld,roads:gradeWorld.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  assert.equal(append([],reversed,open,dryTerrainStub(h))[0].story,p.story);
});
test('equal rounded effort and unavailable alternative never imply a better route',()=>{
  const [flat]=append([],gradeWorld,open,dryTerrainStub(()=>6));
  assert(flat.story.includes('both entries have the same rounded sampled ascent'));
  assert(!flat.story.includes('less sampled ascent'));
  const [blockedAlt]=append([],gradeWorld,x=>x>11.5,dryTerrainStub(()=>6));
  assert(!blockedAlt.story.includes('Alternative sampled cumulative ascent'));
  assert(!blockedAlt.story.includes('less sampled ascent'));
});

test('narrow mapped inlet between dry samples withholds crossed entry datum and comparison',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  // Synthetic topology regression only; not Seattle survey geometry.
  const lake={name:'Lake Union',level:5.669,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  for(const outer of [lake.outer,lake.outer.slice().reverse()]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[{...lake,outer}]});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:false});
    assert.deepEqual(p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
    assert.equal(p.waterEvidence.alternativeApproachGroundMinusWater,undefined);
    assert(p.story.includes('Alternative entry conflicts with mapped NHD water'));
    assert(!p.story.includes('Alternative validated local entry:'));
    assert(!p.story.includes('both entries have the same rounded sampled ascent'));
  }
});
test('mapped edge touching an interval withholds primary datum but retains dry alternative',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
  assert.equal(p.waterEvidence.primaryApproachGroundMinusWater,undefined);
  assert.deepEqual(p.waterEvidence.alternativeApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert(p.story.includes('Primary entry conflicts with mapped NHD water'));
  assert(!p.story.includes('both entries have the same rounded sampled ascent'));
});

test('another mapped NHD waterbody can block a local entry without becoming the Lake Union shoreline',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  // Synthetic topology fixture only, not real Lake Washington geography or a new water level.
  const other={name:'Lake Washington',level:5.105,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  for(const polygons of [[lake,other],[other,lake]]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:false});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
    assert.equal(p.waterEvidence.modelWaterLevelMetres,5.669);
    assert.equal(p.waterEvidence.alternativeApproachGroundMinusWater,undefined);
    assert(p.story.includes('Alternative entry conflicts with mapped NHD water'));
  }
});
test('an inconsistent model-dry checkpoint inside another NHD polygon cannot claim dry ground',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const other={name:'Lake Washington',level:5.105,outer:[[9,-2],[11,-2],[11,2],[9,2],[9,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,other]});
  assert(p);assert.equal(p.waterEvidence,undefined);
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:false});
});


test('NHD-conflicting primary entry withholds navigation cues but retains dry alternate heading',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(p.localNhdEvidence.primaryDry,false);
  assert(!p.story.includes('Follow the mapped path'));
  assert(!p.story.includes('Entry bearing from the checkpoint:'));
  assert(!p.story.includes('Mapped final-leg walking heading:'));
  assert(p.story.includes('Alternative validated local entry:'));
  assert(p.story.includes('Alternative final-leg walking heading:'));
  assert(p.story.includes('Primary entry conflicts with mapped NHD water'));
});
test('NHD-conflicting alternate entry omits its bearing and heading without hiding dry primary cues',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(p.localNhdEvidence.alternativeDry,false);
  assert(p.story.includes('Follow the mapped path'));
  assert(p.story.includes('Mapped final-leg walking heading:'));
  assert(p.story.includes('Alternative model entry (NHD conflict): maximum sampled grade'));
  assert(!p.story.includes('Alternative final-leg walking heading:'));
});


test('missing or nonfinite Lake Union datum does not restore NHD-conflicting walking cues',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  for(const level of [undefined,null,NaN,Infinity]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[{...lake,level}]});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:false});
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Alternative entry conflicts with mapped NHD water'));
    assert(!p.story.includes('Alternative validated local entry:'));
    assert(!p.story.includes('Alternative final-leg walking heading:'));
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('inconsistent Lake Union datum across disjoint parts preserves dry geometry checks',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  // Synthetic polygons and levels are test fixtures only.
  const inlet={name:'Lake Union',level:5.669,outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
  const distant={name:'Lake Union',level:6,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const polygons of [[inlet,distant],[distant,inlet]]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
    assert.equal(p.waterEvidence,undefined);
    assert(!p.story.includes('Follow the mapped path'));
    assert(!p.story.includes('Mapped final-leg walking heading:'));
    assert(p.story.includes('Alternative validated local entry:'));
    assert(p.story.includes('Primary entry conflicts with mapped NHD water'));
  }
});


test('unnamed or ambiguously named mapped water still blocks a walking entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  // Synthetic topology only. No new geographic data or water datum.
  const inlet={outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  for(const name of [undefined,null,'','lake union','Lake  Union',' Lake Union ']){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,{...inlet,name}]});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:false});
    assert.equal(p.waterEvidence,undefined);
    assert(!p.story.includes('Alternative validated local entry:'));
    assert(p.story.includes('Alternative entry conflicts with mapped NHD water'));
    assert(p.story.includes('Mapped shoreline observation unavailable'));
  }
});
test('valid water geometry without any Lake Union record still blocks a walking entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const other={name:'Lake Washington',outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[other]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
  assert.equal(p.waterEvidence,undefined);
  assert(!p.story.includes('Follow the mapped path'));
  assert(p.story.includes('Alternative validated local entry:'));
});

test('overlapping Lake Union parts preserve positive mapped walking conflicts',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const inlet={name:'Lake Union',level:5.669,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  const overlap={...inlet,outer:[[12.25,1],[13,1],[13,4],[12.25,4],[12.25,1]]};
  for(const polygons of [[inlet,overlap],[overlap,inlet]]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:false});
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Alternative entry conflicts with mapped NHD water'));
    assert(!p.story.includes('Alternative final-leg walking heading:'));
  }
});
test('duplicate Lake Union polygons cannot restore a conflicting primary entry',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const inlet={name:'Lake Union',level:5.669,outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[inlet,{...inlet,outer:[...inlet.outer].reverse()}]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
  assert.equal(p.waterEvidence,undefined);
  assert(!p.story.includes('Follow the mapped path'));
  assert(p.story.includes('Alternative validated local entry:'));
});

test('an intact mapped inlet still blocks an entry when a sibling NHD feature is malformed',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const inlet={name:'Lake Union',level:5.669,outer:[[12.2,-2],[12.3,-2],[12.3,2],[12.2,2],[12.2,-2]],holes:[]};
  const malformed={...inlet,outer:[[0,0],[0,1],[0,2],[0,0]]};
  for(const polygons of [[null,inlet],[inlet,malformed],[malformed,inlet]]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:null,alternativeDry:false,complete:false});
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Alternative entry conflicts with mapped NHD water'));
    assert(p.story.includes('Incomplete mapped NHD geometry'));
    assert(!p.story.includes('Follow the mapped path'));
    assert(!p.story.includes('Alternative final-leg walking heading'));
    assert(!p.story.includes('both entries have the same rounded sampled ascent'));
  }
});
test('partial NHD geometry never certifies an otherwise clear alternative',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const inlet={name:'Lake Union',level:5.669,outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
  const polygons=[inlet,inlet];delete polygons[1];
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:null,complete:false});
  assert.equal(p.waterEvidence,undefined);
  assert(p.story.includes('Primary entry conflicts with mapped NHD water'));
  assert(p.story.includes('Alternative model entry (NHD unverified)'));
  assert(!p.story.includes('Alternative validated local entry'));
  assert(!p.story.includes('Alternative final-leg walking heading'));
});

test('absent or empty NHD collection cannot certify waterfront walking directions',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  for(const polygons of [undefined,null,[],{}]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert.deepEqual(p.localNhdEvidence,{primaryDry:null,alternativeDry:null,complete:false});
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Incomplete mapped NHD geometry'));
    assert(!p.story.includes('Follow the mapped path'));
    assert(!p.story.includes('Mapped final-leg walking heading:'));
    assert(!p.story.includes('Alternative validated local entry:'));
    assert(!p.story.includes('Alternative final-leg walking heading:'));
    assert(!p.story.includes('both entries have the same rounded sampled ascent'));
    assert.equal(p.name,select(w,open,()=>0)[0].name);
  }
});
test('missing NHD collection with only one local entry retains model samples but not guidance',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,(x,z)=>x>13,terrainStub(()=>8));
  assert(p.approachProfile.length>0);
  assert.equal(p.alternativeApproach,undefined);
  assert.deepEqual(p.localNhdEvidence,{primaryDry:null,complete:false});
  assert(p.story.includes('Model field notes (NAVD88)'));
  assert(p.story.includes('Incomplete mapped NHD geometry'));
  assert(!p.story.includes('Follow the mapped path'));
  assert(!p.story.includes('Mapped final-leg walking heading:'));
});

const landRoads=[trail,{id:607520191,tags:{highway:'footway',footway:'sidewalk'}}];
test('NHD conflicts also suppress trail and sidewalk guidance without attaching a shoreline datum',()=>{
  for(const road of landRoads){
    const w={...world,roads:[{...road,points:[[0,0],[20,0]]}]};
    const inlet={name:'Lake Union',level:5.669,outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[inlet]});
    assert.equal(p.name,select(w,open,()=>0)[0].name);
    assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
    assert.equal(p.waterEvidence,undefined);
    assert(!p.story.includes('Follow the mapped path'));
    assert(p.story.includes('Alternative validated local entry:'));
  }
});
test('missing or partial NHD never certifies a trail or sidewalk entry',()=>{
  for(const road of landRoads){
    const w={...world,roads:[{...road,points:[[0,0],[20,0]]}]};
    for(const polygons of [undefined,[],[null]]){
      const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
      assert.deepEqual(p.localNhdEvidence,{primaryDry:null,alternativeDry:null,complete:false});
      assert(p.story.includes('Incomplete mapped NHD geometry'));
      assert(!p.story.includes('Follow the mapped path'));
      assert(!p.story.includes('Alternative validated local entry:'));
      assert(p.approachProfile.length>0);
    }
  }
});
test('complete dry NHD preserves trail and sidewalk cues without borrowing Waterway 15 observations',()=>{
  for(const road of landRoads){
    const w={...world,roads:[{...road,points:[[0,0],[20,0]]}]};
    const [p]=append([],w,open,dryTerrainStub(()=>8));
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
    assert.equal(p.waterEvidence,undefined);
    assert(p.story.includes('Follow the mapped path'));
    assert(p.story.includes('Alternative validated local entry:'));
    assert(!p.story.includes('Mapped Lake Union boundary'));
  }
});

 
// Synthetic geometries exercise continuous horizontal distance, not Seattle
// measurements. Real observations continue to use the existing NHD dataset.
test('closest NHD edge separation uses the complete mapped approach between sample points',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,.2],[7.35,.2],[7.35,1],[7.25,1],[7.25,.2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.mappedWaterClearance,{primaryMetres:.2,alternativeMetres:2.7});
  assert(p.story.includes('Closest horizontal separation from mapped NHD water edges: primary 0.2 m; alternative 2.7 m.'));
  assert(p.story.includes('not surveyed clearance, flood risk, or water depth'));
  const reversed={...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))};
  const [q]=append([],reversed,open,{...terrainStub(()=>8),polygons:[{...lake,outer:lake.outer.slice().reverse()}]});
  assert.deepEqual(q.mappedWaterClearance,p.mappedWaterClearance);
  assert.equal(q.story,p.story);
});
test('mapped edge separation is omitted for unverified or intersecting local entries',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,0],[8,2],[6,2],[7.25,0]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:true});
  assert(Number.isFinite(p.mappedWaterClearance.alternativeMetres));
  assert.equal(p.mappedWaterClearance.primaryMetres,undefined);
  for(const polygons of [[],[lake,null]]){
    const [q]=append([],w,open,{...terrainStub(()=>8),polygons});
    assert.equal(q.mappedWaterClearance,undefined);
    assert(!q.story.includes('Closest horizontal separation'));
  }
});
test('tiny positive mapped separation is not described as zero or a safety margin',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7,.02],[8,.02],[8,1],[7,1],[7,.02]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.equal(p.localNhdEvidence.primaryDry,true);
  assert.equal(p.mappedWaterClearance.primaryMetres,0);
  assert(p.story.includes('primary less than 0.1 m'));
});

test('nearest mapped water separation is withheld when the crop edge is closer',()=>{
  const w={...world,bounds:cropBounds(-20,-3,30,20),roads:[{...trail,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,cropTerrain);
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
  assert.equal(p.mappedWaterClearance,undefined);
  assert(!p.story.includes('Closest horizontal separation'));
  assert(p.story.includes('Follow the mapped path'));
});
test('crop coverage is checked separately for each complete approach',()=>{
  const w={...world,bounds:cropBounds(-20,-2.5,30,20),roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,.2],[7.35,.2],[7.35,1],[7.25,1],[7.25,.2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.mappedWaterClearance,{primaryMetres:.2});
  assert.equal(p.localNhdEvidence.alternativeDry,true);
  assert(p.story.includes('Closest horizontal separation from mapped NHD water edges: primary 0.2 m.'));
});
test('nearest separation survives a crop with sufficient coverage',()=>{
  const w={...world,bounds:cropBounds(-20,-25,30,20),roads:[{...trail,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,cropTerrain);
  assert.deepEqual(p.mappedWaterClearance,{primaryMetres:8,alternativeMetres:8});
});

test('all Ai2 checkpoints reuse one NHD snapshot without caching across appends',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]},{...water,points:[[0,80],[20,80]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[30,30],[40,30],[40,40],[30,40],[30,30]],holes:[]};
  let reads=0,collection=[lake];
  const terrain={...terrainStub(()=>8),get polygons(){reads++;return collection;}};
  const first=append([],w,open,terrain);
  assert.equal(first.length,2);
  assert.equal(reads,1);
  assert(first.every(p=>p.localNhdEvidence.primaryDry===true));
  collection=[];
  const second=append([],w,open,terrain);
  assert.equal(second.length,2);
  assert.equal(reads,2);
  assert(second.every(p=>p.localNhdEvidence.primaryDry===null));
  append([],{...w,roads:[]},open,terrain);
  assert.equal(reads,2);
});

test('a Lake Union edge covered by differently named NHD water is not shoreline evidence',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  // Synthetic overlapping geometry, not real Seattle measurements.
  for(const outer of [
    [[8,7],[12,7],[12,10],[8,10],[8,7]],
    [[8,8],[12,8],[12,10],[8,10],[8,8]]
  ]){
    const other={name:'Other mapped water',level:5.669,outer,holes:[]};
    for(const polygons of [[lake,other],[other,lake]]){
      const [p]=append([],w,open,{...terrainStub(()=>8),polygons});
      assert.equal(p.waterEvidence,undefined);
      assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
      assert(p.story.includes('Mapped shoreline observation unavailable'));
      assert(p.story.includes('Follow the mapped path'));
      assert(Number.isFinite(p.mappedWaterClearance.primaryMetres));
    }
  }
});
test('remote overlap or a mapped dry hole does not erase a locally exposed Lake Union edge',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const remote={name:'Other mapped water',level:5.669,outer:[[15,12],[25,12],[25,25],[15,25],[15,12]],holes:[]};
  const hole={name:'Other mapped water',level:5.669,outer:[[6,5],[14,5],[14,12],[6,12],[6,5]],holes:[[[8,7],[12,7],[12,9],[8,9],[8,7]]]};
  for(const other of [remote,hole]){
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,other]});
    assert.equal(p.waterEvidence.mappedBoundaryDistanceMetres,8);
    assert.deepEqual(p.waterEvidence.nearestMappedBoundaryXZ,[10,8]);
  }
});


test('field task compares lower sampled grade against shorter mapped water separation',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,.2],[7.35,.2],[7.35,1],[7.25,1],[7.25,.2]],holes:[]};
  const terrain={...terrainStub(x=>8+Math.max(0,x-10)*.1),polygons:[lake]};
  const [p]=append([],w,open,terrain);
  assert.equal(p.observation.maxSampledGradePercent,0);
  assert.equal(p.alternativeApproach.maxSampledGradePercent,10);
  assert.deepEqual(p.mappedWaterClearance,{primaryMetres:.2,alternativeMetres:2.7});
  assert(p.story.includes('Field task: the primary entry has a lower maximum sampled grade but is closer to mapped water edges.'));
  assert(p.story.includes('neither establishes accessibility or safety'));
  const [q]=append([],{...w,roads:w.roads.map(r=>({...r,points:r.points.slice().reverse()}))},open,{...terrain,polygons:[{...lake,outer:lake.outer.slice().reverse()}]});
  assert.equal(q.story,p.story);
});
test('field task omits grade-distance tradeoff for ties, missing evidence or same-direction advantages',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,.2],[7.35,.2],[7.35,1],[7.25,1],[7.25,.2]],holes:[]};
  const height=x=>8+Math.max(0,x-10)*.1;
  const mirrored={...lake,outer:lake.outer.map(([x,z])=>[20-x,z])};
  for(const [map,terrain] of [
    [w,{...terrainStub(()=>8),polygons:[lake]}],
    [w,{...terrainStub(height),polygons:[mirrored]}],
    [w,{...terrainStub(height),polygons:[lake,null]}],
    [{...w,bounds:cropBounds(-20,-2.5,30,20)},{...terrainStub(height),polygons:[lake]}]
  ]){
    const [p]=append([],map,open,terrain);
    assert(p);
    assert(!p.story.includes('has a lower maximum sampled grade but is closer to mapped water edges'));
  }
});


test('field journal flags negative model offsets independently of mapped dry classification',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  // Synthetic DEM values: only the west entry has samples below the datum.
  const terrain={...terrainStub(x=>5.9+Math.min(0,x-10)*.1),polygons:[lake]};
  const [p]=append([],w,open,terrain);
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
  assert(p.waterEvidence.primaryApproachGroundMinusWater.minimumMetres>=0);
  assert(p.waterEvidence.alternativeApproachGroundMinusWater.minimumMetres<0);
  assert(p.story.includes('Field task: alternative entry has model samples below the water datum despite being outside mapped NHD water.'));
  assert(p.story.includes('elevation alone does not establish flooding or connectivity'));
  const [q]=append([],{...w,roads:[{...w.roads[0],points:w.roads[0].points.slice().reverse()}]},open,terrain);
  assert.equal(q.story,p.story);
});
test('datum discrepancy task omits rounded zero and unverified wet approaches',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>5.65),polygons:[lake]});
  assert.equal(p.waterEvidence.primaryApproachGroundMinusWater.minimumMetres,0);
  assert(!p.story.includes('model samples below the water datum'));
  const [q]=append([],w,open,{...terrainStub(()=>5),polygons:[lake,null]});
  assert.equal(q.waterEvidence,undefined);
  assert(!q.story.includes('model samples below the water datum'));
});


test('continuous mapped edge proximity withholds headings before display rounding',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  for(const [offset,near] of [[.96,true],[1,true],[1.04,false]]){
    const lake={name:'Lake Union',level:5.669,outer:[[7.25,offset],[7.35,offset],[7.35,offset+1],[7.25,offset+1],[7.25,offset]],holes:[]};
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
    assert.equal(p.mappedWaterClearance.primaryMetres,1);
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
    assert.deepEqual(p.mappedWaterProbeOverlap,{primary:near,alternative:false});
    assert.equal(p.story.includes('within the 1 m collision-probe radius'),near);
    assert.equal(p.story.includes('Mapped final-leg walking heading:'),!near);
    assert(p.story.includes('Alternative final-leg walking heading:'));
  }
});
test('continuous proximity preserves a known alternative conflict with incomplete evidence',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[12.65,.2],[12.75,.2],[12.75,1],[12.65,1],[12.65,.2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert.deepEqual(p.mappedWaterProbeOverlap,{primary:false,alternative:true});
  assert(p.story.includes('Mapped final-leg walking heading:'));
  assert(p.story.includes('Alternative model entry (near mapped water)'));
  assert(!p.story.includes('Alternative final-leg walking heading:'));
  const [q]=append([],w,open,{...terrainStub(()=>8),polygons:[lake,null]});
  assert.deepEqual(q.mappedWaterProbeOverlap,{alternative:true});
  assert.equal(q.mappedWaterClearance,undefined);
  assert.deepEqual(q.localNhdEvidence,{primaryDry:null,alternativeDry:null,complete:false});
  assert(q.story.includes('within the 1 m collision-probe radius'));
  assert(!q.story.includes('Mapped final-leg walking heading:'));
  assert(!q.story.includes('Alternative final-leg walking heading:'));
});

test('near-water entries retain model observations but omit validated walking comparisons',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  for(const height of [x=>8+Math.max(0,x-10)*.1,x=>8-Math.max(0,x-10)*.1]){
    for(const x of [7.25,12.65]){
      const lake={name:'Lake Union',level:5.669,outer:[[x,.2],[x+.1,.2],[x+.1,1],[x,1],[x,.2]],holes:[]};
      const [p]=append([],w,open,{...terrainStub(height),polygons:[lake]});
      assert(Object.values(p.mappedWaterProbeOverlap).includes(true));
      assert(p.story.includes('Sampled cumulative ascent'));
      assert(p.story.includes('Alternative sampled cumulative ascent'));
      assert(!p.story.includes('less sampled ascent'));
      assert(!p.story.includes('both entries have the same rounded sampled ascent'));
      assert(!p.story.includes('compare the two validated local entries'));
    }
  }
});
test('clear entries still support the existing walking comparisons',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  for(const [sign,expected] of [[1,'both entries have the same rounded sampled ascent'],[-1,'less sampled ascent']]){
    const [p]=append([],w,open,dryTerrainStub(x=>8+sign*Math.max(0,x-10)*.1));
    assert.deepEqual(p.mappedWaterProbeOverlap,{primary:false,alternative:false});
    assert(p.story.includes(expected));
    assert(p.story.includes('compare the two validated local entries'));
  }
});

test('a known nearby water edge remains a conflict when the crop edge is even nearer',()=>{
  const w={...world,bounds:cropBounds(-20,-.7,30,20),roads:[{...trail,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[7.25,.8],[7.35,.8],[7.35,1.8],[7.25,1.8],[7.25,.8]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),grid:{nx:2,nz:2,dx:.4,dz:.4},polygons:[lake]});
  assert(p);
  assert.equal(p.mappedWaterClearance,undefined);
  assert.deepEqual(p.mappedWaterProbeOverlap,{primary:true,alternative:null});
  assert(!p.story.includes('Mapped final-leg walking heading:'));
  assert(!p.story.includes('Alternative final-leg walking heading:'));
  assert(p.story.includes('within the 1 m collision-probe radius'));
  assert(p.story.includes('water outside the map is unknown'));
});
test('a crop inside the collision radius cannot certify dry walking headings',()=>{
  const w={...world,bounds:cropBounds(-20,-.7,30,20),roads:[{...trail,points:[[0,0],[20,0]]}]};
  const [p]=append([],w,open,{...cropTerrain,grid:{nx:2,nz:2,dx:.4,dz:.4}});
  assert(p);
  assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
  assert.deepEqual(p.mappedWaterProbeOverlap,{primary:null,alternative:null});
  assert(!p.story.includes('Follow the mapped path'));
  assert(!p.story.includes('Alternative validated local entry'));
  assert(!p.story.includes('both entries have the same rounded sampled ascent'));
  assert(p.story.includes('Sampled cumulative ascent'));
});


test('shoreline datum reuses the accepted approach samples without additional terrain queries',()=>{
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const run=road=>{
    let reads=0;
    const [p]=append([],{...world,roads:[{...road,points:[[0,0],[20,0]]}]},open,
      {...terrainStub(()=>{reads++;return 8;}),polygons:[lake]});
    assert(p);
    return {p,reads};
  };
  const trailRun=run(trail),waterRun=run(water);
  assert.equal(waterRun.p.waterEvidence.modelGroundMinusWaterMetres,2.3);
  assert.deepEqual(waterRun.p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:2.3,maximumMetres:2.3});
  assert.equal(waterRun.reads,trailRun.reads);
});
test('datum offsets retain unrounded samples even near the journal rounding threshold',()=>{
  const lake={name:'Lake Union',level:5.6693,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  const [p]=append([],{...world,roads:[{...water,points:[[0,0],[20,0]]}]},open,
    {...terrainStub(()=>5.6194),polygons:[lake]});
  assert.equal(p.approachProfile[0].modelElevationMetres,5.619);
  assert.deepEqual(p.waterEvidence.primaryApproachGroundMinusWater,{minimumMetres:0,maximumMetres:0});
  assert.equal(p.waterEvidence.modelGroundMinusWaterMetres,0);
  assert(!p.story.includes('model samples below the water datum'));
});

test('both Ai2 entries share one checkpoint DEM sample without resampling the journal elevation',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  let reads=0,checkpointReads=0;
  const [p]=append([],w,open,{...terrainStub((x,z)=>{
    reads++;
    if(x===10&&z===0)checkpointReads++;
    return 8+(x-10)*.1;
  }),polygons:[lake]});
  assert(p);
  assert.equal(checkpointReads,1);
  assert.equal(reads,25);
  assert.equal(p.observation.groundElevationMetres,8);
  assert.equal(p.approachProfile.at(-1).modelElevationMetres,8);
  assert.equal(p.alternativeApproachProfile.at(-1).modelElevationMetres,8);
  assert.equal(p.waterEvidence.modelGroundMinusWaterMetres,2.3);
});
test('one obstructed entry still reuses the accepted checkpoint sample',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  let reads=0;
  const [p]=select(w,x=>x>12,(x,z)=>{
    if(x===10&&z===0)reads++;
    return 8;
  });
  assert(p);assert.equal(p.x,10);
  assert.equal(reads,1);
  assert.equal(p.alternativeApproach,undefined);
  assert.equal(p.approachProfile.at(-1).modelElevationMetres,8);
});

test('partial NHD preserves primary positive proximity but never certifies the opposite entry',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  for(const offset of [.96,1.04]){
    const lake={name:'Lake Union',level:5.669,outer:[[7.25,offset],[7.35,offset],[7.35,offset+1],[7.25,offset+1],[7.25,offset]],holes:[]};
    const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[null,lake]});
    assert.deepEqual(p.mappedWaterProbeOverlap,offset<1?{primary:true}:undefined);
    assert.equal(p.mappedWaterClearance,undefined);
    assert.equal(p.localNhdEvidence.primaryDry,null);
    assert.equal(p.localNhdEvidence.alternativeDry,null);
    assert(!p.story.includes('Mapped final-leg walking heading:'));
    assert(!p.story.includes('Alternative final-leg walking heading:'));
  }
});


test('near-water clearance is independent of distant polygon order and retains the exact probe threshold',()=>{
  const w={...world,roads:[{...trail,points:[[0,0],[20,0]]}]};
  const far={name:'Other mapped water',level:5.669,outer:[[40,40],[50,40],[50,50],[40,50],[40,40]],holes:[]};
  for(const offset of [.99,1,1.01]){
    const near={name:'Lake Union',level:5.669,outer:[[7.25,offset],[7.35,offset],[7.35,offset+2],[7.25,offset+2],[7.25,offset]],holes:[]};
    const run=polygons=>append([],w,open,{...terrainStub(()=>8),polygons})[0];
    const p=run([far,near]),q=run([near,far]);
    assert(p&&q);
    assert.deepEqual(p.mappedWaterClearance,q.mappedWaterClearance);
    assert.deepEqual(p.mappedWaterProbeOverlap,{primary:offset<=1,alternative:false});
    assert.deepEqual(q.mappedWaterProbeOverlap,p.mappedWaterProbeOverlap);
    assert.equal(p.story,q.story);
  }
});


test('a model-dry profile wholly inside mapped water fails even without crossing an edge',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[-20,-20],[40,-20],[40,20],[-20,20],[-20,-20]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(()=>8),polygons:[lake]});
  assert(p);
  assert.deepEqual(p.localNhdEvidence,{primaryDry:false,alternativeDry:false});
  assert.equal(p.mappedWaterClearance,undefined);
  assert(!p.story.includes('Mapped final-leg walking heading:'));
  assert(!p.story.includes('Alternative final-leg walking heading:'));
});
test('dry hole routes remain eligible, but touching a hole edge at a sampled vertex is a conflict',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const outer=[[-20,-20],[40,-20],[40,20],[-20,20],[-20,-20]];
  const hole=[[0,-5],[20,-5],[20,5],[0,5],[0,-5]];
  const touching=[[0,-5],[20,-5],[20,5],[8,5],[7.5,0],[7,5],[0,5],[0,-5]];
  for(const reverse of [false,true]){
    const orient=r=>reverse?r.slice().reverse():r;
    const run=h=>append([],w,open,{...terrainStub(()=>8),polygons:[{name:'Lake Union',level:5.669,outer:orient(outer),holes:[orient(h)]}]})[0];
    const p=run(hole),q=run(touching);
    assert.deepEqual(p.localNhdEvidence,{primaryDry:true,alternativeDry:true});
    assert.deepEqual(q.localNhdEvidence,{primaryDry:false,alternativeDry:true});
    assert(!q.story.includes('Mapped final-leg walking heading:'));
    assert(q.story.includes('Alternative final-leg walking heading:'));
  }
});


test('stale active highway tags cannot override prefixed construction or retired ways',()=>{
  for(const changes of [{'construction:highway':'cycleway'},{'construction:highway':null},{'razed:highway':'cycleway'},{'destroyed:highway':'cycleway'},{razed:'yes'},{destroyed:'yes'}]){
    const w={...world,roads:[{...trail,tags:{...trail.tags,...changes}}]};
    assert.deepEqual(ai2DiscoveryTargets(w,open),[]);
  }
  const w={...world,roads:[{...trail,tags:{...trail.tags,construction:'no',razed:'no',destroyed:'no'}}]};
  assert.equal(ai2DiscoveryTargets(w,open).length,1);
});

test('datum-spanning exercise identifies each independent dry entry without claiming a water crossing',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const [zero,label] of [[8,'primary'],[12,'alternative']]){
    const height=x=>lake.level+(x-zero)*.1;
    const [p]=append([],w,open,{...terrainStub(height),polygons:[lake]});
    assert(p);
    assert(p.story.includes(label+' entry spans the model water datum'));
    assert(p.story.includes('this is not a mapped water crossing'));
    assert(!p.story.includes((label==='primary'?'alternative':'primary')+' entry spans the model water datum'));
  }
});
test('datum-spanning exercise is omitted for entirely below or rounded-zero profiles and conflicting water',()=>{
  const w={...world,roads:[{...water,points:[[0,0],[20,0]]}]};
  const lake={name:'Lake Union',level:5.669,outer:[[0,8],[20,8],[20,20],[0,20],[0,8]],holes:[]};
  for(const height of [()=>5.4,x=>lake.level+(x-8)*.001]){
    const [p]=append([],w,open,{...terrainStub(height),polygons:[lake]});
    assert(p);
    assert(!p.story.includes('spans the model water datum'));
  }
  const conflict={name:'Other mapped water',level:5.669,outer:[[7.9,-.2],[8.1,-.2],[8.1,.2],[7.9,.2],[7.9,-.2]],holes:[]};
  const [p]=append([],w,open,{...terrainStub(x=>lake.level+(x-8)*.1),polygons:[lake,conflict]});
  assert.equal(p.localNhdEvidence.primaryDry,false);
  assert(!p.story.includes('spans the model water datum'));
});
