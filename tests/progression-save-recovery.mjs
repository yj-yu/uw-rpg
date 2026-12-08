// Run: node tests/progression-save-recovery.mjs
// Exercise the actual game module with synthetic coordinates and isolated storage.
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../systems/progression.js',import.meta.url),'utf8');
const {DISTRICT_JOBS,createProgress}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const key='uw-rpg-exploration-v1',store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const j=DISTRICT_JOBS.find(x=>x.id==='purple-friday');
const points=j.stops.map((name,i)=>({name,x:30*i,z:0}));
function seed(value){store.set(key,JSON.stringify(value));}
let count=0;
function eq(a,b,label){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(label+': '+JSON.stringify(a)+' != '+JSON.stringify(b));count++;}
seed({visited:null,cash:100,xp:250,dispatch:{[j.id]:25}});
let p=createProgress(points);
eq(p.state.dispatch[j.id],25,'preserve completed dispatch');
eq(p.state.cash,100,'preserve cash');eq(p.state.xp,250,'preserve XP');
eq(p.state.visited,[],'recover invalid discovery list');
eq(p.startJob(j.id),true,'start replay');
for(const point of points)p.update(1,point);
eq(p.job,null,'complete replay');
eq(p.state.cash,175,'only new discovery cash');
eq(p.state.xp,550,'only new discovery XP');
eq(p.state.dispatch[j.id],2,'improve best');
p=createProgress(points);eq(p.state.dispatch[j.id],2,'reload best');eq(p.state.cash,175,'reload cash');
seed({visited:[points[0].name,points[0].name,17],cash:-5,xp:'999',dispatch:{[j.id]:j.seconds+1,unknown:1}});
p=createProgress(points);eq(p.state.visited,[points[0].name],'deduplicate visits');eq(p.state.cash,0,'invalid cash');eq(p.state.xp,0,'invalid XP');eq(p.state.dispatch,{},'invalid ledger');
seed({visited:[],cash:8,xp:9,dispatch:{[j.id]:0}});p=createProgress(points);eq(p.state.dispatch[j.id],0,'zero PB valid');
store.set(key,'{');p=createProgress(points);eq(p.state,{visited:[],cash:0,xp:0,dispatch:{}},'malformed JSON');

console.log(count+' progression save recovery checks passed.');
