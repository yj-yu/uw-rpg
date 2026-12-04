// Exercise real progression code with synthetic positions and localStorage.
import assert from 'node:assert/strict';
import {DISTRICT_JOBS,dispatchMedal,districtReputation,createProgress} from '../systems/progression.js';
const storage=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
const j=DISTRICT_JOBS.find(x=>x.id==='ave-loop');
let checks=0;
const eq=(a,b)=>{assert.equal(a,b);checks++};
eq(dispatchMedal(j,420),'Bronze');
eq(dispatchMedal(j,315),'Silver');
eq(dispatchMedal(j,210),'Gold');
eq(dispatchMedal(j,421),null);
eq(dispatchMedal(j,NaN),null);
eq(dispatchMedal(j,-1),null);
const pts=j.stops.slice(0,3).map((name,i)=>({name,x:i*100,z:0}));
let p=createProgress(pts);
eq(p.startJob(j.id),true);
eq(p.startJob(j.id),false);
function run(p,dt){
 p.update(.1,pts[0]);
 for(let x=10;x<=100;x+=10)p.update(dt,{x,z:0});
 for(let x=110;x<=200;x+=10)p.update(dt,{x,z:0});
 for(let x=190;x>=0;x-=10)p.update(dt,{x,z:0});
}
run(p,11);
eq(p.job,null);
eq(dispatchMedal(j,p.state.dispatch[j.id]),'Bronze');
eq(districtReputation(p.state.dispatch,j.district),1);
const cash=p.state.cash,xp=p.state.xp;
eq(p.startJob(j.id),true);
run(p,2);
eq(dispatchMedal(j,p.state.dispatch[j.id]),'Gold');
eq(districtReputation(p.state.dispatch,j.district),3);
eq(p.state.cash,cash);
eq(p.state.xp,xp);
p=createProgress(pts);
eq(districtReputation(p.state.dispatch,j.district),3);
eq(p.startJob(j.id),true);
p.update(.1,pts[0]);p.update(.1,pts[2]);
eq(p.job,null);
eq(districtReputation(p.state.dispatch,j.district),3);
eq(createProgress(pts.slice(0,2)).available(j),false);
console.log('District dispatch: '+checks+' assertions passed');

// University Village uses the same ordered checkpoints and existing v1 save.
{
 const v=DISTRICT_JOBS.find(x=>x.id==='village-receipts');
 const a={name:v.stops[0],x:0,z:0},b={name:v.stops[1],x:100,z:0};
 storage.clear();let q=createProgress([a,b]);
 eq(q.startJob(v.id),true);q.update(1,a);eq(q.job.next,b.name);
 for(let x=10;x<=100;x+=10)q.update(1,{x,z:0});
 eq(q.job.next,a.name);eq(q.state.dispatch[v.id],undefined);
 for(let x=90;x>=0;x-=10)q.update(1,{x,z:0});
 eq(q.job,null);eq(districtReputation(q.state.dispatch,v.district),3);
 const cash=q.state.cash,xp=q.state.xp;
 q=createProgress([a,b]);eq(q.state.cash,cash);eq(q.state.xp,xp);
 eq(districtReputation(q.state.dispatch,v.district),3);
 eq(createProgress([b]).available(v),false);
}

