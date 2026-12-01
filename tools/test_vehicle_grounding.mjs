import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../systems/vehicles.js',import.meta.url),'utf8');
const {vehicleRoadPose,seatVehicleOnRoad}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
function verifyGrounding(poseFn,seatFn){
  let count=0;const near=(a,b,name)=>{if(!Number.isFinite(a)||Math.abs(a-b)>1e-9)throw Error(name+": "+a+" != "+b);count++};
  const spec={width:1.84,length:4.55},p=(yaw,h)=>poseFn(10,20,yaw,spec,h);
  let a=p(0,()=>12);near(a.y,12.035,"flat clearance");near(a.pitch,0,"flat pitch");near(a.roll,0,"flat roll");
  a=p(0,(x,z)=>100-z*.12);near(a.y,97.635,"north grade center");near(a.pitch,Math.atan(.12),"north-facing uphill");near(a.roll,0,"no cross slope");
  a=p(Math.PI,(x,z)=>100-z*.12);near(a.pitch,-Math.atan(.12),"south-facing downhill");
  a=p(Math.PI/2,(x,z)=>x*.2);near(a.pitch,-Math.atan(.2),"west-facing downhill");near(a.roll,0,"west cross slope");
  a=p(0,(x,z)=>x*.08);near(a.roll,Math.atan(.08),"right-side uphill");near(a.pitch,0,"pure cross slope");
  a=p(0,(x,z)=>x*.08-z*.12);near(a.roll,Math.atan(.08*Math.cos(Math.atan(.12))),"compound grade");
  a=p(0,(x,z)=>x===10&&z===20?4:NaN);near(a.y,4,"invalid contact fallback");near(a.pitch,0,"invalid contact no pitch");near(a.roll,0,"invalid contact no roll");
  const mesh={position:{x:10,y:0,z:20},rotation:{y:.3,set(x,y,z,order){this.x=x;this.y=y;this.z=z;this.order=order}},userData:{spec}};
  seatFn(mesh,()=>8);near(mesh.position.x,10,"preserve x");near(mesh.position.z,20,"preserve z");near(mesh.rotation.y,.3,"preserve heading");near(mesh.position.y,8.035,"actual mesh height");
  if(mesh.rotation.order!=="YXZ")throw Error("rotation order");count++;
  return count;
}
console.log(verifyGrounding(vehicleRoadPose,seatVehicleOnRoad)+' vehicle ground contact checks passed');
