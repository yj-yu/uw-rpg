import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function runRouteTitle({LORE,RALLIES,mountCodex},assert){
 class El{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent='';}
  setAttribute(k,v){this[k]=v}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){document.activeElement=this}
  click(){this.onclick?.()}
  addEventListener(){}
 }
 const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};
  globalThis.document=doc;
  const route=RALLIES.find(r=>r.id==='welcome');
  const cards=route.stops.map(id=>LORE.find(c=>c.id===id));
  const store=new Map([['uw-campus-codex-v1',JSON.stringify({[cards[0].id]:true})]]);
  let writes=0;globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{writes++;store.set(k,v);}};
  const landmarks=cards.map(c=>({name:c.place}));
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks});ui.open();
  const dialog=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)];
  const button=t=>all(dialog).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const search=()=>all(dialog).find(e=>e['aria-label']==='Search campus quests');
  const enter=q=>{let input=search();input.value=q;input.onkeydown({key:'Enter',preventDefault(){},stopPropagation(){}});};
  button('Campus quests').click();
  enter(route.name);assert.equal(doc.activeElement.textContent,cards[1].title);
  assert.equal(ui.count,1);assert.equal(ui.nextTarget,null);assert.equal(writes,0);
  button('Back to quest list').click();
  // Story-only query must not reopen the already collected first stop.
  enter('welcome-week field notebook');assert.equal(doc.activeElement.textContent,cards[1].title);
  assert.equal(ui.nextTarget,null);assert.equal(writes,0);
  button('Back to quest list').click();landmarks.splice(1,1);
  enter(route.name.toUpperCase());assert.equal(doc.activeElement.textContent,cards[2].title);
  button('Back to quest list').click();
  enter(cards[0].title);assert.equal(doc.activeElement.textContent,cards[0].title);
  button('Back to quest list').click();
  store.set('uw-campus-codex-v1',JSON.stringify(Object.fromEntries(cards.map(c=>[c.id,true]))));
  enter(route.name);assert.equal(doc.activeElement.textContent,cards[0].title);
  assert.equal(ui.count,3);assert.equal(writes,0);
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
}
runRouteTitle(codex,assert);
console.log('Codex exact route title navigation passed');
