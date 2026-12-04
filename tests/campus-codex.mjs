import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL(p,import.meta.url),'utf8')).toString('base64'));
const {appendCodexTargets,CODEX_SITES,publicGroundStop,appendSeattleCultureTargets}=await load('../systems/codex-targets.js');
const {LORE,RALLIES,routeProg,nextRallyCard,matchesCodexCard,mountCodex}=await load('../systems/campus-codex.js');
const world=JSON.parse(readFileSync(new URL('../data/world.json',import.meta.url),'utf8'));
const rings=world.buildings.map(b=>({p:b.points,x0:Math.min(...b.points.map(p=>p[0])),x1:Math.max(...b.points.map(p=>p[0])),z0:Math.min(...b.points.map(p=>p[1])),z1:Math.max(...b.points.map(p=>p[1]))}));
function inside(x,z,p){let ins=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)ins=!ins}return ins}
const blocked=(x,z,r)=>rings.some(b=>x+r>=b.x0&&x-r<=b.x1&&z+r>=b.z0&&z-r<=b.z1&&[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(p=>inside(...p,b.p)));
const landmarks=[{name:'The Quad',x:0,z:0},{name:'Paul G. Allen Center',x:99999,z:99999}];
const got=appendCodexTargets(landmarks,world,blocked);
assert.equal(got.length,CODEX_SITES.length);assert.equal(landmarks.length,11);
for(const v of got){assert.ok(!blocked(v.x,v.z,1));assert.ok(world.roads.some(r=>r.id===v.roadId))}
assert.equal(appendCodexTargets(landmarks,{...world,origin:null},blocked).length,0);
assert.equal(appendCodexTargets([],world,()=>true).length,0);
assert.equal(new Set(LORE.map(x=>x.id)).size,LORE.length);
for(const card of LORE){
 if(card.exercise){assert.equal(card.fiction,true);assert.ok(!card.source);assert.ok(card.exercise.length>1);for(const q of card.exercise)assert.ok(q.options[q.answer]&&q.explain);}
 else assert.ok(card.options[card.answer]&&card.source.startsWith('https://'));
}
for(const route of RALLIES){assert.ok(route.stops.every(s=>LORE.some(c=>c.id===s)));assert.equal(routeProg(route,{}),0);assert.equal(routeProg(route,Object.fromEntries(route.stops.map(s=>[s,true]))),route.stops.length)}
class El{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
 setAttribute(k,v){this[k]=v}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els}
 showModal(){this.open=true}
 close(){this.open=false}
 focus(){document.activeElement=this}
}
const store=new Map([['uw-campus-codex-v1',JSON.stringify({founding:true,unknown:true})]]);
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
globalThis.document={body:new El('body'),createElement:t=>new El(t)};
const progress={state:{visited:[]}};
let ui=mountCodex({progress,landmarks});ui.open();
assert.equal(document.activeElement.tag,'input');
assert.equal(document.activeElement.type,'search');
const all=(el)=>[el,...el.children.flatMap(all)];
const button=t=>{const b=all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent===t);assert.ok(b,'Missing button '+t);b.onclick()};
const has=t=>all(document.body.children.at(-1)).some(e=>e.textContent.includes(t));
assert.equal(ui.count,1);
button('Campus quests');assert.ok(has('Fictional activity'));
button('Tools for the Quarter');assert.ok(has('Real campus fact:'));
button('A boat repair shop');assert.ok(has('Not quite'));
button('Writing and research help');assert.ok(has('Visit Odegaard'));assert.equal(ui.count,1);
progress.state.visited.push('Odegaard Undergraduate Library');
button('Writing and research help');assert.equal(ui.count,2);button('Writing and research help');assert.equal(ui.count,2);
button('Campus quests');assert.ok(has('1 / 3 stamps'));
for(const [name,title,answer] of [['The Quad','A Grove in Bloom','Washington Park Arboretum'],['Husky Union Building','Find Your People','Huskylink']]){
 progress.state.visited.push(name);button(title);button(answer);button('Campus quests');
}
assert.ok(has('Quest complete!'));assert.equal(ui.count,4);
button('All cards');button('The Library at the Heart of Campus');button('1926');assert.ok(has('Map stop unavailable'));assert.equal(ui.count,4);
ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,4);assert.ok(has('✓ Tools for the Quarter'));
assert.equal(JSON.parse(store.get('uw-campus-codex-v1')).unknown,true);
// Active route state is independent of legacy stamps and automatically advances.
button('Campus quests');button('Follow Postdoc Poster Trail');
assert.equal(ui.nextTarget.name,'Paul G. Allen Center');
assert.ok(has('Visit Paul G. Allen Center'));
ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.nextTarget.name,'Paul G. Allen Center');
progress.state.visited.push('Paul G. Allen Center');
assert.equal(ui.nextTarget,null);button('Next quest step');button('2003');
assert.equal(ui.nextTarget.name,'Bill & Melinda Gates Center');
progress.state.visited.push('Bill & Melinda Gates Center');button('Next quest step');button('2019');
assert.equal(ui.nextTarget,null);button('Next quest step');button('Undergraduate researchers');
assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
button('Campus quests');button('Stop following');
assert.equal(store.get('uw-campus-codex-active-v1'),'');
assert.equal(nextRallyCard(RALLIES[0],{},[]),null);
assert.equal(nextRallyCard(RALLIES[1],{},[]).id,'symposium');
assert.equal(nextRallyCard(null,{},landmarks),null);
console.log('Codex real-world footprint, stamp persistence, active rally and UI state tests passed');

