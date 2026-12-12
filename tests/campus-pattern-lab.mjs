// Exercise the integrated PR #82, #85 and #143 data through the current codex.
import assert from 'node:assert/strict';
import {LORE,RALLIES,mountCodex,nextRallyCard} from '../systems/campus-codex.js';
const key='uw-campus-codex-v1',active='uw-campus-codex-active-v1';
const cards=new Map(LORE.map(c=>[c.id,c]));
const routes=new Map(RALLIES.map(r=>[r.id,r]));
const exercises=LORE.filter(c=>c.exercise);
assert.equal(cards.size,LORE.length);
assert.equal(routes.size,RALLIES.length);
assert.ok(exercises.length>=60);
assert.equal(routes.get('welcome').name,'Welcome Week Walk');
assert.equal(routes.get('research').name,'Postdoc Poster Trail');
assert.deepEqual(routes.get('archives').stops,['owrc-research-help','special-collections','archive-exhibit-review']);
assert.deepEqual(routes.get('archive-evidence').stops,['special-collections','data-stewardship','archive-exhibit-review']);
assert.deepEqual(routes.get('research-notebook').stops,['reading-room','research-symposium','field-note']);
for(const c of exercises){
 assert.ok(c.fiction&&c.place);
 assert.ok(RALLIES.some(r=>r.stops.includes(c.id)),c.id);
 assert.equal(c.exercise.length,3,c.id);
 for(const q of c.exercise){
  assert.ok(q.explain&&q.question&&q.options[q.answer],c.id);
  assert.equal(new Set(q.options).size,q.options.length,c.id);
 }
}
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(k,v){this[k]=v;}
 showModal(){this.open=true;}
 close(){this.open=false;}
 focus(){document.activeElement=this;}
 click(){if(!this.disabled)this.onclick();}
}
const prior={document:globalThis.document,storage:globalThis.localStorage,match:globalThis.matchMedia};
const all=node=>[node,...node.children.flatMap(all)];
const records=new Map(),events=new Map(),visited=[];
const places=[...new Set(LORE.map(c=>c.place).filter(Boolean))].map(name=>({name}));
const find=(tag,t)=>all(document.body).find(e=>e.tag===tag&&e.textContent===t);
const button=t=>{const b=find('button',t);assert.ok(b,'Missing '+t);return b;};
const click=t=>button(t).click();
const fresh=(landmarks=places)=>{
 document.body=new Element('body');
 const ui=mountCodex({progress:{state:{visited}},landmarks});
 ui.open();
 return ui;
};
let deny=false,writes=0;
try{
 globalThis.document={body:new Element('body'),createElement:t=>new Element(t),
  defaultView:{addEventListener:(k,fn)=>events.set(k,fn)}};
 globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{
  writes++;if(deny)throw Error('storage blocked');records.set(k,v);
 }};
 globalThis.matchMedia=()=>({matches:true});
 records.set(key,JSON.stringify({'legacy-build':true}));
 const ui=fresh();
 assert.equal(document.activeElement.textContent,'Husky History Codex');
 for(const [n,c] of exercises.entries()){
  if(n)click('All cards');
  click(c.title);
  assert.ok(find('p','Fictional game activity: '+c.fact));
  assert.equal(all(document.body).some(e=>e.tag==='a'),false);
  const count=ui.count;
  visited.length=0;
  const first=c.exercise[0];
  click(first.options[first.answer]);
  assert.ok(find('p','Correct! Visit '+c.place+' to earn its stamp.'));
  assert.equal(ui.count,count);
  visited.push(c.place);
  for(const [i,q] of c.exercise.entries()){
   assert.ok(find('p','Review '+(i+1)+' / 3'));
   const meter=all(document.body).find(e=>e['aria-label']==='Review steps completed');
   assert.equal(meter.value,i);
   click(q.options[(q.answer+1)%q.options.length]);
   assert.equal(ui.count,count);
   const answer=button(q.options[q.answer]);
   answer.click();answer.onclick();
   assert.equal(meter.value,i+1);
   assert.equal(ui.count,count+Number(i===2));
   if(i<2){
    assert.ok(find('p',q.explain));
    const more=button('Next review');assert.equal(document.activeElement,more);
    more.click();more.onclick();
    assert.equal(document.activeElement.textContent,c.exercise[i+1].question);
   }else assert.ok(document.activeElement.textContent.includes(q.explain));
  }
 }
 assert.equal(writes,exercises.length);
 assert.ok(JSON.parse(records.get(key))['legacy-build']);
 // Browser storage events may arrive after both snapshots have been replaced.
 // Preserve an in-progress review, then save the union explicitly when writable.
 records.clear();visited.length=0;
 const c=cards.get('uw-math-puzzle-review');visited.push(c.place);
 const follow=routes.get('uw-math-pattern-trail');
 const view=fresh();
 click('Campus quests');click('Follow '+follow.name);click(c.title);
 const searchKey='Search campus quests';
 const [q1,q2,q3]=c.exercise;click(q1.options[q1.answer]);
 const next=button('Next review');
 records.set(key,JSON.stringify({founding:true}));
 const seen=writes;
 events.get('storage')({key,storageArea:localStorage,oldValue:'{"daily":true}',newValue:'{"future-build":true}'});
 assert.equal(writes,seen);
 assert.equal(view.count,2);
 assert.equal(button('Next review'),next);
 next.click();click(q2.options[q2.answer]);click('Next review');
 deny=true;click(q3.options[q3.answer]);
 assert.equal(view.count,3);
 assert.equal(document.activeElement,button('Retry stamp save'));
 deny=false;click('Retry stamp save');
 const saved=JSON.parse(records.get(key));
 for(const id of ['future-build','daily','founding',c.id])assert.equal(saved[id],true);
 const upcoming=cards.get(follow.stops[0]);
 click('Next rally stop: '+upcoming.title);
 assert.equal(document.activeElement.textContent,upcoming.title);
 click('Back to quest list');
 assert.ok(all(document.body).some(e=>e['aria-label']===searchKey));
 assert.equal(records.get(active),follow.id);
 // Only preview maps without the real library stop use Red Square.
 const square={name:'Red Square'},library={name:'Suzzallo Library'};
 const route=routes.get('research-notebook'),first=cards.get('reading-room');
 assert.equal(nextRallyCard(route,{},[]),null);
 assert.equal(nextRallyCard(route,{},[square]),first);
 records.clear();records.set(active,route.id);
 const locations=[square],preview=fresh(locations);
 assert.equal(preview.nextTarget,square);
 click('Next quest step');click(first.options[first.answer]);
 assert.ok(find('p','Correct! Visit Red Square (library approach) to earn its stamp.'));
 visited.push(square.name);locations.push(library);
 assert.equal(preview.nextTarget,library);
 click(first.options[first.answer]);assert.equal(preview.count,0);
 visited.push(library.name);click(first.options[first.answer]);
 assert.equal(preview.count,1);
}finally{
 globalThis.document=prior.document;globalThis.localStorage=prior.storage;
 if(prior.match===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=prior.match;
}
console.log('Codex review exercises passed',exercises.length);
