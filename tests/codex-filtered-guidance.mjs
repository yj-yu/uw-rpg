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
  const store=new Map([['uw-campus-codex-active-v1',route.id]]);
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const landmarks=cards.filter(c=>c.place).map(c=>({name:c.place}));
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const field=t=>all(root).find(e=>e['aria-label']===t);
  const clear=button('Clear quest guidance');
  assert.equal(clear.hidden,false);
  button('Campus quests').onclick();
  assert.equal(clear.hidden,true);
  const search=field('Search campus quests'),filter=field('Filter campus quests');
  search.value='no matching quest zzz123';search.oninput();
  assert.equal(clear.hidden,false);
  clear.focus();search.value='';search.oninput();
  assert.equal(clear.hidden,true);assert.equal(doc.activeElement,search);
  filter.value='completed';filter.onchange();
  assert.equal(clear.hidden,false);
  clear.onclick();
  assert.equal(clear.hidden,true);assert.equal(doc.activeElement,search);
  assert.equal(store.get('uw-campus-codex-active-v1'),'');
  assert.equal(ui.nextTarget,null);
  filter.value='all';filter.onchange();
  const follow=button('Follow '+route.name);
  assert.ok(follow);follow.onclick();
  assert.equal(clear.hidden,true);assert.equal(store.get('uw-campus-codex-active-v1'),route.id);
  filter.value='following';filter.onchange();
  search.value='no matching quest zzz123';search.oninput();
  assert.equal(clear.hidden,false);clear.onclick();
  assert.equal(clear.hidden,true);assert.equal(store.get('uw-campus-codex-active-v1'),'');
  search.value='';search.oninput();
  assert.ok(all(root).some(e=>e.textContent==='0 / '+RALLIES.length+' quests shown'));
  assert.equal(ui.count,0);assert.equal(store.has('uw-campus-codex-v1'),false);
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
run(codex,assert);
console.log('Codex filtered route guidance passed');