// Gwanak codex-plus search and collection-state filter regression.
const denny=LORE.find(c=>c.id==='denny-hall-history');
assert.ok(denny);assert.equal(LORE.length,174);
for(const [q,status,stamps,ready,expected] of [
 ['DENNY','all',{},true,true],['  history  ','all',{},true,true],
 ['gates','all',{},true,false],['','collected',{},true,false],
 ['','collected',{[denny.id]:true},true,true],['','missing',{[denny.id]:true},true,false],
 ['','ready',{},false,false],['','ready',{},true,true],['','ready',{[denny.id]:true},true,false]
])assert.equal(matchesCodexCard(denny,stamps,ready,q,status),expected);
button('All cards');
const root=document.body.children.at(-1);
const input=all(root).find(e=>e.tag==='input');
const filter=all(root).find(e=>e.tag==='select');
const filters=all(root).find(e=>e.children.includes(input));
const visibleRows=()=>all(root).filter(e=>e.className==='gm-sec'&&e.style.display!=='none');
assert.equal(visibleRows().length,LORE.length);
input.value='first building on the hill';input.oninput();assert.equal(visibleRows().length,1);
filter.value='collected';filter.onchange();assert.equal(visibleRows().length,0);
filter.value='ready';filter.onchange();assert.equal(visibleRows().length,1);
button(denny.title);assert.equal(filters.hidden,true);button('Denny Hall');
button('All cards');assert.equal(visibleRows().length,0);
filter.value='collected';filter.onchange();assert.equal(visibleRows().length,1);
assert.equal(JSON.parse(store.get('uw-campus-codex-v1')).founding,true);
console.log('Codex live search and collection filters passed');

