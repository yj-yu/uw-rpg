import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8');
const codex=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run({LORE,mountCodex},assert){
 class El{
  constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent='';}
  setAttribute(k,v){this[k]=v}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){document.activeElement=this}
  click(){if(!this.disabled)this.onclick?.()}
 }
 const prevDoc=globalThis.document,prevStorage=globalThis.localStorage;
 const key='uw-campus-codex-v1',card=LORE.find(c=>c.id==='founding');
 const all=e=>[e,...e.children.flatMap(all)];
 try{
  const records=new Map([[key,JSON.stringify({founding:true,life:true,'future-stamp':true})]]);
  let deny=false,writes=0;
  globalThis.document={body:new El('body'),createElement:t=>new El(t)};
  globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes++;if(deny)throw Error('quota');records.set(k,v)}};
  const ui=mountCodex({progress:{state:{visited:[]}}});ui.open();
  const root=document.body.children[0],button=t=>all(root).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  button('✓ '+card.title).click();
  const answer=button(card.options[card.answer]),retry=button('Retry stamp save');
  answer.click();assert.equal(writes,0);assert.equal(retry.hidden,true);
  // An older tab wrote only the current card, losing a known and a future ID.
  records.set(key,JSON.stringify({founding:true}));
  deny=true;answer.click();
  assert.equal(writes,1);assert.equal(ui.count,2);assert.equal(retry.hidden,false);
  assert.ok(all(root).some(e=>e.textContent==='2 stamp(s) not saved yet. Retry before leaving the game.'));
  assert.ok(all(root).some(e=>e.textContent.includes('Save unavailable')));
  deny=false;retry.click();
  assert.equal(writes,2);assert.equal(retry.hidden,true);
  assert.equal(JSON.parse(records.get(key)).life,true);
  assert.equal(JSON.parse(records.get(key))['future-stamp'],true);
  assert.equal(JSON.parse(records.get(key)).founding,true);
  answer.click();assert.equal(writes,2);
 }finally{globalThis.document=prevDoc;globalThis.localStorage=prevStorage;}
}
run(codex,assert);
console.log('Codex stale-tab save repair passed');
