import test from 'node:test';
import assert from 'node:assert/strict';
import {planCampusFurniture} from '../systems/campus-furniture.js';
import {streetVisualWidth} from '../systems/streets.js';

const way=(tags,points=[[0,0],[20,0]])=>({tags:{highway:'footway',...tags},points});
const plan=(roads,blocked=()=>false)=>planCampusFurniture({roads},blocked,[0,0]);

test('uses the same imperial width as the rendered OSM road',()=>{
 const road=way({width:'20 ft'});
 const slots=plan([road]);
 assert.equal(slots.length,1);
 assert.ok(Math.abs(Math.abs(slots[0].z)-(streetVisualWidth(road.tags)/2+2.2))<1e-10);
});
test('non-grade, indoor, malformed and crossing ways cannot anchor scenery',()=>{
 for(const tags of [{bridge:'viaduct'},{tunnel:'building_passage'},{layer:'1'},{layer:'oops'},{indoor:'yes'},{location:'underground'},{area:'yes'},{footway:'crossing'}]){
  assert.equal(plan([way(tags)]).length,0,JSON.stringify(tags));
 }
 assert.equal(plan([way({},[[0,0],[NaN,1],[20,0]])]).length,0);
 assert.equal(plan([way({bridge:'no',layer:'0'})]).length,1);
});
test('wide mapped road clearance uses the actual rendered envelope',()=>{
 const path=way({},[[0,10],[20,10]]);
 const road=way({highway:'primary',width:'48 m'},[[0,34],[20,34]]);
 const slots=plan([path,road]);
 assert.equal(slots.length,1);
 assert.ok(slots[0].z<10);
});
test('global 96-slot limit holds with odd counts before a two-sided wide path',()=>{
 const roads=Array.from({length:60},(_,i)=>way({width:'12 m'},[[i*40,0],[i*40+20,0]]));
 const slots=plan(roads,(x,z)=>x===10&&z>0);
 assert.equal(slots.length,96);
 assert.ok(slots.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)));
});
test('retains district reservation and existing slot type rotation',()=>{
 const roads=[way({width:'12 m'}),way({width:'12 m'},[[40,0],[60,0]])];
 const slots=plan(roads,(x,z)=>x===10&&z<0);
 assert.equal(slots.length,3);
 assert.deepEqual(slots.map(p=>p.type),['bench_wood','trash_bin','planter']);
 assert.ok(!slots.some(p=>p.x===10&&p.z<0));
});

test('reserves the rendered sidewalk in addition to the road ribbon',()=>{
 const path=way({},[[0,0],[20,0]]);
 const road=tags=>way({highway:'primary',width:'10 m',...tags},[[0,10],[20,10]]);
 const onlyNorth=(x,z)=>z<0;
 assert.equal(plan([path,road({})],onlyNorth).length,0);
 assert.equal(plan([path,road({sidewalk:'no'})],onlyNorth).length,1);
 assert.equal(plan([path,road({sidewalk:'no','sidewalk:right':'yes'})],onlyNorth).length,0);
 assert.equal(plan([path,road({highway:'trunk',sidewalk:'both'})],onlyNorth).length,0);
 assert.equal(plan([path,road({highway:'trunk'})],onlyNorth).length,1);
});
test('sidewalk reservation reaches the adjacent spatial-hash cell',()=>{
 const path=way({},[[0,16.9],[20,16.9]]);
 const road=way({highway:'primary',width:'10 m'},[[0,27],[20,27]]);
 assert.equal(plan([path,road],(x,z)=>z<16.9).length,0);
});
