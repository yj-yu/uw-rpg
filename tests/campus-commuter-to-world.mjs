import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL(p,import.meta.url),'utf8')).toString('base64'));
const {LORE,RALLIES,mountCodex}=await load('../systems/campus-codex.js');
const {CODEX_SITES}=await load('../systems/codex-targets.js');

const ids=['hub-commuter-kiosk','odegaard-visitor-center','mary-gates-global-scholarship'];
const route=RALLIES.find(r=>r.id==='commuter-to-world');
assert.deepEqual(route.stops,ids);
const cards=ids.map(id=>LORE.find(c=>c.id===id));
const landmarks=cards.map(c=>({name:c.place}));
for(const c of cards){assert.ok(c.source.startsWith('https://'));assert.ok(c.options[c.answer]);assert.ok(CODEX_SITES.some(s=>s.name===c.place));}
class El {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
 setAttribute(k,v){this[k]=v}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false}
 focus(){document.activeElement=this}
 addEventListener(){}
}
const store=new Map([['uw-campus-codex-v1',JSON.stringify({founding:true,'unknown-future-stamp':true})]]);
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
globalThis.document={body:new El('body'),createElement:t=>new El(t)};
const progress={state:{visited:[]}};
const ui=mountCodex({progress,landmarks});
ui.open();
const all=e=>[e,...e.children.flatMap(all)];
const press=t=>{const b=all(document.body).find(e=>e.tag==='button'&&e.textContent===t);assert.ok(b,'Missing button '+t);assert.ok(!b.disabled);b.onclick();};
const has=t=>all(document.body).some(e=>e.textContent.includes(t));
press('Campus quests');
press('Follow '+route.name);
for(const c of cards){
 assert.equal(ui.nextTarget.name,c.place);
 press('Next quest step');
 press(c.options[c.answer]);
 assert.ok(has('Visit '+c.place));
 assert.ok(!JSON.parse(store.get('uw-campus-codex-v1'))[c.id]);
 progress.state.visited.push(c.place);
 press(c.options[c.answer]);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))[c.id],true);
}
assert.equal(ui.nextTarget,null);
assert.ok(has('Quest complete!'));
assert.equal(ui.count,4);
const saved=JSON.parse(store.get('uw-campus-codex-v1'));
assert.equal(saved.founding,true);
assert.equal(saved['unknown-future-stamp'],true);
