/* UW port of SNU Online audio.js, upstream blob 94ea6e8049005ac0f413218991c2a582b81b9c5f. Maintainer-authorized reuse; original synthesis and effects retained. Recorded tracks and SNU-specific integrations excluded. See docs/SNU_AUDIO_PORT.md. */
(()=>{
const LS="uw.audio.v1";
// 음악 기본 볼륨은 처음 온 사람에게 너무 크지 않게 0.27(예전 0.45). 저장된 값이 있으면 그대로 쓴다
const defaults={master:0.8,music:0.27,engine:"gen",sfx:0.8,amb:0.7,mute:false,chatSnd:true,college:true};
const S={...defaults};
try{const saved=JSON.parse(localStorage.getItem(LS)||"{}");for(const k of ["master","music","sfx","amb"])if(Number.isFinite(saved?.[k]))S[k]=Math.max(0,Math.min(1,saved[k]));for(const k of ["mute","chatSnd","college"])if(typeof saved?.[k]==="boolean")S[k]=saved[k];}catch(_){}
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){}};
let ctx=null,out,bus={},noiseBuf,muffle,lastT=0;
let preparedOutput=null,outputStarted=false,interacted=false;
const R=Math.random,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mtof=m=>440*Math.pow(2,(m-69)/12);

// Opening the default device in the constructor can synchronously wait for the
// audio service. Where supported, select that same device asynchronously while
// the context is suspended. Only a gesture starts the graph or primes the decks.
async function prepareOutput(){
  const AC=window.AudioContext;
  if(outputStarted||ctx||document.hidden||S.mute||!AC?.prototype.setSinkId)return;
  outputStarted=true;
  let pending;
  try{
    pending=new AC({sinkId:{type:"none"}});
    await pending.suspend();
    await pending.setSinkId("");
    if(!ctx&&!S.mute){preparedOutput=pending;return;}
  }catch(_){}
  if(pending)pending.close().catch(()=>{});
}
function init(){
  if(ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{ctx=preparedOutput||new AC();preparedOutput=null;}catch(e){return;}
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.connect(ctx.destination);
  out=ctx.createGain();out.connect(comp);
  muffle=ctx.createBiquadFilter();muffle.type="lowpass";muffle.frequency.value=18000;muffle.connect(out);// 건물 안에 들어가면 바깥 소리가 먹먹해진다
  for(const k of ["music","sfx","amb"]){bus[k]=ctx.createGain();bus[k].connect(k==="amb"?muffle:out);}// 음악은 배경 음악이라 건물 안에서도 먹먹하게 만들지 않는다(살짝만 어둡게)
  // 2초 분량 흰 소음과 분홍 소음
  const n=ctx.sampleRate*2;noiseBuf=ctx.createBuffer(1,n,ctx.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<n;i++)d[i]=R()*2-1;
  applyVol();startAmbient();requestAnimationFrame(tick);
}
function applyVol(){if(!ctx)return;const t=ctx.currentTime;out.gain.setTargetAtTime(S.mute?0:S.master,t,0.05);for(const k in bus)bus[k].gain.setTargetAtTime(k==="music"?S[k]*duckF:S[k],t,k==="music"?0.35:0.05);}
/* 배경 음악 줄이기(덕킹): 버스킹, 합주처럼 자기 음악을 트는 모듈이 duck(id,true)로 줄이고 끝나면 duck(id,false). 저장된 볼륨은 건드리지 않는다.
   o.level(기본 0.2), o.ms를 주면 그 시간 뒤 저절로 풀린다(다른 사람 연주 듣기처럼 끝 신호를 못 받을 수 있는 것) */
const DUCK=new Map();let duckF=1;
function duck(id,on,o){o=o||{};if(on)DUCK.set(id,{lv:o.level==null?0.2:o.level,until:o.ms?performance.now()+o.ms:Infinity});else DUCK.delete(id);duckCalc();}
function duckCalc(){const now=performance.now();let f=1;for(const [k,d] of DUCK){if(d.until<now){DUCK.delete(k);continue;}f=Math.min(f,d.lv);}if(f!==duckF){duckF=f;applyVol();}}
function unlock(){if(document.hidden)return;interacted=true;if(S.mute)return;init();if(ctx&&ctx.state!=="running")ctx.resume().catch(()=>{});}
addEventListener("pointerdown",unlock,{capture:true});addEventListener("keydown",unlock,{capture:true});
document.addEventListener("visibilitychange",()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else if(interacted&&!S.mute)ctx.resume().catch(()=>{});});

/* ───── 기본 소리 재료 ───── */
function env(g,t,a,peak,dec,sus=0.0001){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(peak,0.0002),t+a);g.gain.exponentialRampToValueAtTime(sus,t+a+dec);}
function tone(f,dur,o={}){if(!ctx)return;const t=o.t||ctx.currentTime;const osc=ctx.createOscillator();osc.type=o.type||"sine";osc.frequency.setValueAtTime(f,t);
  if(o.slide)osc.frequency.exponentialRampToValueAtTime(o.slide,t+dur);if(o.detune)osc.detune.value=o.detune;
  const g=ctx.createGain();env(g,t,o.a||0.005,o.v||0.2,dur);let last=g;osc.connect(g);
  if(o.lp){const f2=ctx.createBiquadFilter();f2.type="lowpass";f2.frequency.value=o.lp;g.connect(f2);last=f2;}
  if(o.pan!==undefined&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=o.pan;last.connect(p);last=p;}
  last.connect(o.bus||bus.sfx);osc.start(t);osc.stop(t+(o.a||0.005)+dur+0.05);return osc;}
function noise(dur,o={}){if(!ctx)return;const t=o.t||ctx.currentTime;const s=ctx.createBufferSource();s.buffer=noiseBuf;s.playbackRate.value=o.rate||1;
  const f=ctx.createBiquadFilter();f.type=o.ft||"bandpass";f.frequency.setValueAtTime(o.f||1000,t);if(o.fs)f.frequency.exponentialRampToValueAtTime(o.fs,t+dur);f.Q.value=o.q||1;
  const g=ctx.createGain();env(g,t,o.a||0.003,o.v||0.2,dur);s.connect(f);f.connect(g);let last=g;
  if(o.pan!==undefined&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=o.pan;g.connect(p);last=p;}
  last.connect(o.bus||bus.sfx);s.start(t,R()*1.5);s.stop(t+(o.a||0.003)+dur+0.05);}

/* ───── 효과음 모음 ───── */
const SFX={
  click(){tone(1350,0.045,{type:"triangle",v:0.07});},
  open(){const t=ctx.currentTime;tone(660,0.12,{type:"triangle",v:0.09,t});tone(990,0.16,{type:"triangle",v:0.07,t:t+0.06});},
  close(){const t=ctx.currentTime;tone(880,0.09,{type:"triangle",v:0.06,t});tone(587,0.12,{type:"triangle",v:0.05,t:t+0.05});},
  toast(){const t=ctx.currentTime;tone(1318,0.18,{v:0.06,t});tone(1975,0.25,{v:0.04,t:t+0.07});},
  good(){const t=ctx.currentTime;[72,76,79,84].forEach((m,i)=>tone(mtof(m),0.35,{type:"triangle",v:0.08,t:t+i*0.07}));tone(mtof(91),0.6,{v:0.03,t:t+0.28});},
  badge(){const t=ctx.currentTime;[67,72,76,79,84,88].forEach((m,i)=>tone(mtof(m),0.5,{type:"square",v:0.035,lp:2600,t:t+i*0.06}));[84,88,91].forEach(m=>tone(mtof(m),1.1,{type:"triangle",v:0.04,t:t+0.38}));},
  bad(){const t=ctx.currentTime;tone(330,0.25,{type:"sawtooth",v:0.05,lp:900,t});tone(247,0.45,{type:"sawtooth",v:0.05,lp:700,t:t+0.16});},
  bell(){// 수업 종: 네 음 차임
    const t=ctx.currentTime;[76,72,74,67].forEach((m,i)=>{tone(mtof(m),1.4,{v:0.07,t:t+i*0.42});tone(mtof(m+12),0.7,{v:0.02,t:t+i*0.42});});},
  eat(){const t=ctx.currentTime;for(let i=0;i<3;i++)noise(0.07,{f:2400,q:2,v:0.12,t:t+i*0.13});tone(523,0.2,{type:"triangle",v:0.05,t:t+0.42});tone(784,0.3,{type:"triangle",v:0.05,t:t+0.5});},
  coin(){const t=ctx.currentTime;tone(1568,0.08,{type:"square",v:0.03,lp:3000,t});tone(2093,0.25,{type:"square",v:0.03,lp:3000,t:t+0.07});},
  rumor(){const t=ctx.currentTime;for(let i=0;i<4;i++)noise(0.06,{f:3500+i*300,q:6,v:0.04,t:t+i*0.05});},
  sleep(){const t=ctx.currentTime;[72,67,64,60].forEach((m,i)=>tone(mtof(m),0.8,{type:"sine",v:0.06,t:t+i*0.25}));},
  meow(){const t=ctx.currentTime;const o=tone(700,0.45,{type:"sawtooth",v:0.05,lp:1800,a:0.04,t});if(o){o.frequency.setValueAtTime(600,t);o.frequency.linearRampToValueAtTime(950,t+0.15);o.frequency.linearRampToValueAtTime(520,t+0.45);}},
  door(){noise(0.35,{ft:"lowpass",f:500,v:0.18});tone(90,0.2,{v:0.12});},
  busDoor(pan=0,v=1){const t=ctx.currentTime;noise(0.55,{ft:"highpass",f:2800,v:0.12*v,a:0.02,pan,bus:bus.amb,t});tone(mtof(81),0.6,{v:0.06*v,pan,t:t+0.5,bus:bus.amb});tone(mtof(77),0.9,{v:0.06*v,pan,t:t+0.85,bus:bus.amb});},
  stamp(){// 도장 쾅: 낮은 쿵 + 종이 소리 + 짧은 축하음
    const t=ctx.currentTime;tone(120,0.18,{v:0.3,slide:55,t});noise(0.12,{ft:"lowpass",f:700,v:0.35,t});noise(0.2,{f:2800,q:0.8,v:0.06,t:t+0.03});[79,84].forEach((m,i)=>tone(mtof(m),0.4,{type:"triangle",v:0.05,t:t+0.18+i*0.08}));},
  shutter(){// 카메라 셔터: 두 번 딸깍 + 짧은 바람
    const t=ctx.currentTime;noise(0.025,{ft:"highpass",f:3000,v:0.3,t});noise(0.06,{f:1200,q:2,v:0.12,t:t+0.01});noise(0.03,{ft:"highpass",f:2500,v:0.25,t:t+0.09});},
  smashMode(){const t=ctx.currentTime;tone(110,0.5,{type:"sawtooth",v:0.12,lp:600,slide:55,t});noise(0.6,{ft:"lowpass",f:900,fs:120,v:0.25,t});},
  /* ── 함께하기 ── */
  chat(){// 말풍선 톡: 짧고 부드러운 두 음 (자주 와도 거슬리지 않게 작게)
    const t=ctx.currentTime;tone(mtof(84),0.07,{v:0.035,t});tone(mtof(91),0.12,{v:0.03,t:t+0.06});},
  hit(){// 공동 보스 타격: 둔탁한 쿵 + 짧은 금속 딱 (음높이를 조금씩 바꿔 연타가 단조롭지 않게)
    const t=ctx.currentTime,j=0.9+R()*0.25;tone(170*j,0.16,{v:0.22,slide:55,t});noise(0.1,{ft:"lowpass",f:1100*j,v:0.3,t});noise(0.05,{f:3800*j,q:4,v:0.07,t:t+0.01});tone(1900*j,0.08,{type:"square",v:0.015,lp:3500,t:t+0.01});},
  bossAppear(){// 뿔나팔: 낮은 증4도 두 음 + 징
    const t=ctx.currentTime;[[38,0],[44,0.42],[38,0.84]].forEach(([m,d])=>{tone(mtof(m),0.7,{type:"sawtooth",v:0.09,lp:700,a:0.06,t:t+d});tone(mtof(m+12),0.6,{type:"sawtooth",v:0.04,lp:900,a:0.08,t:t+d});});
    noise(2.4,{ft:"lowpass",f:420,fs:120,v:0.22,a:0.02,t:t+0.02});tone(mtof(50),2.2,{v:0.05,t:t+0.02});tone(mtof(57)*1.01,2,{v:0.03,t:t+0.04});},
  fanfare(){// 공동 보스 격파 팡파레: 금관 상승 + 큰 화음 + 작은북 롤
    const t=ctx.currentTime;const br=(m,d,dur,v)=>{tone(mtof(m),dur,{type:"sawtooth",v,lp:2400,a:0.02,t:t+d});tone(mtof(m),dur,{type:"square",v:v*0.5,lp:1800,a:0.02,detune:8,t:t+d});};
    [[67,0,0.16],[67,0.17,0.16],[67,0.34,0.16],[72,0.52,0.5]].forEach(([m,d,l])=>br(m,d,l,0.05));[76,79].forEach((m,i)=>br(m,1.02+i*0.17,0.18,0.045));
    [72,76,79,84].forEach(m=>br(m,1.4,1.5,0.035));tone(mtof(48),1.6,{type:"triangle",v:0.14,t:t+1.4});
    for(let i=0;i<14;i++)noise(0.05,{f:2200,q:0.8,v:0.04+i*0.005,t:t+0.7+i*0.05});noise(0.5,{ft:"highpass",f:5000,v:0.08,t:t+1.4});},
  bossGone(){const t=ctx.currentTime;[69,65,62].forEach((m,i)=>tone(mtof(m),0.5,{type:"triangle",v:0.06,t:t+i*0.2}));noise(0.8,{ft:"lowpass",f:400,fs:100,v:0.08,t:t+0.4});},
  meetup(){// 번개 모임: 반짝이는 띠리링 + 번개 지직
    const t=ctx.currentTime;noise(0.18,{ft:"highpass",f:3500,v:0.12,t});noise(0.08,{ft:"highpass",f:6000,v:0.08,t:t+0.12});
    [76,81,85,88,93].forEach((m,i)=>tone(mtof(m),0.32,{type:"triangle",v:0.06,t:t+0.12+i*0.07}));tone(mtof(100),0.6,{v:0.02,t:t+0.5});},
  meetupWin(){const t=ctx.currentTime;SFX.good();for(let i=0;i<6;i++)noise(0.04,{f:1600+R()*800,q:1.2,v:0.12,t:t+0.35+i*0.11+R()*0.03});},
  highfive(){const t=ctx.currentTime;noise(0.06,{f:2600,q:0.9,v:0.35,t});noise(0.12,{f:1200,q:0.7,v:0.15,t:t+0.01});tone(mtof(88),0.25,{type:"triangle",v:0.05,t:t+0.08});},
};
const cnt={};let lastBig=0,lastChat=0;
const NETSND={chat:1,bossAppear:1,fanfare:1,bossGone:1,meetup:1,meetupWin:1,highfive:1};
function play(name,...a){if(!ctx||document.hidden||S.mute||!Object.hasOwn(SFX,name))return;
  if(NETSND[name]&&S.chatSnd===false)return;
  const now=performance.now();if(name==="chat"){if(now-lastChat<600||now-lastBig<1500)return;lastChat=now;}else if(NETSND[name])lastBig=now;
  cnt[name]=(cnt[name]||0)+1;try{SFX[name](...a);}catch(e){}}
