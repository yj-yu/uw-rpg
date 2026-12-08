// Standalone regression against the actual checked-in browser module.
import {readFileSync} from 'node:fs';
function suite(source){
 let n=0; const check=(ok,msg)=>{if(!ok)throw Error(msg);n++};
 function target(){const handlers=new Map(),captured=new Set();return {style:{},captured,fail:false,addEventListener(type,fn){if(!handlers.has(type))handlers.set(type,[]);handlers.get(type).push(fn)},emit(type,e={}){e.currentTarget=this;for(const fn of handlers.get(type)||[])fn(e)},setPointerCapture(id){if(this.fail)throw Error("inactive pointer");captured.add(id)},hasPointerCapture(id){return captured.has(id)},releasePointerCapture(id){captured.delete(id);this.emit("lostpointercapture",{pointerId:id})},getBoundingClientRect(){return {left:60,top:500,width:100,height:100}}}}
 function setup(native=true){const pad=target(),knob=target(),canvas=target(),win=target(),doc=target(),orientation=target();let paused=false;
  doc.getElementById=id=>id==="touch"?pad:knob;doc.querySelector=()=>null;doc.hidden=false;
  const {mountTouchStick,readMovement}=new Function("document","window","innerWidth","innerHeight","screen",source.replace(/export function /g,"function ")+"\nreturn {mountTouchStick,readMovement};")(doc,win,390,844,native?{orientation}:{});
  const stick=mountTouchStick(canvas,()=>paused);
  function ev(id,x=100,y=550,closest=()=>null){return {pointerId:id,button:0,pointerType:"touch",clientX:x,clientY:y,target:{closest},preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}}}
  return {pad,knob,canvas,win,doc,orientation,stick,readMovement,ev,pause(){paused=true}};
 }
 const s=setup(); const zero=()=>s.stick.axes.x===0&&s.stick.axes.z===0;
 s.pad.fail=true;const failed=s.ev(1);s.pad.emit("pointerdown",failed);check(zero()&&failed.stopped,"capture failure must not throw or reach camera");
 s.pad.fail=false;s.pad.emit("pointerdown",s.ev(2));s.win.emit("pointermove",s.ev(2,130,550));check(s.stick.axes.x>0&&s.pad.captured.has(2),"next valid finger works");
 s.win.emit("pointercancel",s.ev(3));check(s.stick.axes.x>0,"unrelated pointer cannot reset");
 s.canvas.captured.add(99);s.stick.reset();check(zero()&&!s.pad.captured.has(2)&&s.canvas.captured.has(99),"reset releases only owned pointer");
 check(s.pad.style.transform===""&&s.knob.style.transform==="","reset restores pad and knob");
 s.pad.emit("pointerdown",s.ev(4));s.win.emit("pointermove",s.ev(4,130,550));s.orientation.emit("change");check(zero()&&!s.pad.captured.has(4),"native orientation clears");
 s.pad.emit("pointerdown",s.ev(5));s.win.emit("pointermove",s.ev(5,130,550));s.doc.emit("focusin",s.ev(8,0,0,()=>({})));check(zero()&&!s.pad.captured.has(5),"editable focus clears");
 s.pad.emit("pointerdown",s.ev(6));s.win.emit("pointermove",s.ev(6,130,550));s.doc.hidden=true;s.doc.emit("visibilitychange");check(zero()&&!s.pad.captured.has(6),"background clears");
 s.pad.emit("pointerdown",s.ev(7));s.win.emit("pointermove",s.ev(7,130,550));s.pad.releasePointerCapture(7);check(zero(),"lost capture clears");
 const f=setup(false);f.canvas.emit("pointerdown",f.ev(9,100,550));f.win.emit("pointermove",f.ev(9,120,550));check(f.stick.axes.x>0,"floating movement zone still works");
 f.win.emit("orientationchange");check(f.stick.axes.x===0&&!f.canvas.captured.has(9),"fallback orientation clears");
 const v=s.readMovement(new Set(["w"]),new Set(["d"]),{x:0,z:0});check(Math.abs(Math.hypot(v.f,v.s)-1)<1e-12,"diagonal movement unchanged");
 const a=s.readMovement(new Set(),new Set(),{x:.4,z:-.2});check(a.f===.2&&a.s===.4,"analog magnitude unchanged");
 return n;
}
const source=readFileSync(new URL('../systems/touch-stick.js',import.meta.url),'utf8');
console.log(suite(source)+' touch-stick checks passed');
