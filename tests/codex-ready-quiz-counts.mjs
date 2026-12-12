import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run({LORE,RALLIES,mountCodex},assert){
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent=''}setAttribute(k,v){this[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}showModal(){this.open=true}close(){this.open=false}focus(){document.activeElement=this}click(){if(!this.disabled)this.onclick?.()}contains(el){return this===el||this.children.some(c=>c.contains(el))}}
 const oldDoc=globalThis.document,oldStorage=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};globalThis.document=doc;
  const KEY='uw-campus-codex-v1',store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const byId=new Map(LORE.map(c=>[c.id,c])),shared=LORE.find(c=>c.place&&RALLIES.filter(r=>r.stops.includes(c.id)).length>1);
  assert.ok(shared);
  const landmarks=[{name:shared.place}],progress={state:{visited:[shared.place]}};
  const ui=mountCodex({progress,landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)],find=label=>all(root).find(e=>e['aria-label']===label),btn=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  btn('Campus quests').click();
  const ready=r=>r.stops.filter(id=>{const c=byId.get(id);return !c.place||c.place===shared.place});
  const total=routes=>new Set(routes.flatMap(ready)).size;
  const label=n=>n+' unique ready '+(n===1?'quiz':'quizzes')+' across shown quests';
  const note=find('Ready quizzes across shown quests');
  assert.ok(note);
  assert.equal(note.textContent,label(total(RALLIES)));
  assert.ok(RALLIES.reduce((n,r)=>n+ready(r).length,0)>total(RALLIES));
  const r=RALLIES.find(r=>r.stops.includes(shared.id));
  const rowNote=find('Ready quizzes in '+r.name),count=ready(r).length;
  assert.equal(rowNote.textContent,count+' ready '+(count===1?'quiz':'quizzes'));
  const q=find('Search campus quests');q.value=r.name;q.oninput();
  assert.equal(note.textContent,label(total(RALLIES.filter(x=>r.name.toLowerCase().split(/\s+/).every(t=>[x.name,x.story,...x.stops.flatMap(id=>{const c=byId.get(id);return [c.title,c.place,c.category,c.fact]})].join(' ').toLowerCase().includes(t))))));
  q.value='';q.oninput();assert.equal(note.textContent,label(total(RALLIES)));
  const filter=find('Filter campus quests');filter.value='ready';filter.onchange();
  assert.equal(note.textContent,label(total(RALLIES)));
  store.set(KEY,JSON.stringify({[shared.id]:true}));q.oninput();
  assert.equal(note.textContent,label(total(RALLIES)-1));
  assert.equal(rowNote.textContent,(count-1)+' ready '+(count-1===1?'quiz':'quizzes'));
  assert.equal(find('Ready quizzes across shown quests'),note);
  assert.equal(find('Ready quizzes in '+r.name),rowNote);
  assert.equal(ui.count,1);
  assert.equal(store.get(KEY),JSON.stringify({[shared.id]:true}));
  assert.equal(ui.nextTarget,null);
  filter.value='completed';filter.onchange();assert.equal(note.textContent,label(0));
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('Codex ready quiz counts passed');