// 부수기 타격음: 0 뿅망치, 1 폭죽, 2 식판, 3 지진
function smash(w){if(!ctx||document.hidden||S.mute)return;const t=ctx.currentTime;
  if(w===0){tone(900,0.08,{type:"square",v:0.08,lp:3000,slide:300,t});noise(0.12,{f:1800,q:1.5,v:0.2,t});}
  else if(w===1){noise(0.05,{ft:"highpass",f:4000,v:0.25,t});noise(0.45,{f:1400,fs:400,q:0.8,v:0.35,t:t+0.02});for(let i=0;i<6;i++)noise(0.04,{ft:"highpass",f:5000,v:0.08,t:t+0.12+R()*0.5});}
  else if(w===2){tone(1600,0.12,{type:"triangle",v:0.08,slide:2600,t});noise(0.35,{ft:"lowpass",f:1600,fs:300,v:0.4,t:t+0.03});tone(2400,0.4,{type:"triangle",v:0.05,t:t+0.05});}
  else{tone(45,1.6,{v:0.45,a:0.05,t});noise(1.5,{ft:"lowpass",f:260,fs:60,v:0.6,a:0.06,t});for(let i=0;i<10;i++)noise(0.15,{f:600+R()*900,q:2,v:0.12,t:t+0.2+R()*1.2});}
  // 공통: 잔해가 떨어지는 소리
  for(let i=0;i<3+w;i++)noise(0.08,{f:900+R()*2500,q:3,v:0.06,t:t+0.15+R()*0.6});}

/* ───── 환경음 ───── */
let amb={};
function loopNoise(ft,f,q){const s=ctx.createBufferSource();s.buffer=noiseBuf;s.loop=true;const fl=ctx.createBiquadFilter();fl.type=ft;fl.frequency.value=f;fl.Q.value=q||0.7;const g=ctx.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(bus.amb);s.start();return {s,fl,g};}
function startAmbient(){
  amb.wind=loopNoise("lowpass",380,0.6);
  amb.crowd=loopNoise("bandpass",650,0.9);
  // 셔틀 엔진: 낮은 톱니파 두 개를 저역 통과
  const e=ctx.createGain();e.gain.value=0;const lp=ctx.createBiquadFilter();lp.type="lowpass";lp.frequency.value=260;
  const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
  const o1=ctx.createOscillator(),o2=ctx.createOscillator();o1.type="sawtooth";o2.type="sawtooth";o1.frequency.value=48;o2.frequency.value=72.5;
  o1.connect(lp);o2.connect(lp);lp.connect(e);if(pan){e.connect(pan);pan.connect(bus.amb);}else e.connect(bus.amb);o1.start();o2.start();
  amb.engine={g:e,o1,o2,lp,pan};
}
let birdT=0,crT=0,voiceT=0,stepAcc=0,lastPos=null,stepFoot=0,prevWait=new Map(),prev={};
function chirp(pan,v){const t=ctx.currentTime;const n=2+Math.floor(R()*5),base=2600+R()*2200;
  for(let i=0;i<n;i++){const t0=t+i*(0.08+R()*0.06);const o=ctx.createOscillator();o.type="sine";const f0=base*(0.85+R()*0.3);o.frequency.setValueAtTime(f0,t0);o.frequency.exponentialRampToValueAtTime(f0*(R()<0.5?1.35:0.7),t0+0.06);
    const g=ctx.createGain();env(g,t0,0.004,v,0.07);o.connect(g);let l=g;if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);l=p;}l.connect(bus.amb);o.start(t0);o.stop(t0+0.1);}}
function cricket(pan,v){const t=ctx.currentTime;const f=4200+R()*600;for(let i=0;i<3+Math.floor(R()*3);i++){tone(f,0.035,{v,t:t+i*0.06,pan,bus:bus.amb});}}
function step(run,surf,v){cnt.step=(cnt.step||0)+1;const t=ctx.currentTime;stepFoot^=1;const f=surf==="grass"?520:surf==="stairs"?1100:1500;
  noise(run?0.06:0.05,{f:f*(0.85+R()*0.3)*(stepFoot?1:0.92),q:surf==="grass"?0.7:1.6,v:(run?0.16:0.11)*v,t});
  if(surf!=="grass")tone(110+R()*30,0.04,{v:0.05*v,t});}

// 화면 오른쪽 방향(-1~1)
function panOf(g,x,z){const c=g.camera;if(!c)return 0;const e=c.matrixWorld.elements;const rx=e[0],rz=e[2];const dx=x-c.position.x,dz=z-c.position.z;const L=Math.hypot(dx,dz)||1;return clamp((dx*rx+dz*rz)/L,-1,1)*0.8;}

/* ───── 음악 ─────
   부수기(smash)와 공동 보스(boss)는 예전 생성기(run)를 그대로 쓰고, 나머지 분위기는 아래 v2 엔진이 맡는다.
   v2: 악기 소리를 처음 필요할 때 브라우저에서 직접 만들어(피아노 배음 합성, 일렉피아노 FM, 기타 Karplus-Strong, 드럼) 버퍼로 재생한다.
   곡 = 조성, 빠르기, 진행 두 개(A, B), 섹션(도입 4, A 8, B 8, A 8, 쉼 4, A 8마디). 섹션마다 악기 층과 선율 동기가 바뀌고, 곡이 끝나면 새 곡을 짓는다.
   음악 버스: 재생기 → 건조 + 리버브(생성 임펄스) + 딜레이 → 테이프 흔들림 → 따뜻한 음색 → 컴프레서 → 리미터 → music 볼륨 */
const MOB=(()=>{try{return matchMedia("(pointer:coarse)").matches||/Android|iPhone|iPad/i.test(navigator.userAgent);}catch(_){return false;}})();
const MAXV=MOB?22:40,LA=MOB?0.3:0.2;// 동시 보이스 상한, 미리 예약하는 시간(초)
let voices=[];
function vok(t,pr){if(voices.length>MAXV*3)voices=voices.filter(e=>e>t);let n=0;for(let i=0;i<voices.length;i++)if(voices[i]>t)n++;return n<(pr===0?MAXV+6:pr===2?MAXV*0.7:MAXV);}
const vadd=e=>voices.push(e);
function rng32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/* 악기 소리 만들기 (처음 쓸 때 한 번, 음 몇 개만 만들고 나머지는 재생 속도로 옮긴다) */
const SR=MOB?22050:32000,SMP={};
const newBuf=sec=>ctx.createBuffer(1,Math.max(1,Math.floor(sec*SR)),SR);
function finish(d,pk,att){let m=0;for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>m)m=a;}const k=m>0?pk/m:1;const A=Math.floor(SR*(att||0.002)),F=Math.min(d.length>>1,Math.floor(SR*0.04));
  for(let i=0;i<d.length;i++){let v=d[i]*k;if(i<A)v*=i/A;if(i>d.length-F)v*=(d.length-i)/F;d[i]=v;}}
function addSine(d,f,amp,tau,ph){if(f>=SR*0.45)return;const w=2*Math.PI*f/SR,c=Math.cos(w),s=Math.sin(w),k=Math.exp(-1/(tau*SR));let x=Math.cos(ph||0)*amp,y=Math.sin(ph||0)*amp;
  for(let i=0;i<d.length;i++){d[i]+=y;const nx=(x*c-y*s)*k;y=(x*s+y*c)*k;x=nx;}}
function synPiano(m){// 부드러운 업라이트: 살짝 어긋난 두 줄, 약한 비조화 배음, 위 배음이 먼저 사라짐, 해머 소리
  const f=mtof(m),dur=clamp(3.6*Math.pow(261.6/f,0.45),1.3,5),b=newBuf(dur),d=b.getChannelData(0);const tau0=clamp(2.4*Math.pow(261.6/f,0.7),0.5,6),Bi=0.0002*Math.pow(f/130,0.8);
  for(let k=1;k<=12;k++){const fk=f*k*Math.sqrt(1+Bi*k*k);if(fk>SR*0.42)break;const a=(k===1?1:0.62*Math.pow(k,-1.75))*(1+0.25*Math.sin(k*1.7)),tau=tau0/(1+0.5*(k-1));
    addSine(d,fk*1.0004,a*0.5,tau,R()*6);addSine(d,fk*0.9996,a*0.5,tau*0.9,R()*6);}
  let lp=0;for(let i=0;i<d.length;i++){const t=i/SR;d[i]*=0.42+0.58*Math.exp(-t/0.7);if(t<0.02){lp+=0.25*((R()*2-1)-lp);d[i]+=lp*0.12*Math.exp(-t/0.004);}}
  finish(d,0.8,0.002);return b;}
function synEP(m){// 일렉피아노: FM(1:1) 종소리 같은 어택이 빨리 부드러워진다 + 짧은 고음 띵
  const f=mtof(m),dur=clamp(3.2*Math.pow(261.6/f,0.4),1.3,4.2),b=newBuf(dur),d=b.getChannelData(0);const w=2*Math.PI*f/SR,tau=clamp(2.2*Math.pow(261.6/f,0.5),0.6,4),tine=f*7.1<SR*0.42;
  for(let i=0;i<d.length;i++){const t=i/SR,I=1.5*Math.exp(-t/0.16)+0.22;d[i]=Math.sin(w*i+I*Math.sin(w*i))*Math.exp(-t/tau)+(tine?0.04*Math.sin(w*7.1*i)*Math.exp(-t/0.025):0);}
  finish(d,0.8,0.0015);return b;}
function synGtr(m,o){// 어쿠스틱 기타 줄: Karplus-Strong. 정수 지연 길이 때문에 생기는 음 어긋남은 재생 속도로 맞춘다. o: 우쿨렐레, 쳄발로 변형(짧은 울림, 밝은 뜯기)
  o=o||{};const f=mtof(m),N=Math.max(4,Math.round(SR/f-0.5)),f0=SR/(N+0.5),dur=clamp(2.8*Math.pow(196/f,0.3)*(o.dm||1),0.8,3.4),b=newBuf(dur),d=b.getChannelData(0);
  const T60=clamp(2.6*Math.pow(196/f,0.5)*(o.tm||1),0.4,4.5),rho=Math.pow(10,-3/(T60*f0));const ex=new Float32Array(N);let lp=0;const ec=o.ex||0.6;for(let i=0;i<N;i++){lp+=ec*((R()*2-1)-lp);ex[i]=lp;}
  const pp=Math.max(1,Math.round(N*(o.pp||0.17)));for(let i=N-1;i>=pp;i--)ex[i]-=0.85*ex[i-pp];const w0=o.lw||0.5,w1=1-w0;
  for(let i=0;i<d.length;i++){const a=i>=N?d[i-N]:0,c=i>N?d[i-N-1]:0;d[i]=(i<N?ex[i]:0)+rho*(w0*a+w1*c);}
  let x1=0,y1=0;for(let i=0;i<d.length;i++){const y=d[i]-x1+0.995*y1;x1=d[i];y1=y;d[i]=y;}// 직류 성분 빼기
  finish(d,0.8,0.001);return {b,f0};}
