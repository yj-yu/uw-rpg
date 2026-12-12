import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run({LORE,RALLIES,mountCodex},assert){
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent=''}setAttribute(k,v){this[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}showModal(){this.open=true}close(){this.open=false}focus(){document.activeElement=this}click(){if(!this.disabled)this.onclick?.()}contains(el){return this===el||this.children.some(c=>c.contains(el))}}
 const oldDoc=globalThis.document,oldStorage=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};globalThis.document=doc;
  const KEY='uw-campus-codex-v1',ACTIVE='uw-campus-codex-active-v1',active=RALLIES.at(-1),store=new Map([[ACTIVE,active.id]]);
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const places=[...new Set(LORE.map(c=>c.place).filter(Boolean))],landmarks=places.map(name=>({name}));
  const progress={state:{visited:places}},ui=mountCodex({progress,landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)],btn=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t),find=l=>all(root).find(e=>e['aria-label']===l),heading=()=>all(root).find(e=>e.tagName==='H3')?.textContent;
  const byId=new Map(LORE.map(c=>[c.id,c])),first=RALLIES[0],earned={[first.stops[0]]:true};
  btn('Campus quests').click();
  let action=btn('Open first ready quiz');assert.ok(action);assert.equal(action.disabled,false);
  // Another tab may save the first result after the button was rendered.
  store.set(KEY,JSON.stringify(earned));action.click();
  assert.equal(heading(),byId.get(first.stops[1]).title);
  assert.equal(store.get(ACTIVE),active.id);assert.equal(ui.count,1);
  btn('Back to quest list').click();
  let q=find('Search campus quests'),filter=find('Filter campus quests');
  q.value='zzzz-unmatched-ready-quiz';q.oninput();
  action=btn('Open first ready quiz');assert.equal(action.disabled,true);
  q.value='';q.oninput();assert.equal(action.disabled,false);
  filter.value='following';filter.onchange();
  const nextId=active.stops.find(id=>!earned[id]);assert.ok(nextId);
  action.click();assert.equal(heading(),byId.get(nextId).title);
  assert.equal(store.get(ACTIVE),active.id);
  btn('Back to quest list').click();
  action=btn('Open first ready quiz');q=find('Search campus quests');filter=find('Filter campus quests');
  assert.equal(filter.value,'following');assert.equal(action.disabled,false);
  // Stale button must not reopen a finished quiz, even before the storage event.
  action.focus();store.set(KEY,JSON.stringify(Object.fromEntries(LORE.map(c=>[c.id,true]))));action.click();
  assert.equal(action.disabled,true);assert.equal(document.activeElement,q);
  assert.ok(btn('Open first ready quiz'));assert.equal(ui.count,LORE.length);
  assert.equal(store.get(ACTIVE),active.id);
  filter.value='completed';filter.onchange();assert.equal(action.disabled,true);
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('Codex open first ready quiz passed');
