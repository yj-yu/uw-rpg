import {createNpcRouter} from './npc-routing.js';
import {createVehicle,placeVehicleOnGround} from './vehicles.js';
// Fictional AI traffic uses mapped public roads, not recorded traffic volumes.
const allowed=new Set(['residential','tertiary','secondary','unclassified','living_street']);
export function makeRoadGraph(roads,origin){
 const points=[],adj=[],ids=new Map();
 function node(p){const key=p[0].toFixed(2)+','+p[1].toFixed(2);if(!ids.has(key)){ids.set(key,points.length);points.push(p);adj.push([])}return ids.get(key)}
 for(const r of roads){const t=r.tags||{};if(!allowed.has(t.highway)||['private','no','destination','customers'].some(v=>[t.access,t.motor_vehicle,t.motorcar].includes(v))||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||Number(t.layer)||t.junction==='roundabout')continue;
 for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];if(!a.every(Number.isFinite)||!b.every(Number.isFinite)||Math.max(Math.hypot(a[0]-origin[0],a[1]-origin[1]),Math.hypot(b[0]-origin[0],b[1]-origin[1]))>1100)continue;
 const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<.5)continue;const u=node(a),v=node(b);if(t.oneway!=='-1')adj[u].push([v,d]);if(!['yes','1','true'].includes(t.oneway))adj[v].push([u,d]);}}
 return {points,adj};
}
export function addSeattleTraffic(T,scene,roads,origin,height,blocked,parked){
 const {points,adj}=makeRoadGraph(roads,origin);const router=createNpcRouter(adj),actors=[];
 const candidates=points.map((p,i)=>({i,d:Math.hypot(p[0]-origin[0],p[1]-origin[1])})).filter(p=>p.d>60&&p.d<850&&adj[p.i].length).sort((a,b)=>a.d-b.d);
 const colors=[0x294f71,0xc2c2bd,0x773d45,0x464b54,0xa89262];
 function sample(route,d){const q=route.segments.find(s=>d<s.start+s.len)||route.segments.at(-1),t=Math.max(0,Math.min(1,(d-q.start)/q.len));return {x:q.a[0]+q.dx*t,z:q.a[1]+q.dz*t,yaw:Math.atan2(-q.dx,-q.dz)}}
 function pathFor(ids){let total=0;const segments=[];for(let i=1;i<ids.length;i++){const a=points[ids[i-1]],b=points[ids[i]],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.1)continue;segments.push({a,dx,dz,len,start:total});total+=len}return {segments,total}}
 for(let i=0;i<Math.min(candidates.length,40)&&actors.length<8;i++){
  const from=candidates[Math.floor(i*candidates.length/Math.min(candidates.length,40))];if(!from)continue;
  const to=candidates[(Math.floor(i*candidates.length/Math.min(candidates.length,40))+Math.floor(candidates.length*.37))%candidates.length];if(!to||from.i===to.i)continue;
  const out=router.route(from.i,to.i),back=router.route(to.i,from.i);if(!out||!back)continue;
  const route=pathFor([...out,...back.slice(1)]);if(route.total<90||route.total>1900)continue;
  // Avoid paths that cross a collision polygon or water. Route widths are not surveyed.
  let valid=true;for(let d=0;d<route.total;d+=5){const p=sample(route,d);if(blocked(p.x,p.z,1.1)){valid=false;break}}if(!valid)continue;
  const d=route.total*.31,p=sample(route,d);if(actors.some(a=>Math.hypot(a.obj.position.x-p.x,a.obj.position.z-p.z)<25)||parked.some(c=>Math.hypot(c.position.x-p.x,c.position.z-p.z)<6))continue;
  const obj=createVehicle(T,actors.length%3===1?'hatchback':'sedan',colors[actors.length%colors.length]);obj.name='Fictional Seattle road traffic';scene.add(obj);placeVehicleOnGround(obj,p.x,p.z,p.yaw,height);actors.push({obj,route,d,speed:5.5+actors.length%3});
 }
 function update(dt,target){if(dt<=0)return;for(const a of actors){const d=(a.d+dt*a.speed)%a.route.total,p=sample(a.route,d);const near=(obj,r)=>Math.hypot(p.x-obj.position.x,p.z-obj.position.z)<r;const stop=Math.hypot(p.x-target.x,p.z-target.z)<8||parked.some(c=>near(c,3.6))||actors.some(b=>b!==a&&near(b.obj,5));if(!stop){a.d=d;placeVehicleOnGround(a.obj,p.x,p.z,p.yaw,height)}a.obj.userData.animate?.(dt,stop?0:a.speed,0)}}
 return {count:actors.length,update};
}