function synBell(m){const f=mtof(m),b=newBuf(2.4),d=b.getChannelData(0);[[1,1,1.5],[2,0.1,0.9],[2.76,0.38,0.45],[5.4,0.2,0.18],[8.93,0.09,0.07]].forEach(([r,a,t])=>addSine(d,f*r,a,t,R()*6));finish(d,0.7,0.001);return b;}
function synMar(m){// 마림바: 나무 막대, 기음과 4배 배음이 빨리 사라진다
  const f=mtof(m),b=newBuf(clamp(1.6*Math.pow(261.6/f,0.4),0.6,2)),d=b.getChannelData(0),tau=clamp(0.55*Math.pow(261.6/f,0.6),0.15,1.1);
  addSine(d,f,1,tau,0);addSine(d,f*3.93,0.22,tau*0.18,0);addSine(d,f*9.2,0.05,0.012,0);finish(d,0.75,0.0015);return b;}
function synVib(m){// 비브라폰: 길게 울리는 금속 막대 + 느린 떨림(모터)
  const f=mtof(m),b=newBuf(3),d=b.getChannelData(0);addSine(d,f,1,1.5,0);addSine(d,f*4,0.14,0.25,0);addSine(d,f*10,0.03,0.03,0);
  for(let i=0;i<d.length;i++)d[i]*=1-0.16*(1-Math.cos(2*Math.PI*5.2*i/SR));finish(d,0.7,0.002);return b;}
const SMPDEF={piano:{syn:synPiano,step:3},ep:{syn:synEP,step:3},gtr:{syn:synGtr,step:2},bell:{syn:synBell,step:4},mar:{syn:synMar,step:4},vib:{syn:synVib,step:4},
  uke:{syn:m=>synGtr(m,{tm:0.45,dm:0.5,ex:0.5,pp:0.25}),step:3},hpsi:{syn:m=>synGtr(m,{tm:0.55,dm:0.7,ex:1,pp:0.08,lw:0.72}),step:3}};
function getS(inst,m){const D=SMPDEF[inst],base=Math.round(m/D.step)*D.step,key=inst+base;let s=SMP[key];if(!s){const r=D.syn(base);s=SMP[key]=r.b?r:{b:r,f0:mtof(base)};}return {b:s.b,rate:mtof(m)/s.f0};}
function synDrum(k){const L={kick:0.5,snare:0.35,hat:0.09,oh:0.5,clap:0.32,rim:0.09,sh:0.15,rd:1.3,br:0.32}[k]||0.3,b=newBuf(L),d=b.getChannelData(0);let ph=0,lp=0,hp=0,x1=0,lp2=0;
  const rd=[1,1.483,1.932,2.546,3.104,3.73].map(r=>[r*430,R()*6]);
  for(let i=0;i<d.length;i++){const t=i/SR,n=R()*2-1;hp=0.86*(hp+n-x1);x1=n;lp+=0.35*(n-lp);lp2+=0.08*(n-lp2);let v=0;
    if(k==="kick"){ph+=2*Math.PI*(46+105*Math.exp(-t/0.032))/SR;v=Math.tanh(1.6*Math.sin(ph)*Math.exp(-t/0.17))+n*0.25*Math.exp(-t/0.0015);}
    else if(k==="snare")v=0.5*Math.sin(2*Math.PI*188*t)*Math.exp(-t/0.045)+(hp*0.6+lp*0.5)*Math.exp(-t/0.1);
    else if(k==="hat")v=hp*Math.exp(-t/0.02);
    else if(k==="oh")v=hp*Math.exp(-t/0.17);
    else if(k==="clap"){let e=0;for(const o of [0,0.011,0.023])if(t>=o)e+=Math.exp(-(t-o)/0.006);v=(hp*0.6+lp*0.4)*(e*0.7+0.5*Math.exp(-t/0.07));}
    else if(k==="rim")v=(0.6*Math.sin(2*Math.PI*1650*t)+0.4*Math.sin(2*Math.PI*820*t))*Math.exp(-t/0.011)+hp*0.3*Math.exp(-t/0.004);
    else if(k==="sh")v=hp*Math.min(1,t/0.018)*Math.exp(-Math.max(0,t-0.018)/0.045);
    else if(k==="rd"){let s=0;for(const [f,p] of rd)s+=Math.sin(2*Math.PI*f*t+p);v=s*0.1*Math.exp(-t/0.55)+hp*0.35*Math.exp(-t/0.3)+hp*0.5*Math.exp(-t/0.01);}
    else if(k==="br")v=(lp*0.7+hp*0.3)*Math.min(1,t/0.03)*Math.exp(-Math.max(0,t-0.03)/0.09);
    d[i]=v;}
  finish(d,0.85,0.0005);return b;}
function drumBuf(k){return SMP["d_"+k]||(SMP["d_"+k]=synDrum(k));}

/* 소리 내기 */
function smp(inst,m,t,v,dur,out,o){o=o||{};if(!vok(t,o.pr==null?1:o.pr))return null;const S=getS(inst,m),s=ctx.createBufferSource();s.buffer=S.b;s.playbackRate.value=S.rate;const g=ctx.createGain();
  if(o.a){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+o.a);}else g.gain.setValueAtTime(v,t);const rel=o.rel||0.15;g.gain.setTargetAtTime(0,t+dur,rel/3);
  const stop=Math.min(t+S.b.duration/S.rate,t+dur+rel*2);s.connect(g);
  if(o.pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=o.pan;g.connect(p);p.connect(out);}else g.connect(out);
  s.start(t);s.stop(stop+0.02);vadd(stop);return {s,g};}
function drum(k,t,v,out,pan){if(v<=0||!vok(t,k==="hat"||k==="sh"?2:1))return;const b=drumBuf(k),s=ctx.createBufferSource();s.buffer=b;const g=ctx.createGain();g.gain.value=v;s.connect(g);
  if(pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(out);}else g.connect(out);s.start(t);vadd(t+b.duration);}
function bassN(m,t,dur,v,out,kind){if(!vok(t,0))return;const o=ctx.createOscillator();o.type=kind==="pulse"?"square":kind==="saw"?"sawtooth":kind==="sub"?"sine":"triangle";o.frequency.value=mtof(m);
  const f=ctx.createBiquadFilter();f.type="lowpass";const fc=kind==="pulse"?800:kind==="saw"?1100:kind==="sub"?300:480;f.frequency.setValueAtTime(fc*1.8,t);f.frequency.exponentialRampToValueAtTime(fc*0.7,t+Math.max(0.05,Math.min(dur,0.3)));f.Q.value=kind==="saw"?3:0.7;
  const g=ctx.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+0.008);g.gain.setTargetAtTime(v*0.62,t+0.01,Math.max(0.05,dur*0.5));g.gain.setTargetAtTime(0.0001,t+dur,0.04);
  o.connect(f);f.connect(g);g.connect(out);o.start(t);o.stop(t+dur+0.25);vadd(t+dur+0.2);}
function padChord(notes,t,dur,v,out){const ns=MOB?notes.slice(-3):notes;if(!vok(t,1))return;const f=ctx.createBiquadFilter();f.type="lowpass";f.Q.value=0.5;
  f.frequency.setValueAtTime(700,t);f.frequency.linearRampToValueAtTime(1500,t+dur*0.5);f.frequency.linearRampToValueAtTime(800,t+dur+0.6);
  const g=ctx.createGain(),at=Math.min(1.2,dur*0.35),dt=MOB?[0]:[-7,7],per=v/(ns.length*dt.length);g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(per,t+at);g.gain.setValueAtTime(per,t+Math.max(at,dur-0.05));g.gain.linearRampToValueAtTime(0.0001,t+dur+0.6);
  f.connect(g);g.connect(out);for(const m of ns)for(const de of dt){const o=ctx.createOscillator();o.type="sawtooth";o.frequency.value=mtof(m);o.detune.value=de+(R()-0.5)*5;o.connect(f);o.start(t);o.stop(t+dur+0.7);}
  for(let i=0;i<ns.length;i++)vadd(t+dur+0.6);}
function synN(m,t,dur,v,out,o){if(!vok(t,2))return;const os=ctx.createOscillator();os.type=o.wave||"square";os.frequency.value=mtof(m);const f=ctx.createBiquadFilter();f.type="lowpass";f.Q.value=o.q||2;const fc=o.fc||2400;
  const g=ctx.createGain(),a=o.a||0.004;g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+a);
  if(o.flute){os.detune.setValueAtTime(-14,t);os.detune.linearRampToValueAtTime(0,t+0.09);f.frequency.value=fc;g.gain.setValueAtTime(v,t+Math.max(a,dur-0.02));g.gain.setTargetAtTime(0.0001,t+dur,0.06);}
  else{f.frequency.setValueAtTime(fc,t);f.frequency.exponentialRampToValueAtTime(Math.max(200,fc*0.22),t+Math.max(0.08,dur*1.2));g.gain.setTargetAtTime(v*0.5,t+a,Math.max(0.03,dur*0.4));g.gain.setTargetAtTime(0.0001,t+dur,0.05);}
  os.connect(f);f.connect(g);g.connect(out);os.start(t);os.stop(t+dur+0.4);vadd(t+dur+0.3);}
function strN(m,t,dur,v,out,o){// 현악: 살짝 어긋난 톱니파 둘(폰은 하나), 천천히 부풀고 천천히 사라진다
  o=o||{};if(!vok(t,o.pr==null?1:o.pr))return null;const f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=Math.min(2600,mtof(m)*4+500);f.Q.value=0.6;
  const g=ctx.createGain(),a=o.a||0.18,rel=Math.max(0.25,o.rel||0.4);g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(a,dur*0.6));g.gain.setTargetAtTime(0.0001,t+dur,rel/3);
  f.connect(g);if(o.pan&&ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=o.pan;g.connect(p);p.connect(out);}else g.connect(out);
  for(const de of MOB?[0]:[-6,6]){const os=ctx.createOscillator();os.type="sawtooth";os.frequency.value=mtof(m);os.detune.value=de;os.connect(f);os.start(t);os.stop(t+dur+rel*2+0.05);}
  vadd(t+dur+rel*2);return {s:null,g};}
const ins=(inst,m,t,v,dur,out,o)=>inst==="str"?strN(m,t,dur,v*0.35,out,o):smp(inst,m,t,v,dur,out,o);

/* 화성: 화음 종류, 성부 진행이 매끄러운 자리바꿈 고르기 */
const QL={maj:[0,4,7],min:[0,3,7],maj7:[0,4,7,11],m7:[0,3,7,10],d7:[0,4,7,10],maj9:[0,4,7,11,14],m9:[0,3,7,10,14],add9:[0,4,7,14],sus2:[0,2,7],sus4:[0,5,7,10],six:[0,4,7,9],m6:[0,3,7,9],m7b5:[0,3,6,10],d9:[0,4,7,10,14],d13:[0,4,10,14,21],maj69:[0,4,9,14]};
const SCL={maj:[0,2,4,5,7,9,11],majp:[0,2,4,7,9],dor:[0,2,3,5,7,9,10],min:[0,2,3,5,7,8,10],lyd:[0,2,4,6,7,9,11],hmin:[0,2,3,5,7,8,11]};
function voice(root,q,prev,lo,hi,rootless){let iv=QL[q]||QL.maj;if(rootless&&iv.length>=4)iv=iv.slice(1);if(iv.length>4)iv=[iv[0],iv[1],iv[3],iv[4]];// 9화음은 5음 빼고 넷
  const pcs=iv.map(x=>(root+x)%12),tg=prev?prev.reduce((a,b)=>a+b,0)/prev.length:(lo+hi)/2;let best=null,bs=1e9;
  for(let inv=0;inv<pcs.length;inv++){const ord=pcs.slice(inv).concat(pcs.slice(0,inv));for(let base=lo;base<lo+12;base++){if(base%12!==ord[0])continue;const cur=[base];for(let j=1;j<ord.length;j++){let x=cur[j-1]+1;while(x%12!==ord[j])x++;cur.push(x);}
    if(cur[cur.length-1]>hi)continue;const c=cur.reduce((a,b)=>a+b,0)/cur.length,sc=Math.abs(c-tg)+0.35*Math.abs(c-(lo+hi)/2)+(cur[cur.length-1]-cur[0])*0.05;if(sc<bs){bs=sc;best=cur;}}}
  return best||pcs.map(x=>lo+x);}
function gtrVoice(root,q){let r=40+((root-40)%12+12)%12;if(r>47)r-=12;const iv=QL[q]||QL.maj,t3=iv[1],ext=iv.length>3?iv[3]:12;const fifth=iv.includes(7)?7:iv[2];
  return [r,r+fifth,r+12,r+12+t3,r+12+fifth,r+12+ext].sort((a,b)=>a-b).filter((x,i,a)=>i===0||x!==a[i-1]);}
const chordPcs=(root,q)=>(QL[q]||QL.maj).map(x=>(root+x)%12);
function snapTo(m,pcs){for(const d of [0,-1,1,-2,2,-3,3])if(pcs.includes(((m+d)%12+12)%12))return m+d;return m;}

