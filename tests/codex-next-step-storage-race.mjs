import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {LORE,RALLIES,mountCodex}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../systems/campus-codex.js',import.meta.url),'utf8')).toString('base64'));
class El {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
 setAttribute(k,v){this[k]=v}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false}
 focus(){document.activeElement=this}
 contains(el){return this===el||this.children.some(c=>c.contains(el))}
}
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
globalThis.document={body:new El('body'),createElement:t=>new El(t)};
const route=RALLIES[0],cards=route.stops.map(id=>LORE.find(c=>c.id===id));
const landmarks=cards.filter(c=>c.place).map((c,i)=>({name:c.place,x:i,z:i}));
const all=e=>[e,...e.children.flatMap(all)];
function mount(){
 document.body=new El('body');store.clear();store.set('uw-campus-codex-active-v1',route.id);
 const ui=mountCodex({progress:{state:{visited:[]}},landmarks});ui.open();
 const root=document.body.children[0],btn=all(root).find(e=>e.textContent==='Next quest step');
 return {ui,root,btn};
}
// Simulate a different tab committing before its storage event is delivered.
{
 const {ui,root,btn}=mount();
 assert.equal(btn.hidden,false);
 store.set('uw-campus-codex-v1',JSON.stringify({[cards[0].id]:true}));
 btn.onclick();
 assert.equal(all(root).find(e=>e.tag==='h3')?.textContent,cards[1].title);
 assert.equal(ui.count,1);
 assert.equal(ui.nextTarget?.name,cards[1].place);
}
{
 const {ui,root,btn}=mount();
 store.set('uw-campus-codex-v1',JSON.stringify(Object.fromEntries(cards.map(c=>[c.id,true]))));
 btn.onclick();
 assert.equal(btn.hidden,true);
 assert.equal(ui.count,cards.length);
 assert.equal(ui.nextTarget,null);
 assert.ok(all(root).some(e=>e.textContent.includes('Quest complete!')));
 assert.ok(all(root).some(e=>e.textContent==='Daily campus spotlight'));
}
console.log('Codex next-step storage race: 9 assertions passed');
