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
  click(){if(!this.disabled)this.onclick?.()}
  contains(el){return this===el||this.children.some(c=>c.contains(el))}
 }
 const oldDoc=globalThis.document,oldStorage=globalThis.localStorage;
 try{
  const route=RALLIES.find(r=>r.id==='welcome'),cards=route.stops.map(id=>LORE.find(c=>c.id===id));
  const doc={body:new El('body'),createElement:t=>new El(t)};
  globalThis.document=doc;
  const store=new Map([['uw-campus-codex-active-v1',route.id]]);
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const landmarks=cards.map(c=>({name:c.place})),progress={state:{visited:[cards[1].place,cards[2].place]}};
  const ui=mountCodex({progress,landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const row=()=>all(root).find(e=>e.children[0]?.textContent===route.name);
  const find=(tag,label)=>all(root).find(e=>e.tagName===tag&&e['aria-label']===label);
  const next=()=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent.startsWith('Next ready quiz:'));
  button('Campus quests').onclick();
  const filter=find('SELECT','Filter campus quests');
  filter.value='ready';filter.onchange();
  button('Ready quiz: '+cards[1].title).onclick();
  button(cards[1].options[cards[1].answer]).onclick();
  assert.equal(next()?.textContent,'Next ready quiz: '+cards[2].title);
  assert.equal(ui.nextTarget.name,cards[0].place);
  assert.equal(store.get('uw-campus-codex-active-v1'),route.id);
  next().onclick();
  assert.equal(doc.activeElement.textContent,cards[2].title);
  button(cards[2].options[cards[2].answer]).onclick();
  assert.equal(next(),undefined);
  assert.equal(ui.count,2);
  assert.equal(ui.nextTarget.name,cards[0].place);
  button('Back to quest list').onclick();
  assert.equal(find('SELECT','Filter campus quests').value,'ready');
  button('Next quest step').onclick();
  assert.equal(doc.activeElement.textContent,cards[0].title);
  assert.equal(store.get('uw-campus-codex-active-v1'),route.id);
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('Codex ready quiz continuation passed');
