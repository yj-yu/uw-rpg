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
  const route=RALLIES.find(r=>r.stops.length>=3),cards=route.stops.map(id=>LORE.find(c=>c.id===id));
  const other=RALLIES.find(r=>r!==route);
  const doc={body:new El('body'),createElement:t=>new El(t)};
  globalThis.document=doc;
  const store=new Map([['uw-campus-codex-active-v1',other.id]]);
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const landmarks=cards.filter(c=>c.place).map(c=>({name:c.place}));
  const ui=mountCodex({progress:{state:{visited:landmarks.map(p=>p.name)}},landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const row=()=>all(root).find(e=>e.children[0]?.textContent===route.name);
  const next=()=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent.startsWith('Next rally stop:'));
  button('Campus quests').onclick();
  all(row()).find(e=>e.tagName==='BUTTON'&&e.textContent===cards[0].title).onclick();
  assert.equal(next(),undefined);
  button(cards[0].options[(cards[0].answer+1)%cards[0].options.length]).onclick();
  assert.equal(next(),undefined);
  button(cards[0].options[cards[0].answer]).onclick();
  assert.equal(next()?.textContent,'Next rally stop: '+cards[1].title);
  assert.equal(next()?.hidden,false);
  assert.equal(store.get('uw-campus-codex-active-v1'),other.id);
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));
  store.set('uw-campus-codex-v1',JSON.stringify({...saved,[cards[1].id]:true}));
  next().onclick();
  assert.ok(all(root).some(e=>e.tagName==='H3'&&e.textContent===cards[2].title));
  assert.equal(next(),undefined);
  button(cards[2].options[cards[2].answer]).onclick();
  assert.equal(store.get('uw-campus-codex-active-v1'),other.id);
  assert.equal(ui.count,3);
  if(cards.length>3){
   const n=next();n.focus();
   store.set('uw-campus-codex-v1',JSON.stringify(Object.fromEntries(cards.map(c=>[c.id,true]))));
   n.onclick();assert.equal(n.hidden,true);assert.equal(n.disabled,true);
   assert.equal(doc.activeElement.textContent,cards[2].title);
  }else assert.equal(next(),undefined);
  button('Back to quest list').onclick();
  assert.ok(all(row()).some(e=>e.textContent.includes('Quest complete!')));
  button('All cards').onclick();
  button('✓ '+cards[0].title).onclick();
  assert.equal(next(),undefined);
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('Codex in-quiz rally continuation passed');