// Reconcile PR #82 category filter, sourced cards, and monotonic stamp saves.
const category=all(root).find(e=>e['aria-label']==='Filter campus fact categories');
input.value='';filter.value='all';category.value='Campus events';category.onchange();
assert.equal(visibleRows().length,LORE.filter(c=>c.category==='Campus events').length);
input.value='meet the campus clubs';input.oninput();assert.equal(visibleRows().length,1);
button('Meet the Campus Clubs');button('Meeting student organizations');
assert.ok(has('History stamp collected'));
const otherTab=JSON.parse(store.get('uw-campus-codex-v1'));otherTab['future-feature']=true;otherTab['research-opportunities']=true;store.set('uw-campus-codex-v1',JSON.stringify(otherTab));
button('All cards');assert.equal(ui.count,Object.keys(otherTab).filter(id=>LORE.some(c=>c.id===id)).length);
button('Campus quests');button('Follow Campus Connections');assert.ok(has('Quest complete!'));
button('All cards');category.value='all';input.value='burke';input.oninput();button('A Museum of Living Research');button('Burke Museum');
assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-feature'],true);
assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['research-opportunities'],true);
console.log('Category, reconciled rally, and cross-build stamp persistence tests passed');

 // Staged fictional archive activity uses an existing mapped information stop.
 button('All cards');input.value='';filter.value='all';category.value='all';input.oninput();
 progress.state.visited=progress.state.visited.filter(n=>n!=='Odegaard Undergraduate Library');
 button('The Mystery of the Unlabeled Photograph');
 assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 const exerciseCard=LORE.find(c=>c.id==='archive-exhibit-review'),before=ui.count;
 button(exerciseCard.exercise[0].options[0]);assert.ok(has('Visit Odegaard'));assert.equal(ui.count,before);
 progress.state.visited.push('Odegaard Undergraduate Library');
 button(exerciseCard.exercise[0].options[1]);assert.ok(has('Try a more'));assert.equal(ui.count,before);
 for(let i=0;i<exerciseCard.exercise.length;i++){
  const q=exerciseCard.exercise[i];button(q.options[q.answer]);
  if(i<exerciseCard.exercise.length-1){assert.equal(ui.count,before);button('Next review');}
 }
 assert.equal(ui.count,before+1);assert.ok(has('History stamp collected'));
 button(exerciseCard.exercise.at(-1).options[exerciseCard.exercise.at(-1).answer]);assert.equal(ui.count,before+1);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['archive-exhibit-review'],true);
 button('All cards');button('Campus quests');button('Follow Archive Detective');assert.ok(has('Answer Start with a Research Question'));
 button('Next quest step');button('Develop a focused research question');
 button('Next quest step');button('Allen Library South basement');assert.ok(has('Quest complete!'));
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-feature'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.ok(has('✓ The Mystery of the Unlabeled Photograph'));
 console.log('Staged archive review, visit gate and persistence tests passed');

 // HUB campus-life rally uses the existing mapped HUB, with no real reservations.
 button('All cards');input.value='';filter.value='all';category.value='all';input.oninput();
 progress.state.visited=progress.state.visited.filter(n=>n!=='Husky Union Building');
 button('Campus quests');button('Follow HUB Community Night');
 assert.equal(ui.nextTarget.name,'Husky Union Building');
 button('Next quest step');button('Twelve');assert.ok(has('Visit Husky Union Building'));
 const beforeHub=ui.count;
 progress.state.visited.push('Husky Union Building');
 button('Twelve');assert.equal(ui.count,beforeHub+1);
 button('Next quest step');button('Student government');assert.equal(ui.count,beforeHub+2);
 button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 const hub=LORE.find(c=>c.id==='hub-welcome-planner');
 button(hub.exercise[0].options[0]);assert.ok(has('Try a more'));
 for(let i=0;i<hub.exercise.length;i++){
  const q=hub.exercise[i];button(q.options[q.answer]);
  if(i<hub.exercise.length-1){assert.equal(ui.count,beforeHub+2);button('Next review');}
 }
 assert.equal(ui.count,beforeHub+3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['hub-welcome-planner'],true);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-feature'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.ok(has('✓ Plan a Club Game Night'));
 console.log('HUB community rally, visit gate and persistence tests passed');

 // The audio notebook uses the existing Odegaard visit and staged review.
 button('Campus quests');button('Follow Campus Audio Notebook');
 progress.state.visited=progress.state.visited.filter(n=>n!=='Odegaard Undergraduate Library');
 assert.equal(ui.nextTarget.name,'Odegaard Undergraduate Library');
 button('Next quest step');button('To give classmates timely access');
 assert.ok(has('Visit Odegaard'));const beforeAudio=ui.count;
 progress.state.visited.push('Odegaard Undergraduate Library');
 button('To give classmates timely access');assert.equal(ui.count,beforeAudio+1);
 button('Next quest step');button('Audio recording and editing');assert.equal(ui.count,beforeAudio+2);
 button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 const audioBrief=LORE.find(c=>c.id==='campus-audio-brief');
 button(audioBrief.exercise[0].options[0]);assert.ok(has('Try a more'));
 for(let i=0;i<audioBrief.exercise.length;i++){
  const q=audioBrief.exercise[i];button(q.options[q.answer]);
  if(i<audioBrief.exercise.length-1){assert.equal(ui.count,beforeAudio+2);button('Next review');}
 }
 assert.equal(ui.count,beforeAudio+3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['campus-audio-brief'],true);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-feature'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.ok(has('✓ Make a Campus Audio Brief'));
 console.log('Campus audio notebook, visit gate and persistence tests passed');

 // Commute trail: three distinct existing stops; each must be visited.
 button('Campus quests');button('Follow Husky Commute Trail');
 const startCommute=ui.count;
 const trip=RALLIES.find(r=>r.id==='campus-commute');
 assert.equal(new Set(trip.stops.map(id=>LORE.find(c=>c.id===id).place)).size,3);
 for(const [id,answer] of [['uw-upass-transit','Link light rail'],['hub-bike-walk','Walk the bicycle']]){
  const card=LORE.find(c=>c.id===id);
  progress.state.visited=progress.state.visited.filter(n=>n!==card.place);
  assert.equal(ui.nextTarget.name,card.place);
  button('Next quest step');const prior=ui.count;
  button(answer);assert.ok(has('Visit '+card.place));assert.equal(ui.count,prior);
  progress.state.visited.push(card.place);button(answer);assert.equal(ui.count,prior+1);
 }
 const commute=LORE.find(c=>c.id==='campus-commute-check');
 progress.state.visited=progress.state.visited.filter(n=>n!==commute.place);
 assert.equal(ui.nextTarget.name,commute.place);button('Next quest step');
 assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 button(commute.exercise[0].options[commute.exercise[0].answer]);assert.ok(has('Visit The Quad'));
 assert.equal(ui.count,startCommute+2);
 progress.state.visited.push(commute.place);
 button(commute.exercise[0].options[0]);assert.ok(has('Try a more'));
 for(let i=0;i<commute.exercise.length;i++){
  const q=commute.exercise[i];button(q.options[q.answer]);
  if(i<commute.exercise.length-1){assert.equal(ui.count,startCommute+2);button('Next review');}
 }
 assert.equal(ui.count,startCommute+3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['campus-commute-check'],true);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-feature'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.ok(has('✓ Plan a Car-Free Campus Day'));
 console.log('Commute trail: visit gates, staged checklist, guidance, persistence passed');

 // Three-stop field study, with source links and visit-gated fictional review.
 button('Campus quests');button('Follow Husky Field Study');
 const beforeField=ui.count;
 for(const id of ['mary-gates-research','hub-tech-loan']){
  const card=LORE.find(c=>c.id===id);
  progress.state.visited=progress.state.visited.filter(n=>n!==card.place);
  assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.ok(has('Source:'));
  const prior=ui.count;button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,prior);
  progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(ui.count,prior+1);
 }
 const field=LORE.find(c=>c.id==='field-study-proposal');
 progress.state.visited=progress.state.visited.filter(n=>n!==field.place);
 assert.equal(ui.nextTarget.name,field.place);button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 button(field.exercise[0].options[field.exercise[0].answer]);assert.ok(has('Visit The Quad'));
 progress.state.visited.push(field.place);
 for(const [i,q] of field.exercise.entries()){
  button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
  button(q.options[q.answer]);if(i<field.exercise.length-1){assert.equal(ui.count,beforeField+2);button('Next review');}
 }
 assert.equal(ui.count,beforeField+3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['field-study-proposal'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.ok(has('✓ Design a Small Field Study'));
 console.log('Field study trail, mapped visit gates and persistence passed');

 // Blossom notebook: clean independent save and the existing Quad visit gate.
 store.set('uw-campus-codex-v1',JSON.stringify({quad:true,'unknown-blossom-build':true}));
 store.set('uw-campus-codex-active-v1','');
 ui=mountCodex({progress,landmarks});ui.open();
 button('Campus quests');button('Follow Blossom Research Notebook');
 const beforeBloom=ui.count;
 progress.state.visited=progress.state.visited.filter(n=>n!=='The Quad');
 for(const id of ['brockman-tree-tour','bloom-observers-2020']){
  const card=LORE.find(c=>c.id===id);
  assert.equal(ui.nextTarget.name,'The Quad');button('Next quest step');assert.ok(has('Source:'));
  const prior=ui.count;button(card.options[card.answer]);assert.ok(has('Visit The Quad'));assert.equal(ui.count,prior);
  progress.state.visited.push('The Quad');button(card.options[card.answer]);assert.equal(ui.count,prior+1);
  progress.state.visited=progress.state.visited.filter(n=>n!=='The Quad');
 }
 const bloom=LORE.find(c=>c.id==='bloom-notebook');
 assert.equal(ui.nextTarget.name,'The Quad');button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 button(bloom.exercise[0].options[bloom.exercise[0].answer]);assert.ok(has('Visit The Quad'));
 progress.state.visited.push('The Quad');
 for(const [i,q] of bloom.exercise.entries()){
  button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
  button(q.options[q.answer]);if(i<bloom.exercise.length-1){assert.equal(ui.count,beforeBloom+2);button('Next review');}
 }
 assert.equal(ui.count,beforeBloom+3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))[bloom.id],true);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['unknown-blossom-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.ok(has('✓ Build a Blossom Observation Log'));
 console.log('Blossom notebook visit gates, source labels, staged review and persistence passed');

 // Mapping lab: independent save, three mapped stops, sources, review and persistence.
 store.set('uw-campus-codex-v1',JSON.stringify({'future-map-build':true}));
 store.set('uw-campus-codex-active-v1','');
 progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();
 button('Campus quests');button('Follow Husky Mapping Lab');
 assert.equal(ui.count,0);
 for(const id of ['uw-gis-support','uw-data-visualization']){
  const card=LORE.find(c=>c.id===id);
  assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
  const prior=ui.count;button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,prior);
  progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(ui.count,prior+1);
 }
 const mapReview=LORE.find(c=>c.id==='campus-map-review');
 assert.equal(ui.nextTarget.name,'The Quad');button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 button(mapReview.exercise[0].options[mapReview.exercise[0].answer]);assert.ok(has('Visit The Quad'));assert.equal(ui.count,2);
 progress.state.visited.push('The Quad');
 for(const [i,q] of mapReview.exercise.entries()){
  button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
  button(q.options[q.answer]);if(i<mapReview.exercise.length-1){assert.equal(ui.count,2);button('Next review');}
 }
 assert.equal(ui.count,3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))[mapReview.id],true);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-map-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.ok(has('✓ Review a Campus Map'));
 assert.equal(ui.count,3);
 console.log('Mapping lab source labels, mapped visit gates, staged review and persistence passed');