/* 드럼 패턴: 16칸, 숫자는 세기(1~9). k 킥, s 스네어, h 하이햇, oh 열린 햇, c 클랩, r 림, sh 셰이커, rd 라이드, br 브러시 */
const DR={
  boom:{v:[{k:"9.....7...6.....",s:"....9.......9...",h:"7.4.7.4.7.4.7.4."},{k:"9......6..9.....",s:"....9.......9...",h:"7.4.7.4.7.4.7.47"},{k:"9.....7.9.......",s:"....9.......9..3",h:"7.4.7.4.7.4.7...",oh:"..............6."}],
    f:{k:"9.....7...6.....",s:"....9.......9.67",h:"7.4.7.4.7.4....."},ghost:1},
  soft:{v:[{k:"9.......7.6.....",r:"....8.......8...",h:"6.3.6.3.6.3.6.3."},{k:"9.....6...7.....",r:"....8.......8..3",h:"6.3.6.3.6.3.6.36"}],f:{k:"9.......7.6.....",r:"....8.......8.67",h:"6.3.6.3.6.3....."}},
  acou:{v:[{k:"8.......7.......",r:"....8.......8...",sh:"5353535353535353"},{k:"8.....6.7.......",r:"....8.......8..4",sh:"5353535353535353"}],f:{k:"8.......7.......",r:"....8.......8.67",sh:"53535353535353.."}},
  park:{v:[{sh:"4.2.4.2.4.2.4.2.",k:"6...............",r:"............5..."},{sh:"4.2.4.2.4.2.4.2.",k:"6.......5.......",r:"....4..........."}],f:{sh:"4.2.4.2.4.2.4242",k:"6.......5.......",r:"............5.5."}},
  elec:{v:[{k:"9...9...9...9...",h:"..6...6...6...6.",c:"....8.......8..."},{k:"9...9...9..69...",h:"..6...6...6.6.6.",c:"....8.......8..."}],f:{k:"9...9...9...9.9.",h:"..6...6...6.....",c:"....8.......8.88"}},
  jazz:{v:[{rd:"8...7.5.8...7.5.",h:"....6.......6...",k:"3...........3..."},{rd:"8...7.5.8...7.5.",h:"....6.......6...",br:"..........4.....",k:"3.......3......."}],f:{rd:"8...7.5.8.......",h:"....6...........",br:"........5.5.6.7."}},
  four:{v:[{k:"9...9...9...9...",c:"....9.......9...",oh:"..7...7...7...7.",h:".3.3.3.3.3.3.3.3"}],f:{k:"9...9...9...9...",c:"....9.......9.99",oh:"..7...7...7.....",s:"............5679"}},
  brk:{v:[{k:"9.....9...9.....",s:"....9.......9...",h:"7575757575757575"},{k:"9.9.......9..9..",s:"....9.......9...",h:"7575757575757575"},{k:"9.....9.9.......",s:"....9..5....9.5.",h:"75757575757575..",oh:"..............7."}],
    f:{k:"9.9...9...9.....",s:"....9...9.9.9999",h:"75757575........"}},
  brush:{v:[{br:"6...4...6...4...",k:"3.......3......."},{br:"6...4.3.6...4...",k:"3.......3.......",rd:"..........3....."}],f:{br:"6...4...6.4.5.6.",k:"3.......3......."}},
  bossa:{v:[{r:"7..7..7...7..7..",sh:"4242424242424242",k:"6.....4.6.....4."},{r:"7..7...7..7.7...",sh:"4242424242424242",k:"6.....4.6.....4."}],f:{r:"7..7..7...7.7.7.",sh:"42424242424242..",k:"6.....4.6......."}},
  chip:{v:[{k:"7.......7.......",c:"....5.......5...",h:"..3...3...3...3."},{k:"7.......7..5....",c:"....5.......5...",h:"..3...3...3.3.3."}],f:{k:"7.......7...7...",c:"....5.......5.55",h:"..3...3........."}}};
const KIT={k:["kick",0.5],s:["snare",0.3],h:["hat",0.11],oh:["oh",0.08],c:["clap",0.24],r:["rim",0.16],sh:["sh",0.09],rd:["rd",0.1],br:["br",0.14]};

/* 분위기(곡 세트). 진행은 [근음 반음, 화음] 마디마다, 한 마디에 둘이면 [[..],[..]].
   bpm 범위, sw 스윙(16분 칸의 몇 배만큼 뒤로, sw8은 8분 뒷박에), keys 조성 후보, sc 선율 음계, cs 반주 방식(ci 악기), bs 베이스 방식(bi 소리),
   dr 드럼, li 선율 악기(ld 밀도), arp 신스 아르페지오, pad 패드 세기, rev 리버브, dly 딜레이, crk 레코드 잡음, warm 고음 깎기(dB) */
