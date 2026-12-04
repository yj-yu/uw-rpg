// Reuse the existing SNU-derived route/stamp UI and UW OSM target adapter.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LORE,RALLIES,routeProg,nextRallyCard,matchesCodexCard,mountCodex} from '../systems/campus-codex.js';
import {CODEX_SITES,appendCodexTargets,publicGroundStop} from '../systems/codex-targets.js';
const world=JSON.parse(readFileSync(new URL('../data/world.json',import.meta.url),'utf8'));
let count=0;
const check=(ok,msg)=>{assert.ok(ok,msg);count++};
const ids=['allen-library-legacy','mary-gates-advising','meany-stages'];
const route=RALLIES.find(r=>r.id==='campus-resource-rally');
check(route?.stops.join(',')===ids.join(','),'Route order');
check(new Set(LORE.map(c=>c.id)).size===LORE.length,'Unique card IDs');
check(new Set(RALLIES.map(r=>r.id)).size===RALLIES.length,'Unique route IDs');
function inside(x,z,ring){
 let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const [a,c]=ring[i],[d,e]=ring[j];
 if((c>z)!==(e>z)&&x<(d-a)*(z-c)/(e-c)+a)hit=!hit;
 }return hit;
}
const obstacles=world.buildings.filter(b=>b.points?.length>=3).map(b=>{
 const xs=b.points.map(p=>p[0]),zs=b.points.map(p=>p[1]);
 return {ring:b.points,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
});
// Building portion of game.js blocked(): five-point clearance; this offline
// test does not include terrain wetness, bounds or supplemental footprint holes.
const blocked=(x,z,r=.4)=>obstacles.some(b=>x+r>=b.minX&&x-r<=b.maxX&&z+r>=b.minZ&&z-r<=b.maxZ&&[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(([px,pz])=>inside(px,pz,b.ring)));
const landmarks=[];appendCodexTargets(landmarks,world,blocked);
for(const id of ids){
 const c=LORE.find(c=>c.id===id),site=CODEX_SITES.find(s=>s.name===c.place);
 const p=landmarks.find(l=>l.name===c.place),b=world.buildings.find(b=>String(b.id)===String(site.id));
 check(b?.tags.name===c.place,id+' exact building');
 check(!!p&&p.osmId===site.id,id+' mapped stop');
 check(!blocked(p.x,p.z,1),id+' outside buildings');
 const road=world.roads.find(r=>r.id===p.roadId);
 check(!!road&&publicGroundStop(road.tags),id+' public ground path');
 check(road.points.slice(1).some((q,i)=>{const a=road.points[i],dx=q[0]-a[0],dz=q[1]-a[1],l=dx*dx+dz*dz;if(!l)return false;const t=((p.x-a[0])*dx+(p.z-a[1])*dz)/l;return t>=-1e-8&&t<=1+1e-8&&Math.hypot(p.x-a[0]-dx*t,p.z-a[1]-dz*t)<1e-6}),id+' on mapped path');
 check(c.answer>=0&&c.answer<c.options.length,id+' valid answer');
 check(c.source.startsWith('https://'),id+' source');
 check(matchesCodexCard(c,{},true,c.title,'ready',c.category),id+' searchable ready');
 check(!matchesCodexCard(c,{},false,'','ready','all'),id+' not ready before visit');
}
const stamps={};
check(routeProg(route,stamps)===0,'Empty route');
check(nextRallyCard(route,stamps,landmarks)?.id===ids[0],'First mapped stop');
check(nextRallyCard(route,stamps,landmarks.filter(p=>p.name!=='Allen Library'))?.id===ids[1],'Unavailable stop skipped');
for(const id of ids){check(nextRallyCard(route,stamps,landmarks)?.id===id,'Next unfinished stop');stamps[id]=true;}
check(routeProg(route,stamps)===3,'Completed route');
check(nextRallyCard(route,stamps,landmarks)===null,'No next stop');
class El{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;this.hidden=false;}
 append(...els){this.children.push(...els);}
 replaceChildren(...els){this.children=els;}
 setAttribute(){}
 showModal(){this.open=true;}
 close(){this.open=false;}
 focus(){}
}
const body=new El('body'),store=new Map([['uw-campus-codex-v1',JSON.stringify({founding:true,'foreign-valid-stamp':true})]]);
globalThis.document={body,createElement:tag=>new El(tag)};
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const progress={state:{visited:[]}},codex=mountCodex({progress,landmarks});
const all=e=>[e,...e.children.flatMap(all)];
const button=text=>all(body).find(e=>e.tag==='button'&&e.textContent===text);
const card=LORE.find(c=>c.id===ids[0]);
codex.open();
check(codex.count===1,'Old stamp retained');
button('Campus quests').onclick();button('Follow '+route.name).onclick();
check(codex.nextTarget?.name===card.place,'Follow uses mapped target');
button(card.title).onclick();button(card.options[(card.answer+1)%3]).onclick();
check(codex.count===1,'Wrong answer does not stamp');
button(card.options[card.answer]).onclick();
check(codex.count===1,'Correct answer without visit does not stamp');
progress.state.visited.push(card.place);button(card.options[card.answer]).onclick();
check(codex.count===2,'Correct answer after visit stamps');
check(codex.nextTarget?.name==='Mary Gates Hall','Next target advances');
const saved=JSON.parse(store.get('uw-campus-codex-v1'));
check(saved.founding&&saved['foreign-valid-stamp']&&saved[card.id],'Old and unknown stamps retained');
button(card.options[card.answer]).onclick();
check(codex.count===2,'Repeated answer idempotent');

 // Invalid footprint geometry or a collapsed road must not invent a discovery stop.
 const fixtureBuilding={id:26447602,tags:{name:'Odegaard Undergraduate Library'},points:[[0,0],[10,0],[10,10],[0,10]]};
 const fixtureRoad={id:900,tags:{highway:'footway'},points:[[4,-3],[4,-3]]};
 const validRoad={id:901,tags:{highway:'footway'},points:[[0,-7],[10,-7]]};
 const fixtureWorld={origin:world.origin,buildings:[fixtureBuilding],roads:[fixtureRoad,validRoad]};
 const fixtureStops=[];
 appendCodexTargets(fixtureStops,fixtureWorld,()=>false);
 check(fixtureStops.length===1&&fixtureStops[0].roadId===901,'Collapsed road cannot beat valid path');
 for(const points of [[[0,0],[5,0],[10,0]],[[0,0],null,[10,10]],[[0,0],[10,0],[Infinity,10]]]){
  const bad=[];
  appendCodexTargets(bad,{...fixtureWorld,buildings:[{...fixtureBuilding,points}]},()=>false);
  check(bad.length===0,'Malformed or collapsed footprint ignored');
 }
 const noPath=[];appendCodexTargets(noPath,{...fixtureWorld,roads:[fixtureRoad]},()=>false);
 check(noPath.length===0,'Collapsed-only road cannot produce a stamp location');

console.log('Campus resource rally assertions passed:',count);
