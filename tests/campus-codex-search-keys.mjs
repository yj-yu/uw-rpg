import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const api=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8')).toString('base64'));
const {mountCodex,LORE,RALLIES}=api;
const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
const records=new Map([[key,JSON.stringify({founding:true,'future-stamp':true})]]);let writes=0;
const doc={};
class El{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;}
 setAttribute(k,v){this[k]=v} append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
 showModal(){this.open=true} close(){this.open=false} focus(){doc.activeElement=this}
 contains(el){return this===el||this.children.some(c=>c.contains(el))}
}
Object.assign(doc,{body:new El('body'),createElement:t=>new El(t)});
const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
try{
 globalThis.document=doc;globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes++;records.set(k,v)}};
 const view=mountCodex({progress:{state:{visited:[]}},landmarks:[{name:'The Quad'}]});view.open();
 const walk=e=>[e,...e.children.flatMap(walk)],nodes=()=>walk(doc.body),button=t=>nodes().find(e=>e.tag==='button'&&e.textContent===t),
 field=label=>nodes().find(e=>e['aria-label']===label),shown=()=>nodes().filter(e=>e.className==='gm-sec'&&e.style.display!=='none');
 const fire=(input,key,extra={},kind='onkeydown')=>{
  let stopped=false,prevented=false;const e={key,...extra,stopPropagation(){stopped=true},preventDefault(){prevented=true}};
  assert.equal(typeof input[kind],'function');input[kind](e);return [stopped,prevented];
 };
 const fact=field('Search campus facts');fact.focus();fact.value='zzzz-no-match';fact.oninput();assert.equal(shown().length,0);
 assert.deepEqual(fire(fact,'w'),[true,false]);assert.deepEqual(fire(fact,'w',{},'onkeyup'),[true,false]);
 assert.deepEqual(fire(fact,'Escape',{isComposing:true}),[true,false]);assert.equal(fact.value,'zzzz-no-match');
 assert.deepEqual(fire(fact,'Escape',{keyCode:229}),[true,false]);assert.equal(fact.value,'zzzz-no-match');
 assert.deepEqual(fire(fact,'Escape'),[true,true]);assert.equal(fact.value,'');assert.equal(shown().length,LORE.length);
 assert.equal(doc.activeElement,fact);assert.deepEqual(fire(fact,'Escape'),[true,false]);
 assert.equal(writes,0);
 button('Campus quests').onclick();button('Follow Welcome Week Walk').onclick();assert.equal(view.nextTarget.name,'The Quad');
 const quest=field('Search campus quests'),status=field('Filter campus quests');
 status.value='following';status.onchange();quest.focus();quest.value='no-match-quest';quest.oninput();assert.equal(shown().length,0);
 assert.deepEqual(fire(quest,'m'),[true,false]);assert.deepEqual(fire(quest,'m',{},'onkeyup'),[true,false]);
 assert.deepEqual(fire(quest,'Escape',{isComposing:true}),[true,false]);assert.equal(quest.value,'no-match-quest');
 assert.deepEqual(fire(quest,'Escape'),[true,true]);assert.equal(quest.value,'');assert.equal(shown().length,1);
 assert.equal(status.value,'following');assert.equal(doc.activeElement,quest);assert.deepEqual(fire(quest,'Escape'),[true,false]);
 assert.equal(view.nextTarget.name,'The Quad');assert.equal(records.get(activeKey),'welcome');assert.equal(writes,1);
 button('All cards').onclick();assert.equal(fact.value,'');button('Campus quests').onclick();assert.equal(field('Search campus quests').value,'');assert.equal(field('Filter campus quests').value,'following');
 assert.equal(JSON.parse(records.get(key))['future-stamp'],true);assert.equal(writes,1);
}finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
console.log('Codex search key isolation, Escape, IME and quest guidance passed');
