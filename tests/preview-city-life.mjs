// Run: node --test tests/preview-city-life.mjs
// Isolate the actual preview module from Three.js using minimal actor doubles.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../systems/city-life.js',import.meta.url),'utf8');
const mock=()=>({position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{y:0},userData:{animate(...a){this.last=a}}});
const {createCityLife,approachingClearance}=new Function('createVehicle','createStudent',source.replace(/^import .*;$/gm,'').replace(/export function /g,'function ')+'\nreturn {createCityLife,approachingClearance};')(mock,mock);
const q=(x,z)=>({x,z});
const city=()=>createCityLife({}, {add(){}},()=>false);
test('approaching actor inside clearance yields',()=>assert.equal(approachingClearance(q(3,0),q(2.8,0),q(0,0),4),true));
test('departing actor inside clearance can move',()=>assert.equal(approachingClearance(q(2,0),q(2.3,0),q(0,0),4),false));
test('outside clearance does not yield',()=>assert.equal(approachingClearance(q(6,0),q(5,0),q(0,0),4),false));
test('motion across obstacle center is still blocked',()=>assert.equal(approachingClearance(q(-.1,0),q(.2,0),q(0,0),4),true));
test('walkers start on their authored paths before first update',()=>assert.ok(city().people.every(p=>p.obj.position.x!==0||p.obj.position.z!==0)));
test('zero or invalid dt preserves simulation and animation',()=>{
 const t=city(),v=t.traffic[0],p=t.people[0],d=v.d,phase=p.phase;
 for(const dt of [0,NaN,-1])t.update(dt,q(0,0),false);
 assert.equal(v.d,d);assert.equal(p.phase,phase);
 assert.equal(v.obj.userData.last,undefined);assert.equal(p.obj.userData.last,undefined);
});
test('preview vehicle yields toward player then leaves clearance',()=>{
 const t=city(),v=t.traffic[0],d=v.d;
 t.update(.05,q(v.obj.position.x+2,v.obj.position.z),false);
 assert.equal(v.d,d);assert.equal(v.obj.userData.last[1],0);
 t.update(.05,q(v.obj.position.x-2,v.obj.position.z),false);
 assert.ok(v.d>d);assert.equal(v.obj.userData.last[1],v.speed);
});
test('invalid player position leaves simulation intact',()=>{
 const t=city(),d=t.traffic[0].d;
 t.update(.05,q(NaN,0),false);assert.equal(t.traffic[0].d,d);
});
