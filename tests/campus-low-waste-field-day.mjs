import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run({LORE,RALLIES,nextRallyCard,routeProg,mountCodex},assert){
 const route=RALLIES.find(r=>r.id==='low-waste-field-day');
 assert.ok(route);
 const cards=route.stops.map(id=>LORE.find(c=>c.id===id));
 assert.equal(cards.length,3);
 assert.equal(new Set(LORE.map(c=>c.id)).size,LORE.length);
 assert.equal(new Set(RALLIES.map(r=>r.id)).size,RALLIES.length);
 assert.ok(route.story.startsWith('Fictional activity:'));
 const landmarks=cards.map(c=>({name:c.place}));
 for(const c of cards){assert.equal(c.category,'Sustainability');assert.ok(c.source.startsWith('https://'));assert.ok(c.options[c.answer]);}
 assert.equal(nextRallyCard(route,{},landmarks).id,cards[0].id);
 assert.equal(nextRallyCard(route,{},landmarks.slice(1)).id,cards[1].id);
 assert.equal(nextRallyCard(route,{},[]),null);
 class El{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent='';}
  setAttribute(k,v){this[k]=v}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){document.activeElement=this}
  contains(el){return this===el||this.children.some(c=>c.contains(el))}
 }
 const oldDoc=globalThis.document,oldStorage=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};
  globalThis.document=doc;
  const store=new Map([['uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true})]]);
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const visited=[],ui=mountCodex({progress:{state:{visited}},landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const row=()=>all(root).find(e=>e.children[0]?.textContent===route.name);
  assert.equal(ui.count,1);
  button('Campus quests').onclick();
  assert.ok(row());
  all(row()).find(e=>e.textContent==='Follow '+route.name).onclick();
  assert.equal(ui.nextTarget.name,cards[0].place);
  for(let i=0;i<cards.length;i++){
   const c=cards[i];
   if(i===0)all(row()).find(e=>e.textContent===c.title).onclick();
   else button('Next rally stop: '+c.title).onclick();
   assert.ok(all(root).some(e=>e.tagName==='H3'&&e.textContent===c.title));
   assert.ok(all(root).some(e=>e.tagName==='A'&&e.href===c.source));
   button(c.options[c.answer]).onclick();
   assert.equal(ui.count,1+i);
   visited.push(c.place);
   button(c.options[(c.answer+1)%c.options.length]).onclick();
   assert.equal(ui.count,1+i);
   button(c.options[c.answer]).onclick();
   assert.equal(ui.count,2+i);
   button(c.options[c.answer]).onclick();
   assert.equal(ui.count,2+i);
   assert.equal(ui.nextTarget?.name,cards[i+1]?.place);
  }
  assert.equal(ui.nextTarget,null);
  assert.equal(routeProg(route,JSON.parse(store.get('uw-campus-codex-v1'))),3);
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));
  assert.equal(saved.founding,true);
  assert.equal(saved['future-stamp'],true);
  assert.equal(store.get('uw-campus-codex-active-v1'),route.id);
  button('Back to quest list').onclick();
  assert.ok(all(row()).some(e=>e.textContent.includes('Quest complete!')));
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('UW low-waste field day passed');