const MOODS2={
  commute:{ko:"아침 등굣길",en:"Morning walk to class",bpm:[96,104],sw:0.12,keys:[62,67,64,60],sc:"majp",cs:"strum",ci:"gtr",cv:0.24,bs:"pluck",bi:"tri",bv:0.07,dr:"acou",dv:0.45,li:"bell",lv:0.15,ld:0.5,lo:12,pad:0.3,rev:0.22,dly:0.16,crk:0.12,warm:-3,gain:1.05,
    progs:[[[0,"add9"],[7,"sus4"],[9,"m7"],[5,"add9"]],[[5,"maj7"],[7,"six"],[4,"m7"],[9,"m7"]],[[0,"maj"],[4,"m7"],[5,"add9"],[7,"sus4"]],[[9,"m7"],[5,"maj7"],[0,"add9"],[7,"six"]],[[0,"add9"],[2,"m7"],[5,"add9"],[[7,"sus4"],[7,"maj"]]]]},
  campus:{ko:"낮 캠퍼스",en:"Campus afternoon",bpm:[80,88],sw:0.3,keys:[65,63,60,62],sc:"maj",cs:"comp",ci:"ep",cv:0.3,bs:"lofi",bi:"tri",bv:0.22,dr:"boom",dv:1,li:"piano",lv:0.7,ld:0.38,lo:12,pad:0.22,rev:0.25,dly:0.12,crk:0.6,warm:-7,gain:0.22,
    progs:[[[2,"m9"],[7,"d13"],[0,"maj9"],[9,"m7"]],[[5,"maj9"],[4,"m7"],[2,"m9"],[0,"maj9"]],[[9,"m9"],[2,"m9"],[7,"d9"],[0,"maj7"]],[[5,"maj7"],[[4,"m7"],[9,"d7"]],[2,"m9"],[[7,"d9"],[7,"sus4"]]],[[0,"maj9"],[5,"maj9"],[4,"m7"],[9,"m9"]]]},
  study:{ko:"도서관 공부",en:"Library study",bpm:[64,72],sw:0.08,keys:[60,65,67,63],sc:"maj",cs:"arp",ci:"piano",cv:0.17,bs:"piano",bv:0.26,dr:null,li:"piano",lv:0.42,ld:0.28,lo:12,pad:0.16,rev:0.38,dly:0,crk:0.18,warm:-4,gain:0.61,
    progs:[[[0,"add9"],[4,"m7"],[5,"maj7"],[5,"m6"]],[[9,"m9"],[5,"maj7"],[0,"add9"],[7,"six"]],[[5,"maj9"],[0,"maj7"],[2,"m7"],[7,"sus4"]],[[0,"maj7"],[9,"m7"],[2,"m9"],[7,"sus4"]]]},
  park:{ko:"야외 쉼터",en:"Outdoor break",bpm:[74,82],sw:0.15,keys:[67,62,64],sc:"majp",cs:"pick",ci:"gtr",cv:0.4,bs:"root",bi:"tri",bv:0.05,dr:"park",dv:0.3,li:"flute",lv:0.08,ld:0.32,lo:12,pad:0.28,rev:0.3,dly:0.15,crk:0.08,warm:-3,gain:1.55,
    progs:[[[0,"add9"],[5,"add9"],[0,"add9"],[7,"sus4"]],[[9,"m7"],[7,"six"],[5,"maj7"],[0,"add9"]],[[0,"maj7"],[2,"m7"],[4,"m7"],[5,"maj7"]],[[5,"add9"],[7,"sus4"],[4,"m7"],[9,"m7"]]]},
  eng:{ko:"공대 언덕",en:"Engineering hill",bpm:[100,108],sw:0.05,keys:[57,62,64],sc:"dor",cs:"none",pad:0.42,arp:"syn",av:0.045,bs:"pulse",bi:"pulse",bv:0.07,dr:"elec",dv:0.4,li:"syn",lv:0.09,ld:0.3,lo:12,rev:0.22,dly:0.3,crk:0.05,warm:-2,gain:0.75,
    progs:[[[0,"m9"],[5,"d9"],[0,"m9"],[10,"maj7"]],[[0,"m7"],[8,"maj7"],[10,"six"],[7,"m7"]],[[0,"m9"],[3,"maj7"],[10,"add9"],[5,"m7"]],[[8,"maj9"],[10,"add9"],[0,"m9"],[0,"m9"]]]},
  arts:{ko:"예술관 재즈",en:"Arts quarter jazz",bpm:[100,116],sw:0.62,sw8:1,keys:[65,63,70,60],sc:"maj",cs:"jazz",ci:"ep",cv:0.28,bs:"walk",bi:"kb",bv:0.6,dr:"jazz",dv:1.1,li:"piano",lv:0.19,ld:0.45,lo:12,pad:0,rev:0.25,dly:0,crk:0.35,warm:-5,gain:0.32,
    progs:[[[2,"m9"],[7,"d13"],[0,"maj9"],[0,"maj69"]],[[0,"maj7"],[9,"d9"],[2,"m7"],[7,"d9"]],[[4,"m7"],[9,"d9"],[2,"m9"],[7,"d13"]],[[5,"maj7"],[10,"d9"],[0,"maj9"],[[2,"m7"],[7,"d9"]]],[[[0,"maj7"],[9,"d9"]],[[2,"m7"],[7,"d9"]],[[4,"m7"],[9,"d9"]],[[2,"m9"],[7,"d13"]]]]},
  dusk:{ko:"저녁 노을",en:"Sunset",bpm:[70,78],sw:0.28,keys:[63,65,61],sc:"maj",cs:"comp",ci:"ep",cv:0.24,bs:"lofi",bi:"tri",bv:0.18,dr:"soft",dv:0.8,li:"ep",lv:0.38,ld:0.3,lo:12,pad:0.5,rev:0.32,dly:0.15,crk:0.45,warm:-6,gain:0.31,
    progs:[[[5,"maj9"],[4,"m7"],[9,"m9"],[0,"maj7"]],[[9,"m9"],[7,"six"],[5,"maj9"],[4,"m7"]],[[0,"maj9"],[10,"add9"],[5,"maj7"],[5,"m6"]],[[2,"m9"],[4,"m7"],[5,"maj9"],[7,"sus4"]]]},
  night:{ko:"밤 캠퍼스",en:"Campus at night",bpm:[58,64],sw:0.1,keys:[61,64,59],sc:"maj",cs:"swell",ci:"ep",cv:0.2,bs:"sub",bi:"sub",bv:0.08,dr:null,li:"bell",lv:0.22,ld:0.16,lo:12,pad:0.55,rev:0.45,dly:0.22,crk:0.2,warm:-6,gain:0.53,
    progs:[[[0,"maj9"],[5,"maj9"],[0,"maj9"],[5,"m6"]],[[9,"m9"],[5,"maj9"],[2,"m9"],[4,"m7"]],[[0,"maj7"],[2,"m9"],[4,"m7"],[2,"m9"]],[[5,"maj9"],[4,"m7"],[2,"m9"],[0,"maj69"]]]},
  fest:{ko:"축제 날",en:"Festival day",bpm:[118,124],sw:0,keys:[67,69,64],sc:"majp",cs:"stab",ci:"piano",cv:0.22,bs:"oct",bi:"saw",bv:0.18,dr:"four",dv:0.8,arp:"bright",av:0.06,li:"syn",lv:0.08,ld:0.5,lo:12,pad:0.22,rev:0.2,dly:0.2,crk:0,warm:-1,gain:0.29,
    progs:[[[5,"maj"],[7,"maj"],[4,"min"],[9,"min"]],[[0,"add9"],[5,"maj"],[9,"min"],[7,"sus4"]],[[9,"min"],[5,"maj"],[0,"maj"],[7,"maj"]],[[5,"maj7"],[7,"six"],[0,"add9"],[0,"add9"]]]},
  rain:{ko:"비 오는 날",en:"Rainy day",bpm:[62,68],sw:0.1,keys:[62,60,65],sc:"maj",cs:"arp",ci:"piano",cv:0.15,bs:"piano",bv:0.18,dr:"brush",dv:0.55,li:"piano",lv:0.36,ld:0.22,lo:12,pad:0.42,rev:0.45,dly:0.12,crk:0.35,warm:-6,gain:0.67,
    progs:[[[0,"maj7"],[4,"m7"],[9,"m9"],[5,"maj7"]],[[9,"m9"],[4,"m7"],[5,"maj9"],[0,"maj7"]],[[5,"maj7"],[0,"maj7"],[5,"maj7"],[4,"m7"]],[[2,"m9"],[0,"maj9"],[5,"maj7"],[5,"m6"]]]},
  /* 단과대학 곡: 건물 안, 그리고 그 단과대 건물 무리 근처를 걸을 때. col은 단과대 곡 표시 */
  c_hum:{col:1,ko:"인문대학: 피아노와 현",en:"Humanities: Piano and strings",bpm:[66,72],sw:0.06,keys:[60,65,62,67],sc:"maj",cs:"swell",ci:"str",cv:0.16,bs:"piano",bv:0.22,dr:null,li:"piano",lv:0.4,ld:0.3,lo:12,pad:0,rev:0.4,dly:0.05,crk:0.1,warm:-4,gain:0.6,
    progs:[[[0,"maj7"],[9,"m7"],[5,"maj7"],[7,"sus4"]],[[5,"add9"],[0,"maj7"],[2,"m7"],[7,"six"]],[[0,"add9"],[4,"m7"],[5,"maj7"],[2,"m9"]],[[9,"m9"],[4,"m7"],[5,"maj9"],[7,"sus4"]]]},
  c_soc:{col:1,ko:"사회과학대학: 재즈 로파이",en:"Social Sciences: Jazz lo-fi",bpm:[76,82],sw:0.34,keys:[63,65,58,60],sc:"dor",cs:"comp",ci:"ep",cv:0.28,bs:"lofi",bi:"tri",bv:0.22,dr:"boom",dv:0.85,li:"vib",lv:0.5,ld:0.34,lo:12,pad:0.12,rev:0.26,dly:0.14,crk:0.65,warm:-7,gain:0.24,
    progs:[[[0,"m9"],[5,"d9"],[10,"maj9"],[3,"maj7"]],[[8,"maj7"],[7,"m7"],[5,"m9"],[10,"d9"]],[[0,"m7"],[3,"maj7"],[8,"maj7"],[[7,"m7"],[5,"m7"]]],[[5,"m9"],[10,"d13"],[3,"maj9"],[0,"m9"]]]},
  c_sci:{col:1,ko:"자연과학대학: 앰비언트 신스와 벨",en:"Natural Sciences: Ambient synths and bells",bpm:[60,66],sw:0,keys:[62,57,64],sc:"lyd",cs:"none",arp:"glass",av:0.03,pad:0.55,bs:"sub",bi:"sub",bv:0.08,dr:null,li:"bell",lv:0.2,ld:0.2,lo:12,rev:0.5,dly:0.3,crk:0.05,warm:-4,gain:1.3,
    progs:[[[0,"maj7"],[2,"add9"],[4,"m7"],[2,"add9"]],[[5,"maj9"],[7,"six"],[0,"maj9"],[0,"maj9"]],[[0,"maj9"],[2,"add9"],[0,"maj9"],[11,"m7"]],[[9,"m9"],[2,"add9"],[5,"maj7"],[0,"maj9"]]]},
  c_eng:{col:1,ko:"공과대학: 칩튠 연구실",en:"Engineering: Chiptune lab",bpm:[104,112],sw:0,keys:[60,57,62],sc:"dor",cs:"none",arp:"chip",av:0.026,pad:0.12,bs:"pulse",bi:"pulse",bv:0.06,dr:"chip",dv:0.45,li:"chip",lv:0.055,ld:0.42,lo:12,rev:0.15,dly:0.22,crk:0,warm:-4,gain:0.98,
    progs:[[[0,"m7"],[8,"maj7"],[10,"six"],[5,"m7"]],[[0,"m9"],[3,"maj7"],[5,"m7"],[7,"m7"]],[[8,"maj7"],[10,"add9"],[0,"m7"],[0,"m7"]],[[5,"m7"],[10,"add9"],[3,"maj7"],[8,"maj7"]]]},
  c_agri:{col:1,ko:"농업생명과학대학: 어쿠스틱 포크",en:"Agriculture and Life Sciences: Acoustic folk",bpm:[88,96],sw:0.1,keys:[67,62,69,64],sc:"majp",cs:"strum",ci:"gtr",cv:0.22,bs:"root",bi:"tri",bv:0.06,dr:"acou",dv:0.35,li:"gtr",lv:0.3,ld:0.32,lo:12,pad:0.15,rev:0.22,dly:0.08,crk:0.1,warm:-3,gain:1.12,
    progs:[[[0,"maj"],[5,"maj"],[0,"maj"],[7,"maj"]],[[0,"add9"],[9,"min"],[5,"add9"],[7,"sus4"]],[[5,"maj"],[0,"maj"],[7,"sus4"],[0,"add9"]],[[9,"min"],[5,"maj"],[0,"maj"],[7,"maj"]]]},
  c_fine:{col:1,ko:"미술대학: 몽글몽글 앰비언트",en:"Fine Arts: Dreamy ambient",bpm:[60,66],sw:0.05,keys:[61,66,63],sc:"lyd",cs:"swell",ci:"ep",cv:0.16,bs:"sub",bi:"sub",bv:0.07,dr:null,li:"flute",lv:0.06,ld:0.2,lo:12,pad:0.6,rev:0.55,dly:0.32,crk:0.15,warm:-6,gain:0.6,
    progs:[[[0,"maj9"],[2,"add9"],[9,"m9"],[2,"add9"]],[[5,"maj9"],[4,"m7"],[0,"maj9"],[7,"sus4"]],[[0,"maj69"],[2,"add9"],[0,"maj69"],[11,"m7"]],[[9,"m9"],[7,"six"],[2,"add9"],[0,"maj9"]]]},
  c_music:{col:1,ko:"음악대학: 실내악 왈츠",en:"Music: Chamber waltz",spb:12,bpm:[112,120],sw:0,keys:[65,62,67],sc:"maj",cs:"waltz",ci:"piano",cv:0.17,bs:"waltz",bv:0.22,dr:null,li:"str",lv:0.16,ld:0.32,lo:12,pad:0,rev:0.36,dly:0,crk:0.08,warm:-3,gain:0.6,
    progs:[[[0,"maj"],[7,"d7"],[7,"d7"],[0,"maj"]],[[0,"maj"],[5,"maj"],[7,"d7"],[0,"maj"]],[[9,"min"],[2,"m7"],[7,"d7"],[0,"maj7"]],[[5,"maj7"],[4,"m7"],[2,"m7"],[7,"sus4"]]]},
  c_edu:{col:1,ko:"사범대학: 밝은 마림바",en:"Education: Bright marimba",bpm:[96,104],sw:0.08,keys:[60,65,67],sc:"majp",cs:"arp",ci:"mar",cv:0.3,bs:"pluck",bi:"tri",bv:0.07,dr:"park",dv:0.4,li:"bell",lv:0.13,ld:0.4,lo:12,pad:0.15,rev:0.22,dly:0.12,crk:0.05,warm:-3,gain:0.56,
    progs:[[[0,"add9"],[5,"add9"],[9,"m7"],[7,"sus4"]],[[5,"maj7"],[7,"six"],[0,"add9"],[0,"add9"]],[[0,"maj"],[2,"m7"],[5,"maj"],[7,"maj"]],[[9,"m7"],[5,"maj7"],[7,"sus4"],[0,"add9"]]]},
  c_biz:{col:1,ko:"경영대학: 스무스 재즈",en:"Business: Smooth jazz",bpm:[86,92],sw:0.18,keys:[63,58,65],sc:"maj",cs:"jazz",ci:"ep",cv:0.24,bs:"pluck",bi:"tri",bv:0.12,dr:"soft",dv:0.7,li:"sax",lv:0.05,ld:0.3,lo:12,pad:0.2,rev:0.28,dly:0.15,crk:0.15,warm:-4,gain:0.33,
    progs:[[[5,"maj9"],[4,"m7"],[2,"m9"],[0,"maj9"]],[[0,"maj9"],[9,"m9"],[2,"m9"],[7,"d13"]],[[2,"m9"],[7,"d9"],[0,"maj9"],[5,"maj9"]],[[4,"m7"],[9,"m7"],[2,"m9"],[[7,"sus4"],[7,"d9"]]]]},
  c_law:{col:1,ko:"법과대학: 바로크 쳄발로",en:"Law: Baroque harpsichord",bpm:[84,92],sw:0,keys:[62,57,64],sc:"hmin",cs:"alb",ci:"hpsi",cv:0.3,bs:"walk",bi:"hpsi",bv:0.4,dr:null,li:"str",lv:0.2,ld:0.3,lo:12,pad:0,rev:0.3,dly:0,crk:0.05,warm:-4,gain:1.2,
    progs:[[[0,"min"],[5,"min"],[7,"d7"],[0,"min"]],[[0,"min"],[8,"maj"],[2,"m7b5"],[7,"d7"]],[[3,"maj"],[8,"maj"],[2,"m7b5"],[7,"maj"]],[[0,"min"],[10,"maj"],[8,"maj"],[7,"maj"]]]},
  c_vet:{col:1,ko:"수의과대학: 경쾌한 우쿨렐레",en:"Veterinary Medicine: Bouncy ukulele",bpm:[104,112],sw:0.22,keys:[67,64,69],sc:"majp",cs:"strum",ci:"uke",cv:0.2,bs:"pluck",bi:"tri",bv:0.07,dr:"park",dv:0.4,li:"mar",lv:0.25,ld:0.4,lo:12,pad:0.1,rev:0.18,dly:0.1,crk:0.06,warm:-2,gain:1,
    progs:[[[0,"maj"],[9,"min"],[5,"maj"],[7,"maj"]],[[0,"six"],[2,"m7"],[7,"d7"],[0,"six"]],[[5,"maj"],[7,"maj"],[4,"min"],[9,"min"]],[[0,"maj"],[4,"d7"],[5,"maj"],[[7,"sus4"],[7,"maj"]]]]},
  c_pharm:{col:1,ko:"약학대학: 미니멀 펄스",en:"Pharmacy: Minimal pulse",bpm:[92,100],sw:0,keys:[64,62,59],sc:"maj",cs:"mini",ci:"vib",cv:0.2,bs:"sub",bi:"sub",bv:0.07,dr:null,li:null,pad:0.3,rev:0.35,dly:0.25,crk:0.05,warm:-5,gain:0.73,
    progs:[[[0,"add9"],[0,"add9"],[9,"m7"],[9,"m7"]],[[5,"maj7"],[5,"maj7"],[7,"six"],[7,"six"]],[[9,"m9"],[4,"m7"],[5,"maj9"],[5,"maj9"]],[[2,"m9"],[2,"m9"],[0,"maj7"],[0,"maj7"]]]},
  c_he:{col:1,ko:"생활과학대학: 카페 보사노바",en:"Human Ecology: Cafe bossa nova",bpm:[80,86],sw:0.05,keys:[62,65,60],sc:"maj",cs:"comp",ci:"gtr",cv:0.2,bs:"root",bi:"tri",bv:0.1,dr:"bossa",dv:0.5,li:"flute",lv:0.07,ld:0.32,lo:12,pad:0.12,rev:0.24,dly:0.1,crk:0.15,warm:-4,gain:1.0,
    progs:[[[0,"maj7"],[0,"maj7"],[2,"m7"],[7,"d9"]],[[2,"m9"],[7,"d13"],[0,"maj9"],[0,"maj69"]],[[4,"m7"],[9,"d9"],[2,"m9"],[7,"d9"]],[[5,"maj7"],[5,"m6"],[0,"maj7"],[[2,"m7"],[7,"d9"]]]]},
  c_lib:{col:1,ko:"학부대학: 기타 로파이",en:"College of Liberal Studies: Guitar lo-fi",bpm:[78,84],sw:0.28,keys:[64,62,67],sc:"maj",cs:"pick",ci:"gtr",cv:0.32,bs:"lofi",bi:"tri",bv:0.18,dr:"boom",dv:0.7,li:"ep",lv:0.3,ld:0.32,lo:12,pad:0.18,rev:0.25,dly:0.12,crk:0.5,warm:-6,gain:0.6,
    progs:[[[0,"maj7"],[4,"m7"],[9,"m9"],[5,"maj7"]],[[2,"m9"],[7,"six"],[0,"maj9"],[9,"m7"]],[[5,"maj9"],[7,"sus4"],[4,"m7"],[9,"m9"]],[[0,"add9"],[5,"maj7"],[2,"m7"],[7,"sus4"]]]},
  race:{ko:"레이싱",en:"Racing",bpm:[148,156],sw:0,keys:[52,57,50],sc:"min",cs:"none",pad:0.3,arp:"race",av:0.035,bs:"drive",bi:"saw",bv:0.13,dr:"brk",dv:0.75,li:"syn",lv:0.07,ld:0.45,lo:12,rev:0.15,dly:0.15,crk:0,warm:-1,gain:0.35,
    progs:[[[0,"min"],[8,"maj"],[10,"maj"],[7,"min"]],[[0,"m7"],[10,"maj"],[8,"maj"],[10,"sus4"]],[[0,"min"],[3,"maj"],[10,"maj"],[5,"min"]],[[8,"maj"],[10,"maj"],[0,"min"],[0,"min"]]]}};
const LABEL={smash:["부수기","Wrecking mode"],boss:["공동 보스 전투","Co-op boss battle"]};
const moodName=m=>{const en=document.documentElement.lang==="en";const M=MOODS2[m];return M?(en?M.en:M.ko):LABEL[m]?LABEL[m][en?1:0]:m;};

/* 곡 짓기 */
const FORM=[["intro",4,"A",{c:1,b:0,d:0.5,l:0,a:0}],["A",8,"A",{c:1,b:1,d:1,l:1,a:1},0],["B",8,"B",{c:1,b:1,d:1,l:1,a:1},1],["A2",8,"A",{c:1,b:1,d:1,l:1,a:1},0],["break",4,"B",{c:1,b:0,d:0,l:0,a:0}],["A3",8,"A",{c:1,b:1,d:1,l:1,a:1},2]];
let songNo=0,softNow=false;// softNow: 밤에는 단과대 곡을 느리고 조용하게(드럼 반, 선율 조금 작게). 새 곡부터 적용
function newSong(p){const M=MOODS2[p.mood],r=p.rng,pk=a=>a[Math.floor(r()*a.length)];songNo++;const iA=Math.floor(r()*M.progs.length);let iB=Math.floor(r()*M.progs.length);if(iB===iA)iB=(iA+1)%M.progs.length;
  const soft=!!(M.col&&softNow),bpm=Math.round((M.bpm[0]+r()*(M.bpm[1]-M.bpm[0]))*(soft?0.93:1)),so={no:songNo,key:pk(M.keys),bpm,e16:60/bpm/4,A:M.progs[iA],B:M.progs[iB],motifs:[],bars:[],dv:Math.floor(r()*99),spb:M.spb||16,soft};
  for(const [n,len,pr,L,mi] of FORM)for(let i=0;i<len;i++)so.bars.push({n,pr,L,mi,bi:i,len,last:i===len-1});
  so.steps=so.bars.length*so.spb;return so;}
