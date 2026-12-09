// Run: node tests/snu-audio.test.cjs
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const src=fs.readFileSync(path.join(__dirname,"../systems/ui/gwanak-audio.js"),"utf8");
let now=10000,checks=0;const values=new Map([["uw.audio.v1",JSON.stringify({master:2,music:-1,amb:"bad",mute:true,engine:"rec"})]]),writes=[],events=[];
const window={},document={readyState:"complete",hidden:false,documentElement:{lang:"en"},getElementById:()=>null,addEventListener:n=>events.push(n)};
const localStorage={getItem:k=>values.get(k),setItem:(k,v)=>{writes.push(k);values.set(k,v)}};
vm.runInNewContext(src,{window,document,localStorage,addEventListener:n=>events.push(n),performance:{now:()=>now},matchMedia:()=>({matches:false}),navigator:{userAgent:"test"},setTimeout:()=>{},requestAnimationFrame:()=>{}});
const A=window.__audio;
const check=(actual,expected)=>{assert.equal(actual,expected);checks++;};
check(A.S.master,1);check(A.S.music,0);check(A.S.amb,.7);check(A.S.mute,true);check(A.engine,"gen");check(A.S.engine,"gen");check(A.ctx,null);
A.set("sfx",.4);check(A.S.sfx,.4);A.set("sfx",NaN);check(A.S.sfx,.4);A.set("mute","false");check(A.S.mute,true);A.set("engine","rec");check(A.S.engine,"gen");check(writes.every(k=>k==="uw.audio.v1"),true);
const g={P:{x:0,z:0,riding:false},NAMED:[]};
check(A._pick(g,8),"commute");check(A._pick(g,12),"campus");check(A._pick(g,18),"dusk");check(A._pick(g,23),"night");
check(A._pick({...g,rain:true},12),"rain");check(A._pick({...g,rain:true,P:{...g.P,riding:true}},12),"campus");
check(events.includes("pointerdown")&&events.includes("keydown"),true);
for(const [n,m] of [["Suzzallo Library","study"],["Paul G. Allen Center","eng"],["School of Music","arts"],["Department Office","campus"]]){now+=3000;check(A._pick({...g,NAMED:[{n,c:[0,0]}]},12),m);}
A.set("college",false);now+=3000;check(A._pick({...g,NAMED:[{n:"Suzzallo Library",c:[0,0]}]},12),"campus");
check(!/https?:|wss?:|__net|window\.__g/.test(src),true);
console.log(checks+" audio state assertions passed");

// Visibility lifecycle: no context allocation, queued effects or inherited effect names in a hidden tab.
{
 const callbacks={}, globalEvents={}, w={}, d={readyState:"complete",hidden:true,documentElement:{lang:"en"},getElementById:()=>null,addEventListener:(n,fn)=>callbacks[n]=fn};
 let created=0,starts=0,resumes=0,suspends=0;
 const noop=()=>{},param=()=>({value:0,setTargetAtTime:noop,setValueAtTime:noop,exponentialRampToValueAtTime:noop,linearRampToValueAtTime:noop});
 const node=()=>({gain:param(),frequency:param(),Q:param(),threshold:param(),ratio:param(),playbackRate:param(),detune:param(),connect:noop,start(){starts++},stop:noop});
 class AC {
  constructor(){created++;this.state="suspended";this.sampleRate=8;this.currentTime=1;this.destination=node();}
  createDynamicsCompressor(){return node()} createGain(){return node()} createBiquadFilter(){return node()}
  createBuffer(){return {getChannelData:()=>new Float32Array(16)}} createBufferSource(){return node()} createOscillator(){return node()}
  resume(){resumes++;this.state="running";return Promise.resolve()} suspend(){suspends++;this.state="suspended";return Promise.resolve()}
 }
 w.AudioContext=AC;
 vm.runInNewContext(src,{window:w,document:d,localStorage:{getItem:()=>null,setItem:noop},addEventListener:(n,fn)=>globalEvents[n]=fn,performance:{now:()=>10000},matchMedia:()=>({matches:false}),navigator:{userAgent:"test"},setTimeout:noop,requestAnimationFrame:noop});
 const A=w.__audio;
 globalEvents.pointerdown();check(created,0);
 d.hidden=false;callbacks.visibilitychange();check(created,0);
 globalEvents.pointerdown();check(created,1);check(resumes,1);
 const baseStarts=starts;A.play("click");check(starts,baseStarts+1);
 A.play("toString");check(starts,baseStarts+1);check(Object.hasOwn(A.cnt,"toString"),false);
 d.hidden=true;callbacks.visibilitychange();check(suspends,1);
 A.play("click");A.smash(0);check(starts,baseStarts+1);
 globalEvents.keydown();check(resumes,1);
 A.set("mute",true);A.set("mute",false);check(resumes,1);
 d.hidden=false;callbacks.visibilitychange();check(resumes,2);
 A.play("click");check(starts,baseStarts+2);
 A.set("mute",true);A.play("click");check(starts,baseStarts+2);
}
console.log(checks+" total audio assertions passed");
