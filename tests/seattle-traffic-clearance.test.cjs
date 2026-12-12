// Run: node --test tests/seattle-traffic-clearance.test.cjs
// Real routing and traffic logic, with lightweight vehicle/scene stand-ins.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..','systems',name),'utf8');
const router=new Function(read('npc-routing.js').replace('export function','function')+'\nreturn createNpcRouter;')();
const source=read('seattle-traffic.js').replace(/^import .*;\n/gm,'').replace(/export function /g,'function ');
const vehicle=()=>({position:{x:0,z:0},userData:{animate(dt,speed){this.last=[dt,speed]}}});
const place=(obj,x,z,yaw)=>{obj.position.x=x;obj.position.z=z;obj.yaw=yaw};
const api=new Function('createNpcRouter','createVehicle','placeVehicleOnGround',source+'\nreturn {approachesWithin,routeClear,addSeattleTraffic};')(router,vehicle,place);
const q=(x,z=0)=>({x,z});
test('approaching from outside yields',()=>assert.equal(api.approachesWithin(q(0),q(3),q(5),3),true));
test('departing inside margin is allowed',()=>assert.equal(api.approachesWithin(q(4),q(3),q(5),3),false));
test('approaching inside margin yields',()=>assert.equal(api.approachesWithin(q(3),q(4),q(5),3),true));
test('crossing a clearance circle yields even if end is clear',()=>assert.equal(api.approachesWithin(q(0),q(10),q(5),1),true));
test('parallel travel outside margin continues',()=>assert.equal(api.approachesWithin(q(0,3),q(10,3),q(5),2),false));
const route={segments:[{a:[0,0],dx:4,dz:0,len:4},{a:[4,0],dx:0,dz:3,len:3}]};
test('route junction is sampled',()=>assert.equal(api.routeClear(route,(x,z)=>x===4&&z===0),false));
test('route endpoint is sampled',()=>assert.equal(api.routeClear(route,(x,z)=>x===4&&z===3),false));
test('short interior obstacle is sampled',()=>assert.equal(api.routeClear(route,(x,z)=>x===2&&z===0),false));
test('clear route stays available',()=>assert.equal(api.routeClear(route,()=>false),true));
function fixture(){
 const objs=[];let closed=false;
 const traffic=api.addSeattleTraffic({}, {add:o=>objs.push(o)}, [{tags:{highway:'residential'},points:[[-200,0],[-100,0],[100,0],[200,0]]}], [0,0],()=>0,()=>closed,[]);
 return {traffic,objs,close(){closed=true},snap:()=>JSON.stringify(objs.map(o=>o.position))};
}
test('mapped route still spawns traffic',()=>assert.ok(fixture().traffic.count>0));
test('nonfinite dt ignored',()=>{const f=fixture(),before=f.snap();f.traffic.update(NaN,q(999));assert.equal(f.snap(),before)});
test('paused dt ignored',()=>{const f=fixture(),before=f.snap();f.traffic.update(0,q(999));assert.equal(f.snap(),before)});
test('large dt bounded by game frame limit',()=>{const f=fixture(),before=f.snap();f.traffic.update(1,q(999));assert.ok(f.objs.every(o=>o.userData.last[0]===.05));assert.notEqual(f.snap(),before)});
test('runtime geometry block stops movement and wheel animation',()=>{const f=fixture();f.close();const before=f.snap();f.traffic.update(.05,q(999));assert.equal(f.snap(),before);assert.ok(f.objs.every(o=>o.userData.last[1]===0))});