function mkMotif(M,r){// 두 마디(32칸) 동기: 박마다 리듬 조각, 음은 음계 위 걸음(강박은 나중에 화음음에 붙임)
  const cells=M.ld>0.4?["x.x.","x...","x..x","..x.","x.xx","x.x.","...."]:["x...","x...","..x.","x.x.","....","....","x..."],ns=[];let d=Math.floor(r()*5);
  for(let b=0;b<8;b++){let c=cells[Math.floor(r()*cells.length)];if(b===7||(b===3&&r()<0.5))c=b===7?"....":c;if(r()>M.ld*1.6)c="....";
    for(let j=0;j<4;j++)if(c[j]==="x"){d+=[-2,-1,-1,0,1,1,2,3,-3][Math.floor(r()*9)];if(d>9)d-=3;if(d<-2)d+=3;ns.push({s:b*4+j,d,v:0.75+r()*0.25});}}
  if(!ns.length)ns.push({s:0,d:2,v:0.9});
  for(let i=0;i<ns.length;i++)ns[i].len=Math.min(((ns[i+1]?ns[i+1].s:32)-ns[i].s),M.ld<0.3?8:6);return ns;}
const degMidi=(base,sc,d)=>{const n=sc.length,o=Math.floor(d/n);return base+sc[((d%n)+n)%n]+12*o;};

/* 재생기 하나 = 분위기 하나. 바뀔 때 옛 재생기는 줄이고 새 재생기를 키운다 */
let MC=null,SOLO=null;// 음악 버스, SOLO는 점검용(한 층만 듣기: c 반주와 패드, b, d, a, l)
function mkChain(dest){const c={};c.dry=ctx.createGain();c.sum=ctx.createGain();c.dry.connect(c.sum);
  // 리버브: 직접 만든 2초 남짓 임펄스(꼬리로 갈수록 어두워짐)
  c.rvIn=ctx.createGain();const cv=ctx.createConvolver();const L=Math.floor(ctx.sampleRate*(MOB?1.6:2.3)),ir=ctx.createBuffer(2,L,ctx.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let lp=0;for(let i=0;i<L;i++){const t=i/ctx.sampleRate,a=0.9-0.85*Math.min(1,t/1.8);lp+=a*((R()*2-1)-lp);d[i]=t<0.012?0:lp*Math.exp(-t*2.6);}}
  cv.buffer=ir;c.rvIn.connect(cv);const rvOut=ctx.createGain();rvOut.gain.value=0.55;cv.connect(rvOut);rvOut.connect(c.sum);
  // 딜레이(선율, 아르페지오): 되먹임 안에 저역 통과
  c.dlIn=ctx.createGain();c.dl=ctx.createDelay(2);c.dl.delayTime.value=0.45;const fb=ctx.createGain();fb.gain.value=0.32;const dlp=ctx.createBiquadFilter();dlp.type="lowpass";dlp.frequency.value=2600;
  c.dlIn.connect(c.dl);c.dl.connect(dlp);dlp.connect(fb);fb.connect(c.dl);const dOut=ctx.createGain();dOut.gain.value=0.5;dlp.connect(dOut);dOut.connect(c.sum);dOut.connect(c.rvIn);
  // 레코드 잡음(로파이): 지글거림과 낮은 쉬익
  const nb=ctx.createBuffer(1,Math.floor(ctx.sampleRate*3),ctx.sampleRate),nd=nb.getChannelData(0);let lp=0,nx=0;
  for(let i=0;i<nd.length;i++){lp+=0.05*((R()*2-1)-lp);nd[i]=lp*0.05;if(i>=nx){const a=(R()<0.15?0.5:0.12)*(R()*2-1);for(let j=0;j<24&&i+j<nd.length;j++)nd[i+j]+=a*Math.exp(-j/4);nx=i+Math.floor(ctx.sampleRate*(0.02+R()*0.25));}}
  const cs=ctx.createBufferSource();cs.buffer=nb;cs.loop=true;const chp=ctx.createBiquadFilter();chp.type="highpass";chp.frequency.value=900;c.crk=ctx.createGain();c.crk.gain.value=0;// 세기는 분위기의 crkcs.connect(chp);chp.connect(c.crk);cs.start();
  // 테이프 흔들림: 지연 시간을 느리게(0.45Hz)와 빠르게(5.3Hz) 흔들어 음높이가 아주 살짝 출렁인다
  const wob=ctx.createDelay(0.05);wob.delayTime.value=0.012;for(const [fq,dp] of [[0.45,0.0011],[5.3,0.00012]]){const lf=ctx.createOscillator();lf.frequency.value=fq;const lg=ctx.createGain();lg.gain.value=dp;lf.connect(lg);lg.connect(wob.delayTime);lf.start();}
  c.sum.connect(wob);
  c.warm=ctx.createBiquadFilter();c.warm.type="highshelf";c.warm.frequency.value=5200;c.warm.gain.value=-4;const low=ctx.createBiquadFilter();low.type="highpass";low.frequency.value=32;
  wob.connect(c.warm);c.crk.connect(c.warm);c.warm.connect(low);
  c.lp=ctx.createBiquadFilter();c.lp.type="lowpass";c.lp.frequency.value=16000;low.connect(c.lp);
  const comp=ctx.createDynamicsCompressor();comp.threshold.value=-18;comp.knee.value=10;comp.ratio.value=3;comp.attack.value=0.012;comp.release.value=0.25;
  const mk=ctx.createGain();mk.gain.value=1;const lim=ctx.createDynamicsCompressor();lim.threshold.value=-4;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=0.002;lim.release.value=0.12;
  c.lp.connect(comp);comp.connect(mk);mk.connect(lim);lim.connect(dest);c.comp=comp;c.lim=lim;return c;}
function mkV2(m,fade,seed){const M=MOODS2[m],t=ctx.currentTime,G=M.gain||1;const g=ctx.createGain(),gd=ctx.createGain();
  for(const x of [g,gd]){if(fade){x.gain.setValueAtTime(0.0001,t);x.gain.linearRampToValueAtTime(G,t+fade);}else x.gain.value=G;}
  g.connect(MC.dry);const rv=ctx.createGain();rv.gain.value=M.rev;g.connect(rv);rv.connect(MC.rvIn);const lead=ctx.createGain();lead.connect(g);const dl=ctx.createGain();dl.gain.value=M.dly||0;lead.connect(dl);dl.connect(gd);gd.connect(MC.dlIn);
  const p={v2:1,mood:m,g,gd,lead,rng:rng32(seed==null?(Math.random()*1e9)|0:seed),step:0,t0:t+0.12,dying:0,vc:null,gv:null,ch:null,gtr:[],bassM:null};p.song=newSong(p);
  // 공용 음색: 딜레이 길이(점8분), 잡음, 고음 깎기
  const tc=Math.max(0.3,(fade||0.5)/3);MC.dl.delayTime.setTargetAtTime(Math.min(1.5,p.song.e16*6),t,tc);MC.crk.gain.setTargetAtTime((M.crk||0)*0.3,t,tc);MC.warm.gain.setTargetAtTime(M.warm||-3,t,tc);
  return p;}
function runV2(p,until){let guard=0;while(guard++<256){const so=p.song,e16=so.e16,t=p.t0+p.step*e16;if(t>=until)break;
    if(t<ctx.currentTime-0.25){p.t0=ctx.currentTime+0.05-p.step*e16;continue;}// 멈췄다 다시 켜면 밀린 음을 한꺼번에 내지 않는다
    try{stepV2(p,t,e16);}catch(e){if(!p.err){p.err=1;console.warn("bgm",e);}}
    p.step++;if(p.step>=so.steps){p.t0=p.t0+so.steps*e16;p.step=0;p.song=newSong(p);}}}
