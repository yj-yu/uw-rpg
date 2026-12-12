import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run({LORE,RALLIES,nextRallyCard,routeProg,mountCodex,matchesCodexCard},assert){
 const route=RALLIES.find(r=>r.id==='blossom-field-notebook');
 assert.ok(route);assert.equal(route.stops.length,3);assert.ok(route.story.startsWith('Fictional activity:'));
 const cards=route.stops.map(id=>LORE.find(c=>c.id===id));
 assert.equal(new Set(LORE.map(c=>c.id)).size,LORE.length);
 assert.equal(new Set(RALLIES.map(r=>r.id)).size,RALLIES.length);
 const places=['The Quad','Mary Gates Hall','The Ave'];
 const landmarks=places.map((name,i)=>({name,x:i+1,z:i+2}));
 const key='uw-campus-codex-v1',active='uw-campus-codex-active-v1';
 for(const [i,c] of cards.entries()){
  assert.equal(c.place,places[i]);assert.equal(c.options.length,3);assert.equal(c.answer,i);assert.ok(c.source.startsWith('https://'));assert.ok(matchesCodexCard(c,{},true,c.title,'all','all'));
 }
 assert.equal(nextRallyCard(route,{},landmarks),cards[0]);assert.equal(nextRallyCard(route,{},landmarks.slice(1)),cards[1]);assert.equal(nextRallyCard(route,{},[]),null);assert.equal(routeProg(route,{}),0);
 class El{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent='';}
  setAttribute(k,v){this[k]=v} append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els} showModal(){this.open=true}
  close(){this.open=false} focus(){document.activeElement=this}
  contains(el){return this===el||this.children.some(c=>c.contains(el))}
 }
 const oldDoc=globalThis.document,oldStorage=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};globalThis.document=doc;
  const store=new Map([[key,JSON.stringify({founding:true,'future-compatible':true})]]);
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const progress={state:{visited:[]}};
  const ui=mountCodex({progress,landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>{const e=all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);assert.ok(e);return e;};
  button('Campus quests').onclick();button('Follow '+route.name).onclick();
  assert.equal(store.get(active),route.id);
  for(const [i,c] of cards.entries()){
   assert.equal(ui.nextTarget,landmarks[i]);button('Next quest step').onclick();
   assert.ok(all(root).some(e=>e.tagName==='H3'&&e.textContent===c.title));
   button(c.options[(c.answer+1)%3]).onclick();assert.equal(JSON.parse(store.get(key))[c.id],undefined);
   button(c.options[c.answer]).onclick();assert.equal(JSON.parse(store.get(key))[c.id],undefined);
   progress.state.visited.push(c.place);
   button(c.options[c.answer]).onclick();assert.equal(JSON.parse(store.get(key))[c.id],true);assert.equal(ui.count,i+2);
   button('Back to quest list').onclick();
  }
  assert.equal(ui.nextTarget,null);assert.equal(routeProg(route,JSON.parse(store.get(key))),3);assert.equal(JSON.parse(store.get(key)).founding,true);assert.equal(JSON.parse(store.get(key))['future-compatible'],true);assert.equal(store.size,2);
  const row=all(root).find(e=>e.children[0]?.textContent===route.name);
  const stop=all(row).find(e=>e.tagName==='BUTTON'&&e.textContent==='Stop following');assert.ok(stop);stop.onclick();assert.equal(store.get(active),'');
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage;}
}
run(codex,assert);
console.log('Blossom Field Notebook passed');