// Literature search: two library stamps, a separate mapped research stop, and reload.
store.set('uw-campus-codex-v1',JSON.stringify({'future-literature-build':true}));
store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow Husky Literature Search');
assert.equal(ui.nextTarget.name,'Odegaard Undergraduate Library');button('Next quest step');button('A regional library partnership');assert.ok(has('Visit Odegaard'));assert.equal(ui.count,0);
progress.state.visited.push('Odegaard Undergraduate Library');button('A regional library partnership');assert.equal(ui.count,1);assert.equal(ui.nextTarget,null);
button('Next quest step');assert.ok(has('Source:'));button('A subject specialist librarian');assert.equal(ui.count,2);assert.equal(ui.nextTarget.name,'Paul G. Allen Center');
button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));const lit=LORE.find(c=>c.id==='literature-search-review');
button(lit.exercise[0].options[2]);assert.ok(has('Visit Paul G. Allen Center'));assert.equal(ui.count,2);progress.state.visited.push('Paul G. Allen Center');
for(const [i,q] of lit.exercise.entries()){button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));button(q.options[q.answer]);if(i<lit.exercise.length-1){assert.equal(ui.count,2);button('Next review');}}
assert.equal(ui.count,3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-literature-build'],true);
ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Rescue a Missing Reference'));
console.log('Literature search visit gates, source labels, staged review and reload passed');

// Culture showcase: historic event, museum facts, and three mapped visit gates.
store.set('uw-campus-codex-v1',JSON.stringify({'future-culture-build':true}));
store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow Husky Culture Showcase');
assert.equal(ui.count,0);
for(const id of ['henry-student-films-2026','burke-visible-research']){
 const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
 const prior=ui.count;button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,prior);
 progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(ui.count,prior+1);
}
const culture=LORE.find(c=>c.id==='campus-exhibit-review');assert.equal(ui.nextTarget.name,culture.place);button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
button(culture.exercise[0].options[culture.exercise[0].answer]);assert.ok(has('Visit Husky Union Building'));assert.equal(ui.count,2);progress.state.visited.push(culture.place);
for(const [i,q] of culture.exercise.entries()){button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));button(q.options[q.answer]);if(i<culture.exercise.length-1){assert.equal(ui.count,2);button('Next review');}}
assert.equal(ui.count,3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-culture-build'],true);
ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Curate a Campus Showcase'));
console.log('Culture showcase visit gates, historical source labels, staged review and reload passed');

 // Green event: real information cards, three distinct mapped stops and a fictional review.
 store.set('uw-campus-codex-v1',JSON.stringify({'future-green-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow Husky Green Event');
 assert.equal(ui.count,0);
 for(const id of ['uw-reuse-program','uw-campus-compost']){
  const card=LORE.find(c=>c.id===id);
  assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
  const prior=ui.count;button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,prior);
  progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(ui.count,prior+1);
 }
 const green=LORE.find(c=>c.id==='campus-waste-review');
 assert.equal(ui.nextTarget.name,green.place);button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 button(green.exercise[0].options[green.exercise[0].answer]);assert.ok(has('Visit The Quad'));assert.equal(ui.count,2);
 progress.state.visited.push(green.place);
 for(const [i,q] of green.exercise.entries()){
  button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
  button(q.options[q.answer]);if(i<green.exercise.length-1){assert.equal(ui.count,2);button('Next review');}
 }
 assert.equal(ui.count,3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-green-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Design a Low-Waste Club Event'));
 console.log('Green event visit gates, fact sources, staged review and persistence passed');

// Inclusive research: sourced cards, three mapped stops, staged review and persistence.
store.set('uw-campus-codex-v1',JSON.stringify({'future-access-build':true}));
store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow Husky Inclusive Research');
assert.equal(ui.count,0);
for(const id of ['uw-accessible-computing','uw-student-access']){
 const card=LORE.find(c=>c.id===id);
 assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
 const prior=ui.count;button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,prior);
 progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(ui.count,prior+1);
}
const inclusive=LORE.find(c=>c.id==='inclusive-poster-review');
assert.equal(ui.nextTarget.name,inclusive.place);button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
button(inclusive.exercise[0].options[inclusive.exercise[0].answer]);assert.ok(has('Visit Paul G. Allen Center'));assert.equal(ui.count,2);
progress.state.visited.push(inclusive.place);
for(const [i,q] of inclusive.exercise.entries()){
 button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
 button(q.options[q.answer]);if(i<inclusive.exercise.length-1){assert.equal(ui.count,2);button('Next review');}
}
assert.equal(ui.count,3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-access-build'],true);
ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Make a Research Poster for Everyone'));
console.log('Inclusive research: visit gates, factual source labels, staged review and reload passed');

 // Community harvest: sourced information stops, staged research, visit gating and reload.
 store.set('uw-campus-codex-v1',JSON.stringify({'future-food-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow Husky Community Harvest');
 assert.equal(ui.count,0);
 for(const id of ['uw-farm-learning','uw-pantry-service']){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
  const prior=ui.count;button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
  button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,prior);
  progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(ui.count,prior+1);
 }
 const harvest=LORE.find(c=>c.id==='food-systems-review');
 assert.equal(ui.nextTarget.name,harvest.place);button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 button(harvest.exercise[0].options[harvest.exercise[0].answer]);assert.ok(has('Visit '+harvest.place));assert.equal(ui.count,2);
 progress.state.visited.push(harvest.place);
 for(const [i,q] of harvest.exercise.entries()){
  button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));button(q.options[q.answer]);
  if(i<harvest.exercise.length-1){assert.equal(ui.count,2);button('Next review');}
 }
 assert.equal(ui.count,3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-food-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Trace a Community Harvest'));
 console.log('Community harvest: visit gates, fact sources, staged review and persistence passed');

 // Quest search and progress filters: no save changes, active guidance remains independent.
 store.set('uw-campus-codex-v1',JSON.stringify({'future-maker-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');
 const questRoot=document.body.children.at(-1);
 const questSearch=all(questRoot).find(e=>e['aria-label']==='Search campus quests');
 const questFilter=all(questRoot).find(e=>e['aria-label']==='Filter campus quests');
 const questRows=()=>all(questRoot).filter(e=>e.className==='gm-sec'&&e.style.display!=='none');
 assert.equal(questRows().length,RALLIES.length);
 questSearch.value='  prototype workshop  ';questSearch.oninput();assert.equal(questRows().length,1);
 assert.ok(has('1 matching quests'));
 questFilter.value='visit';questFilter.onchange();assert.equal(questRows().length,1);
 progress.state.visited.push('Husky Union Building');questFilter.onchange();assert.equal(questRows().length,0);
 progress.state.visited=[];questFilter.onchange();assert.equal(questRows().length,1);
 questFilter.value='ready';questFilter.onchange();assert.equal(questRows().length,0);
 progress.state.visited.push('Husky Union Building');questFilter.onchange();assert.equal(questRows().length,1);
 progress.state.visited=[];questFilter.onchange();assert.equal(questRows().length,0);
 questFilter.value='all';questFilter.onchange();assert.equal(questRows().length,1);
 questSearch.value='not a real quest name';questSearch.oninput();assert.equal(questRows().length,0);assert.ok(has('0 matching quests'));
 questSearch.value='';questFilter.value='completed';questFilter.onchange();assert.equal(questRows().length,0);
 questFilter.value='unfinished';questFilter.onchange();assert.equal(questRows().length,RALLIES.length);
 button('Follow Husky Prototype Workshop');questFilter.value='followed';questFilter.onchange();assert.equal(questRows().length,1);
 questSearch.value='not a real quest name';questSearch.oninput();assert.equal(questRows().length,0);
 assert.equal(ui.nextTarget.name,'Husky Union Building');button('Next quest step');
 assert.equal(all(questRoot).find(e=>e.children.includes(questSearch)).hidden,true);
 for(const [index,id] of ['uw-mill-makerspace','uw-design-acl'].entries()){
  const card=LORE.find(c=>c.id===id);
  if(index)button('Next quest step');
  assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
  button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
  progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(ui.count,index+1);
 }
 const prototype=LORE.find(c=>c.id==='prototype-review');
 assert.equal(ui.nextTarget.name,prototype.place);button('Next quest step');assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
 button(prototype.exercise[0].options[prototype.exercise[0].answer]);assert.ok(has('Visit The Quad'));
 progress.state.visited.push(prototype.place);
 for(const [i,q] of prototype.exercise.entries()){
  button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));button(q.options[q.answer]);
  if(i<prototype.exercise.length-1){assert.equal(ui.count,2);button('Next review');}
 }
 assert.equal(ui.count,3);assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 button('Campus quests');assert.equal(questRows().length,0);questSearch.value='';questFilter.value='completed';questFilter.onchange();assert.equal(questRows().length,1);
 questFilter.value='ready';questFilter.onchange();assert.ok(!questRows().some(row=>all(row).some(el=>el.textContent==='Husky Prototype Workshop')));
 questFilter.value='unfinished';questFilter.onchange();assert.equal(questRows().length,RALLIES.length-1);
 questFilter.value='followed';questFilter.onchange();assert.equal(questRows().length,1);button('Stop following');assert.equal(questRows().length,0);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-maker-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Test a Campus Prototype'));
 console.log('Prototype rally and quest search/progress filters passed');

 // Data stewardship (previously missing regression) and community data lab.
 for(const routeId of ['data-stewardship-trail','community-data-trail']){
  const route=RALLIES.find(r=>r.id===routeId);assert.ok(route);
  store.set('uw-campus-codex-v1',JSON.stringify({'future-data-build':true}));
  store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
  ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
  for(const [index,id] of route.stops.entries()){
   const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
   assert.equal(ui.count,index);
   if(card.exercise){
    assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
    button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
    progress.state.visited.push(card.place);
    for(const [i,q] of card.exercise.entries()){
     button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
     button(q.options[q.answer]);
     if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
    }
   }else{
    assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
    button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
    button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
    progress.state.visited.push(card.place);button(card.options[card.answer]);
   }
   assert.equal(ui.count,index+1);
  }
  assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
  assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-data-build'],true);
  ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);
  assert.ok(has('✓ '+LORE.find(c=>c.id===route.stops[2]).title));
 }
 console.log('Data stewardship and community data lab regressions passed');

// Research integrity: existing location gates, factual links, staged review and reload.
{
 const route=RALLIES.find(r=>r.id==='research-integrity-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-integrity-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);
    if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-integrity-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Research Abstract'));
}
console.log('Research integrity visit gates, source labels, staged review and persistence passed');

// Student media: historical event, visit gates, retries and persistence.
{
 const route=RALLIES.find(r=>r.id==='student-media-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-media-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   if(id==='uw-rainy-dawg-open-studio')assert.ok(has('past event'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-media-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Edit a Campus News Brief'));
}
console.log('Student newsroom visit, source, staged review and persistence passed');

// Astronomy outreach: mapped information stops, source labels, staged review and save compatibility.
{
 const route=RALLIES.find(r=>r.id==='astronomy-outreach-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-sky-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-sky-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Check an Astronomer's Log"));
}
console.log('Skywatch notebook visit gates, sourced facts, staged review and persistence passed');

// Husky spirit: historical facts, fictional pep rally, visit gates, retry and persistence.
{
 const route=RALLIES.find(r=>r.id==='husky-spirit-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-spirit-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-spirit-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Run a Fictional Pep Rally"));
}
console.log('Husky spirit visit gates, source labels, staged review and persistence passed');

// Marine field notebook: factual research outreach, fictional survey, visit gates, retry and persistence.
{
 const route=RALLIES.find(r=>r.id==='marine-field-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-marine-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-marine-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Review a Marine Field Notebook"));
}
console.log('Marine field notebook visit gates, source labels, staged review and persistence passed');

// Seismic signal lab: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='seismic-signal-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-seismic-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-seismic-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Decode a Synthetic Seismic Signal"));
}
console.log('Seismic signal lab visit gates, source labels, staged review and persistence passed');

// Husky Arts Walk: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='campus-arts-walk-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-arts-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('outside the building')||has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-arts-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Curate a Fictional Campus Arts Walk"));
}
console.log('Husky Arts Walk visit gates, source labels, staged review and persistence passed');

assert.ok(got.some(v=>v.name==='Art Building'&&v.osmId===26447635&&v.roadId===445392913));
assert.ok(got.some(v=>v.name==='Meany Hall'&&v.osmId===26447608&&v.roadId===447083067));

// Oral history trail: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='oral-history-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-oral-history-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-oral-history-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Edit a Fictional Oral History Exhibit"));
}
console.log('Oral history trail visit gates, source labels, staged review and persistence passed');


// Botany notebook trail: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='botany-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-botany-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-botany-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Review a Fictional Plant Survey"));
}
console.log('Botany notebook trail visit gates, source labels, staged review and persistence passed');


assert.ok(got.some(v=>v.name==='Life Sciences Building'&&v.osmId===522343055&&v.roadId===1164290736));
assert.ok(got.some(v=>v.name==='Hitchcock Hall'&&v.osmId===37119927&&v.roadId===490999797));

// Startup pitch trail: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='startup-pitch-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-startup-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-startup-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Pitch a Fictional Campus Invention"));
}
console.log('Startup pitch trail visit gates, source labels, staged review and persistence passed');