// Adjacent real anchors can be closer than the old 48 m combined radius.
// A player standing still in the overlap must not clear both checkpoints.
{
 storage.clear();
 const j=DISTRICT_JOBS.find(x=>x.id==='trail-mixup');
 const a={name:j.stops[0],x:0,z:0},b={name:j.stops[1],x:18,z:0};
 let p=createProgress([a,b]);
 eq(p.startJob(j.id),true);
 p.update(1,a);eq(p.job.next,b.name);
 for(let i=0;i<5;i++)p.update(1,a);
 eq(p.job.next,b.name);eq(p.state.dispatch[j.id],undefined);
 p.update(1,{x:9,z:0});eq(p.job.next,b.name);
 p.update(1,b);eq(p.job.next,a.name);
 p.update(1,b);eq(p.job.next,a.name);
 p.update(1,a);eq(p.job,null);
 eq(districtReputation(p.state.dispatch,j.district),3);
 eq(createProgress([a,{...b,x:0}]).available(j),false);
 eq(createProgress([a,{...b,x:2}]).available(j),false);
 eq(createProgress([a]).startJob(j.id),false);
}
console.log('District dispatch total: '+checks+' assertions passed');

 // Ai2 dispatch reuses the mapped district targets; a missing target disables the job.
 {
  storage.clear();
  const j=DISTRICT_JOBS.find(x=>x.id==='ai2-field-notes');
  const points=[...new Set(j.stops)].map((name,i)=>({name,x:100*i,z:0}));
  let p=createProgress(points);
  eq(j.stops.length,4);
  eq(p.available(j),true);
  eq(createProgress(points.slice(0,2)).available(j),false);
  eq(p.startJob(j.id),true);
  p.update(1,points[0]);
  eq(p.job.next,points[1].name);
  for(let x=10;x<=100;x+=10)p.update(1,{x,z:0});
  eq(p.job.next,points[2].name);
  for(let x=110;x<=200;x+=10)p.update(1,{x,z:0});
  eq(p.job.next,points[0].name);
  eq(p.state.dispatch[j.id],undefined);
  for(let x=190;x>=0;x-=10)p.update(1,{x,z:0});
  eq(p.job,null);
  eq(districtReputation(p.state.dispatch,j.district),3);
  eq(p.state.cash,3*25+j.cash);
  eq(p.state.xp,3*100+j.xp);
  p=createProgress(points);
  eq(districtReputation(p.state.dispatch,j.district),3);
  eq(p.startJob(j.id),true);
  p.update(1,points[0]);p.update(1,points[2]);
  eq(p.job,null);
  eq(p.state.cash,3*25+j.cash);
 }
 console.log('District dispatch including Ai2: '+checks+' assertions passed');

// Citation Needed uses existing exterior anchors; active guidance wins over
// discovery notifications, including an unrelated landmark along the route.
{
 storage.clear();
 const j=DISTRICT_JOBS.find(x=>x.id==='citation-needed');
 const pts=[...new Set(j.stops)].map((name,i)=>({name,x:100*i,z:0}));
 pts.push({name:'Unrelated landmark',x:50,z:0});
 let p=createProgress(pts);
 eq(p.startJob(j.id),true);
 eq(p.notice.includes('1/4'),true);
 p.update(1,pts[0]);eq(p.notice.includes('2/4'),true);
 eq(p.notice.includes(pts[1].name),true);
 p.update(1,{x:25,z:0});p.update(1,pts[3]);
 eq(p.state.visited.includes(pts[3].name),true);
 eq(p.notice.includes('2/4'),true);
 eq(p.notice.includes(pts[1].name),true);
 p.update(0,pts[1]);eq(p.job.next,pts[1].name);
 for(let x=60;x<=100;x+=10)p.update(1,{x,z:0});
 eq(p.notice.includes('3/4'),true);
 for(let x=110;x<=200;x+=10)p.update(1,{x,z:0});
 eq(p.notice.includes('4/4'),true);
 for(let x=190;x>=0;x-=10)p.update(1,{x,z:0});
 eq(p.job,null);eq(p.notice.includes('Dispatch complete!'),true);
 eq(districtReputation(p.state.dispatch,j.district),3);
 const cash=p.state.cash,xp=p.state.xp;
 eq(cash,4*25+j.cash);eq(xp,4*100+j.xp);
 p=createProgress(pts);eq(p.state.cash,cash);eq(p.state.xp,xp);
 eq(p.startJob(j.id),true);eq(p.cancelJob(),true);
 eq(p.notice.includes('Dispatch cancelled'),true);
 eq(createProgress(pts.slice(0,2)).available(j),false);
}
console.log('District dispatch with library loop and HUD: '+checks+' assertions passed');

// Checkpoint acknowledgement never obscures the timer or next stop and expires
// on simulation time (menus already pause dispatch). A new job starts clean.
{
 storage.clear();
 const j=DISTRICT_JOBS.find(x=>x.id==='trail-mixup');
 const a={name:j.stops[0],x:0,z:0},b={name:j.stops[1],x:100,z:0};
 const p=createProgress([a,b]);
 eq(p.startJob(j.id),true);
 eq(p.notice.includes('Package collected'),false);
 p.update(1,a);
 eq(p.notice.includes('Package collected'),true);
 eq(p.notice.includes('2/3'),true);
 eq(p.notice.includes(b.name),true);
 p.update(0,a);eq(p.notice.includes('Package collected'),true);
 p.update(3,a);eq(p.notice.includes('Package collected'),false);
 for(let x=10;x<=80;x+=10)p.update(1,{x,z:0});
 eq(p.notice.includes('Split 11.0s'),true);
 eq(p.notice.includes('3/3'),true);
 eq(p.notice.includes(a.name),true);
 p.update(3,{x:80,z:0});eq(p.notice.includes('Split '),false);
 eq(p.cancelJob(),true);
 eq(p.startJob(j.id),true);
 eq(p.notice.includes('Split '),false);
}
console.log('District dispatch with checkpoint splits: '+checks+' assertions passed');

