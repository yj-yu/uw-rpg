// Regression for selective integration of the Pattern Lab from UW PR #85.
import {LORE,RALLIES,mountCodex} from '../systems/campus-codex.js';
function mount(args,doc,storage){globalThis.document=doc;globalThis.localStorage=storage;return mountCodex(args);}
function run(){
let count=0;const check=(v,m)=>{if(!v)throw Error(m);count++};
const ids=['uw-math-circle-patterns','uw-math-study-peer','uw-math-puzzle-review'];
const route=RALLIES.find(r=>r.id==='uw-math-pattern-trail');
check(route.stops.join()===ids.join(),'stable IDs');
check(new Set(LORE.map(c=>c.id)).size===LORE.length,'unique lore');
check(new Set(RALLIES.map(r=>r.id)).size===RALLIES.length,'unique rallies');
for(const r of RALLIES)for(const id of r.stops)check(LORE.some(c=>c.id===id),'valid rally ref '+id);
for(const c of LORE){if(c.exercise){check(c.fiction===true,'fiction flag');for(const q of c.exercise)check(Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length&&!!q.explain,'exercise validity');}else check(c.source.startsWith('https://')&&c.answer>=0&&c.answer<c.options.length,'valid factual card '+c.id);}
class El{constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;this.hidden=false;this.disabled=false;}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}setAttribute(k,v){this[k]=v}showModal(){this.open=true}close(){this.open=false}focus(){globalThis.document.activeElement=this}}
const body=new El('body'),store=new Map([['uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true})]]);
const doc={body,createElement:t=>new El(t)},storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
const landmarks=ids.map((id,i)=>({name:LORE.find(c=>c.id===id).place,x:i,z:i})),progress={state:{visited:[]}};
const all=e=>[e,...e.children.flatMap(all)],button=t=>all(body).find(e=>e.tag==='button'&&e.textContent===t),click=t=>{const b=button(t);check(!!b,'button exists '+t);b.onclick();return b};
const c=mount({progress,landmarks},doc,storage);c.open();check(c.count===1,'old stamp');check(doc.activeElement.tag==='input','desktop search focus');
const originalMatch=globalThis.matchMedia;try{globalThis.matchMedia=()=>({matches:true});c.open();check(doc.activeElement.tag==='h2','touch opens without keyboard focus');}finally{globalThis.matchMedia=originalMatch;}c.open();
const search=all(body).find(e=>e.tag==='input');search.value='pattern';search.oninput();
click('Campus quests');click('Follow '+route.name);
check(doc.activeElement===button('Stop following'),'follow retains keyboard focus');check(button('Stop following')['aria-pressed']==='true','following toggle pressed');click('Stop following');check(doc.activeElement===button('Follow '+route.name),'unfollow retains keyboard focus');check(button('Follow '+route.name)['aria-pressed']==='false','unfollow toggle not pressed');check(c.nextTarget===null,'unfollow clears guidance');click('Follow '+route.name);
check(c.nextTarget.name===landmarks[0].name,'first map target');
click('Next quest step');check(!button('Back to campus quests').hidden,'quest detail has return');click('Back to campus quests');check(button('Back to campus quests').hidden,'return hidden in quest list');check(doc.activeElement===button('Campus quests'),'return restores focus');check(c.nextTarget.name===landmarks[0].name,'return preserves active quest');click('All cards');check(doc.activeElement===search,'desktop all cards restores search focus');check(search.value==='pattern','return preserves search');check(button('Back to campus quests').hidden,'home has no quest return');click('Campus quests');try{globalThis.matchMedia=()=>({matches:true});click('All cards');check(doc.activeElement.tag==='h2','touch all cards avoids keyboard');}finally{globalThis.matchMedia=originalMatch;}click('Campus quests');
for(let i=0;i<2;i++){const f=LORE.find(c=>c.id===ids[i]);click('Next quest step');click(f.options[(f.answer+1)%f.options.length]);check(c.count===i+1,'wrong answer no stamp');click(f.options[f.answer]);check(c.count===i+1,'visit gate');progress.state.visited.push(f.place);click(f.options[f.answer]);check(c.count===i+2,'earned fact');check(doc.activeElement===button('Continue followed quest'),'correct fact focuses continuation');click(f.options[f.answer]);check(c.count===i+2,'idempotent fact');check(c.nextTarget.name===landmarks[i+1].name,'next target');}
const f=LORE.find(c=>c.id===ids[2]);click('Continue followed quest');check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'fiction marked');check(!all(body).some(e=>e.tag==='a'),'no invented source link');
click(f.exercise[0].options[f.exercise[0].answer]);check(c.count===3&&!button('Next review'),'exercise visit gate');progress.state.visited.push(f.place);
for(let i=0;i<f.exercise.length;i++){const q=f.exercise[i];click(q.options[(q.answer+1)%q.options.length]);check(c.count===3,'wrong exercise answer no stamp');check(all(body).some(e=>e.textContent==='Not quite. Check the reasoning and try again.'),'relevant retry feedback');const correct=click(q.options[q.answer]);check(correct.disabled,'correct locks choices');if(i<f.exercise.length-1){check(c.count===3,'no partial stamp');const nextButton=button('Next review');check(globalThis.document.activeElement===nextButton,'focus next review');const next=click('Next review');check(globalThis.document.activeElement.textContent===f.exercise[i+1].question,'focus new review prompt');next.onclick();check(next.disabled,'no double advance');}else{check(c.count===4,'final review awards stamp');check(globalThis.document.activeElement.textContent.includes('History stamp collected'),'focus final feedback');}}
check(c.nextTarget===null,'finished route clears target');check(!button('Continue followed quest')||button('Continue followed quest').hidden,'finished continuation hidden');
const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(saved.founding&&saved['future-stamp']&&ids.every(id=>saved[id]),'save forward compatibility');
const restored=mount({progress,landmarks},doc,storage);restored.open();check(restored.count===4,'restore stamps');check(restored.nextTarget===null,'restore complete route');
return count;
}
console.log('Pattern Lab assertions passed:',run());
