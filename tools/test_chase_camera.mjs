import assert from 'node:assert/strict';
import {chasePose} from '../systems/camera.js';
function checks(pose){
 const near=(a,b)=>Math.abs(a-b)<1e-8;
 const flat=()=>0,o={yaw:0,pitch:.1,distance:14},p={x:0,y:.85,z:0};
 const b={ring:[[-2,4],[2,4],[2,6],[-2,6]],minX:-2,maxX:2,minZ:4,maxZ:6,topY:8};
 const a=pose(o,p,flat),wall=pose(o,p,flat,[b]),low=pose(o,p,flat,[{...b,topY:0}]);
 const hill=pose(o,p,(x,z)=>z>4&&z<8?5:0);
 const ramp=pose(o,p,(x,z)=>z*.8);
 const car=pose({...o,distance:4},{x:3,y:0,z:2},flat,[],{height:2.62,length:6.6});
 const reverse=pose({...o,yaw:Math.PI},p,flat,[b]),side=pose({...o,yaw:Math.PI/2},p,flat,[b]);
 const tiny=pose(o,p,flat,[{ring:[[-1,.1],[1,.1],[1,.2],[-1,.2]],minX:-1,maxX:1,minZ:.1,maxZ:.2,topY:6}]);
 const recovery=pose(o,p,flat,[]);
 return [
 ["flat distance",near(a.eye.z,14*Math.cos(.1))&&!a.occluded],
 ["focus",near(a.focus.y,1.85)],
 ["wall clearance",wall.occluded&&wall.eye.z<4&&wall.eye.z>3],
 ["low roof clears",!low.occluded],
 ["intervening hill",hill.occluded&&hill.eye.z<5],
 ["endpoint ground clearance",ramp.eye.y>=ramp.eye.z*.8+1.2&&!ramp.occluded],
 ["vehicle framing",near(car.focus.y,2.096)&&near(car.eye.z,2+10.6*Math.cos(.1))],
 ["reverse direction",!reverse.occluded&&reverse.eye.z<0],
 ["side direction",!side.occluded&&side.eye.x>13],
 ["very close obstruction",tiny.occluded&&Number.isFinite(tiny.eye.y)&&tiny.eye.y>tiny.focus.y],
 ["recovery preserves orbit",near(recovery.eye.z,a.eye.z)&&o.distance===14],
 ["nonfinite DEM",Number.isFinite(pose(o,p,()=>NaN).eye.y)]
 ];
}
const results=checks(chasePose);
for(const [name,ok] of results){assert.ok(ok,name);console.log('PASS '+name)}
console.log(`${results.length} camera checks passed`);
