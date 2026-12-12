// Orbit controls using the same interaction conventions as KAIST RPG.
// Input ownership/lifecycle adapted from yj-yu/kaist-rpg player.js
// (blob ca357e0e3305fcd5db7a52fac3d65383fd8ed74a); UW orbit math retained.
export function orbitControls(canvas){
 const state={yaw:0,pitch:.42,distance:14,sensitivityX:1,sensitivityY:1},pointers=new Map();
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const zoom=f=>state.distance=clamp(state.distance*f,4,120);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-300,300)*.0018))},{passive:false});
 // KAIST publishes a camera owner only after pointer capture succeeds.
 canvas.addEventListener('pointerdown',e=>{
  if((e.button!==0&&!(e.pointerType==='touch'&&e.button==null))||pointers.has(e.pointerId))return;
  const touch=e.pointerType==='touch';
  if(pointers.size>=2||(pointers.size&&(!touch||[...pointers.values()][0][2]!=='touch')))return;
  try{canvas.setPointerCapture(e.pointerId)}catch(_){return}
  pointers.set(e.pointerId,[e.clientX,e.clientY,e.pointerType]);
 });
 function clearInput(){
  const ids=[...pointers.keys()];pointers.clear();
  for(const id of ids)try{if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)}catch(_){}
 }
 canvas.addEventListener('pointermove',e=>{
  const before=pointers.get(e.pointerId);if(!before)return;
  if(before[2]==='mouse'&&e.buttons===0){clearInput();return}
  const old=[...pointers.values()];pointers.set(e.pointerId,[e.clientX,e.clientY,before[2]]);
  if(pointers.size===2){const now=[...pointers.values()];const a=Math.hypot(old[0][0]-old[1][0],old[0][1]-old[1][1]),b=Math.hypot(now[0][0]-now[1][0],now[0][1]-now[1][1]);if(a>2&&b>2)zoom(a/b);return}
  if(pointers.size!==1)return;
  const [kx,ky]=state.camK?.()||[state.sensitivityX,state.sensitivityY];
  state.yaw-=(e.clientX-before[0])*.005*kx;state.pitch=clamp(state.pitch+(e.clientY-before[1])*.004*ky,.05,1.35);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
 // KAIST's physical rotation, editor focus and visibility cancellation.
 addEventListener('blur',clearInput);
 globalThis.document?.addEventListener('focusin',e=>{if(e.target.closest?.('input, textarea, select, [contenteditable=true], dialog[open]'))clearInput()},true);
 if(typeof screen!=='undefined'&&screen.orientation?.addEventListener)screen.orientation.addEventListener('change',clearInput);
 else addEventListener('orientationchange',clearInput);
 globalThis.document?.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()});
 return state;
}

// KAIST RPG player.js @ 39c6ee514e4fb74944348f688f30322d05aa93e4:
// Reuse vehicle framing and terrain eye-clearance math under maintainer authorization.
// UW DEM and footprint collision adaptation; no upstream saves or endpoints.
export function chasePose(orbit,target,height,obstacles=[],vehicleSpec=null){
 const focus={x:target.x,y:target.y+(vehicleSpec?vehicleSpec.height*.8:1),z:target.z};
 const dist=vehicleSpec?Math.max(orbit.distance,vehicleSpec.length+4):orbit.distance;
 const hd=Math.cos(orbit.pitch)*dist,dx=Math.sin(orbit.yaw)*hd,dz=Math.cos(orbit.yaw)*hd;
 const ground=(x,z)=>{const y=height(x,z);return Number.isFinite(y)?y:-Infinity};
 const desiredY=Math.max(focus.y+.1+Math.sin(orbit.pitch)*dist,ground(focus.x+dx,focus.z+dz)+1.2);
 const dy=desiredY-focus.y,span=Math.hypot(dx,dz);
 let limit=1;
 // Check intermediate DEM samples, not only the camera eye.
 const steps=Math.max(1,Math.ceil(span));
 for(let i=1;i<steps;i++){const t=i/steps;if(focus.y+dy*t<ground(focus.x+dx*t,focus.z+dz*t)+.25){limit=t;break}}
 // Exact segment/footprint edge intersections, with bounding-box broad phase.
 const endX=focus.x+dx,endZ=focus.z+dz;
 for(const b of obstacles){
  if(b.minX>Math.max(focus.x,endX)||b.maxX<Math.min(focus.x,endX)||b.minZ>Math.max(focus.z,endZ)||b.maxZ<Math.min(focus.z,endZ))continue;
  const ring=b.ring;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[j],c=ring[i],ex=c[0]-a[0],ez=c[1]-a[1],det=dx*ez-dz*ex;
   if(Math.abs(det)<1e-9)continue;
   const ax=a[0]-focus.x,az=a[1]-focus.z;
   const t=(ax*ez-az*ex)/det,u=(ax*dz-az*dx)/det;
   if(t>0&&t<limit&&u>=0&&u<=1&&focus.y+dy*t<=(b.topY??Infinity)+.3)limit=t;
  }
 }
 const t=limit<1?Math.max(0,limit-.65/Math.max(span,.01)):1;
 const x=focus.x+dx*t,z=focus.z+dz*t;
 const y=Math.max(focus.y+dy*t,ground(x,z)+1.2,t===0?focus.y+.8:-Infinity);
 return {eye:{x,y,z},focus,occluded:t<1};
}