// Weather and climate trail: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='weather-climate-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-weather-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-weather-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Review a Fictional Rainy Campus Report"));
}
console.log('Weather and climate trail visit gates, source labels, staged review and persistence passed');

// Wayfinding trail: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='access-wayfinding-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-wayfinding-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-wayfinding-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Review a Fictional Wayfinding Report"));
}
console.log('Wayfinding trail visit gates, source labels, staged review and persistence passed');

// Clean energy trail: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='clean-energy-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-energy-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-energy-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Review a Fictional Campus Microgrid"));
}
console.log('Clean energy trail visit gates, source labels, staged review and persistence passed');

// Population health trail: sourced facts, synthetic traces, visit gates and persistence.
{
 const route=RALLIES.find(r=>r.id==='population-health-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-population-health-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');
  assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-population-health-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has("✓ Review a Fictional Neighborhood Survey"));
}
console.log('Population health trail visit gates, source labels, staged review and persistence passed');

 
// Recreation relay: genuine mapped exteriors, source labels, fictional staged review, flat saves.
{
 const route=RALLIES.find(r=>r.id==='campus-recreation-relay-trail');assert.ok(route);
 assert.ok(got.some(v=>v.name==='IMA Building'&&v.osmId===160546421));
 assert.ok(got.some(v=>v.name==='Conibear Shellhouse'&&v.osmId===54457682));
 store.set('uw-campus-codex-v1',JSON.stringify({'future-recreation-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('exterior information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-recreation-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Plan a Fictional Campus Recreation Relay'));
}
console.log('Recreation relay mapped visits, factual source labels, staged review and persistence passed');

// Global welcome: sourced fact cards, existing stops, visit gates, staged review and flat saves.
{
 const route=RALLIES.find(r=>r.id==='global-welcome-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-global-welcome-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-global-welcome-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Plan a Fictional Cross-Campus Welcome'));
}
console.log('Global welcome mapped visits, factual source labels, staged review and persistence passed');

// Design race: sourced fact cards, existing stops, visit gates, staged review and flat saves.
{
 const route=RALLIES.find(r=>r.id==='student-design-race-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-student-design-race-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-student-design-race-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Design Race'));
}
console.log('Design race mapped visits, factual source labels, staged review and persistence passed');

// Ocean robot notebook: mapped visit gates, source links, staged review, reload.
{
 const route=RALLIES.find(r=>r.id==='ocean-robot-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-ocean-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-ocean-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Ocean Robot Dive'));
}
// Keep main's stricter ground-stop filters when merging the additional codex sites.
for(const tags of [{access:'destination'},{foot:'private'},{level:'1'},{opening_hours:'Mo-Fr'},{'foot:conditional':'no @ (night)'},{indoor:'room'},{smoothness:'impassable'}])assert.equal(publicGroundStop(tags),false);
for(const tags of [{},{foot:'designated',layer:'0.0',level:0},{access:'permissive',opening_hours:'24/7'}])assert.equal(publicGroundStop(tags),true);
console.log('Ocean robot notebook and main ground-stop guard passed');

