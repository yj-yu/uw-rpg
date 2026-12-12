import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
// Cross-tab storage sync must distinguish durable current stamp from unrelated pending progress.
function run({LORE,mountCodex},assert){
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent=''}setAttribute(k,v){this[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}showModal(){this.open=true}close(){this.open=false}focus(){document.activeElement=this}click(){if(!this.disabled)this.onclick?.()}contains(el){return this===el||this.children.some(c=>c.contains(el))}}
 const prevDoc=globalThis.document,prevStore=globalThis.localStorage;
 try{
  const events=new Map(),win={addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
  const doc={body:new El('body'),createElement:t=>new El(t),defaultView:win,visibilityState:'visible'};globalThis.document=doc;
  const key='uw-campus-codex-v1',[a,b]=LORE.filter(c=>!c.place);
  let durable='{}',writes=0;
  globalThis.localStorage={getItem:k=>k===key?durable:null,setItem:()=>{writes++;throw Error('quota')}};
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)],btn=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const feedback=()=>all(root).find(e=>e.role==='status'&&(/^(Correct!|History stamp progress saved)/).test(e.textContent))?.textContent;
  btn(a.title).click();btn(a.options[a.answer]).click();
  btn('All cards').click();btn(b.title).click();const answer=btn(b.options[b.answer]);answer.click();answer.focus();
  assert.equal(ui.count,2);assert.equal(writes,2);assert.ok(feedback().includes('for this session'));
  durable=JSON.stringify({[b.id]:true,'future-build-id':true});events.get('storage')({key});
  assert.ok(feedback().includes('Stamp already collected.'));
  assert.ok(feedback().includes('Save unavailable for other progress'));
  assert.ok(!feedback().includes('for this session'));
  assert.equal(btn('Retry stamp save').hidden,false);assert.equal(writes,2);assert.equal(doc.activeElement,answer);
  durable=JSON.stringify({[a.id]:true,[b.id]:true,'future-build-id':true});events.get('storage')({key});
  assert.equal(feedback(),'History stamp progress saved.');assert.equal(btn('Retry stamp save').hidden,true);
  assert.equal(writes,2);assert.equal(doc.activeElement,answer);assert.equal(JSON.parse(durable)['future-build-id'],true);
 }finally{globalThis.document=prevDoc;globalThis.localStorage=prevStore}
}
run(codex,assert);
console.log('Codex partial stamp reconciliation passed');
