import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run({LORE,RALLIES,mountCodex},assert){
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
  const route=RALLIES[0],cards=route.stops.map(id=>LORE.find(c=>c.id===id));
  const doc={body:new El('body'),createElement:t=>new El(t)};
  globalThis.document=doc;
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const landmarks=cards.filter(c=>c.place).map(c=>({name:c.place}));
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const row=()=>all(root).find(e=>e.children[0]?.textContent===route.name);
  const suggested=()=>all(row()).find(e=>e.textContent.startsWith('Next suggested stop:'));
  button('Campus quests').onclick();
  const first=suggested();
  assert.equal(first.tagName,'BUTTON');
  assert.equal(first.disabled,false);
  assert.ok(first.textContent.includes(cards[0].place||cards[0].title));
  // A stamp written by another tab immediately before clicking must not reopen the old stop.
  store.set('uw-campus-codex-v1',JSON.stringify({[cards[0].id]:true}));
  first.onclick();
  assert.ok(all(root).some(e=>e.tagName==='H3'&&e.textContent===cards[1].title));
  assert.equal(store.has('uw-campus-codex-active-v1'),false);
  assert.equal(ui.nextTarget,null);
  button('Back to quest list').onclick();
  const next=suggested();
  assert.ok(next.textContent.includes(cards[1].place||cards[1].title));
  next.focus();
  store.set('uw-campus-codex-v1',JSON.stringify(Object.fromEntries(cards.map(c=>[c.id,true]))));
  next.onclick();
  assert.equal(next.hidden,true);
  assert.equal(next.disabled,true);
  assert.equal(doc.activeElement,button('✓ '+cards[0].title));
  assert.ok(all(row()).some(e=>e.textContent.includes('Quest complete!')));
  assert.equal(ui.count,cards.length);
  assert.equal(store.has('uw-campus-codex-active-v1'),false);
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('Codex suggested-stop shortcut passed');