// Community history guide: mapped visit gates, source links, staged review, reload.
{
 const route=RALLIES.find(r=>r.id==='community-history-guide-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-community-history-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-community-history-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Campus History Guide'));
}

// Preservation notebook: mapped visit gates, source links, staged review, reload.
{
 const route=RALLIES.find(r=>r.id==='preservation-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-preservation-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-preservation-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Collection Care Plan'));
}

// Wind tunnel notebook: mapped visit gates, source links, staged review, reload.
{
 const route=RALLIES.find(r=>r.id==='wind-tunnel-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-wind-tunnel-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-wind-tunnel-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Wind Tunnel Notebook'));
}

{
 // Neighborhood route uses only the same OSM-derived targets already mounted by game.js.
 const districtLandmarks=[];
 const culture=appendSeattleCultureTargets(districtLandmarks,world,blocked,[0,0]);
 const neighborhood=RALLIES.find(r=>r.id==='neighborhood-notebook');
 assert.equal(culture.length,3);
 assert.deepEqual(neighborhood.stops.map(id=>LORE.find(c=>c.id===id).place),['The Ave','Burke-Gilman Trail','University Village Promenade']);
 for(const target of culture){assert.ok(!blocked(target.x,target.z,1));assert.ok(world.roads.some(r=>r.id===target.roadId))}
 assert.equal(nextRallyCard(neighborhood,{},[]),null);
 const legacy=JSON.stringify({founding:true,'future-feature':true});
 store.set('uw-campus-codex-v1',legacy);store.delete('uw-campus-codex-active-v1');
 const districtProgress={state:{visited:[]}};
 let districtUI=mountCodex({progress:districtProgress,landmarks:districtLandmarks});districtUI.open();
 button('Campus quests');button('Follow The Neighborhood Notebook');
 for(const [name,title,answer] of [
 ['The Ave','Art on The Ave','1970'],
 ['Burke-Gilman Trail','From Rails to Trails','A railroad'],
 ['University Village Promenade','Shopping Under the Sky','An outdoor shopping center']
 ]){
  assert.equal(districtUI.nextTarget.name,name);
  button('Next quest step');assert.ok(has(title));button(answer);assert.ok(has('Visit '+name));
  const before=districtUI.count;districtProgress.state.visited.push(name);button(answer);assert.equal(districtUI.count,before+1);
  button(answer);assert.equal(districtUI.count,before+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(districtUI.nextTarget,null);
 districtUI=mountCodex({progress:districtProgress,landmarks:districtLandmarks});districtUI.open();
 assert.equal(districtUI.count,4);assert.ok(has('Quest complete!'));
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-feature'],true);
 console.log('Neighborhood rally: real mapped stops, visit gating, sequential guidance and legacy saves passed');

}


// Rover field log: historical event, sourced facts, visit gating, staged review and flat-v1 saves.
{
 const route=RALLIES.find(r=>r.id==='rover-field-log-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-rover-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   if(index===0)assert.ok(has('past event'));else assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-rover-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Rover Field Log'));
 console.log('Rover field log: sourced past event, visit gates, staged review, reload passed');
}

// Salmon field notebook: sourced research facts, visit gating, staged review and flat-v1 saves.
{
 const route=RALLIES.find(r=>r.id==='salmon-field-notebook-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-salmon-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-salmon-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Salmon Field Notebook'));
 console.log('Salmon field notebook: sourced research facts, visit gates, staged review, reload passed');
}

