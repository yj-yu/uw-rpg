import {readFileSync} from 'node:fs';
const api=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8')).toString('base64'));
const count=(()=>{
const {LORE,RALLIES,routeProg,nextRallyCard,mountCodex,dailyCampusSpotlight}=api;
const ids=["symposium-2026-mary-gates","symposium-2026-allen-gallery","symposium-2026-meany-stage"];
const route=RALLIES.find(r=>r.id==='research-showcase-circuit');
let checks=0;
const check=(v,m)=>{if(!v)throw Error(m);checks++};
check(JSON.stringify(route.stops)===JSON.stringify(ids),'route order');
check(route.story.startsWith('Fictional activity:'),'fictional label');
check(new Set(LORE.map(c=>c.id)).size===LORE.length,'unique card ids');
check(new Set(RALLIES.map(r=>r.id)).size===RALLIES.length,'unique route ids');
const cards=ids.map(id=>LORE.find(c=>c.id===id));
const landmarks=cards.map((c,i)=>({name:c.place,x:i*100,z:i*100}));
for(const c of cards){
 check(c.source.startsWith('https://'),'source');
 check(c.options.length===3&&c.options[c.answer],'valid quiz');
 check(LORE.some(other=>other.id!==c.id&&other.place===c.place),'reused landmark');
 const pool=LORE.filter(other=>other.place===c.place&&!other.fiction&&other.source);
 const seen=new Set(pool.map((_,i)=>dailyCampusSpotlight([{name:c.place}],new Date(Date.UTC(2026,11,1+i,20))).card.id));
 check(seen.has(c.id),'daily rotation includes new card');
}
check(routeProg(route,{})===0,'empty route');
check(nextRallyCard(route,{},[])===null,'no mapped stop');
check(nextRallyCard(route,{},landmarks.slice(1)).id===ids[1],'skip unavailable');
class El{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
 setAttribute(k,v){this[k]=v}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false}
 focus(){document.activeElement=this}
 addEventListener(){}
}
const store=new Map([['uw-campus-codex-v1',JSON.stringify({founding:true,'future-card':true})]]);
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
globalThis.document={body:new El('body'),createElement:t=>new El(t)};
const progress={state:{visited:[]}};
let ui=mountCodex({progress,landmarks});ui.open();
const all=e=>[e,...e.children.flatMap(all)];
const press=t=>{const b=all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent===t&&!e.hidden);check(b&&!b.disabled,'button '+t);b.onclick()};
const has=t=>all(document.body.children.at(-1)).some(e=>e.textContent.includes(t));
press('Campus quests');press('Follow '+route.name);
for(const c of cards){
 check(ui.nextTarget.name===c.place,'next target '+c.id);
 press('Next quest step');
 check(has('Real campus fact:'),'real fact label');
 press(c.options[(c.answer+1)%3]);check(has('Not quite'),'wrong answer');
 press(c.options[c.answer]);check(has('Visit '+c.place),'visit gate');
 check(!JSON.parse(store.get('uw-campus-codex-v1'))[c.id],'no premature award');
 progress.state.visited.push(c.place);
 press(c.options[c.answer]);check(JSON.parse(store.get('uw-campus-codex-v1'))[c.id]===true,'persist new stamp');
 const count=ui.count;press(c.options[c.answer]);check(ui.count===count,'no duplicate stamp');
}
check(ui.nextTarget===null,'clear next destination');
check(has('Quest complete!'),'completion feedback');
check(ui.count===4,'known stamp count');
const saved=JSON.parse(store.get('uw-campus-codex-v1'));
check(saved.founding&&saved['future-card'],'preserve old and future IDs');
ui=mountCodex({progress,landmarks});ui.open();
check(ui.count===4&&ui.nextTarget===null,'reload preserves progress');
return checks;
})();
console.log(count+' research showcase circuit checks passed');
