import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run({LORE,RALLIES,mountCodex,routeProg,nextRallyCard},assert){
 const route=RALLIES.find(r=>r.id==='campus-first-shift');assert.ok(route);assert.equal(route.stops.length,3);
 const cards=route.stops.map(id=>LORE.find(c=>c.id===id));assert.equal(new Set(LORE.map(c=>c.id)).size,LORE.length);
 const landmarks=cards.map(c=>({name:c.place}));for(const card of cards){assert.ok(card.source.startsWith('https://'));assert.ok(card.options[card.answer]);assert.ok(card.place);}
 assert.deepEqual(cards.map(c=>c.place),['Husky Union Building','Odegaard Undergraduate Library','Mary Gates Hall']);assert.ok(route.story.startsWith('Fictional activity:'));assert.equal(nextRallyCard(route,{},landmarks).id,cards[0].id);assert.equal(nextRallyCard(route,{},landmarks.slice(1)).id,cards[1].id);assert.equal(nextRallyCard(route,{[cards[0].id]:true,[cards[1].id]:true},landmarks).id,cards[2].id);assert.equal(nextRallyCard(route,{},[]),null);
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent='';}setAttribute(k,v){this[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}showModal(){this.open=true}close(){this.open=false}focus(){document.activeElement=this}click(){if(!this.disabled)this.onclick?.()}contains(el){return this===el||this.children.some(c=>c.contains(el))}}
 const oldDoc=globalThis.document,oldStorage=globalThis.localStorage;
 try{const doc={body:new El('body'),createElement:t=>new El(t)};globalThis.document=doc;const KEY='uw-campus-codex-v1',store=new Map([[KEY,JSON.stringify({founding:true,'future-card':true})]]);globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const progress={state:{visited:[]}},ui=mountCodex({progress,landmarks});ui.open();const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];const button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
 button('Campus quests').click();button('Follow '+route.name).click();assert.equal(ui.nextTarget.name,cards[0].place);
 button('Next quest step').click();button(cards[0].options[cards[0].answer]).click();assert.equal(ui.count,1);
 for(const card of cards){progress.state.visited.push(card.place);button('Next quest step').click();assert.equal(doc.activeElement.textContent,card.title);button(card.options[(card.answer+1)%card.options.length]).click();assert.ok(!JSON.parse(store.get(KEY))[card.id]);button(card.options[card.answer]).click();assert.equal(JSON.parse(store.get(KEY))[card.id],true);}
 const saved=JSON.parse(store.get(KEY));assert.equal(routeProg(route,saved),3);assert.equal(ui.count,4);assert.equal(ui.nextTarget,null);assert.equal(saved.founding,true);assert.equal(saved['future-card'],true);assert.ok(button('Next quest step').hidden);
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('First Shift rally passed');