// Student stage rehearsal: sourced past events, visit gating, staged review and flat-v1 saves.
{
 const route=RALLIES.find(r=>r.id==='student-stage-rehearsal-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-stage-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   assert.ok(has('past event'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-stage-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Plan a Fictional Student Showcase'));
 console.log('Student stage rehearsal: sourced past events, visit gates, staged review, reload passed');
}

// Coding sprint: sourced game information stops, visit gating, staged review and flat-v1 saves.
{
 const route=RALLIES.find(r=>r.id==='campus-code-sprint-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-code-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   assert.ok(has('game information stop'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-code-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Review a Fictional Campus Game Build'));
 console.log('Coding sprint: sourced game information stops, visit gates, staged review, reload passed');
}

{
 store.set('uw-campus-codex-v1',JSON.stringify(Object.fromEntries(LORE.map(c=>[c.id,true]))));
 const completeUI=mountCodex({progress:{state:{visited:[]}},landmarks});completeUI.open();button('Campus quests');
 let filter=all(document.body.children.at(-1)).find(e=>e['aria-label']==='Filter campus quests');filter.value='visit';filter.onchange();assert.ok(has('0 matching quests'));
 store.set('uw-campus-codex-v1','{}');
 // All knowledge-only cards remain answerable, but no unmapped destination is a map-visit quest.
 const missingUI=mountCodex({progress:{state:{visited:[]}},landmarks:[]});missingUI.open();button('Campus quests');
 filter=all(document.body.children.at(-1)).find(e=>e['aria-label']==='Filter campus quests');filter.value='visit';filter.onchange();assert.ok(has('0 matching quests'));
}

 // Bike workshop: exterior visit gates, staged review and save reload.
 {
 const route=RALLIES.find(r=>r.id==='bike-commute-workshop-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-bike-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-bike-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Plan a Fictional Bike Commute'));
 }

 // UWild weekend: exterior visit gates, staged review and save reload.
 {
 const route=RALLIES.find(r=>r.id==='uwild-weekend-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-uwild-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-uwild-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Pack a Fictional Weekend Bag'));
 }

// Campus zine: exterior visit gates, staged review and save reload.
 {
 const route=RALLIES.find(r=>r.id==='uw-campus-zine-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-zine-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);button('Next quest step');assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-zine-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Edit a Fictional Campus Anthology'));
 }

// Commuter study day: inline quest continuation, visit gating, staged exercise and reload.
{
 const route=RALLIES.find(r=>r.id==='uw-commuter-study-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-commuter-build':true}));store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 const continuation=()=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent==='Continue followed quest');
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);assert.equal(continuation().hidden,true);assert.equal(ui.count,index);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);assert.equal(continuation().hidden,true);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));assert.equal(continuation().hidden,true);
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);assert.equal(continuation().hidden,true);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));assert.equal(continuation().hidden,true);
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);assert.equal(continuation().hidden,true);
   progress.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(continuation().hidden,false);button(card.options[card.answer]);assert.equal(ui.count,index+1);
  }
  assert.equal(ui.count,index+1);
  if(index<route.stops.length-1)button('Continue followed quest');else assert.equal(continuation().hidden,true);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-commuter-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Plan a Fictional Study Day'));
 // An unrelated card must not offer a continuation into a previously followed route.
 button('Campus quests');button('Follow Postdoc Poster Trail');button('All cards');button('A University Before Seattle Grew');button('1861');assert.equal(continuation().hidden,true);
}


// Community learning: visit gates, fictional workshop, inline continuation and persistence.
{
 const route=RALLIES.find(r=>r.id==='uw-community-learning-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-community-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 const continuation=()=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent==='Continue followed quest');
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);
  assert.equal(ui.count,index);assert.equal(continuation().hidden,true);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));assert.equal(ui.count,index);
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
  if(index<route.stops.length-1){assert.equal(continuation().hidden,false);button('Continue followed quest');}
  else assert.equal(continuation().hidden,true);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-community-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Build a Fictional Learning Workshop'));
}


