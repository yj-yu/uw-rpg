// Orbit controls using the same interaction conventions as KAIST RPG.
// Input ownership/lifecycle adapted from yj-yu/kaist-rpg player.js
// (blob ca357e0e3305fcd5db7a52fac3d65383fd8ed74a); UW orbit math retained.
export function orbitControls(canvas){
 const state={yaw:0,pitch:.42,distance:14},pointers=new Map();
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const zoom=f=>state.distance=clamp(state.distance*f,4,120);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY,-300,300)*.0018))},{passive:false});
 // KAIST publishes a camera owner only after pointer capture succeeds.
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.has(e.pointerId))return;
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
  state.yaw-=(e.clientX-before[0])*.005;state.pitch=clamp(state.pitch+(e.clientY-before[1])*.004,.05,1.35);
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
 // KAIST's physical rotation, editor focus and visibility cancellation.
 addEventListener('blur',clearInput);
 document.addEventListener('focusin',e=>{if(e.target.closest?.('input, textarea, select, [contenteditable=true], dialog[open]'))clearInput()},true);
 if(typeof screen!=='undefined'&&screen.orientation?.addEventListener)screen.orientation.addEventListener('change',clearInput);
 else addEventListener('orientationchange',clearInput);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput()});
 return state;
}
