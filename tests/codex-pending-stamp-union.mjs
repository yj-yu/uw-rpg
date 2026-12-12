import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function test({LORE,mountCodex},assert){
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent=''}setAttribute(k,v){this[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}showModal(){this.open=true}close(){this.open=false}focus(){document.activeElement=this}click(){if(!this.disabled)this.onclick?.()}contains(el){return this===el||this.children.some(c=>c.contains(el))}}
 const oldDoc=globalThis.document,oldStorage=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};globalThis.document=doc;
  const key='uw-campus-codex-v1', [a,b]=LORE.filter(c=>!c.place);
  let durable=JSON.stringify({[b.id]:true,'future-build-id':true}),fail=true,writes=0;
  globalThis.localStorage={getItem:k=>k===key?durable:null,setItem:(k,v)=>{if(k===key){writes++;if(fail)throw Error('quota');durable=v}}};
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
  const root=doc.body.children[0],all=e=>[e,...e.children.flatMap(all)],btn=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const open=c=>btn((c===b?'✓ ':'')+c.title).click();
  const answer=c=>btn(c.options[c.answer]).click();
  const feedback=()=>all(root).find(e=>e['role']==='status'&&e.textContent.startsWith('Correct!'))?.textContent;
  open(a);answer(a);
  assert.equal(ui.count,2);
  assert.equal(JSON.parse(durable)[a.id],undefined);
  assert.ok(feedback().includes('Save unavailable'));
  btn('All cards').click();open(b);
  answer(b);
  assert.ok(feedback().includes('Save unavailable'),'must not claim success while another stamp remains unsaved');
  assert.ok(feedback().includes('Stamp already collected.'),'a durable stamp is not session-only just because other progress is pending');
  assert.ok(!feedback().includes('collected for this session'),'do not mislabel a durable stamp');
  assert.equal(writes,2,'a repeated answer must attempt repair');
  assert.equal(btn('Retry stamp save').hidden,false);
  fail=false;answer(b);
  assert.equal(JSON.parse(durable)[a.id],true);
  assert.equal(JSON.parse(durable)[b.id],true);
  assert.equal(JSON.parse(durable)['future-build-id'],true);
  assert.equal(btn('Retry stamp save').hidden,true);
  assert.ok(!feedback().includes('Save unavailable'));
  assert.equal(writes,3);
  answer(b);assert.equal(writes,3,'already durable union must not be rewritten');
 }finally{globalThis.document=oldDoc;globalThis.localStorage=oldStorage}
}
test(codex,assert);
console.log('Codex pending stamp union recovery passed');