const lane=(pat,s)=>{if(!pat)return 0;const c=pat.charCodeAt(s)-48;return c>0&&c<=9?c/9:0;};
function stepV2(p,t,e16){const M=MOODS2[p.mood],so=p.song,r=p.rng,st=p.step,spb=so.spb,bar=Math.floor(st/spb),s=st%spb,B=so.bars[bar],out=p.g;let L=B.L;if(SOLO){L={};for(const k in B.L)L[k]=k===SOLO?B.L[k]:0;}
  const off=M.sw8?(s%4===2):(s%2===1),tt=t+(off?M.sw*e16:0),hum=()=>(r()-0.5)*0.008,key=so.key,prog=so[B.pr];
  // 화음 바꾸기
  const cell=prog[B.bi%prog.length],two=Array.isArray(cell[0]);
  if(s===0||(two&&s===8)){const c=two?cell[s<8?0:1]:cell,root=(key+c[0])%12,q=c[1],cd=(two?spb/2:spb)*e16;p.ch={root,q,pcs:chordPcs(root,q),dur:cd};
    p.vc=voice(root,q,p.vc,M.cs==="jazz"?55:M.cs==="arp"?55:57,M.cs==="arp"?79:77,M.cs==="jazz");p.gv=gtrVoice(root,q);p.bassM=36+((root-36)%12+12)%12;if(p.bassM>43)p.bassM-=12;
    const nb=two&&s===0?cell[1]:prog[(B.bi+1)%prog.length];p.nextRoot=(key+(Array.isArray(nb[0])?nb[0][0]:nb[0]))%12;
    if(two&&s===0)p.nextRoot=(key+cell[1][0])%12;
    if(M.pad&&L.c)padChord(voice(root,q,null,52,72),t,cd,M.pad*0.11,out);
    if(M.cs==="swell"&&L.c){p.vc.forEach((m,i)=>ins(M.ci,m,t+i*0.03+hum(),M.cv*(0.8+0.2*r()),cd*0.95,out,{a:0.25,rel:0.8,pr:0}));}}
  const ch=p.ch,vc=p.vc;if(!ch)return;
  // 반주
  if(L.c){const cs=M.cs;
    if(cs==="strum"){if(s===0)p.sp=r()<0.65?0:1;const P=[[[0,1,1],[4,1,0.7],[6,0,0.55],[10,0,0.6],[12,1,0.75],[14,0,0.5]],[[0,1,1],[6,0,0.6],[8,1,0.8],[10,0,0.55],[14,0,0.55]]][p.sp];
      const hit=P.find(x=>x[0]===s);if(hit){for(const v of p.gtr){try{v.g.gain.setTargetAtTime(0,tt,0.02);v.s.stop(tt+0.15);}catch(_){}}p.gtr=[];
        const uk=M.ci==="uke";let ns=uk?p.vc.slice():p.gv.slice();if(MOB)ns=ns.filter((_,i)=>i!==1&&i!==4);if(!hit[1])ns=ns.slice(-4).reverse();
        ns.forEach((m,i)=>{const v=smp(uk?"uke":"gtr",m,tt+i*(hit[1]?0.012:0.009),M.cv*hit[2]*(0.85+0.15*r())*(hit[1]&&i===0?1.1:1),2.5,out,{pr:0,pan:(i/ns.length-0.5)*0.4});if(v)p.gtr.push(v);});}}
    else if(cs==="pick"){if(s%2===0){const pat=[0,3,4,5,2,4,3,4],i=pat[s/2];const gv=p.gv,idx=Math.min(gv.length-1,i===0&&s===8?1:i);const m=gv[idx];
        const old=p.gtr[idx];if(old){try{old.g.gain.setTargetAtTime(0,tt,0.03);old.s.stop(tt+0.2);}catch(_){}}
        p.gtr[idx]=smp("gtr",m,tt+hum(),M.cv*(idx===0?1:0.75)*(0.85+0.15*r()),3,out,{pr:idx===0?0:1,pan:(idx/5-0.5)*0.5});}}
    else if(cs==="comp"){if(s===0)p.cp=[[[0,10]],[[0,6],[10,6]],[[0,12],[12,4]],[[2,6],[8,8]],[[0,4],[6,10]],[[0,14]]][Math.floor(r()*6)];const hit=(p.cp||[]).find(x=>x[0]===s);
      if(hit)vc.forEach((m,i)=>ins(M.ci,m,tt+i*0.008+hum(),M.cv*(0.8+0.2*r())*(i===vc.length-1?1.1:0.9),hit[1]*e16,out,{rel:0.25,pr:0}));}
    else if(cs==="arp"){if(s%2===0){const seq=[0,1,2,3,2,1,2,3],m=vc[seq[s/2]%vc.length];ins(M.ci,m+(s===14&&r()<0.3?12:0),tt+hum(),M.cv*(s===0?1:0.75)*(0.8+0.2*r()),e16*6,out,{rel:0.4,pr:0});}}
    else if(cs==="jazz"){if(s===0)p.cp=[[[0,3],[6,2]],[[2,2],[6,4]],[[0,6],[10,2]],[[4,3],[14,2]],[[6,3],[12,3]]][Math.floor(r()*5)];const hit=(p.cp||[]).find(x=>x[0]===s||(x[0]-8===s&&ch.dur<spb*e16-0.001));
      if(hit)vc.forEach((m,i)=>ins(M.ci,m,tt+i*0.006+hum(),M.cv*(0.75+0.25*r()),hit[1]*e16,out,{rel:0.15,pr:0}));}
    else if(cs==="stab"){if(s===0)p.cp=r()<0.5?[[0,3],[6,2],[10,3],[14,2]]:[[0,2],[3,3],[8,2],[11,3]];const hit=p.cp.find(x=>x[0]===s);
      if(hit)vc.forEach((m,i)=>ins(M.ci,m+12,tt+i*0.004,M.cv*(0.85+0.15*r()),hit[1]*e16,out,{rel:0.08,pr:0}));}
    else if(cs==="alb"){// 바로크 알베르티: 16분음표로 낮은음, 높은음, 가운데, 높은음
      const seq=[0,2,1,2],m=vc[Math.min(vc.length-1,seq[s%4]+(s%8>=4&&vc.length>3?1:0))];ins(M.ci,m,tt,M.cv*(s%4===0?1:0.7)*(0.9+0.1*r()),e16*2.2,out,{rel:0.15,pr:0,pan:((s%4)-1.5)*0.12});}
    else if(cs==="waltz"){if(s===4||s===8)vc.slice(-3).forEach((m,i)=>ins(M.ci,m,tt+i*0.006+hum(),M.cv*(s===4?0.85:0.7)*(0.85+0.15*r()),e16*3,out,{rel:0.2,pr:0}));}
    else if(cs==="mini"){// 미니멀: 같은 세 음을 8분음표로 되풀이하고, 한 옥타브 위 두 번째 줄은 세 칸마다(박이 조금씩 어긋나며 맞물린다)
      if(s%2===0){const seq=[0,2,1,2,0,2,1,3],m=vc[seq[s/2]%vc.length];ins(M.ci,m,tt,M.cv*(s%8===0?1:0.75),e16*3,out,{rel:0.4,pr:0,pan:-0.15});}
      if(st%3===0&&L.l!==0){const m=vc[Math.floor(st/3)%vc.length]+12;ins(M.ci,m,tt,M.cv*0.45,e16*2.5,out,{rel:0.5,pr:2,pan:0.2});}}}
  // 베이스
  if(L.b&&M.bs){const bm=p.bassM,bs=M.bs,bv=M.bv,fifth=bm+(ch.pcs.includes((ch.root+7)%12)?7:6),appr=(()=>{let n=36+((p.nextRoot-36)%12+12)%12;if(n>43)n-=12;return n+(r()<0.5?-1:1);})();
    const B1=(m,len,v)=>{if(M.bi==="kb")smp("gtr",m,tt,v,len*e16,out,{pr:0,rel:0.08});else if(SMPDEF[M.bi]||M.bi==="str")ins(M.bi,m,tt,v,len*e16,out,{pr:0,rel:0.1});else bassN(m,tt,len*e16,v,out,M.bi);};
    if(bs==="lofi"){if(s===0)B1(bm,6,bv);else if(s===10)B1(r()<0.5?bm+12:fifth,4,bv*0.8);else if(s===14&&r()<0.4)B1(appr,2,bv*0.7);}
    else if(bs==="root"){if(s===0)B1(bm,7,bv);else if(s===8)B1(r()<0.6?fifth:bm,7,bv*0.85);}
    else if(bs==="pluck"){if(s===0)B1(bm,5,bv);else if(s===6)B1(fifth,2,bv*0.75);else if(s===8)B1(bm,5,bv*0.9);else if(s===14&&r()<0.5)B1(appr,2,bv*0.7);}
    else if(bs==="walk"){if(s%4===0){const q=s/4,half=ch.dur<spb*e16-0.001;let m;if(q===0||(half&&q===2))m=bm;else if(q===3||(half&&q===1))m=appr;else{const pc=ch.pcs[1+Math.floor(r()*(ch.pcs.length-1))];m=36+((pc-36)%12+12)%12;if(m>48)m-=12;}
        B1(m,3.6,bv*(q===0?1:0.85));}}
    else if(bs==="pulse"){if(s%2===0)B1(bm+(s%8===6?12:0),1.4,bv*(s%4===0?1:0.75));}
    else if(bs==="oct"){if(s%2===0)B1(bm+(s%4===2?12:0),1.6,bv*(s%4===2?0.9:1));}
    else if(bs==="drive"){if(s%2===0)B1(bm+(s%8===6?12:0),1.5,bv*(s%4===0?1:0.75));}
    else if(bs==="piano"){if(s===0)smp("piano",bm+12,tt,bv,14*e16,out,{pr:0,rel:0.5});else if(s===8&&r()<0.55)smp("piano",fifth+12,tt,bv*0.7,7*e16,out,{pr:0,rel:0.4});}
    else if(bs==="sub"){if(s===0)bassN(bm,t,(spb-1)*e16,bv,out,"sub");}
    else if(bs==="waltz"){if(s===0)smp("piano",bm+12,tt,bv,4*e16,out,{pr:0,rel:0.3});}}
  // 드럼 (도입부 0.5는 킥, 스네어 없이 잔소리만)
  if(L.d&&M.dr){const D=DR[M.dr],pt=B.last&&L.d===1?D.f:D.v[(Math.floor(bar/4)+so.dv)%D.v.length],dv=M.dv*(so.soft?0.5:1);
    for(const k in pt){if(L.d<1&&(k==="k"||k==="s"||k==="c"||k==="r"||k==="br"))continue;const v=lane(pt[k],s);if(v>0){const [nm,base]=KIT[k];drum(nm,tt+(M.dr==="four"||M.dr==="brk"?0:hum()*0.6),base*v*dv*(0.88+0.12*r()),out,k==="h"||k==="oh"||k==="sh"?0.18:k==="rd"?-0.2:0);}}
    if(D.ghost&&L.d===1&&s%2===1&&r()<0.07)drum("snare",tt,0.035*dv,out);}
  // 신스 아르페지오
  if(L.a&&M.arp){const six=M.arp==="race"&&!MOB;if(six||s%2===0){const up=vc.map(x=>x+12),seq=M.arp==="bright"?[0,1,2,3,2,1,3,2]:[0,1,2,3,1,2,3,2],i=six?s:s/2,m=up[seq[i%8]%up.length];
      const A=M.arp;synN(m,tt,e16*(six?1:A==="glass"?3:1.6),M.av*(s%4===0?1:0.7),p.lead,{wave:A==="bright"?"sawtooth":A==="glass"?"triangle":"square",fc:A==="race"?2200:A==="bright"?3200:A==="chip"?3600:A==="glass"?2600:1700,q:A==="chip"||A==="glass"?0.7:3});}}
  // 선율: 두 마디 동기를 섹션 안에서 되풀이(셋째는 변주, 넷째는 화음음으로 끝맺음)
  if(L.l&&M.li){const mi=B.mi||0;const mo=so.motifs[mi]||(so.motifs[mi]=mkMotif(M,r));const ph=Math.floor(B.bi/2),pos=(B.bi%2)*16+s;
    for(const n of mo)if(n.s===pos){if(B.n==="A"&&B.bi<2&&r()<0.5)continue;let d=n.d;if(ph===2&&pos>=16)d+=[-1,1,2][Math.floor(r()*3)];
      const base=60+(key%12)+(M.lo||12)-12,sc=SCL[M.sc]||SCL.maj;let m=degMidi(base,sc,d);const strong=s%8===0||n.len>=6;let len=n.len;
      if(ph===3&&n===mo[mo.length-1]){m=snapTo(m,ch.pcs);len=Math.max(len,32-pos);}else if(strong)m=snapTo(m,ch.pcs);
      const v=M.lv*n.v*(so.soft?0.8:1),dur=len*e16*0.95;
      if(M.li==="syn")synN(m,tt,dur,v,p.lead,{wave:"square",fc:2400,q:1.5});else if(M.li==="flute")synN(m,tt,dur,v,p.lead,{wave:"triangle",fc:2200,a:0.06,flute:1,q:0.7});
      else if(M.li==="chip")synN(m+12,tt,dur*0.8,v,p.lead,{wave:"square",fc:3800,q:0.7});else if(M.li==="sax")synN(m,tt,dur,v,p.lead,{wave:"sawtooth",fc:1500,a:0.05,flute:1,q:1.2});
      else ins(M.li,m,tt+hum(),v,dur,p.lead,{rel:M.li==="bell"?0.6:0.3,pr:1});}}}

/* 예전 생성기: 부수기, 공동 보스 */
const MOODS={
  smash:{bpm:138,prog:[[52,55,59],[48,52,55],[50,53,57],[47,50,54]],scale:[64,67,69,71,74,76],drums:2,mel:0.55,pad:"sawtooth"},
  // 공동 보스: D 프리지안(반음 위 E♭이 긴장), 8분음 베이스 오스티나토, 3-3-2 북, 마디 첫 박 금관
  boss:{bpm:146,prog:[[50,53,57],[51,55,58],[50,53,57],[48,52,55],[50,53,57],[51,55,58],[46,50,53],[49,52,56]],scale:[62,63,65,67,69,70,72,74],drums:3,mel:0.6,pad:"sawtooth"},
};
const FADE={boss:2.2,smash:0.7,race:1.5};
let mood=null,musicGain=null,lpMusic=null,players=[],bossHot=false;
function mkPlayer(m,fade,seed){if(MOODS2[m])return mkV2(m,fade,seed);const g=ctx.createGain();const t=ctx.currentTime;g.connect(musicGain);
  if(fade){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(1.3,t+fade);}else g.gain.value=1.3;// 새 음악 버스(컴프레서)에 맞춰 예전과 비슷한 크기로
  return {mood:m,g,nextNote:t+0.1,stepN:0,motif:null,dying:0};}
function startMusic(){MC=mkChain(bus.music);musicGain=MC.dry;lpMusic=MC.lp;setInterval(schedule,40);}
function newMotif(M){const m=[];for(let i=0;i<8;i++)m.push(R()<M.mel?M.scale[Math.floor(R()*M.scale.length)]:null);return m;}
function schedule(){if(!ctx||ctx.state!=="running"||S.music<=0.001||S.mute)return;const now=ctx.currentTime;
  players=players.filter(p=>{if(p.dying&&now>p.dying){try{p.g.disconnect();if(p.gd)p.gd.disconnect();}catch(_){}return false;}return true;});
  for(const p of players)if(!p.dying||now<p.dying-0.3){if(p.v2)runV2(p,now+LA);else run(p,now+LA);}}
function osc(type,f,t,peak,a,dec,out,lp,stop){const o=ctx.createOscillator();o.type=type;o.frequency.value=f;const g=ctx.createGain();env(g,t,a,peak,dec);let last=o;
  if(lp){const fl=ctx.createBiquadFilter();fl.type="lowpass";fl.frequency.value=lp;o.connect(fl);last=fl;}last.connect(g);g.connect(out);o.start(t);o.stop(t+(stop||a+dec+0.05));return o;}
function run(p,until){const M=MOODS[p.mood];if(!M)return;const boss=p.mood==="boss",sm=p.mood==="smash",hard=boss||sm,hot=boss&&bossHot;const e8=60/(M.bpm*(hot?1.08:1))/2;const out=p.g;
  if(p.nextNote<ctx.currentTime-0.2)p.nextNote=ctx.currentTime+0.05;// 멈췄다 다시 켜면 밀린 음을 한꺼번에 내지 않는다
  while(p.nextNote<until){const t=p.nextNote,bar=Math.floor(p.stepN/8),i=p.stepN%8,ch=M.prog[bar%M.prog.length];
    if(i===0){if(bar%2===0||!p.motif)p.motif=newMotif(M);
      // 패드
      for(const m of ch){const o=ctx.createOscillator();o.type=M.pad;o.frequency.value=mtof(m);o.detune.value=(R()-0.5)*10;const g=ctx.createGain();const L=e8*8;
        g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(hard?(boss?0.014:0.018):0.03,t+L*0.3);g.gain.linearRampToValueAtTime(0.0001,t+L*1.02);
        const f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=hard?(boss?700:900):1400;o.connect(f);f.connect(g);g.connect(out);o.start(t);o.stop(t+L*1.05);}
      // 보스: 마디 첫 박 금관 찌르기(두 마디마다), 네 마디마다 낮은 징
      if(boss&&bar%2===0)for(const m of ch)osc("square",mtof(m+12),t,0.02,0.01,e8*1.3,out,1500);
      if(boss&&bar%4===0)noise(e8*7,{ft:"lowpass",f:300,fs:90,v:0.09,a:0.01,t,bus:out});
    }
    // 베이스
    if(boss){const b=ch[0]-12+(i%2?12:0);osc("sawtooth",mtof(b),t,i%4===0?0.07:0.05,0.005,e8*0.85,out,hot?750:520);}
    else if(i===0||i===4||(sm&&i%2===0)){const b=ch[0]-12;osc(sm?"square":"sine",mtof(b),t,sm?0.05:0.09,0.01,e8*(sm?1.6:3.5),out,400,e8*4);}
    // 선율: 두 마디짜리 동기를 반복하고 가끔 바꾼다
    const mn=p.motif[i];if(mn!==null&&!(bar%4===3&&i>5)){const pm=mn+(bar%4===2&&R()<0.3?(boss?1:2):0)+(hot?12:0);
      osc(hard?"square":"triangle",mtof(pm),t,hard?(boss?0.026:0.03):0.06,0.006,e8*(boss?1.2:1.8),out,hard?2200:2800,e8*3.2);}
    // 드럼
    if(M.drums===3){// 보스: 3-3-2 북, 넷째 박 작은북, 네 마디 끝에 톰 굴리기
      if(i===0||i===3||i===6){const o=ctx.createOscillator();o.frequency.setValueAtTime(100,t);o.frequency.exponentialRampToValueAtTime(38,t+0.16);const g=ctx.createGain();env(g,t,0.003,i===0?0.32:0.24,0.24);o.connect(g);g.connect(out);o.start(t);o.stop(t+0.3);}
      if(i===4)noise(0.14,{f:1900,q:0.7,v:0.13,t,bus:out});
      if(hot||i%2===1)noise(0.025,{ft:"highpass",f:7500,v:hot?0.045:0.03,t,bus:out});
      if(bar%4===3&&i>=5)for(let k=0;k<2;k++)osc("sine",[200,170,150,130,115,100][(i-5)*2+k]||100,t+k*e8/2,0.1,0.003,0.12,out);}
    else if(M.drums){const four=M.drums===2;
      if(i===0||i===4||(four&&(i===2||i===6))){const o=ctx.createOscillator();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(42,t+0.12);const g=ctx.createGain();env(g,t,0.003,four?0.28:0.16,0.2);o.connect(g);g.connect(out);o.start(t);o.stop(t+0.25);}
      if(i===2||i===6){noise(0.12,{f:1800,q:0.7,v:four?0.12:0.05,t,bus:out});}
      if(four||i%2===1)noise(0.025,{ft:"highpass",f:7000,v:four?0.05:0.025,t,bus:out});}
    p.nextNote+=e8*(boss?1:(i%2===0?1.04:0.96));// 살짝 스윙(보스는 곧게)
    p.stepN++;}}
