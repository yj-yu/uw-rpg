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
  const landmarks=cards.map(c=>({name:c.place})),progress={state:{visited:[cards[1].place]}};
  const ui=mountCodex({progress,landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const row=()=>all(root).find(e=>e.children[0]?.textContent===route.name);
  const find=(tag,label)=>all(root).find(e=>e.tagName===tag&&e['aria-label']===label);
  button('Campus quests').onclick();
  const filter=find('SELECT','Filter campus quests');
  assert.ok(filter.children.some(e=>e.value==='ready'));
  assert.ok(all(row()).some(e=>e.textContent==='Next suggested stop: '+cards[0].place));
  filter.value='ready';filter.onchange();
  assert.equal(row().style.display,'');
  assert.ok(all(row()).some(e=>e.textContent==='Ready quiz: '+cards[1].title));
  assert.equal(ui.nextTarget.name,cards[0].place);
  // A partial fact hit on an unvisited stop must still open a ready quiz.
  const broad=find('INPUT','Search campus quests');broad.value='yoshino';broad.oninput();
  broad.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});
  assert.equal(doc.activeElement.textContent,cards[1].title);
  button('Back to quest list').onclick();
  // An exact title is an explicit request to read that card, even if locked.
  const exact=find('INPUT','Search campus quests');exact.value=cards[0].title;exact.oninput();
  exact.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});
  assert.equal(doc.activeElement.textContent,cards[0].title);
  button('Back to quest list').onclick();
  const query=find('INPUT','Search campus quests');query.value=route.name;query.oninput();
  query.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});
  assert.ok(all(root).some(e=>e.tagName==='H3'&&e.textContent===cards[1].title));
  assert.equal(store.get('uw-campus-codex-active-v1'),route.id);
  button('Back to quest list').onclick();
  assert.equal(find('SELECT','Filter campus quests').value,'ready');
  assert.equal(find('INPUT','Search campus quests').value,route.name);
  const ready=button('Ready quiz: '+cards[1].title);
  store.set('uw-campus-codex-v1',JSON.stringify({[cards[1].id]:true}));
  ready.onclick();
  assert.equal(row().style.display,'none');
  assert.equal(ui.count,1);
  progress.state.visited.push(cards[2].place);
  find('INPUT','Search campus quests').oninput();
  assert.equal(row().style.display,'');
  button('Ready quiz: '+cards[2].title).onclick();
  assert.ok(all(root).some(e=>e.tagName==='H3'&&e.textContent===cards[2].title));
  button(cards[2].options[cards[2].answer]).onclick();
  assert.equal(ui.count,2);
  assert.equal(ui.nextTarget.name,cards[0].place);
  assert.equal(store.get('uw-campus-codex-active-v1'),route.id);
  button('Back to quest list').onclick();
  assert.equal(row().style.display,'none');
  const f=find('SELECT','Filter campus quests');f.value='all';f.onchange();
  assert.equal(row().style.display,'');
  assert.ok(all(row()).some(e=>e.textContent==='Next suggested stop: '+cards[0].place));
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('Codex ready rally filter passed');
