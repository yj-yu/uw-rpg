// Orbit controls using the same interaction conventions as KAIST RPG.
export function orbitControls(canvas){
 const state={yaw:0,pitch:.42,distance:14,sensitivityX:1,sensitivityY:1},pointers=new Map();
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const zoom=f=>state.distance=clamp(state.distance*f,4,120);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-300,300)*.0018))},{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;pointers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{
  const before=pointers.get(e.pointerId);if(!before)return;
  const old=[...pointers.values()];pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===2){const now=[...pointers.values()];const a=Math.hypot(old[0][0]-old[1][0],old[0][1]-old[1][1]),b=Math.hypot(now[0][0]-now[1][0],now[0][1]-now[1][1]);if(a>2&&b>2)zoom(a/b);return}
  if(pointers.size!==1)return;
  state.yaw-=(e.clientX-before[0])*.005*state.sensitivityX;state.pitch=clamp(state.pitch+(e.clientY-before[1])*.004*state.sensitivityY,.05,1.35);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
 addEventListener('blur',()=>pointers.clear());
 return state;
}
