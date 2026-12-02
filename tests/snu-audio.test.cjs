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
