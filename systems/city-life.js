import {createVehicle} from './vehicles.js';
import {createStudent} from './student.js';
// Preview-only traffic: closed loops on the hand-authored street grid.
// KAIST vehicles.js (blob 71783fcdcce7f224d6617f15e5a02047eff186c0)
// compares closing motion in vehicle contacts. Adapt that invariant to the
// preview's existing circular clearances, without importing donor coordinates.
export function approachingClearance(from,to,obstacle,radius){
 const dx=from.x-obstacle.x,dz=from.z-obstacle.z;
 const nx=to.x-obstacle.x,nz=to.z-obstacle.z;
 // An actor already inside the circle may depart, but not cross its center.
 return nx*nx+nz*nz<radius*radius && dx*(nx-dx)+dz*(nz-dz)<0;
}
export function createCityLife(T,scene,blocked){
 const traffic=[],people=[];
 const loops=[
 [[-170,-350],[340,-350],[340,100],[-170,100]],
 [[110,-500],[650,-500],[650,-100],[110,-100]],
 [[-850,-100],[-430,-100],[-430,310],[-850,310]]
 ];
 const colors=[0x234f76,0xb34143,0xc7c4b9,0x42494e,0xd2a24c];
 function route(points){
  // The schematic preview follows the authored centerlines, not surveyed lanes.
  return points.map(p=>[p[0],p[1]]);
 }
 function sample(path,d){
  let remaining=d;for(let i=0;i<path.length;i++){const a=path[i],b=path[(i+1)%path.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(remaining<l)return {x:a[0]+(b[0]-a[0])*remaining/l,z:a[1]+(b[1]-a[1])*remaining/l,yaw:Math.atan2(a[0]-b[0],a[1]-b[1])};remaining-=l}return {x:path[0][0],z:path[0][1],yaw:0};
 }
 for(let k=0;k<loops.length;k++){
  const path=route(loops[k]),total=path.reduce((s,p,i)=>s+Math.hypot(p[0]-path[(i+1)%path.length][0],p[1]-path[(i+1)%path.length][1]),0);
  for(let i=0;i<4;i++){
   const obj=createVehicle(T,i===3?'shuttle':i===2?'suv':'sedan',colors[(k+i)%colors.length]);scene.add(obj);
   const d=total*i/4;const p=sample(path,d);obj.position.set(p.x,0,p.z);obj.rotation.y=p.yaw;traffic.push({obj,path,total,d,speed:8+i*.8});
  }
 }
 const walks=[ [[-12,-325],[-12,-165]],[[12,-165],[12,-325]], [[-179,-340],[-179,-110]],[[641,-485],[641,-365]], [[-841,215],[-841,290]] ];
 for(let i=0;i<20;i++){
  const [a,b]=walks[i%walks.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);const obj=createStudent(T,colors[i%colors.length]);scene.add(obj);
  const d=(i*17)%len,dir=i%2?1:-1;
  const x=a[0]+(b[0]-a[0])*d/len,z=a[1]+(b[1]-a[1])*d/len;
  obj.position.set(x,0,z);obj.rotation.y=Math.atan2((a[0]-b[0])*dir,(a[1]-b[1])*dir);
  obj.visible=!blocked(x,z,.25);
  people.push({obj,a,b,len,d,dir,phase:i,speed:1.1+i%4*.13});
 }
 function update(dt,target,active){
  if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(target?.x)||!Number.isFinite(target?.z))return;
  for(const v of traffic){
   const next=(v.d+v.speed*dt)%v.total,p=sample(v.path,next),from=v.obj.position;
   const stop=approachingClearance(from,p,target,active?7:3.5)||traffic.some(o=>o!==v&&approachingClearance(from,p,o.obj.position,4));
   if(!stop){v.d=next;v.obj.position.set(p.x,0,p.z);v.obj.rotation.y=p.yaw;}v.obj.userData.animate?.(dt,stop?0:v.speed,0);
  }
  for(const p of people){
   const oldD=p.d;p.d+=p.dir*p.speed*dt;if(p.d<0||p.d>p.len){p.d=Math.max(0,Math.min(p.len,p.d));p.dir*=-1}
   const x=p.a[0]+(p.b[0]-p.a[0])*p.d/p.len,z=p.a[1]+(p.b[1]-p.a[1])*p.d/p.len;
   p.obj.visible=Math.hypot(x-target.x,z-target.z)<230&&!blocked(x,z,.25);
   p.obj.position.set(x,0,z);p.obj.rotation.y=Math.atan2((p.a[0]-p.b[0])*p.dir,(p.a[1]-p.b[1])*p.dir);p.phase+=Math.abs(p.d-oldD)*Math.PI*2/1.36;p.obj.userData.animate(p.phase,.7);
  }
 }
 return {update,traffic,people};
}
