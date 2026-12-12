import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../systems/progression.js',import.meta.url),'utf8');
const {createProgress,DISTRICT_JOBS,createWanted}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
let stored=JSON.stringify({visited:['legacy'],cash:10,xp:20});
globalThis.localStorage={getItem:()=>stored,setItem:(_,value)=>{stored=value}};
const points=[...new Set([...DISTRICT_JOBS].sort((a,b)=>Number(!['quad-coffee','poster-panic'].includes(a.id))-Number(!['quad-coffee','poster-panic'].includes(b.id))).flatMap(j=>j.stops))].map((name,i)=>({name,x:i*100,z:0}));
let p=createProgress(points);
let checks=0;
const check=(condition,label)=>{assert.ok(condition,label);checks++};
const walk=(from,to)=>{const sign=Math.sign(to-from);for(let x=from;x!==to;x+=20*sign)p.update(1,{x,z:0});p.update(1,{x:to,z:0});};
check(p.state.cash===10&&p.state.xp===20&&p.state.visited.includes('legacy'),'legacy save');
check(DISTRICT_JOBS.every(j=>p.available(j)),'all fixture targets');
check(!createProgress([]).startJob('quad-coffee'),'missing mapped stop');
check(!p.startJob('unknown'),'unknown job');
check(p.startJob('quad-coffee')&&!p.startJob('poster-panic'),'one active job');
p.update(999,{x:400,z:0});
check(!p.job.pickedUp&&p.job.remaining===180,'timer waits for pickup');
p.update(0,points[0]);
check(!p.job.pickedUp,'pause');
p.update(1,points[0]);
check(p.job.pickedUp&&p.jobTarget===points[1],'pickup and guidance');
p.update(1,points[1]);
check(!p.job&&!Object.hasOwn(p.state.dispatch,'quad-coffee'),'teleport cancels');
p.startJob('quad-coffee');
walk(0,100);
check(p.jobTarget===points[2],'ordered checkpoint');
walk(100,200);
check(!p.job&&Object.hasOwn(p.state.dispatch,'quad-coffee'),'completion');
check(p.state.cash===10+25*4+35&&p.state.xp===20+100*4+60,'first reward and discovery both preserved');
const best=p.state.dispatch['quad-coffee'],cash=p.state.cash,xp=p.state.xp;
p=createProgress(points);
check(p.state.dispatch['quad-coffee']===best,'record restored');
p.startJob('quad-coffee');
walk(0,100);walk(100,200);
check(p.state.cash===cash&&p.state.xp===xp,'repeat no duplicate payout');
check(p.position.x===200,'actual moving target');
p.startJob('poster-panic');
p.update(1,points[2]);p.update(151,points[2]);
check(!p.job&&!Object.hasOwn(p.state.dispatch,'poster-panic'),'timeout');
p.startJob('poster-panic');
check(p.cancelJob()&&!p.job&&!p.cancelJob(),'cancel');
const w=createWanted();w.report('test');w.update(30);check(w.level===0,'existing wanted decay');

 // Fictional security cooldown uses simulation time, not wall-clock time.
 {
  const heat=createWanted();
  check(heat.notice===''&&heat.remaining===0,'no initial heat');
  heat.report('Unauthorized vehicle use');
  check(heat.level===1&&heat.remaining===30&&heat.notice.includes('Fictional security:'),'first report and countdown');
  heat.update(0);heat.update(-5);heat.update(NaN);heat.update(Infinity);
  check(heat.remaining===30,'pause and invalid elapsed ignored');
  heat.update(9.5);
  check(heat.remaining===20.5&&heat.notice.includes('21s'),'countdown rounds up');
  heat.report('Second report');heat.report('Third report');heat.report('Fourth report');
  check(heat.level===3&&heat.remaining===30&&heat.reason==='Fourth report','cap and reset on report');
  heat.update(35);
  check(heat.level===2&&heat.remaining===15,'carry elapsed across heat levels');
  heat.update(15);
  check(heat.level===1&&heat.remaining===20,'exact threshold');
  heat.update(20);
  check(heat.level===0&&heat.remaining===0&&heat.notice===''&&heat.reason==='','fully cooled');
  heat.report('Again');heat.report('Again');heat.report('Again');heat.update(70);
  check(heat.level===0&&heat.remaining===0,'large elapsed clears all levels');
  heat.report('Reset');heat.reset();
  check(!heat.level&&!heat.remaining&&!heat.notice,'manual reset clears UI');
 }

console.log('District dispatch:',checks,'checks passed');

// Medal, round-trip checkpoint, and district reputation regressions.
await import('../tests/district-dispatch.mjs');


 // Exercise the actual entrypoint's vehicle interaction functions with an isolated
 // engine stub; no renderer, network or player records are needed.
 const entrypoint=readFileSync(new URL('../game.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
 const resetSource=entrypoint.slice(entrypoint.indexOf("let exitFeedback="),entrypoint.indexOf("reset();\ndocument.querySelector('#reset')"));
 const interactSource=entrypoint.slice(entrypoint.indexOf("function fleet()"),entrypoint.indexOf("action.onclick=interact"));
 const {exitPoints,pose,contains}=await import('../systems/ground-contact.js');
 const runVehicleInteraction=new Function('exitPoints','pose','contains',`
 const city=null,seattleTraffic=null;
 let now=0,loaded=true,campusUI=null,walkingBridge=null,active=null,speed=0,yaw=0,blockedValue=false,cancel=0;
 const performance={now:()=>now},progress={cancelJob(){cancel++}},wanted={reset(){},report(){}},spawn=[0,0],height=()=>0,movementHeight=()=>3,blocked=()=>blockedValue,orbit={yaw:0},player={visible:true,position:{set(x,y,z){Object.assign(this,{x,y,z})}}},cars=[];
 const car=d=>({position:{x:d,z:0,distanceTo(){return d}},rotation:{y:0},userData:{spec:{width:1.84,length:4.55}}});
 ${resetSource}
 ${interactSource}
 let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};
 cars.push(car(4),car(1));interact();check(active===cars[1],'nearest car');
 speed=3;interact();check(active&&vehicleExitHint(now)==='Slow down to exit.','moving exit');
 now=2501;check(vehicleExitHint(now)==='','feedback expires');
 speed=-3;interact();check(vehicleExitHint(now)==='Slow down to exit.','reverse exit');
 speed=0;check(vehicleExitHint(now)==='','clears when stopped');
 blockedValue=true;interact();check(active&&vehicleExitHint(now).includes('No clear exit'),'blocked exit');
 blockedValue=false;interact();check(!active&&player.visible&&player.position.y===3.85,'terrain-aware exit');
 loaded=false;interact();check(!active,'loading guard');
 loaded=true;campusUI={paused:true};interact();check(!active,'menu guard');
 campusUI=null;interact();reset();check(!active&&cancel===1&&vehicleExitHint(now)==='','reset cancels dispatch');
 return n;`);
 assert.equal(runVehicleInteraction(exitPoints,pose,contains),10);
 console.log('Vehicle interaction and reset: 10 checks passed');