// Cross-district shopping dispatch: no new coordinates, missing targets fail closed,
// timeout is unrewarded, replay only improves the existing best-time record.
{
 storage.clear();
 const j=DISTRICT_JOBS.find(x=>x.id==='bag-to-the-future');
 const pts=[...new Set(j.stops)].map((name,i)=>({name,x:i*100,z:0}));
 const p=createProgress(pts);
 eq(j.district,'University Village');eq(j.stops.length,4);
 eq(createProgress(pts.slice(0,2)).startJob(j.id),false);
 eq(p.startJob(j.id),true);p.update(1,pts[0]);
 eq(p.job.next,pts[1].name);
 p.update(j.seconds+1,pts[0]);eq(p.job,null);
 eq(p.state.dispatch[j.id],undefined);eq(p.state.cash,25);
 function loop(dt){
  eq(p.startJob(j.id),true);p.update(1,pts[0]);
  for(let x=10;x<=100;x+=10)p.update(dt,{x,z:0});
  eq(p.job.next,pts[2].name);
  for(let x=110;x<=200;x+=10)p.update(dt,{x,z:0});
  eq(p.job.next,pts[0].name);
  for(let x=190;x>=0;x-=10)p.update(dt,{x,z:0});
  eq(p.job,null);
 }
 loop(12);eq(dispatchMedal(j,p.state.dispatch[j.id]),'Silver');
 const cash=p.state.cash,xp=p.state.xp,best=p.state.dispatch[j.id];
 eq(cash,3*25+j.cash);eq(xp,3*100+j.xp);
 loop(2);eq(dispatchMedal(j,p.state.dispatch[j.id]),'Gold');
 eq(p.state.dispatch[j.id]<best,true);eq(p.state.cash,cash);eq(p.state.xp,xp);
 const restored=createProgress(pts);eq(restored.state.dispatch[j.id],p.state.dispatch[j.id]);
 eq(districtReputation(restored.state.dispatch,j.district),3);
}
console.log('District dispatch with village shopping loop: '+checks+' assertions passed');

 // Replay against a personal best using the same v1 save and HUD.
 {
  storage.clear();
  const j=DISTRICT_JOBS.find(x=>x.id==='trail-mixup');
  const a={name:j.stops[0],x:0,z:0},b={name:j.stops[1],x:100,z:0};
  let p=createProgress([a,b]);
  function runReplay(dt){
   eq(p.startJob(j.id),true);p.update(1,a);
   for(let x=10;x<=100;x+=10)p.update(dt,{x,z:0});
   for(let x=90;x>=0&&p.job;x-=10)p.update(dt,{x,z:0});
   eq(p.job,null);
  }
  runReplay(3);const first=p.state.dispatch[j.id],cash=p.state.cash,xp=p.state.xp;
  eq(p.notice.includes('New personal best'),false);
  eq(p.startJob(j.id),true);eq(p.notice.includes('PB '+first.toFixed(1)+'s'),true);
  p.update(1,a);eq(p.notice.includes('PB '+first.toFixed(1)+'s'),true);p.cancelJob();
  runReplay(1);const best=p.state.dispatch[j.id];
  eq(best<first,true);eq(p.notice.includes('New personal best!'),true);
  eq(p.notice.includes((first-best).toFixed(1)+'s faster'),true);
  eq(p.state.cash,cash);eq(p.state.xp,xp);
  runReplay(1);eq(p.notice.includes('Personal best matched'),true);
  runReplay(4);eq(p.notice.includes('Best '+best.toFixed(1)+'s'),true);
  eq(p.state.dispatch[j.id],best);eq(p.state.cash,cash);eq(p.state.xp,xp);
  p=createProgress([a,b]);eq(p.startJob(j.id),true);eq(p.notice.includes('PB '+best.toFixed(1)+'s'),true);
 }
 console.log('District dispatch with personal best feedback: '+checks+' assertions passed');