// 분위기 바꾸기: 옛 재생기는 줄이고 새 재생기를 키운다. 보스 2.2초, 부수기 0.7초, 레이싱 1.5초, 그 밖에는 3초
function fadeOut(p,t,f){p.dying=t+f;for(const x of [p.g,p.gd])if(x){x.gain.cancelScheduledValues(t);x.gain.setValueAtTime(Math.max(0.0001,x.gain.value),t);x.gain.linearRampToValueAtTime(0.0001,t+f);}}
// 첫 곡은 5초 동안 천천히 키운다. 녹음 음악의 분위기 전환은 2~3초 크로스페이드
function setMood(m,force){if((!force&&m===mood)||!(MOODS2[m]||MOODS[m]))return;const old=mood;mood=m;if(!ctx)return;
  const first=!players.some(p=>!p.dying),f=old==null||first?5:(FADE[m]||FADE[old]||3),t=ctx.currentTime;
  for(const p of players)if(!p.dying)fadeOut(p,t,f);
  if(!MC)startMusic();
  while(players.length>3){const p=players.shift();try{p.g.disconnect();if(p.gd)p.gd.disconnect();}catch(_){}}
  players.push(mkPlayer(m,f));}// 새 분위기는 박자 처음부터
function nextSong(){if(!ctx||!mood)return;hold=performance.now()+60000;setMood(mood,true);}
/* Recorded decks omitted until the CC0 binaries can be copied and verified. */
// 미리듣기, 점검용: 분위기 하나를 OfflineAudioContext로 sec초 렌더해 {rms, peak, buffer}를 돌려준다
async function renderMood(m,sec,seed,solo,bar0){SOLO=solo||null;const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!AC)return null;const rate=44100,off=new AC(2,Math.floor(sec*rate),rate);
  const keep={ctx,MC,musicGain,voices,noiseBuf};ctx=off;voices=[];
  try{if(!noiseBuf){const n=off.sampleRate*2;noiseBuf=off.createBuffer(1,n,off.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<n;i++)d[i]=R()*2-1;}
    MC=mkChain(off.destination);musicGain=MC.dry;const p=mkPlayer(m,0,seed==null?7:seed);if(p.v2){p.t0=0.05;if(bar0){p.step=bar0*p.song.spb;p.t0=0.05-p.step*p.song.e16;}for(let u=0.25;u<sec+0.3;u+=0.25)runV2(p,u);}else{p.nextNote=0.05;for(let u=0.25;u<sec+0.3;u+=0.25)run(p,u);}}
  finally{SOLO=null;const nb=noiseBuf;({ctx,MC,musicGain,voices}=keep);noiseBuf=keep.noiseBuf||nb;}
  const buf=await off.startRendering();let pk=0,ss=0,n=0;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>pk)pk=a;ss+=d[i]*d[i];n++;}}
  return {mood:m,rms:Math.sqrt(ss/n),peak:pk,buffer:buf};}

/* Seattle adapter: no SNU building IDs, network state, or festival coordinates. */
let moodT=0,want=null,wantAt=0,hold=0,zCache={t:-Infinity,z:null,px:1e9,pz:0};
function zoneOf(b){const n=String(b?.n||b?.name||"");return /library/i.test(n)?"study":/engineering|computer science|research|laboratory|paul g\. allen/i.test(n)?"eng":/\b(?:art|arts|music|theatre|theater)\b/i.test(n)?"arts":null;}
function pickMood(g,h){const P=g.P,night=h>=21||h<5;softNow=night||h>=20;
  if(g.rain&&!P.riding)return "rain";
  if(!P.riding&&!night&&S.college!==false){const now=performance.now();if(now-zCache.t>2000||Math.hypot(P.x-zCache.px,P.z-zCache.pz)>15){zCache={t:now,z:null,px:P.x,pz:P.z};let nd=45;for(const b of g.NAMED||[]){if(!b.c)continue;const d=Math.hypot(b.c[0]-P.x,b.c[1]-P.z);if(d<nd){nd=d;zCache.z=zoneOf(b);}}}if(zCache.z)return zCache.z;}
  return h>=5.5&&h<10?"commute":h>=10&&h<17?"campus":h>=17&&h<20.5?"dusk":"night";}
const URG=new Set(["smash","boss","race"]);
function decide(m){const now=performance.now();if(m===mood){want=null;return;}
  if(mood==null||URG.has(m)||URG.has(mood)){setMood(m);want=null;hold=now+25000;return;}
  if(m!==want){want=m;wantAt=now;return;}
  if(now-wantAt>=4000&&now>=hold){setMood(m);want=null;hold=now+25000;}}
// 설정 창의 '지금 음악'과 '다음 곡'(ui.js가 #ui-musNow, #ui-musNext를 그린다)
// 녹음 음악이면 '분위기: 곡 제목 (작곡가)'. 단과대 분위기 이름의 악기 설명(즉석 음악용)은 떼고 단과대 이름만
function showNow(){const el=document.getElementById("ui-musNow");if(el&&mood){const tx=moodName(mood);if(el.textContent!==tx){el.textContent=tx;el.title=tx;}}const nb=document.getElementById("ui-musNext");if(nb)nb.disabled=!mood;}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#ui-musNext");if(!b)return;unlock();nextSong();setTimeout(showNow,50);});

/* ───── 게임 상태 읽기 ───── */
let mo=null;
function watchDom(){
  // 알림 종류별 소리
  const T=document.getElementById("toasts");if(T)new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){const s=n.textContent||"";play(/quest complete|discovered/i.test(s)?"good":"toast");}}).observe(T,{childList:true});
  const C=document.getElementById("card");if(C){let was=C.hidden;new MutationObserver(()=>{if(C.hidden!==was){was=C.hidden;play(was?"close":"open");}}).observe(C,{attributes:true,attributeFilter:["hidden"]});}
  document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("button");if(b)play("click");},true);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",watchDom);else watchDom();

let crowdT=0,nearNpcs=0;
function tick(now){requestAnimationFrame(tick);if(document.hidden)return;const g=window.UWRPG?.audioState?.();if(!ctx||!g||!g.P)return;const dt=Math.min(0.1,(now-lastT)/1000||0);lastT=now;const t=ctx.currentTime;const P=g.P;
  const tmin=g.t,h=(tmin%1440)/60,hA=g.hAt?g.hAt(P.x,P.z):0,cd=g.camDist||60;
  // 음악 분위기
  moodT-=dt;if(moodT<=0){moodT=1;duckCalc();decide(pickMood(g,h));showNow();}
  // 건물 안이면 바깥 소리를 먹먹하게
  const inside=!!P.inside;muffle.frequency.setTargetAtTime(inside?700:18000,t,0.2);lpMusic?.frequency.setTargetAtTime(inside?7000:16000,t,0.3);
  if(inside!==prev.inside){if(prev.inside!==undefined)play("door");prev.inside=inside;}
  if(!!(g.SM&&g.SM.on)!==prev.smash){prev.smash=!!(g.SM&&g.SM.on);if(prev.smash)play("smashMode");}
  // 바람: 높을수록, 카메라가 멀수록
  const windV=clamp(0.05+(hA+40-40)/250+cd/600,0.04,0.45)*(0.75+0.25*Math.sin(now/2300)*Math.sin(now/970));amb.wind.g.gain.setTargetAtTime(windV,t,0.4);amb.wind.fl.frequency.setTargetAtTime(300+windV*500,t,0.5);
  // 사람 소리: 40m 안 NPC 수 (0.25초마다 갱신)
  crowdT-=dt;if(crowdT<=0){crowdT=0.25;let c=0;if(g.npcs)for(const n of g.npcs){if(n.vis&&Math.abs(n.x-P.x)<40&&Math.abs(n.z-P.z)<40)c++;}nearNpcs=c;}
  const day=h>=7&&h<22;amb.crowd.g.gain.setTargetAtTime(clamp(nearNpcs/14,0,1)*0.22*(inside?0.3:1)*(0.8+0.2*Math.sin(now/700)),t,0.6);
  // 새와 풀벌레
  birdT-=dt;if(birdT<=0){birdT=1.5+R()*5;if(h>=5.5&&h<18.5&&!inside)chirp((R()-0.5)*1.6,0.02+R()*0.03);}
  crT-=dt;if(crT<=0){crT=0.4+R()*1.2;if((h>=19.5||h<4.5)&&!inside)cricket((R()-0.5)*1.4,0.012+R()*0.012);}
  // 셔틀
  let bd=1e9,bb=null;if(g.buses)for(const b of g.buses){const d=Math.hypot(b.x-P.x,b.z-P.z);if(d<bd){bd=d;bb=b;}
    const w=b.wait>0,pw=prevWait.get(b);if(w&&!pw&&(d<90||P.riding===b))play("busDoor",P.riding===b?0:panOf(g,b.x,b.z),P.riding===b?1:clamp(1-d/90,0.2,1));prevWait.set(b,w);}
  const E=amb.engine;let ev=0;if(P.riding){ev=0.16;}else if(bb&&bd<130){ev=0.22*Math.pow(1-bd/130,2);}
  const moving=bb&&!(bb.wait>0);E.g.gain.setTargetAtTime(ev,t,0.3);E.o1.frequency.setTargetAtTime(moving?52:40,t,0.5);E.o2.frequency.setTargetAtTime(moving?78.5:60,t,0.5);E.lp.frequency.setTargetAtTime(moving?320:200,t,0.5);
  if(E.pan&&bb)E.pan.pan.setTargetAtTime(P.riding?0:panOf(g,bb.x,bb.z),t,0.2);
  // 발소리: 실제로 움직인 거리만큼
  if(!g.paused&&!P.inside&&!P.riding&&lastPos&&!prev.riding){const d=Math.hypot(P.x-lastPos[0],P.z-lastPos[1]);if(d>0&&d<5){stepAcc+=d;const run=d/Math.max(dt,0.001)>8.5;const stride=run?2.6:1.7;
      if(stepAcc>=stride){stepAcc=0;const vol=clamp(1.2-cd/150,0.25,1);step(run,(P.st<=0)?"grass":surface(g,P),vol);}}}
  lastPos=[P.x,P.z];prev.riding=P.riding;if(g.paused||P.riding)stepAcc=0;
}
// 바닥 재질: 경사가 크면 계단처럼, 버들골, 잔디는 풀
function surface(g,P){if(!g.hAt)return "road";const s=Math.abs(g.hAt(P.x+1,P.z)-g.hAt(P.x-1,P.z))+Math.abs(g.hAt(P.x,P.z+1)-g.hAt(P.x,P.z-1));if(s>0.9)return "stairs";
  const w=document.getElementById("where");if(w&&/lawn|grass|woodland/i.test(w.textContent))return "grass";return "road";}

window.__audio={S,cnt,set(k,v){if(["master","music","sfx","amb"].includes(k)){if(!Number.isFinite(v))return;v=clamp(v,0,1);}else if(["mute","chatSnd","college"].includes(k)){if(typeof v!=="boolean")return;}else return;S[k]=v;save();if(k==="mute"&&!v&&interacted)unlock();applyVol();},
  get engine(){return "gen";},play,smash,unlock,duck,get ducks(){return [...DUCK.keys()];},next:nextSong,renderMood,moods:Object.keys(MOODS2).concat(["smash","boss"]),moodName,_pick:pickMood,
  get ctx(){return ctx},get mood(){return mood},get song(){const p=players[players.length-1];return p&&p.song?{mood:p.mood,no:p.song.no,key:p.song.key,bpm:p.song.bpm,section:(p.song.bars[Math.floor(p.step/p.song.spb)]||{}).n}:null},get voices(){return voices.length}};
})();