// Career fair practice: visit gates, staged review, continuation and persistence.
{
 const route=RALLIES.find(r=>r.id==='uw-career-fair-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-career-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 const continuation=()=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent==='Continue followed quest');
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);
  assert.equal(ui.count,index);assert.equal(continuation().hidden,true);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));assert.equal(ui.count,index);
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
  if(index<route.stops.length-1){assert.equal(continuation().hidden,false);button('Continue followed quest');}
  else assert.equal(continuation().hidden,true);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-career-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Plan a Fictional Career Fair Visit'));
}


// Green campus pilot: visit gates, staged review, continuation and persistence.
{
 const route=RALLIES.find(r=>r.id==='uw-sustainability-pilot-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-sustainability-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 const continuation=()=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent==='Continue followed quest');
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);
  assert.equal(ui.count,index);assert.equal(continuation().hidden,true);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));assert.equal(ui.count,index);
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
  if(index<route.stops.length-1){assert.equal(continuation().hidden,false);button('Continue followed quest');}
  else assert.equal(continuation().hidden,true);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-sustainability-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Plan a Fictional Green Campus Pilot'));
}


// Rowing history: visit gates, staged review, continuation and persistence.
{
 const route=RALLIES.find(r=>r.id==='uw-rowing-history-trail');assert.ok(route);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-rowing-build':true}));
 store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 const continuation=()=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent==='Continue followed quest');
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);
  assert.equal(ui.count,index);assert.equal(continuation().hidden,true);
  if(card.exercise){
   assert.ok(has('Fictional game activity'));assert.ok(!has('Source:'));
   button(card.exercise[0].options[card.exercise[0].answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);
   for(const [i,q] of card.exercise.entries()){
    button(q.options[(q.answer+1)%q.options.length]);assert.ok(has('Try a more'));assert.equal(ui.count,index);
    button(q.options[q.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}
   }
  }else{
   assert.ok(has('Real campus fact:'));assert.ok(has('Source:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.ok(has('Not quite'));
   button(card.options[card.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
   progress.state.visited.push(card.place);button(card.options[card.answer]);button(card.options[card.answer]);
  }
  assert.equal(ui.count,index+1);
  if(index<route.stops.length-1){assert.equal(continuation().hidden,false);button('Continue followed quest');}
  else assert.equal(continuation().hidden,true);
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-rowing-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);assert.ok(has('✓ Read a Fictional Rowing Split Log'));
}

{
 const route=RALLIES.find(r=>r.id==='uw-commons-poster-trail');assert.ok(route);assert.equal(route.stops.length,3);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-commons-build':true}));store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 for(const [index,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);assert.equal(ui.count,index);
  const q=card.exercise?card.exercise[0]:card;button(q.options[q.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,index);
  progress.state.visited.push(card.place);
  if(card.exercise){
   for(const [i,review] of card.exercise.entries()){button(review.options[(review.answer+1)%review.options.length]);assert.equal(ui.count,index);button(review.options[review.answer]);if(i<card.exercise.length-1){assert.equal(ui.count,index);button('Next review');}}
  }else{button(card.options[card.answer]);button(card.options[card.answer]);}
  assert.equal(ui.count,index+1);if(index<route.stops.length-1)button('Continue followed quest');
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-commons-build'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);
 const row=all(document.body.children.at(-1)).find(e=>e.className==='gm-sec'&&e.children.some(c=>c.textContent==='✓ A Place to Share Research'));
 assert.ok(row);assert.ok(row.children.some(c=>c.textContent.endsWith(' · Collected')));
}


// Pattern Lab: location gate, original multi-stage exercise, and legacy stamp preservation.
{
 const route=RALLIES.find(r=>r.id==='uw-math-pattern-trail');assert.ok(route);assert.equal(route.stops.length,3);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-pattern':true}));store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 for(const [i,id] of route.stops.entries()){
  const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);assert.equal(ui.count,i);
  const q=card.exercise?card.exercise[0]:card;button(q.options[q.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,i);
  progress.state.visited.push(card.place);
  if(card.exercise){assert.ok(has('Fictional game activity'));for(const [j,x] of card.exercise.entries()){button(x.options[(x.answer+1)%x.options.length]);assert.equal(ui.count,i);button(x.options[x.answer]);if(j<card.exercise.length-1){assert.equal(ui.count,i);button('Next review');}}}
  else{assert.ok(has('Real campus fact:'));button(card.options[(card.answer+1)%card.options.length]);assert.equal(ui.count,i);button(card.options[card.answer]);button(card.options[card.answer]);}
  assert.equal(ui.count,i+1);if(i<2)button('Continue followed quest');
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-pattern'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);
}

// Nanoscale notebook regression.
{
 const route=RALLIES.find(r=>r.id==='uw-nanoscale-notebook-trail');assert.ok(route);assert.equal(route.stops.length,3);
 store.set('uw-campus-codex-v1',JSON.stringify({'future-nano':true}));store.set('uw-campus-codex-active-v1','');progress.state.visited=[];
 ui=mountCodex({progress,landmarks});ui.open();button('Campus quests');button('Follow '+route.name);button('Next quest step');
 for(const [i,id] of route.stops.entries()){
 const card=LORE.find(c=>c.id===id);assert.equal(ui.nextTarget.name,card.place);assert.equal(ui.count,i);
 const q=card.exercise?card.exercise[0]:card;button(q.options[q.answer]);assert.ok(has('Visit '+card.place));assert.equal(ui.count,i);
 progress.state.visited.push(card.place);
 if(card.exercise){assert.ok(has('Fictional game activity'));for(const [j,x] of card.exercise.entries()){button(x.options[(x.answer+1)%x.options.length]);assert.equal(ui.count,i);button(x.options[x.answer]);if(j<card.exercise.length-1){assert.equal(ui.count,i);button('Next review');}}}
 else{assert.ok(has('Source:'));button(card.options[card.answer]);button(card.options[card.answer]);}
 assert.equal(ui.count,i+1);if(i<2)button('Continue followed quest');
 }
 assert.ok(has('Quest complete!'));assert.equal(ui.nextTarget,null);assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-nano'],true);
 ui=mountCodex({progress,landmarks});ui.open();assert.equal(ui.count,3);
}
