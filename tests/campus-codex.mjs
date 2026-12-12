import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL(p,import.meta.url),'utf8')).toString('base64'));
const {appendCodexTargets,appendSeattleCultureTargets,CODEX_SITES}=await load('../systems/codex-targets.js');
const {LORE,RALLIES,routeProg,nextRallyCard,matchesCodexCard,codexMilestones,dailyCampusSpotlight,mountCodex}=await load('../systems/campus-codex.js');
const world=JSON.parse(readFileSync(new URL('../data/world.json',import.meta.url),'utf8'));
const rings=world.buildings.map(b=>({p:b.points,x0:Math.min(...b.points.map(p=>p[0])),x1:Math.max(...b.points.map(p=>p[0])),z0:Math.min(...b.points.map(p=>p[1])),z1:Math.max(...b.points.map(p=>p[1]))}));
function inside(x,z,p){let ins=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)ins=!ins}return ins}
const blocked=(x,z,r)=>rings.some(b=>x+r>=b.x0&&x-r<=b.x1&&z+r>=b.z0&&z-r<=b.z1&&[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(p=>inside(...p,b.p)));
const landmarks=[{name:'The Quad',x:0,z:0},{name:'Paul G. Allen Center',x:99999,z:99999}];
const got=appendCodexTargets(landmarks,world,blocked);
assert.equal(got.length,CODEX_SITES.length);assert.equal(CODEX_SITES.length,12);assert.equal(landmarks.length,CODEX_SITES.length+1);
for(const v of got){assert.ok(!blocked(v.x,v.z,1));assert.ok(world.roads.some(r=>r.id===v.roadId))}
assert.equal(appendCodexTargets(landmarks,{...world,origin:null},blocked).length,0);
assert.equal(appendCodexTargets([],world,()=>true).length,0);
assert.equal(new Set(LORE.map(x=>x.id)).size,LORE.length);
for(const card of LORE){
 if(card.exercise){
  assert.equal(card.fiction,true);
  assert.equal(card.exercise.length,3);
  for(const q of card.exercise)assert.ok(q.options[q.answer]&&q.question&&q.explain);
 }else assert.ok(card.options[card.answer]&&card.question);
 if(!card.fiction)assert.ok(card.source.startsWith('https://'));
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
assert.ok(denny);assert.ok(LORE.length>=84,'Integrated campus cards must not be lost');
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
input.value='denny';input.oninput();
assert.ok(visibleRows().some(row=>row.children[0].textContent===denny.title));
// The Ave bookstore fact also mentions Denny; broad searches must retain both.
assert.ok(visibleRows().some(row=>row.children[0].textContent==='A Bookshop in a Cloakroom'));
// Use the full card title for single-result collection-state assertions.
input.value=denny.title;input.oninput();assert.equal(visibleRows().length,1);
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
input.value='club';input.oninput();
assert.deepEqual(visibleRows().map(r=>r.children[0].textContent),[
 'Meet the Campus Clubs','Plan a Club Game Night','Design a Low-Waste Club Event'
]);
button('Meet the Campus Clubs');button('Meeting student organizations');
assert.ok(has('History stamp collected'));
const otherTab=JSON.parse(store.get('uw-campus-codex-v1'));otherTab['future-feature']=true;otherTab['research-opportunities']=true;store.set('uw-campus-codex-v1',JSON.stringify(otherTab));
button('All cards');assert.equal(ui.count,Object.keys(otherTab).filter(id=>LORE.some(c=>c.id===id)).length);
button('Campus quests');
const completedConnections=all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent==='Completed: Campus Connections');
assert.equal(completedConnections.disabled,true);
completedConnections.onclick();
assert.equal(store.get('uw-campus-codex-active-v1'),'');
assert.ok(has('Quest complete!'));
button('All cards');category.value='all';input.value='burke';input.oninput();button('A Museum of Living Research');button('Burke Museum');
assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['future-feature'],true);
assert.equal(JSON.parse(store.get('uw-campus-codex-v1'))['research-opportunities'],true);
console.log('Category, reconciled rally, and cross-build stamp persistence tests passed');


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

 // After-class route reuses exact mapped campus targets, existing UI and saved stamps.
 const detour=RALLIES.find(r=>r.id==='after-class-detour');
 const expectedDetour=[
  ['odegaard-recording','Odegaard Undergraduate Library','A recording booth'],
  ['hub-bowling','Husky Union Building','Twelve'],
  ['allen-library-1990','Allen Library','1990']
 ];
 assert.deepEqual(detour.stops,expectedDetour.map(v=>v[0]));
 assert.equal(nextRallyCard(detour,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'foreign-valid-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const detourProgress={state:{visited:[]}};
 let detourUI=mountCodex({progress:detourProgress,landmarks});detourUI.open();
 button('Campus quests');button('Follow The After-Class Detour');
 for(const [id,name,answer] of expectedDetour){
  const card=LORE.find(c=>c.id===id),target=landmarks.find(p=>p.name===name);
  assert.equal(card.place,name);assert.ok(target?.osmId);
  assert.ok(!blocked(target.x,target.z,1));
  assert.equal(detourUI.nextTarget.name,name);
  const count=detourUI.count;
  button('Next quest step');assert.ok(has('Real campus fact:'));
  button(card.options[(card.answer+1)%card.options.length]);assert.equal(detourUI.count,count);
  button(answer);assert.equal(detourUI.count,count);assert.ok(has('Visit '+name));
  detourProgress.state.visited.push(name);button(answer);assert.equal(detourUI.count,count+1);
  button(answer);assert.equal(detourUI.count,count+1);
 }
 assert.equal(detourUI.nextTarget,null);assert.ok(has('Quest complete!'));
 detourUI=mountCodex({progress:detourProgress,landmarks});detourUI.open();
 assert.equal(detourUI.count,4);assert.ok(has('Quest complete!'));
 const detourSaved=JSON.parse(store.get('uw-campus-codex-v1'));
 assert.ok(detourSaved.founding&&detourSaved['foreign-valid-stamp']);
 for(const [id] of expectedDetour)assert.equal(detourSaved[id],true);
 console.log('After-class rally: mapped targets, quiz gating, sequential guidance and legacy saves passed');

 // Research Toolkit uses the same OSM-derived exterior targets and existing stamp flow.
 const toolkit=RALLIES.find(r=>r.id==='research-toolkit');
 const expectedToolkit=[["odegaard-research-question","Odegaard Undergraduate Library","Refine a research question"],["allen-research-commons","Allen Library","Collaborative research work"],["gates-robotics","Bill & Melinda Gates Center","A shared robotics laboratory"]];
 assert.deepEqual(toolkit.stops,expectedToolkit.map(v=>v[0]));
 assert.equal(nextRallyCard(toolkit,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'foreign-valid-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const toolkitProgress={state:{visited:[]}};
 let toolkitUI=mountCodex({progress:toolkitProgress,landmarks});toolkitUI.open();
 button('Campus quests');button('Follow The Research Toolkit Trail');
 for(const [id,name,answer] of expectedToolkit){
  const card=LORE.find(c=>c.id===id),target=landmarks.find(p=>p.name===name);
  assert.equal(card.place,name);assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(toolkitUI.nextTarget.name,name);
  const count=toolkitUI.count;
  button('Next quest step');button(card.options[(card.answer+1)%card.options.length]);assert.equal(toolkitUI.count,count);
  button(answer);assert.equal(toolkitUI.count,count);assert.ok(has('Visit '+name));
  toolkitProgress.state.visited.push(name);button(answer);assert.equal(toolkitUI.count,count+1);
  button(answer);assert.equal(toolkitUI.count,count+1);
 }
 assert.equal(toolkitUI.nextTarget,null);assert.ok(has('Quest complete!'));
 toolkitUI=mountCodex({progress:toolkitProgress,landmarks});toolkitUI.open();
 assert.equal(toolkitUI.count,4);assert.ok(has('Quest complete!'));
 const toolkitSaved=JSON.parse(store.get('uw-campus-codex-v1'));
 assert.ok(toolkitSaved.founding&&toolkitSaved['foreign-valid-stamp']);
 for(const [id] of expectedToolkit)assert.equal(toolkitSaved[id],true);
 console.log('Research Toolkit: mapped targets, quiz gating, sequential guidance and legacy saves passed');

 // Gwanak tour.js-style rally meters and stop status, including incomplete map builds.
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,quad:true}));
 store.delete('uw-campus-codex-active-v1');
 const meterProgress={state:{visited:[]}};
 const meterUI=mountCodex({progress:meterProgress,landmarks:[{name:'The Quad',x:0,z:0},{name:'Odegaard Undergraduate Library',x:1,z:1}]});
 meterUI.open();button('Campus quests');
 const welcomeRow=()=>all(document.body.children.at(-1)).find(e=>e.className==='gm-sec'&&e.children.some(c=>c.tag==='h3'&&c.textContent==='Welcome Week Walk'));
 const welcomeMeter=()=>welcomeRow().children.find(e=>e.tag==='progress');
 assert.equal(welcomeMeter().max,3);assert.equal(welcomeMeter().value,1);
 assert.equal(welcomeMeter()['aria-label'],'Welcome Week Walk stamp progress');
 assert.ok(all(welcomeRow()).some(e=>e.textContent==='Next suggested stop: Odegaard Undergraduate Library'));
 assert.ok(all(welcomeRow()).some(e=>e.textContent==='1 remaining map stop is unavailable in this build.'));
 button('Follow Welcome Week Walk');assert.equal(meterUI.nextTarget.name,'Odegaard Undergraduate Library');
 meterProgress.state.visited.push('Odegaard Undergraduate Library');button('Campus quests');
 assert.ok(all(welcomeRow()).some(e=>e.textContent==='Next suggested stop: Tools for the Quarter'));
 button('Tools for the Quarter');button('Writing and research help');button('Campus quests');
 assert.equal(welcomeMeter().value,2);assert.equal(meterUI.nextTarget,null);
 assert.ok(has('Remaining map stop unavailable in this build'));
 assert.ok(!all(welcomeRow()).some(e=>e.textContent.startsWith('Next suggested stop:')));
 button('All cards');
 const quadRow=all(document.body.children.at(-1)).find(e=>e.className==='gm-sec'&&e.children.some(c=>c.textContent==='✓ A Grove in Bloom'));
 assert.ok(all(quadRow).some(e=>e.textContent==='Nature · Collected'));
 const foundingRow=all(document.body.children.at(-1)).find(e=>e.className==='gm-sec'&&e.children.some(c=>c.textContent==='✓ A University Before Seattle Grew'));
 assert.ok(all(foundingRow).some(e=>e.textContent==='History · Collected'));
 console.log('Rally meters, next-stop suggestions, unavailable map stops and collected status passed');

 // Gwanak tour achievements are derived from UW's known stamp IDs and routes.
 const completeWelcome=Object.fromEntries(RALLIES[0].stops.map(id=>[id,true]));
 assert.equal(codexMilestones({foreign:true})[0].value,0);
 assert.equal(codexMilestones(completeWelcome)[3].complete,true);
 assert.equal(codexMilestones(completeWelcome)[4].complete,false);
 const allKnown=Object.fromEntries(LORE.map(c=>[c.id,true]));
 assert.ok(codexMilestones(allKnown).every(m=>m.complete));
 assert.equal(codexMilestones(allKnown)[2].goal,LORE.length);
 assert.equal(codexMilestones(allKnown)[4].goal,RALLIES.length);
 store.set('uw-campus-codex-v1',JSON.stringify({...completeWelcome,foreign:true}));
 const milestoneUI=mountCodex({progress:meterProgress,landmarks});milestoneUI.open();
 button('Campus quests');assert.ok(has('2 / 5 milestones earned'));
 assert.ok(has('✓ First completed quest · 1 / 1'));
 assert.ok(has('Ten campus stamps · 3 / 10'));
 assert.equal(JSON.parse(store.get('uw-campus-codex-v1')).foreign,true);
 console.log('Derived quest milestones and save compatibility passed');

 // Creative Campus uses existing mapped exterior targets and monotonic legacy stamps.
 const creative=RALLIES.find(r=>r.id==='creative-campus');
 const expectedCreative=[["odegaard-wellness","Odegaard Undergraduate Library","Taking a restorative break"],["hub-esports","Husky Union Building","UW esports teams"],["meany-studio","Meany Hall","Black box theater"]];
 assert.deepEqual(creative.stops,expectedCreative.map(v=>v[0]));
 assert.equal(nextRallyCard(creative,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'foreign-valid-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const creativeProgress={state:{visited:[]}};
 let creativeUI=mountCodex({progress:creativeProgress,landmarks});creativeUI.open();
 button('Campus quests');button('Follow The Creative Campus Circuit');
 for(const [id,name,answer] of expectedCreative){
  const card=LORE.find(c=>c.id===id),target=landmarks.find(p=>p.name===name);
  assert.equal(card.place,name);assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(creativeUI.nextTarget.name,name);
  const count=creativeUI.count;
  button('Next quest step');button(card.options[(card.answer+1)%card.options.length]);assert.equal(creativeUI.count,count);
  button(answer);assert.equal(creativeUI.count,count);assert.ok(has('Visit '+name));
  creativeProgress.state.visited.push(name);button(answer);assert.equal(creativeUI.count,count+1);
  button(answer);assert.equal(creativeUI.count,count+1);
 }
 assert.equal(creativeUI.nextTarget,null);assert.ok(has('Quest complete!'));
 creativeUI=mountCodex({progress:creativeProgress,landmarks});creativeUI.open();
 assert.equal(creativeUI.count,4);assert.ok(has('Quest complete!'));
 const creativeSaved=JSON.parse(store.get('uw-campus-codex-v1'));
 assert.ok(creativeSaved.founding&&creativeSaved['foreign-valid-stamp']);
 for(const [id] of expectedCreative)assert.equal(creativeSaved[id],true);
 console.log('Creative Campus: existing mapped stops, quiz gating, guidance and legacy saves passed');


 // Poster Panic: reuse existing mapped stops, stamp gating, and monotonic saves.
 const poster=RALLIES.find(r=>r.id==='poster-panic');
 const expectedPoster=[["odegaard-course-reserves","Odegaard Undergraduate Library","Course reserves"],["hub-resource-maker","Husky Union Building","A button maker"],["allen-commons-power","Allen Library","A laptop charger"]];
 assert.deepEqual(poster.stops,expectedPoster.map(v=>v[0]));
 assert.equal(nextRallyCard(poster,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'foreign-valid-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const posterProgress={state:{visited:[]}};
 let posterUI=mountCodex({progress:posterProgress,landmarks});posterUI.open();
 button('Campus quests');button('Follow The Great Poster Panic');
 for(const [id,name,answer] of expectedPoster){
  const card=LORE.find(c=>c.id===id),target=landmarks.find(p=>p.name===name);
  assert.equal(card.place,name);assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(posterUI.nextTarget.name,name);
  const count=posterUI.count;
  button('Next quest step');button(card.options[(card.answer+1)%card.options.length]);assert.equal(posterUI.count,count);
  button(answer);assert.equal(posterUI.count,count);assert.ok(has('Visit '+name));
  posterProgress.state.visited.push(name);button(answer);assert.equal(posterUI.count,count+1);
  button(answer);assert.equal(posterUI.count,count+1);
 }
 assert.equal(posterUI.nextTarget,null);assert.ok(has('Quest complete!'));
 posterUI=mountCodex({progress:posterProgress,landmarks});posterUI.open();
 assert.equal(posterUI.count,4);assert.ok(has('Quest complete!'));
 const posterSaved=JSON.parse(store.get('uw-campus-codex-v1'));
 assert.ok(posterSaved.founding&&posterSaved['foreign-valid-stamp']);
 for(const [id] of expectedPoster)assert.equal(posterSaved[id],true);
 console.log('Poster Panic: existing mapped stops, quiz gating, guidance and legacy saves passed');

 // Gwanak tabRoutes guard: completed and unavailable routes cannot replace guidance.
 store.set('uw-campus-codex-v1',JSON.stringify(completeWelcome));
 store.delete('uw-campus-codex-active-v1');
 const guardLandmarks=[{name:'Paul G. Allen Center',x:0,z:0}];
 const guardUI=mountCodex({progress:{state:{visited:[]}},landmarks:guardLandmarks});
 const guardButton=t=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent===t);
 guardUI.open();button('Campus quests');button('Follow Postdoc Poster Trail');
 assert.equal(guardUI.nextTarget.name,'Paul G. Allen Center');
 assert.equal(guardButton('Completed: Welcome Week Walk').disabled,true);
 assert.equal(guardButton('Unavailable: The Neighborhood Notebook').disabled,true);
 guardButton('Completed: Welcome Week Walk').onclick();
 assert.equal(store.get('uw-campus-codex-active-v1'),'research');
 guardButton('Unavailable: The Neighborhood Notebook').onclick();
 assert.equal(store.get('uw-campus-codex-active-v1'),'research');
 assert.equal(guardUI.nextTarget.name,'Paul G. Allen Center');
 button('Stop following');assert.equal(store.get('uw-campus-codex-active-v1'),'');
 // A route completed in another tab after rendering cannot become active.
 const staleFollow=guardButton('Follow Postdoc Poster Trail');
 store.set('uw-campus-codex-v1',JSON.stringify({...completeWelcome,...Object.fromEntries(RALLIES[1].stops.map(id=>[id,true]))}));
 staleFollow.onclick();assert.equal(store.get('uw-campus-codex-active-v1'),'');
 assert.equal(guardButton('Completed: Postdoc Poster Trail').disabled,true);
 // Legacy saved active routes remain stoppable even when complete.
 store.set('uw-campus-codex-active-v1','welcome');
 const restoredGuard=mountCodex({progress:{state:{visited:[]}},landmarks:guardLandmarks});
 restoredGuard.open();button('Campus quests');
 assert.equal(guardButton('Stop following').disabled,false);assert.equal(restoredGuard.nextTarget,null);
 button('Stop following');assert.equal(store.get('uw-campus-codex-active-v1'),'');
 console.log('Completed, unavailable, stale and restored active route controls passed');

 // Gwanak dailyDef/tabToday: Seattle date and mapped-place selection, no new saves.
 const beforeMidnight=new Date('2026-12-06T07:59:59Z');
 const afterMidnight=new Date('2026-12-06T08:00:00Z');
 const dailyPlaces=[{name:'The Quad'},{name:'Husky Union Building'},{name:'Odegaard Undergraduate Library'}];
 assert.equal(dailyCampusSpotlight(dailyPlaces,beforeMidnight).date,'2026-12-05');
 assert.equal(dailyCampusSpotlight(dailyPlaces,afterMidnight).date,'2026-12-06');
 const pick=dailyCampusSpotlight(dailyPlaces,afterMidnight);
 assert.ok(dailyPlaces.some(p=>p.name===pick.card.place));
 assert.equal(dailyCampusSpotlight([...dailyPlaces].reverse(),afterMidnight).card.id,pick.card.id);
 assert.equal(dailyCampusSpotlight([],afterMidnight).card,null);
 assert.equal(dailyCampusSpotlight([{name:'The Quad'}],afterMidnight).card.place,'The Quad');
 assert.equal(dailyCampusSpotlight(dailyPlaces,new Date('2026-07-01T07:00:00Z')).date,'2026-07-01');
 assert.equal(dailyCampusSpotlight(dailyPlaces,new Date('2026-07-01T06:59:59Z')).date,'2026-06-30');
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-feature':true}));
 const dailySave=store.get('uw-campus-codex-v1');
 const quadPick=dailyCampusSpotlight([{name:'The Quad'}],afterMidnight).card;
 const dailyUI=mountCodex({progress:{state:{visited:[]}},landmarks:[{name:'The Quad'}],dailyNow:()=>afterMidnight});dailyUI.open();
 assert.ok(has('Daily campus spotlight'));
 button('Open daily spotlight');assert.ok(has('Real campus fact:'));assert.ok(has(quadPick.title));
 button(quadPick.options[quadPick.answer]);assert.ok(has('Visit The Quad'));
 assert.equal(store.get('uw-campus-codex-v1'),dailySave);
 console.log('Seattle daily spotlight, mapped-only selection and existing quiz gating passed');

 // Storage failures: session progress remains playable, but the UI must not claim
 // persistence. A correct retry writes the same stamp and preserves unknown IDs.
 // Adaptation of the guarded storage pattern in Gwanak tour.js and KAIST rpg.js.
 {
  const initial=JSON.stringify({founding:true,'future-feature':true});
  store.set('uw-campus-codex-v1',initial);store.delete('uw-campus-codex-active-v1');
  const originalSet=localStorage.setItem,originalGet=localStorage.getItem;
  let denyWrite=true,denyRead=false;
  localStorage.setItem=(key,value)=>{if(key==='uw-campus-codex-v1'&&denyWrite)throw new Error('quota');originalSet(key,value)};
  localStorage.getItem=key=>{if(key==='uw-campus-codex-v1'&&denyRead)throw new Error('storage denied');return originalGet(key)};
  try{
   const retryUI=mountCodex({progress:{state:{visited:[]}},landmarks:[]});retryUI.open();
   button('Four Columns, Four Values');button('Efficiency');
   assert.equal(retryUI.count,2);assert.ok(has('Save unavailable'));assert.equal(store.get('uw-campus-codex-v1'),initial);
   denyWrite=false;denyRead=true;button('Efficiency');
   assert.ok(has('Save unavailable'));assert.equal(store.get('uw-campus-codex-v1'),initial);
   denyRead=false;
   store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-feature':true,'another-tab':true}));
   button('Efficiency');assert.ok(has('progress saved'));assert.equal(retryUI.count,2);
   const saved=JSON.parse(store.get('uw-campus-codex-v1'));
   assert.equal(saved.life,true);assert.equal(saved['future-feature'],true);assert.equal(saved['another-tab'],true);
   const restored=mountCodex({progress:{state:{visited:[]}},landmarks:[]});restored.open();
   assert.equal(restored.count,2);assert.ok(has('✓ Four Columns, Four Values'));
  }finally{localStorage.setItem=originalSet;localStorage.getItem=originalGet;}
 }
 console.log('Codex failed-save feedback and idempotent retry passed');


 // Failed-save retry is accessible from the main card view and preserves another tab's IDs.
 {
  const key='uw-campus-codex-v1';
  store.set(key,JSON.stringify({founding:true}));store.delete('uw-campus-codex-active-v1');
  const originalSet=localStorage.setItem;let denied=true;
  localStorage.setItem=(k,v)=>{if(k===key&&denied)throw Error('quota');originalSet(k,v)};
  try{
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:[]});view.open();
   const retryButton=()=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent==='Retry stamp save');
   assert.equal(retryButton()?.hidden,true);
   button('Four Columns, Four Values');button('Efficiency');
   assert.equal(view.count,2);assert.equal(retryButton().hidden,false);assert.ok(has('1 stamp(s) not saved yet'));
   button('All cards');assert.equal(retryButton().hidden,false);
   button('Retry stamp save');assert.equal(retryButton().hidden,false);assert.equal(JSON.parse(store.get(key)).life,undefined);
   denied=false;store.set(key,JSON.stringify({founding:true,'another-tab':true}));
   button('Retry stamp save');assert.equal(retryButton().hidden,true);assert.ok(has('History stamps saved.'));
   assert.equal(JSON.parse(store.get(key)).life,true);assert.equal(JSON.parse(store.get(key))['another-tab'],true);
   assert.equal(document.activeElement.textContent,'History stamps saved.');
  }finally{localStorage.setItem=originalSet}
 }

 // Save recovery must also reconcile already-rendered card/route views with
 // stamps gained in another tab, without destroying an open quiz.
 {
  const key='uw-campus-codex-v1',active='uw-campus-codex-active-v1';
  const originalSet=localStorage.setItem;
  let deny=true;
  localStorage.setItem=(k,v)=>{if(k===key&&deny)throw Error('quota');originalSet(k,v)};
  const mapped=['The Quad','Odegaard Undergraduate Library','Husky Union Building'].map(name=>({name}));
  const findButton=t=>all(document.body.children.at(-1)).find(e=>e.tag==='button'&&e.textContent===t);
  const start=()=>{
   deny=true;store.set(key,JSON.stringify({founding:true}));store.set(active,'welcome');
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:mapped});view.open();
   button('Four Columns, Four Values');button('Efficiency');assert.equal(view.count,2);return view;
  };
  const merge=()=>{
   deny=false;store.set(key,JSON.stringify({founding:true,quad:true,'unknown-stamp':true}));
   button('Retry stamp save');
  };
  try{
   let view=start();button('All cards');merge();
   assert.equal(view.count,3);assert.ok(findButton('✓ A Grove in Bloom'));
   assert.ok(has('3 / '+LORE.length+' history stamps'));
   assert.equal(view.nextTarget.name,'Odegaard Undergraduate Library');
   assert.ok(has('Welcome Week Walk · Visit Odegaard Undergraduate Library'));
   assert.equal(JSON.parse(store.get(key))['unknown-stamp'],true);
   assert.equal(document.activeElement.textContent,'History stamps saved.');
   view=start();button('Campus quests');merge();
   assert.ok(has('1 / 3 stamps'));assert.ok(has('Next suggested stop: Odegaard Undergraduate Library'));
   assert.ok(has('3 / '+LORE.length+' history stamps'));
   view=start();const answer=findButton('Efficiency');merge();
   assert.equal(findButton('Efficiency'),answer);assert.ok(!has('Save unavailable'));
   assert.ok(has('History stamp progress saved.'));assert.equal(view.count,3);
   assert.ok(has('3 / '+LORE.length+' history stamps'));
  }finally{localStorage.setItem=originalSet}
 }
 console.log('Save recovery reconciles all three codex views without replacing an open quiz');


 // A malformed or non-object save must never be overwritten by a new stamp.
 {
  const key='uw-campus-codex-v1';
  for(const broken of ['{truncated', '', '[]', 'null', '42']){
   store.set(key,broken);store.delete('uw-campus-codex-active-v1');
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:[]});view.open();
   button('Four Columns, Four Values');button('Efficiency');
   assert.equal(store.get(key),broken);
   assert.ok(has('Save unavailable'));
   assert.ok(has('not saved yet'));
   assert.equal(view.count,1);
   // Simulate external recovery to a valid save; retry merges instead of replacing.
   store.set(key,JSON.stringify({founding:true,'another-tab':true}));
   button('Retry stamp save');
   const recovered=JSON.parse(store.get(key));
   assert.equal(recovered.life,true);
   assert.equal(recovered.founding,true);
   assert.equal(recovered['another-tab'],true);
   assert.equal(view.count,2);
   assert.ok(has('History stamps saved.'));
  }
  console.log('Malformed stamp records remain intact until valid recovery');
 }

 // Isolated spotlight rotation/rollover, including background-tab catch-up.
 function runSpotlightRegression(){
  let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++};
  const points=[{name:'Husky Union Building'}];
  const facts=LORE.filter(x=>x.place===points[0].name&&x.source&&!x.fiction);
  const start=new Date('2026-12-01T20:00:00Z');
  const cycle=facts.map((_,i)=>dailyCampusSpotlight(points,new Date(+start+i*86400000)).card.id);
  check(facts.length>1&&new Set(cycle).size===facts.length,'all mapped local facts rotate');
  check(cycle.every(id=>facts.some(f=>f.id===id)),'only sourced facts selected');
  check(dailyCampusSpotlight(points,new Date(+start+facts.length*86400000)).card.id===cycle[0],'full rotation repeats');
  check(dailyCampusSpotlight([],start).card===null,'empty mapped set');
  let now=new Date('2026-12-06T07:59:59Z'),timer,starts=0,stops=0;
  const winEvents=new Map(),docEvents=new Map(),values=new Map([['uw-campus-codex-v1','{"future-stamp":true}']]);
  class MockEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;this.events=new Map();}
   append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}setAttribute(k,v){this[k]=v}
   addEventListener(k,f){this.events.set(k,f)}showModal(){this.open=true}close(){this.open=false;this.events.get('close')?.()}
   focus(){globalThis.document.activeElement=this}
  }
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  try{
   const doc={body:new MockEl('body'),createElement:t=>new MockEl(t),visibilityState:'visible',
    addEventListener:(k,f)=>docEvents.set(k,f),removeEventListener:(k,f)=>{if(docEvents.get(k)===f)docEvents.delete(k)},
    defaultView:{addEventListener:(k,f)=>winEvents.set(k,f),removeEventListener:(k,f)=>{if(winEvents.get(k)===f)winEvents.delete(k)},
     setInterval:(f,ms)=>{check(ms===30000,'bounded timer');timer=f;return ++starts},clearInterval:()=>{stops++}}};
   globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
   const ui=mountCodex({progress:{state:{visited:[]}},landmarks:points,dailyNow:()=>now});
   const all=e=>[e,...e.children.flatMap(all)],find=t=>all(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
   const section=()=>all(doc.body).find(e=>e['aria-label']==='Daily campus spotlight');
   const has=(root,txt)=>all(root).some(e=>e.textContent.includes(txt));
   ui.open();const first=dailyCampusSpotlight(points,now).card;const view=find('Open daily spotlight');
   check(has(section(),'2026-12-05')&&has(section(),first.title),'initial Seattle date');
   check(starts===1&&winEvents.has('focus')&&docEvents.has('visibilitychange'),'foreground handlers installed');
   view.focus();doc.visibilityState='hidden';now=new Date('2026-12-06T08:00:00Z');timer();
   check(has(section(),'2026-12-05'),'hidden timer skips work');
   doc.visibilityState='visible';docEvents.get('visibilitychange')();
   const second=dailyCampusSpotlight(points,now).card;
   check(has(section(),'2026-12-06')&&has(section(),second.title),'visibility catch-up');
   check(find('Open daily spotlight')===view&&doc.activeElement===view,'focus and button preserved');
   now=new Date('2026-12-07T08:00:00Z');winEvents.get('focus')();
   const third=dailyCampusSpotlight(points,now).card;
   check(has(section(),'2026-12-07')&&has(section(),third.title),'window focus catch-up');
   view.onclick();check(all(doc.body).some(e=>e.tag==='a'&&e.href===third.source),'click opens displayed fact');
   now=new Date('2026-12-08T08:00:00Z');timer();
   check(!section()&&has(doc.body,third.title),'open quiz not interrupted');
   find('All cards').onclick();check(has(section(),'2026-12-08'),'home catches up');
   const stableView=find('Open daily spotlight'),stableSection=section();
   stableView.focus();points.length=0;timer();
   check(stableSection.hidden&&stableView.disabled,'missing map hides and disables spotlight');
   check(doc.activeElement['aria-label']==='Search campus facts','focus returns to search when its button disappears');
   stableView.onclick();check(section()===stableSection,'stale click cannot open unavailable fact');
   points.push({name:'Husky Union Building'});timer();
   check(section()===stableSection&&find('Open daily spotlight')===stableView&&!stableSection.hidden&&!stableView.disabled,'late map recovery reuses spotlight nodes');
   points.length=0;stableView.onclick();
   check(stableSection.hidden&&stableView.disabled,'click revalidates before timer');
   ui.open();check(starts===1,'no duplicate timers');
   check(section().hidden&&find('Open daily spotlight').disabled,'initially empty map hides spotlight');
   points.push({name:'Husky Union Building'});timer();
   check(!section().hidden&&!find('Open daily spotlight').disabled,'initially empty map can gain spotlight');
   find('Close').onclick();check(stops===1&&!winEvents.has('focus')&&!docEvents.has('visibilitychange'),'close removes handlers');
   ui.open();check(starts===2,'reopen restarts clock');
   doc.body.children[0].close();check(stops===2&&winEvents.size===1&&winEvents.has('storage')&&!docEvents.size,'native close cleans up UI polling but retains HUD storage sync');
   check(values.get('uw-campus-codex-v1')==='{"future-stamp":true}','no save changes from rollover');
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
  return checks;
 }
 console.log('Spotlight rotation and foreground assertions:',runSpotlightRegression());

 // New Husky Toolkit: existing location-linked quiz UI, save and route state.
 {
  const route=RALLIES.find(r=>r.id==='new-husky-toolkit');
  const expected=[["odegaard-husky-id","Odegaard Undergraduate Library","Ground level of the Odegaard building"],["hub-student-legal","Husky Union Building","Student Legal Services"],["mary-gates-research-award","Mary Gates Hall","UW undergraduates"]];
  assert.deepEqual(route.stops,expected.map(x=>x[0]));
  assert.equal(nextRallyCard(route,{},[]),null);
  store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
  store.delete('uw-campus-codex-active-v1');
  const state={state:{visited:[]}};
  let view=mountCodex({progress:state,landmarks});view.open();
  button('Campus quests');button('Follow The New Husky Toolkit');
  for(const [id,name,answer] of expected){
   const card=LORE.find(c=>c.id===id),target=landmarks.find(p=>p.name===name);
   assert.equal(card.place,name);assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
   assert.equal(view.nextTarget.name,name);
   const count=view.count;
   button('Next quest step');assert.ok(has('Real campus fact:'));
   button(card.options[(card.answer+1)%card.options.length]);assert.equal(view.count,count);
   button(answer);assert.equal(view.count,count);assert.ok(has('Visit '+name));
   state.state.visited.push(name);button(answer);assert.equal(view.count,count+1);
   button(answer);assert.equal(view.count,count+1);
  }
  assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
  view=mountCodex({progress:state,landmarks});view.open();
  assert.equal(view.count,4);assert.ok(has('Quest complete!'));
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));
  assert.ok(saved.founding&&saved['future-stamp']);
  for(const [id] of expected)assert.equal(saved[id],true);
 }
 console.log('New Husky Toolkit: existing mapped targets, quiz gating, route and save persistence passed');

 // Field Notes on Wheels: use the real existing target registry and stamp state.
 {
 const rally=RALLIES.find(r=>r.id==='field-notes-on-wheels');
 assert.ok(rally.story.startsWith('Fictional activity:'));
 const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
 assert.deepEqual(cards.map(c=>c.place),['Husky Union Building','Odegaard Undergraduate Library','Allen Library']);
 const targets=CODEX_SITES.map(s=>({name:s.name}));
 const stamps={'legacy-unknown-id':true};
 assert.equal(nextRallyCard(rally,stamps,[]),null);
 for(const [i,c] of cards.entries()){
  assert.ok(targets.some(t=>t.name===c.place));
  assert.equal(nextRallyCard(rally,stamps,targets),c);
  assert.equal(routeProg(rally,stamps),i);
  assert.ok(c.options[c.answer]);
  assert.ok(c.source.startsWith('https://'));
  assert.equal(matchesCodexCard(c,stamps,true,c.title,'ready',c.category),true);
  const pool=LORE.filter(x=>x.place===c.place&&x.source&&!x.fiction);
  const seen=new Set(pool.map((_,d)=>dailyCampusSpotlight([{name:c.place}],new Date(Date.UTC(2026,11,1+d,20))).card.id));
  assert.ok(seen.has(c.id));
  stamps[c.id]=true;
  assert.equal(matchesCodexCard(c,stamps,true,'','ready'),false);
 }
 assert.equal(routeProg(rally,stamps),3);
 assert.equal(nextRallyCard(rally,stamps,targets),null);
 assert.equal(stamps['legacy-unknown-id'],true);
 }

// Husky Ideas Exchange: exercise the same existing mapped route and save UI.
{
 const rally=RALLIES.find(r=>r.id==="husky-ideas-exchange");
 assert.ok(rally.story.startsWith('Fictional activity:'));
 const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
 assert.deepEqual(cards.map(c=>c.place),["Mary Gates Hall","Husky Union Building","Allen Library"]);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const state={state:{visited:[]}};let view=mountCodex({progress:state,landmarks});view.open();
 button('Campus quests');button('Follow The Husky Ideas Exchange');
 for(const card of cards){
  const target=landmarks.find(p=>p.name===card.place);assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(view.nextTarget.name,card.place);const before=view.count;button('Next quest step');
  button(card.options[(card.answer+1)%3]);assert.equal(view.count,before);
  button(card.options[card.answer]);assert.equal(view.count,before);assert.ok(has('Visit '+card.place));
  state.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(view.count,before+1);
  button(card.options[card.answer]);assert.equal(view.count,before+1);
 }
 assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
 view=mountCodex({progress:state,landmarks});view.open();assert.equal(view.count,4);
 const saved=JSON.parse(store.get('uw-campus-codex-v1'));assert.ok(saved.founding&&saved['future-stamp']);assert.ok(cards.every(c=>saved[c.id]));
}


// Other tabs can complete a rally while its meter or a quiz is already open.
{
 const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
 const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
 const values=new Map([[key,'{"founding":true}'],[activeKey,'welcome']]);
 const winEvents=new Map(),docEvents=new Map();let timer,writes=0;
 const remove=(map,k,f)=>{if(map.get(k)===f)map.delete(k)};
 class SyncEl extends El{
  constructor(tag){super(tag);this.events=new Map();}
  addEventListener(k,f){this.events.set(k,f)}
  close(){super.close();this.events.get('close')?.()}
 }
 const doc={body:new SyncEl('body'),createElement:t=>new SyncEl(t),visibilityState:'visible',
  addEventListener:(k,f)=>docEvents.set(k,f),removeEventListener:(k,f)=>remove(docEvents,k,f),
  defaultView:{addEventListener:(k,f)=>winEvents.set(k,f),removeEventListener:(k,f)=>remove(winEvents,k,f),
   setInterval:f=>{timer=f;return 1},clearInterval:()=>{timer=null}}};
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}};
  const mapped=['The Quad','Odegaard Undergraduate Library','Husky Union Building'].map(name=>({name}));
  const view=mountCodex({progress:{state:{visited:[]}},landmarks:mapped});
  const find=t=>all(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
  const hasText=t=>all(doc.body).some(e=>e.textContent.includes(t));
  const meter=()=>all(doc.body).find(e=>e['aria-label']==='Welcome Week Walk stamp progress');
  view.open();find('Campus quests').onclick();
  const m=meter(),follow=find('Stop following'),quiz=find('A Grove in Bloom');
  follow.focus();
  assert.equal(m.value,0);assert.equal(view.nextTarget.name,'The Quad');
  values.set(key,'{"founding":true,"quad":true,"future-stamp":true}');
  winEvents.get('storage')({key:'unrelated'});assert.equal(m.value,0);
  winEvents.get('storage')({key});
  assert.equal(meter(),m);assert.equal(m.value,1);
  assert.equal(find('✓ A Grove in Bloom'),quiz);
  assert.equal(find('Stop following'),follow);assert.equal(doc.activeElement,follow);
  assert.equal(view.nextTarget.name,'Odegaard Undergraduate Library');
  assert.ok(hasText('Next suggested stop: Odegaard Undergraduate Library'));
  find('Tools for the Quarter').onclick();
  const answer=find('Writing and research help');answer.focus();
  values.set(key,'{"founding":true,"quad":true,"odegaard":true,"future-stamp":true}');
  winEvents.get('storage')({key});
  assert.equal(find('Writing and research help'),answer);assert.equal(doc.activeElement,answer);
  assert.equal(view.nextTarget.name,'Husky Union Building');assert.equal(view.count,3);
  assert.ok(hasText('Welcome Week Walk · Visit Husky Union Building'));
  doc.visibilityState='hidden';
  values.set(key,'{"founding":true,"quad":true,"odegaard":true,"hub-rso":true,"future-stamp":true}');
  winEvents.get('storage')({key});assert.equal(view.count,4);assert.equal(view.nextTarget,null);assert.ok(hasText('Welcome Week Walk · Visit Husky Union Building'));
  doc.visibilityState='visible';docEvents.get('visibilitychange')();
  assert.equal(view.count,4);assert.equal(view.nextTarget,null);assert.ok(hasText('Quest complete!'));
  assert.equal(find('Writing and research help'),answer);
  find('Campus quests').onclick();assert.equal(meter().value,3);
  assert.ok(hasText('✓ First completed quest'));assert.equal(writes,0);
  find('Close').onclick();assert.equal(timer,null);assert.ok(winEvents.has('storage'));
  view.open();assert.ok(winEvents.has('storage'));find('Close').onclick();assert.equal(winEvents.size,1);
 }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
}
console.log('Open rally meters, quiz guidance, foreground storage sync and listener cleanup passed');

// A newly visited or loaded stop must update the open Ready filter without a
// new stamp, a dialog rebuild, a focus change, or a storage write.
{
 const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 const events=new Map();let tick,writes=0;
 class ReadyEl{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;}
  append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}
  setAttribute(k,v){this[k]=v}addEventListener(){}showModal(){this.open=true}close(){this.open=false}
  focus(){globalThis.document.activeElement=this}
 }
 const doc={body:new ReadyEl('body'),createElement:t=>new ReadyEl(t),visibilityState:'visible',
  defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),
   setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}}};
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>k==='uw-campus-codex-active-v1'?'welcome':null,setItem:()=>{writes++}};
  const progress={state:{visited:[]}},points=[{name:'The Quad'}];
  const ui=mountCodex({progress,landmarks:points});ui.open();
  const walk=e=>[e,...e.children.flatMap(walk)],find=(tag,txt)=>walk(doc.body).find(e=>e.tag===tag&&e.textContent===txt);
  const filter=walk(doc.body).find(e=>e['aria-label']==='Filter history stamps');
  const search=walk(doc.body).find(e=>e['aria-label']==='Search campus facts');
  const row=walk(doc.body).find(e=>e.className==='gm-sec'&&e.children[0].textContent==='A Grove in Bloom');
  const button=row.children[0],note=row.children[1];
  filter.value='ready';filter.onchange();search.value='Grove in Bloom';search.oninput();search.focus();
  assert.equal(row.style.display,'none');assert.ok(note.textContent.includes('Visit The Quad'));
  assert.equal(ui.nextTarget.name,'The Quad');assert.ok(find('p','0 matching cards'));
  progress.state.visited.push('The Quad');events.get('focus')();
  assert.equal(row.style.display,'');assert.ok(note.textContent.includes('Ready to answer'));
  assert.ok(find('p','1 matching cards'));assert.equal(ui.nextTarget,null);
  assert.ok(find('p','Welcome Week Walk · Answer A Grove in Bloom'));
  assert.equal(find('button','A Grove in Bloom'),button);assert.equal(doc.activeElement,search);
  assert.equal(search.value,'Grove in Bloom');assert.equal(filter.value,'ready');
  points.length=0;tick();
  assert.equal(row.style.display,'none');assert.ok(note.textContent.includes('Map stop unavailable'));
  assert.ok(find('p','0 matching cards'));assert.equal(ui.count,0);assert.equal(writes,0);
  points.push({name:'The Quad'});tick();assert.equal(row.style.display,'');
  assert.equal(find('button','A Grove in Bloom'),button);assert.equal(doc.activeElement,search);
  find('button','Close').onclick();assert.equal(tick,null);
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage;}
}
console.log('Ready filter follows visit and map availability without rebuilding the codex');


// A pending quiz can be saved by another tab. Reconcile only that quiz,
// without writing storage, rebuilding the open detail or stealing focus.
{
 const key='uw-campus-codex-v1',priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 const events=new Map(),values=new Map([[key,'{"founding":true}']]);let writes=0,tick;
 class ExternalSaveEl{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;}
  append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}
  setAttribute(k,v){this[k]=v}addEventListener(){}showModal(){this.open=true}close(){this.open=false}
  focus(){globalThis.document.activeElement=this}
 }
 const doc={body:new ExternalSaveEl('body'),createElement:t=>new ExternalSaveEl(t),visibilityState:'visible',
  defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),
   setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}}};
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:()=>{writes++;throw Error('quota')}};
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
  const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
  const has=t=>walk(doc.body).some(e=>e.textContent.includes(t));
  find('Four Columns, Four Values').onclick();find('Efficiency').onclick();
  assert.ok(has('Save unavailable'));assert.equal(ui.count,2);
  find('All cards').onclick();find('Rainier Vista').onclick();
  const answer=find('Mount Rainier');answer.onclick();answer.focus();
  assert.ok(has('Save unavailable'));assert.equal(ui.count,3);assert.equal(writes,2);
  values.set(key,'{"founding":true,"life":true,"unknown-stamp":true}');
  events.get('storage')({key});assert.ok(has('Save unavailable'));assert.ok(has('1 stamp(s) not saved yet'));
  assert.equal(find('Retry stamp save').hidden,false);
  values.set(key,'{"founding":true,"life":true,"rainier":true,"unknown-stamp":true}');
  events.get('storage')({key});
  assert.ok(!has('Save unavailable'));assert.ok(has('History stamp progress saved.'));
  assert.equal(find('Retry stamp save').hidden,true);assert.equal(ui.count,3);
  assert.equal(find('Mount Rainier'),answer);assert.equal(doc.activeElement,answer);
  assert.equal(writes,2);assert.equal(JSON.parse(values.get(key))['unknown-stamp'],true);
  tick();assert.ok(has('History stamp progress saved.'));assert.equal(writes,2);
  find('Close').onclick();assert.equal(tick,null);
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage;}
}
console.log('External stamp recovery reconciles only the pending open quiz');


 // A correct answer retries the entire pending union, including unrelated stamps.
 // Distinguish an already durable quiz from other pending progress.
 {
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  const key='uw-campus-codex-v1',values=new Map([[key,'{"founding":true,"life":true,"unknown-stamp":true}']]);
  let writes=0,deny=true;
  class RevisitEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;}
   append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}
   setAttribute(k,v){this[k]=v}addEventListener(){}showModal(){this.open=true}close(){this.open=false}
   focus(){globalThis.document.activeElement=this}
  }
  const doc={body:new RevisitEl('body'),createElement:t=>new RevisitEl(t)};
  try{
   globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;if(deny)throw Error('quota');values.set(k,v)}};
   const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
   const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
   const has=t=>walk(doc.body).some(e=>e.textContent.includes(t));
   find('Rainier Vista').onclick();find('Mount Rainier').onclick();
   assert.equal(writes,1);assert.ok(has('Save unavailable'));assert.equal(ui.count,3);
   find('All cards').onclick();find('✓ Four Columns, Four Values').onclick();
   const answer=find('Efficiency');answer.focus();answer.onclick();
   assert.equal(writes,2);assert.ok(has('Save unavailable for other progress'));assert.ok(has('Stamp already collected'));
   assert.equal(doc.activeElement,answer);assert.equal(ui.count,3);
   assert.ok(has('1 stamp(s) not saved yet'));assert.equal(find('Retry stamp save').hidden,false);
   assert.equal(JSON.parse(values.get(key)).rainier,undefined);
   deny=false;find('Retry stamp save').onclick();
   assert.equal(writes,3);assert.equal(find('Retry stamp save').hidden,true);
   assert.equal(JSON.parse(values.get(key)).rainier,true);assert.equal(JSON.parse(values.get(key))['unknown-stamp'],true);
   // If the durable record no longer includes this known stamp, answering must
   // restore it, not rely solely on the in-memory union from prior reads.
   values.set(key,'{"founding":true,"rainier":true,"unknown-stamp":true}');
   answer.onclick();assert.equal(writes,4);assert.equal(JSON.parse(values.get(key)).life,true);
   find('Close').onclick();
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
 }
 console.log('Revisited saved quizzes retry pending union and restore missing durable records');


// The Missing Field Notebook uses existing map targets, SNU-derived quiz and
// route controls, and the same durable stamp namespace (no extra save keys).
{
 const rally=RALLIES.find(r=>r.id==='missing-field-notebook');
 assert.ok(rally.story.startsWith('Fictional activity:'));
 const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
 assert.deepEqual(cards.map(c=>c.place),['Husky Union Building','Odegaard Undergraduate Library','Allen Library']);
 assert.equal(nextRallyCard(rally,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const state={state:{visited:[]}};
 let view=mountCodex({progress:state,landmarks});view.open();
 button('Campus quests');button('Follow The Missing Field Notebook');
 for(const card of cards){
  const target=landmarks.find(p=>p.name===card.place);
  assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(view.nextTarget.name,card.place);
  const before=view.count;button('Next quest step');
  assert.ok(has('Real campus fact:'));
  button(card.options[(card.answer+1)%3]);assert.equal(view.count,before);
  button(card.options[card.answer]);assert.equal(view.count,before);assert.ok(has('Visit '+card.place));
  state.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(view.count,before+1);
  button(card.options[card.answer]);assert.equal(view.count,before+1);
 }
 assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
 view=mountCodex({progress:state,landmarks});view.open();assert.equal(view.count,4);assert.ok(has('Quest complete!'));
 const saved=JSON.parse(store.get('uw-campus-codex-v1'));
 assert.ok(saved.founding&&saved['future-stamp']);assert.ok(cards.every(c=>saved[c.id]));
}
console.log('Missing Field Notebook: map-linked quiz gating, route and durable saves passed');


// Research and arts rally uses existing map targets and durable stamp state.
{
 const rally=RALLIES.find(r=>r.id==='prototype-to-performance');
 assert.ok(rally.story.startsWith('Fictional activity:'));
 const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
 assert.deepEqual(cards.map(c=>c.place),['Paul G. Allen Center','Bill & Melinda Gates Center','Meany Hall']);
 assert.equal(nextRallyCard(rally,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const state={state:{visited:[]}};
 let view=mountCodex({progress:state,landmarks});view.open();
 button('Campus quests');button('Follow From Prototype to Performance');
 for(const card of cards){
  const target=landmarks.find(p=>p.name===card.place);
  assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(view.nextTarget.name,card.place);const before=view.count;
  button('Next quest step');assert.ok(has('Real campus fact:'));
  button(card.options[(card.answer+1)%3]);assert.equal(view.count,before);
  button(card.options[card.answer]);assert.equal(view.count,before);assert.ok(has('Visit '+card.place));
  state.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(view.count,before+1);
  button(card.options[card.answer]);assert.equal(view.count,before+1);
 }
 assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
 view=mountCodex({progress:state,landmarks});view.open();assert.equal(view.count,4);
 const saved=JSON.parse(store.get('uw-campus-codex-v1'));assert.ok(saved.founding&&saved['future-stamp']);assert.ok(cards.every(c=>saved[c.id]));
}
console.log('From Prototype to Performance: mapped stops, quiz gating, route and durable saves passed');


// Retry preserves mounted views, and skips writes only when the durable
// record already includes all known and pending stamps.
{
 const key='uw-campus-codex-v1',priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 const values=new Map([[key,'{"founding":true,"unknown-stamp":true}']]);let writes=0,deny=true;
 class RetryViewEl{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;}
  append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}
  setAttribute(k,v){this[k]=v}addEventListener(){}showModal(){this.open=true}close(){this.open=false}
  focus(){globalThis.document.activeElement=this}
 }
 const doc={body:new RetryViewEl('body'),createElement:t=>new RetryViewEl(t)};
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;if(deny)throw Error('quota');values.set(k,v)}};
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
  const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
  const has=t=>walk(doc.body).some(e=>e.textContent.includes(t));
  find('Four Columns, Four Values').onclick();find('Efficiency').onclick();
  assert.equal(writes,1);assert.equal(ui.count,2);find('All cards').onclick();
  const card=find('✓ Four Columns, Four Values'),retry=find('Retry stamp save');
  const search=walk(doc.body).find(e=>e['aria-label']==='Search campus facts');
  search.value='Four Columns';search.oninput();retry.focus();retry.onclick();
  assert.equal(writes,2);assert.equal(find('✓ Four Columns, Four Values'),card);
  assert.equal(doc.activeElement,retry);assert.equal(search.value,'Four Columns');assert.ok(has('1 matching cards'));
  assert.equal(retry.hidden,false);
  find('Campus quests').onclick();
  const meter=walk(doc.body).find(e=>e.tag==='progress'),route=walk(doc.body).find(e=>e.tag==='h3'&&e.textContent==='Quest milestones');
  retry.focus();retry.onclick();assert.equal(writes,3);assert.equal(doc.activeElement,retry);
  assert.equal(walk(doc.body).find(e=>e.tag==='progress'),meter);
  assert.equal(walk(doc.body).find(e=>e.tag==='h3'&&e.textContent==='Quest milestones'),route);
  values.set(key,'{"founding":true,"life":true,"unknown-stamp":true,"other-tab":true}');
  retry.onclick();assert.equal(writes,3);assert.equal(retry.hidden,true);assert.ok(has('History stamps saved.'));
  assert.equal(doc.activeElement.textContent,'History stamps saved.');
  assert.equal(walk(doc.body).find(e=>e.tag==='progress'),meter);
  assert.equal(JSON.parse(values.get(key))['other-tab'],true);
  // Previously durable IDs missing from storage still need repair.
  find('All cards').onclick();search.value='';search.oninput();
  find('Rainier Vista').onclick();find('Mount Rainier').onclick();assert.equal(writes,4);
  values.set(key,'{"life":true,"rainier":true,"other-tab":true}');
  deny=false;retry.onclick();assert.equal(writes,5);
  const restored=JSON.parse(values.get(key));assert.ok(restored.founding&&restored['unknown-stamp']&&restored.rainier);
  assert.equal(retry.hidden,true);assert.ok(has('History stamps saved.'));
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage;}
}
console.log('Retry preserves mounted views and skips redundant writes without losing durable IDs');


 // Foreground completion or map changes must not leave keyboard focus on
 // a newly hidden next-step control or a newly disabled quest button.
 {
  const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
  const events=new Map(),values=new Map();let writes=0,tick;
  class QuestFocusEl {
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;}
   append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
   setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
   focus(){doc.activeElement=this}
  }
  const doc={body:new QuestFocusEl('body'),createElement:t=>new QuestFocusEl(t),visibilityState:'visible',
   defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),
    setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}}};
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}};
  const welcome=RALLIES.find(r=>r.name==='Welcome Week Walk'),other=RALLIES.find(r=>r.id==='prototype-to-performance');
  const points=[...new Set([...welcome.stops,...other.stops].map(id=>LORE.find(c=>c.id===id).place).filter(Boolean))].map(name=>({name}));
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  try{
   globalThis.document=doc;globalThis.localStorage=storage;
   values.set(activeKey,welcome.id);
   const ui=mountCodex({progress:{state:{visited:[]}},landmarks:points});ui.open();
   const walk=e=>[e,...e.children.flatMap(walk)],find=(tag,label)=>walk(doc.body).find(e=>e.tag===tag&&e.textContent===label);
   const resume=find('button','Next quest step');resume.focus();
   values.set(key,JSON.stringify(Object.fromEntries(welcome.stops.map(id=>[id,true]))));
   events.get('storage')({key});
   assert.equal(resume.hidden,true);assert.equal(doc.activeElement.textContent,welcome.name+' · Quest complete!');
   assert.equal(doc.activeElement.tabIndex,-1);assert.equal(writes,0);
   find('button','Campus quests').onclick();
   const follow=find('button','Follow '+other.name);
   const row=walk(doc.body).find(e=>e.className==='gm-sec'&&e.children[0].textContent===other.name);
   const first=row.children.find(e=>e.tag==='button'&&e.textContent===LORE.find(c=>c.id===other.stops[0]).title);assert.ok(first);
   follow.focus();points.length=0;tick();
   assert.equal(follow.disabled,true);assert.equal(doc.activeElement,first);assert.equal(writes,0);
   assert.equal(find('button','Unavailable: '+other.name),follow);
   find('button','Close').onclick();assert.equal(tick,null);
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
 }
 console.log('Quest foreground refresh restores focus when controls become unavailable');


 // Foreground filtering and external save recovery must not strand keyboard focus.
 {
  const key='uw-campus-codex-v1', events=new Map(), values=new Map();
  let writes=0, fail=false, tick;
  class FocusEl {
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false;}
   append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
   setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
   focus(){doc.activeElement=this}
  }
  const doc={body:new FocusEl('body'),createElement:t=>new FocusEl(t),visibilityState:'visible',
   defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),
    setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}}};
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;if(fail)throw Error('quota');values.set(k,v)}};
  const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
  try{
   globalThis.document=doc;globalThis.localStorage=storage;
   const card=LORE.find(c=>c.id==='founding'),points=[{name:'The Quad'}];
   const ui=mountCodex({progress:{state:{visited:['The Quad']}},landmarks:points});ui.open();
   const walk=e=>[e,...e.children.flatMap(walk)],find=(tag,label)=>walk(doc.body).find(e=>e.tag===tag&&e.textContent===label);
   const filter=walk(doc.body).find(e=>e['aria-label']==='Filter history stamps');
   const search=walk(doc.body).find(e=>e['aria-label']==='Search campus facts');
   const row=walk(doc.body).find(e=>e.className==='gm-sec'&&e.children[0].textContent===card.title);
   filter.value='missing';filter.onchange();row.children[0].focus();
   values.set(key,JSON.stringify({[card.id]:true}));events.get('storage')({key});
   assert.equal(row.style.display,'none');assert.equal(doc.activeElement,search);assert.equal(filter.value,'missing');assert.equal(writes,0);
   filter.value='ready';filter.onchange();
   const quad=LORE.find(c=>c.title==='A Grove in Bloom'),quadRow=walk(doc.body).find(e=>e.className==='gm-sec'&&e.children[0].textContent===quad.title);
   quadRow.children[0].focus();points.length=0;tick();
   assert.equal(quadRow.style.display,'none');assert.equal(doc.activeElement,search);
   points.push({name:'The Quad'});tick();assert.equal(quadRow.style.display,'');
   quadRow.children[0].onclick();fail=true;find('button',quad.options[quad.answer]).onclick();
   const retry=find('button','Retry stamp save');assert.equal(retry.hidden,false);retry.focus();
   values.set(key,JSON.stringify({[card.id]:true,[quad.id]:true}));const before=writes;events.get('storage')({key});
   assert.equal(retry.hidden,true);assert.equal(doc.activeElement.textContent,'History stamps saved.');
   assert.equal(doc.activeElement.tabIndex,-1);assert.equal(writes,before);
   find('button','Close').onclick();assert.equal(tick,null);
  }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage;}
 }
 console.log('Foreground filters and recovered saves keep keyboard focus visible');


 // View navigation removes the clicked row. Move focus to the new view instead
 // of leaving keyboard users on a detached element or the document body.
 {
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  const values=new Map();
  class NavEl {
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
   append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
   setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
   focus(){globalThis.document.activeElement=this}
  }
  const doc={body:new NavEl('body'),createElement:t=>new NavEl(t)};
  try{
   globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
   const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[{name:'The Quad'}]});ui.open();
   const walk=e=>[e,...e.children.flatMap(walk)],find=(tag,label)=>walk(doc.body).find(e=>e.tag===tag&&e.textContent===label);
   const search=walk(doc.body).find(e=>e.tag==='input');
   search.value='found';search.oninput();
   const card=find('button','A University Before Seattle Grew');card.focus();card.onclick();
   assert.equal(doc.activeElement,find('h3','A University Before Seattle Grew'));
   assert.equal(doc.activeElement.tabIndex,-1);
   find('button','All cards').onclick();
   assert.equal(doc.activeElement,search);assert.equal(search.value,'found');
   find('button','Campus quests').onclick();
   assert.equal(doc.activeElement,find('p','Collect stamps in any order. Follow a quest to guide you to the next available stop.'));
   assert.equal(doc.activeElement.tabIndex,-1);
   const stop=find('button','A Grove in Bloom');stop.focus();stop.onclick();
   assert.equal(doc.activeElement,find('h3','A Grove in Bloom'));
   assert.equal(doc.activeElement.tabIndex,-1);
   find('button','All cards').onclick();assert.equal(doc.activeElement,search);
   assert.equal(ui.count,0);assert.equal(values.size,0);
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
 }
 console.log('Codex navigation moves keyboard focus to the newly mounted view');


 // An open quiz must reflect map and other-tab changes without losing answers.
 {
  const key='uw-campus-codex-v1',values=new Map(),events=new Map();let tick,writes=0;
  class QuizStateEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';}
   append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
   setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
   focus(){document.activeElement=this}
  }
  const doc={body:new QuizStateEl('body'),createElement:t=>new QuizStateEl(t),visibilityState:'visible',
   defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),
    setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}}};
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  try{
   globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}};
   const card=LORE.find(c=>c.title==='A Grove in Bloom'),points=[{name:card.place}],progress={state:{visited:[]}};
   const ui=mountCodex({progress,landmarks:points});ui.open();
   const walk=e=>[e,...e.children.flatMap(walk)],find=(tag,t)=>walk(doc.body).find(e=>e.tag===tag&&e.textContent===t);
   find('button',card.title).onclick();
   const label=find('p','Visit '+card.place+' to earn its stamp');
   assert.ok(label);assert.equal(label.role,'status');
   const wrong=find('button',card.options[(card.answer+1)%card.options.length]);wrong.focus();wrong.onclick();
   const feedback=find('p','Not quite. Read the story and try again.');assert.ok(feedback);
   progress.state.visited.push(card.place);tick();
   assert.equal(label.textContent,'Ready to answer');assert.equal(doc.activeElement,wrong);
   assert.equal(find('p','Not quite. Read the story and try again.'),feedback);
   points.length=0;tick();assert.equal(label.textContent,'Map stop unavailable in this build');
   values.set(key,JSON.stringify({[card.id]:true}));events.get('storage')({key});
   assert.equal(label.textContent,'Stamp collected');assert.equal(ui.count,1);assert.equal(writes,0);
   assert.equal(doc.activeElement,wrong);assert.equal(find('p','Stamp collected'),label);
   find('button','All cards').onclick();assert.ok(!walk(doc.body).includes(label));
   find('button','✓ '+card.title).onclick();assert.ok(find('p','Stamp collected'));
   find('button','Close').onclick();assert.equal(tick,null);
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
 }
 console.log('Open quiz availability refresh preserves feedback and focus');


// Idle polling must not repeat live announcements or erase the focused recovery
// confirmation. A new pending stamp supersedes that confirmation.
{
 const key='uw-campus-codex-v1',values=new Map(),events=new Map();let tick,deny=true,writes=0;
 class LiveEl{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this._text='';this.changes=0;}
  get textContent(){return this._text} set textContent(v){this._text=v;this.changes++}
  append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
  setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
  focus(){document.activeElement=this}
 }
 const doc={body:new LiveEl('body'),createElement:t=>new LiveEl(t),visibilityState:'visible',
  defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}}};
 const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;if(deny)throw Error('quota');values.set(k,v)}};
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
  const walk=e=>[e,...e.children.flatMap(walk)],find=(tag,t)=>walk(doc.body).find(e=>e.tag===tag&&e.textContent===t);
  find('button','Four Columns, Four Values').onclick();find('button','Efficiency').onclick();
  const retry=find('button','Retry stamp save');retry.focus();
  deny=false;retry.onclick();
  const confirmation=find('p','History stamps saved.'),count=find('p','1 / '+LORE.length+' history stamps');
  const before=confirmation.changes,countBefore=count.changes,savedWrites=writes;
  assert.equal(doc.activeElement,confirmation);
  tick();tick();events.get('focus')();
  assert.equal(confirmation.textContent,'History stamps saved.');
  assert.equal(confirmation.changes,before);
  assert.equal(count.changes,countBefore);
  assert.equal(doc.activeElement,confirmation);
  assert.equal(writes,savedWrites);
  find('button','All cards').onclick();find('button','Rainier Vista').onclick();
  deny=true;find('button','Mount Rainier').onclick();
  assert.equal(confirmation.textContent,'1 stamp(s) not saved yet. Retry before leaving the game.');
  assert.equal(retry.hidden,false);
  const pendingChanges=confirmation.changes;tick();assert.equal(confirmation.changes,pendingChanges);
  retry.focus();values.set(key,JSON.stringify({life:true,rainier:true}));events.get('storage')({key});
  assert.equal(confirmation.textContent,'History stamps saved.');
  assert.equal(retry.hidden,true);assert.equal(doc.activeElement,confirmation);
  const recoveredChanges=confirmation.changes;tick();assert.equal(confirmation.changes,recoveredChanges);
  find('button','Close').onclick();assert.equal(tick,null);
 }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
}
console.log('Foreground live regions remain stable across idle polling and save recovery');


// Idle refreshes must not replace existing quest/spotlight text nodes.
{
 const values=new Map(),events=new Map();let tick,writes=0;
 class StableEl{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this._text='';this.changes=0;}
  get textContent(){return this._text} set textContent(v){this._text=v;this.changes++}
  append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
  setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
  focus(){doc.activeElement=this}
 }
 const doc={body:new StableEl('body'),createElement:t=>new StableEl(t),visibilityState:'visible',
  defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),
   setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}}};
 const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}};
  const card=LORE.find(c=>c.id==='quad'),points=[{name:card.place}],progress={state:{visited:[]}};
  const ui=mountCodex({progress,landmarks:points,dailyNow:()=>new Date('2026-12-10T18:00:00Z')});ui.open();
  const walk=e=>[e,...e.children.flatMap(walk)],find=(tag,t)=>walk(doc.body).find(e=>e.tag===tag&&e.textContent===t);
  const changes=()=>walk(doc.body).reduce((n,e)=>n+e.changes,0);
  const spotlight=walk(doc.body).find(e=>e['aria-label']==='Daily campus spotlight');
  assert.ok(spotlight);let baseline=changes();tick();events.get('focus')();assert.equal(changes(),baseline,'idle spotlight text mutations');
  const search=walk(doc.body).find(e=>e.tag==='input');search.value='quad';search.oninput();baseline=changes();search.oninput();assert.equal(changes(),baseline);
  find('button','Campus quests').onclick();
  const row=walk(doc.body).find(e=>e.className==='gm-sec'&&e.children[0].textContent==='Welcome Week Walk');
  const follow=row.children.find(e=>e.tag==='button'&&e.textContent==='Follow Welcome Week Walk');follow.focus();
  baseline=changes();tick();tick();events.get('focus')();assert.equal(changes(),baseline,'idle quest text mutations');
  assert.equal(doc.activeElement,follow);assert.equal(writes,0);
  progress.state.visited.push(card.place);tick();
  assert.ok(row.children.some(e=>e.textContent.includes('Ready to answer')));
  assert.equal(doc.activeElement,follow);baseline=changes();tick();assert.equal(changes(),baseline);
  values.set('uw-campus-codex-v1',JSON.stringify({quad:true}));events.get('storage')({key:'uw-campus-codex-v1'});
  assert.ok(row.children.some(e=>e.textContent==='1 / 3 stamps'));assert.equal(ui.count,1);
  assert.ok(row.children.some(e=>e.textContent==='✓ '+card.title));
  baseline=changes();tick();assert.equal(changes(),baseline);assert.equal(writes,0);
  find('button','All cards').onclick();baseline=changes();tick();assert.equal(changes(),baseline);
  find('button','Close').onclick();assert.equal(tick,null);
 }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
}
console.log('Idle quest and spotlight refreshes avoid redundant text mutations');

// The Impossible Schedule: preserve existing IDs and use mapped exterior targets.
{
 const rally=RALLIES.find(r=>r.id==='impossible-schedule');
 assert.ok(rally.story.startsWith('Fictional activity:'));
 const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
 assert.deepEqual(cards.map(c=>c.place),['Mary Gates Hall','Allen Library','Husky Union Building']);
 assert.equal(nextRallyCard(rally,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const state={state:{visited:[]}};
 let view=mountCodex({progress:state,landmarks});view.open();
 button('Campus quests');button('Follow The Impossible Schedule');
 for(const card of cards){
  const target=landmarks.find(p=>p.name===card.place);
  assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(view.nextTarget.name,card.place);
  const before=view.count;
  button('Next quest step');assert.ok(has('Real campus fact:'));
  button(card.options[(card.answer+1)%3]);assert.equal(view.count,before);
  button(card.options[card.answer]);assert.equal(view.count,before);assert.ok(has('Visit '+card.place));
  state.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(view.count,before+1);
  button(card.options[card.answer]);assert.equal(view.count,before+1);
  const pool=LORE.filter(c=>c.place===card.place&&c.source&&!c.fiction);
  const rotation=pool.map((_,i)=>dailyCampusSpotlight([{name:card.place}],new Date(Date.UTC(2026,11,1+i,20))).card.id);
  assert.ok(rotation.includes(card.id));
 }
 assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
 view=mountCodex({progress:state,landmarks});view.open();assert.equal(view.count,4);
 const saved=JSON.parse(store.get('uw-campus-codex-v1'));assert.ok(saved.founding&&saved['future-stamp']);assert.ok(cards.every(c=>saved[c.id]));
}
console.log('The Impossible Schedule: mapped targets, quiz gating, daily rotation and durable saves passed');


 // World HUD reads codex.nextTarget before the dialog opens and after it closes.
 {
  const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
  const values=new Map([[activeKey,'welcome']]),events=new Map();let writes=0,timer=null,storageAdds=0,mutations=0;
  class HudEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.open=false;this._text=''}
   get textContent(){return this._text} set textContent(v){this._text=v;mutations++}
   append(...a){this.children.push(...a);mutations++} replaceChildren(...a){this.children=a;mutations++}
   setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
   focus(){doc.activeElement=this}
  }
  const doc={body:new HudEl('body'),createElement:t=>new HudEl(t),visibilityState:'visible',
   defaultView:{addEventListener:(k,f)=>{events.set(k,f);if(k==='storage')storageAdds++},removeEventListener:k=>events.delete(k),
    setInterval:f=>{timer=f;return 1},clearInterval:()=>{timer=null}}};
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>{writes++;values.set(k,v)}};
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  try{
   globalThis.document=doc;globalThis.localStorage=storage;
   const points=['The Quad','Odegaard Undergraduate Library','Husky Union Building'].map(name=>({name}));
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:points});
   assert.equal(view.nextTarget.name,'The Quad');assert.equal(timer,null);
   assert.equal(storageAdds,1);assert.ok(events.has('storage'));
   const baseline=mutations;
   values.set(key,JSON.stringify({quad:true,'future-stamp':true}));
   events.get('storage')({key:'unrelated'});assert.equal(view.nextTarget.name,'The Quad');
   events.get('storage')({key});assert.equal(view.nextTarget.name,'Odegaard Undergraduate Library');
   assert.equal(view.count,1);assert.equal(mutations,baseline);assert.equal(writes,0);
   view.open();assert.ok(timer);assert.equal(storageAdds,1);
   const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
   find('Close').onclick();assert.equal(timer,null);assert.equal(events.size,1);
   const closed=mutations;
   values.set(key,JSON.stringify({quad:true,odegaard:true,'future-stamp':true}));
   events.get('storage')({key});assert.equal(view.nextTarget.name,'Husky Union Building');
   values.set(key,JSON.stringify({quad:true,odegaard:true,'hub-rso':true,'future-stamp':true}));
   events.get('storage')({key:null});assert.equal(view.nextTarget,null);assert.equal(view.count,3);
   assert.equal(mutations,closed);assert.equal(writes,0);
   view.open();assert.equal(storageAdds,1);assert.ok(walk(doc.body).some(e=>e.textContent.includes('Quest complete!')));
   find('Close').onclick();assert.equal(timer,null);assert.equal(events.size,1);
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
 }
 console.log('Closed codex synchronizes the world HUD without polling or DOM mutations');


 // A hidden document still receives storage events. Reconcile HUD state without
 // touching its dialog, then refresh pending-save controls when visible again.
 {
  const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
  const values=new Map([[activeKey,'welcome']]),events=new Map(),docEvents=new Map();
  let writes=0,mutations=0;
  class HiddenEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.open=false;this._text=''}
   get textContent(){return this._text} set textContent(v){this._text=v;mutations++}
   append(...a){this.children.push(...a);mutations++} replaceChildren(...a){this.children=a;mutations++}
   setAttribute(k,v){this[k]=v} addEventListener(){} showModal(){this.open=true} close(){this.open=false}
   focus(){doc.activeElement=this}
  }
  const doc={body:new HiddenEl('body'),createElement:t=>new HiddenEl(t),visibilityState:'visible',
   addEventListener:(k,f)=>docEvents.set(k,f),removeEventListener:k=>docEvents.delete(k),
   defaultView:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k),setInterval:()=>1,clearInterval(){}}};
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  try{
   globalThis.document=doc;globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:()=>{writes++;throw Error('quota')}};
   const points=['The Quad','Odegaard Undergraduate Library','Husky Union Building'].map(name=>({name}));
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:points});
   view.open();const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
   find('Four Columns, Four Values').onclick();find('Efficiency').onclick();find('All cards').onclick();
   const retry=find('Retry stamp save');assert.equal(retry.hidden,false);assert.equal(writes,1);
   assert.equal(view.nextTarget.name,'The Quad');assert.equal(view.count,1);
   doc.visibilityState='hidden';const before=mutations;
   values.set(key,JSON.stringify({life:true,quad:true}));
   events.get('storage')({key});
   assert.equal(view.nextTarget.name,'Odegaard Undergraduate Library');
   assert.equal(view.count,2);assert.equal(mutations,before);assert.equal(writes,1);
   doc.visibilityState='visible';docEvents.get('visibilitychange')();
   assert.equal(retry.hidden,true);assert.equal(writes,1);
   // A pending-only recovery must also refresh controls when rows are unchanged.
   find('Rainier Vista').onclick();find('Mount Rainier').onclick();find('All cards').onclick();
   assert.equal(retry.hidden,false);assert.equal(writes,2);doc.visibilityState='hidden';
   values.set(key,JSON.stringify({life:true,quad:true,rainier:true}));
   const quiet=mutations;events.get('storage')({key});assert.equal(mutations,quiet);
   doc.visibilityState='visible';docEvents.get('visibilitychange')();
   assert.equal(retry.hidden,true);assert.equal(writes,2);assert.equal(view.count,3);
   find('Close').onclick();
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
 }
 console.log('Hidden codex storage sync keeps HUD and recovered save controls current');

// The Centennial Broadcast: preserve existing IDs and use mapped exterior targets.
{
 const rally=RALLIES.find(r=>r.id==='centennial-broadcast');
 assert.ok(rally.story.startsWith('Fictional activity:'));
 const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
 assert.deepEqual(cards.map(c=>c.place),['Husky Union Building','Allen Library','Meany Hall']);
 assert.equal(nextRallyCard(rally,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const state={state:{visited:[]}};
 let view=mountCodex({progress:state,landmarks});view.open();
 button('Campus quests');button('Follow The Centennial Broadcast');
 for(const card of cards){
  const target=landmarks.find(p=>p.name===card.place);
  assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(view.nextTarget.name,card.place);
  const before=view.count;
  button('Next quest step');assert.ok(has('Real campus fact:'));
  button(card.options[(card.answer+1)%3]);assert.equal(view.count,before);
  button(card.options[card.answer]);assert.equal(view.count,before);assert.ok(has('Visit '+card.place));
  state.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(view.count,before+1);
  button(card.options[card.answer]);assert.equal(view.count,before+1);
  const pool=LORE.filter(c=>c.place===card.place&&c.source&&!c.fiction);
  const rotation=pool.map((_,i)=>dailyCampusSpotlight([{name:card.place}],new Date(Date.UTC(2026,11,1+i,20))).card.id);
  assert.ok(rotation.includes(card.id));
 }
 assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
 view=mountCodex({progress:state,landmarks});view.open();assert.equal(view.count,4);
 const saved=JSON.parse(store.get('uw-campus-codex-v1'));assert.ok(saved.founding&&saved['future-stamp']);assert.ok(cards.every(c=>saved[c.id]));
}
console.log('The Centennial Broadcast: mapped targets, quiz gating, daily rotation and durable saves passed');

// Repeated HUD/menu activation must not discard a quiz, route view or focus.
{
 const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
 try{
  const records=new Map();let opens=0,starts=0,writes=0;
  const doc={};
  class ReopenEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false}
   setAttribute(k,v){this[k]=v}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}
   showModal(){this.open=true;opens++}close(){this.open=false}focus(){doc.activeElement=this}
  }
  Object.assign(doc,{body:new ReopenEl('body'),createElement:t=>new ReopenEl(t),visibilityState:'visible',
   defaultView:{setInterval:()=>++starts,clearInterval:()=>{},addEventListener:()=>{},removeEventListener:()=>{}}});
  globalThis.document=doc;
  globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes++;records.set(k,v)}};
  const view=mountCodex({progress:{state:{visited:[]}},landmarks:[{name:'The Quad'}]});
  const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
  view.open();assert.equal(opens,1);assert.equal(starts,1);
  const input=walk(doc.body).find(e=>e.tag==='input');input.value='grove';input.oninput();input.focus();
  view.open();assert.equal(doc.activeElement,input);assert.equal(input.value,'grove');
  find('A Grove in Bloom').onclick();
  const answer=find('Washington Park Arboretum');answer.focus();find('Mount Rainier').onclick();
  const wrong=walk(doc.body).find(e=>e.textContent.includes('Not quite'));assert.ok(wrong);
  view.open();assert.equal(find('Washington Park Arboretum'),answer);assert.equal(doc.activeElement,answer);
  assert.ok(walk(doc.body).includes(wrong));assert.equal(opens,1);assert.equal(starts,1);
  records.set('uw-campus-codex-v1','{"quad":true}');view.open();
  assert.equal(view.count,1);assert.ok(walk(doc.body).some(e=>e.textContent==='Stamp collected'));assert.equal(writes,0);
  find('Campus quests').onclick();
  const intro=walk(doc.body).find(e=>e.textContent.startsWith('Collect stamps in any order'));
  view.open();assert.ok(walk(doc.body).includes(intro));assert.equal(doc.activeElement,intro);
  find('Close').onclick();view.open();assert.equal(opens,2);assert.equal(starts,2);assert.equal(doc.activeElement.tag,'input');
 }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
}
console.log('Repeated codex activation preserves active view, focus and feedback');


 // Clear persistent HUD guidance from a quiz without losing the player's answer.
 {
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage;
  const key='uw-campus-codex-active-v1',stampKey='uw-campus-codex-v1';
  const records=new Map([[stampKey,JSON.stringify({founding:true,'future-stamp':true})]]);
  let writes=[];
  const doc={};
  class GuidanceEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false}
   setAttribute(k,v){this[k]=v} append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
   showModal(){this.open=true} close(){this.open=false} focus(){doc.activeElement=this}
  }
  Object.assign(doc,{body:new GuidanceEl('body'),createElement:t=>new GuidanceEl(t)});
  try{
   globalThis.document=doc;globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes.push(k);records.set(k,v)}};
   const points=['The Quad','Odegaard Undergraduate Library','Husky Union Building'].map(name=>({name}));
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:points});view.open();
   const walk=e=>[e,...e.children.flatMap(walk)],find=t=>walk(doc.body).find(e=>e.tag==='button'&&e.textContent===t);
   const clear=find('Clear quest guidance');assert.ok(clear);assert.equal(clear.hidden,true);
   find('Campus quests').onclick();find('Follow Welcome Week Walk').onclick();
   assert.equal(clear.hidden,true);assert.equal(view.nextTarget.name,'The Quad');
   find('All cards').onclick();assert.equal(clear.hidden,false);
   const search=walk(doc.body).find(e=>e.tag==='input');search.value='grove';search.oninput();
   find('A Grove in Bloom').onclick();find('Mount Rainier').onclick();
   const feedback=walk(doc.body).find(e=>e.textContent.includes('Not quite'));assert.ok(feedback);
   const before=records.get(stampKey);clear.focus();clear.onclick();
   assert.equal(view.nextTarget,null);assert.equal(clear.hidden,true);assert.equal(records.get(key),'');
   assert.equal(records.get(stampKey),before);assert.ok(walk(doc.body).includes(feedback));
   assert.equal(doc.activeElement,find('Campus quests'));assert.deepEqual(writes,[key,key]);
   find('All cards').onclick();assert.equal(search.value,'grove');
   find('Close').onclick();view.open();assert.equal(clear.hidden,true);assert.equal(view.nextTarget,null);
   const reloaded=mountCodex({progress:{state:{visited:[]}},landmarks:points});assert.equal(reloaded.nextTarget,null);assert.equal(reloaded.count,1);
  }finally{globalThis.document=previousDoc;globalThis.localStorage=previousStorage;}
 }
 console.log('Clear quest guidance from the current codex view preserves quiz, filters and stamps');

// The Committee of One: preserve existing IDs and use mapped exterior targets.
{
 const rally=RALLIES.find(r=>r.id==='committee-of-one');
 assert.ok(rally.story.startsWith('Fictional activity:'));
 const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
 assert.deepEqual(cards.map(c=>c.place),['Husky Union Building','Odegaard Undergraduate Library','Mary Gates Hall']);
 assert.equal(nextRallyCard(rally,{},[]),null);
 store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
 store.delete('uw-campus-codex-active-v1');
 const state={state:{visited:[]}};
 let view=mountCodex({progress:state,landmarks});view.open();
 button('Campus quests');button('Follow The Committee of One');
 for(const card of cards){
  const target=landmarks.find(p=>p.name===card.place);
  assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
  assert.equal(view.nextTarget.name,card.place);
  const before=view.count;
  button('Next quest step');assert.ok(has('Real campus fact:'));
  button(card.options[(card.answer+1)%3]);assert.equal(view.count,before);
  button(card.options[card.answer]);assert.equal(view.count,before);assert.ok(has('Visit '+card.place));
  state.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(view.count,before+1);
  button(card.options[card.answer]);assert.equal(view.count,before+1);
  const pool=LORE.filter(c=>c.place===card.place&&c.source&&!c.fiction);
  const rotation=pool.map((_,i)=>dailyCampusSpotlight([{name:card.place}],new Date(Date.UTC(2026,11,1+i,20))).card.id);
  assert.ok(rotation.includes(card.id));
 }
 assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
 view=mountCodex({progress:state,landmarks});view.open();assert.equal(view.count,4);
 const saved=JSON.parse(store.get('uw-campus-codex-v1'));assert.ok(saved.founding&&saved['future-stamp']);assert.ok(cards.every(c=>saved[c.id]));
}
console.log('The Committee of One: mapped targets, quiz gating, daily rotation and durable saves passed');



 // The quest list filters in place and reconciles completed/followed rows after storage changes.
 {
  const prevDoc=globalThis.document,prevStorage=globalThis.localStorage;
  const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
  const records=new Map();const listeners=new Map();let writes=0;
  const doc={};
  class QuestFilterEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false}
   setAttribute(k,v){this[k]=v} append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
   showModal(){this.open=true} close(){this.open=false} focus(){doc.activeElement=this}
   contains(el){return this===el||this.children.some(c=>c.contains(el))}
  }
  Object.assign(doc,{body:new QuestFilterEl('body'),createElement:t=>new QuestFilterEl(t),visibilityState:'visible',
   defaultView:{addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k)}});
  try{
   globalThis.document=doc;globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes++;records.set(k,v)}};
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:[{name:'The Quad'}]});view.open();
   const walk=e=>[e,...e.children.flatMap(walk)],allNodes=()=>walk(doc.body),find=t=>allNodes().find(e=>e.tag==='button'&&e.textContent===t);
   find('Campus quests').onclick();
   const select=()=>allNodes().find(e=>e['aria-label']==='Filter campus quests');
   const rows=()=>allNodes().filter(e=>e.className==='gm-sec');
   const shown=()=>rows().filter(e=>e.style.display!=='none');
   const choose=v=>{select().value=v;select().onchange()};
   const welcome=rows().find(e=>e.children.some(c=>c.textContent==='Welcome Week Walk'));
   assert.ok(select());assert.equal(shown().length,RALLIES.length);
   choose('completed');assert.equal(shown().length,0);assert.ok(allNodes().some(e=>e.textContent==='0 / '+RALLIES.length+' quests shown'));
   choose('unfinished');assert.equal(shown().length,RALLIES.length);
   find('Follow Welcome Week Walk').onclick();assert.equal(view.nextTarget.name,'The Quad');
   choose('following');assert.deepEqual(shown(),[welcome]);assert.equal(writes,1);
   const stop=find('Stop following');stop.focus();stop.onclick();assert.equal(doc.activeElement,select());assert.equal(shown().length,0);assert.equal(writes,2);
   choose('unfinished');const cardButton=welcome.children.find(e=>e.tag==='button'&&e.textContent==='A Grove in Bloom');assert.ok(cardButton);cardButton.focus();
   const complete=Object.fromEntries(RALLIES.find(r=>r.id==='welcome').stops.map(id=>[id,true]));
   records.set(key,JSON.stringify({...complete,'future-stamp':true}));listeners.get('storage')({key});
   assert.equal(welcome.style.display,'none');assert.equal(doc.activeElement,select());assert.equal(writes,2);
   choose('completed');assert.ok(shown().includes(welcome));assert.ok(allNodes().includes(welcome));
   find('All cards').onclick();find('Campus quests').onclick();assert.equal(select().value,'completed');assert.ok(shown().some(e=>e.children.some(c=>c.textContent==='Welcome Week Walk')));
   assert.equal(records.get(activeKey),'');assert.equal(JSON.parse(records.get(key))['future-stamp'],true);
   assert.equal(writes,2);
  }finally{globalThis.document=prevDoc;globalThis.localStorage=prevStorage}
 }
 console.log('Quest state filter preserves mounted rows, focus, guidance and saves');


 // Quest search uses the existing mounted rows and combines with status filters.
 {
  const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
  const records=new Map();let writes=0;const listeners=new Map(),doc={};
  class QuestSearchEl{
   constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false}
   setAttribute(k,v){this[k]=v} append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
   showModal(){this.open=true} close(){this.open=false} focus(){doc.activeElement=this}
   contains(el){return this===el||this.children.some(c=>c.contains(el))}
  }
  Object.assign(doc,{body:new QuestSearchEl('body'),createElement:t=>new QuestSearchEl(t),visibilityState:'visible',
   defaultView:{addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k)}});
  try{
   globalThis.document=doc;globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes++;records.set(k,v)}};
   const view=mountCodex({progress:{state:{visited:[]}},landmarks:[{name:'The Quad'}]});view.open();
   const walk=e=>[e,...e.children.flatMap(walk)],nodes=()=>walk(doc.body),button=t=>nodes().find(e=>e.tag==='button'&&e.textContent===t),
    field=label=>nodes().find(e=>e['aria-label']===label),rows=()=>nodes().filter(e=>e.className==='gm-sec'),shown=()=>rows().filter(e=>e.style.display!=='none');
   const stampInput=field('Search campus facts');stampInput.value='grove';stampInput.oninput();
   button('Campus quests').onclick();
   const search=()=>field('Search campus quests'),select=()=>field('Filter campus quests');
   const query=v=>{search().value=v;search().oninput()},filter=v=>{select().value=v;select().onchange()};
   assert.ok(search());assert.equal(shown().length,RALLIES.length);
   const welcome=rows().find(e=>e.children.some(c=>c.textContent==='Welcome Week Walk'));
   query('  WELCOME WEEK WALK  ');assert.deepEqual(shown(),[welcome]);
   query('A Grove in Bloom');assert.ok(shown().includes(welcome));
   query('THE QUAD');assert.ok(shown().includes(welcome));
   query('1962   YOSHINO');assert.ok(shown().includes(welcome));
   query('Washington Park Arboretum');assert.ok(shown().includes(welcome));
   query('Yoshino no-such-term');assert.equal(shown().length,0);
   query('1962 Yoshino');filter('completed');assert.equal(shown().length,0);
   filter('unfinished');assert.ok(shown().includes(welcome));assert.equal(writes,0);
   filter('all');
   query('no such quest xxyyzz');assert.equal(shown().length,0);
   assert.ok(nodes().some(e=>e.textContent==='0 / '+RALLIES.length+' quests shown'));
   query('Welcome Week Walk');filter('completed');assert.equal(shown().length,0);
   filter('unfinished');assert.deepEqual(shown(),[welcome]);
   button('Follow Welcome Week Walk').onclick();assert.equal(view.nextTarget.name,'The Quad');
   filter('following');assert.deepEqual(shown(),[welcome]);query('no such quest xxyyzz');assert.equal(shown().length,0);
   assert.equal(view.nextTarget.name,'The Quad');assert.equal(writes,1);
   query('Welcome Week Walk');assert.deepEqual(shown(),[welcome]);
   const complete=Object.fromEntries(RALLIES.find(r=>r.id==='welcome').stops.map(id=>[id,true]));
   records.set('uw-campus-codex-v1',JSON.stringify({...complete,'future-stamp':true}));
   filter('unfinished');listeners.get('storage')({key:'uw-campus-codex-v1'});
   assert.equal(shown().length,0);filter('completed');assert.deepEqual(shown(),[welcome]);
   assert.ok(rows().includes(welcome));assert.equal(view.nextTarget,null);assert.equal(writes,1);
   button('All cards').onclick();assert.equal(stampInput.value,'grove');
   button('Campus quests').onclick();assert.equal(search().value,'Welcome Week Walk');assert.equal(select().value,'completed');
   assert.equal(shown().length,1);assert.equal(JSON.parse(records.get('uw-campus-codex-v1'))['future-stamp'],true);assert.equal(writes,1);
  }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
 }
 console.log('Quest text search combines with status filters without changing guidance or saves');


 // A Machine for Remembering uses existing exterior destinations and durable stamp IDs.
 {
  const rally=RALLIES.find(r=>r.id==='machine-for-remembering');
  assert.ok(rally.story.startsWith('Fictional activity:'));
  const cards=rally.stops.map(id=>LORE.find(c=>c.id===id));
  assert.deepEqual(cards.map(c=>c.place),['Allen Library','Paul G. Allen Center','Bill & Melinda Gates Center']);
  assert.equal(nextRallyCard(rally,{},[]),null);
  store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));
  store.delete('uw-campus-codex-active-v1');
  const state={state:{visited:[]}};
  let view=mountCodex({progress:state,landmarks});view.open();
  button('Campus quests');button('Follow A Machine for Remembering');
  for(const card of cards){
   const target=landmarks.find(p=>p.name===card.place);
   assert.ok(target?.osmId);assert.ok(!blocked(target.x,target.z,1));
   assert.equal(view.nextTarget.name,card.place);
   const before=view.count;
   button('Next quest step');assert.ok(has('Real campus fact:'));
   button(card.options[(card.answer+1)%3]);assert.equal(view.count,before);
   button(card.options[card.answer]);assert.equal(view.count,before);assert.ok(has('Visit '+card.place));
   state.state.visited.push(card.place);button(card.options[card.answer]);assert.equal(view.count,before+1);
   button(card.options[card.answer]);assert.equal(view.count,before+1);
   const pool=LORE.filter(c=>c.place===card.place&&c.source&&!c.fiction);
   const rotation=pool.map((_,i)=>dailyCampusSpotlight([{name:card.place}],new Date(Date.UTC(2026,11,1+i,20))).card.id);
   assert.ok(rotation.includes(card.id));
  }
  assert.equal(view.nextTarget,null);assert.ok(has('Quest complete!'));
  view=mountCodex({progress:state,landmarks});view.open();assert.equal(view.count,4);
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));assert.ok(saved.founding&&saved['future-stamp']);assert.ok(cards.every(c=>saved[c.id]));
 }
 console.log('A Machine for Remembering: mapped targets, quiz gating, daily rotation and durable saves passed');


// Returning from a quest stop restores the filtered list and a visible focus target.
{
 const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 const records=new Map(),doc={};let writes=0;
 class ReturnEl{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false}
  setAttribute(k,v){this[k]=v} append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
  showModal(){this.open=true} close(){this.open=false} focus(){doc.activeElement=this}
  contains(el){return this===el||this.children.some(c=>c.contains(el))}
 }
 Object.assign(doc,{body:new ReturnEl('body'),createElement:t=>new ReturnEl(t)});
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes++;records.set(k,v)}};
  const route=RALLIES.find(r=>r.id==='welcome'),card=LORE.find(c=>c.id===route.stops[0]);
  const points=route.stops.map(id=>LORE.find(c=>c.id===id)).filter(c=>c.place).map(c=>({name:c.place}));
  const view=mountCodex({progress:{state:{visited:points.map(p=>p.name)}},landmarks:points});view.open();
  const walk=e=>[e,...e.children.flatMap(walk)],nodes=()=>walk(doc.body),button=t=>nodes().find(e=>e.tag==='button'&&e.textContent===t),
   field=label=>nodes().find(e=>e['aria-label']===label),row=()=>nodes().find(e=>e.className==='gm-sec'&&e.children.some(c=>c.textContent===route.name));
  const back=button('Back to quest list');assert.ok(back);assert.equal(back.hidden,true);
  button('Campus quests').onclick();field('Search campus quests').value=route.name;field('Search campus quests').oninput();
  field('Filter campus quests').value='unfinished';field('Filter campus quests').onchange();
  row().children.find(e=>e.tag==='button'&&e.textContent===card.title).onclick();
  assert.equal(back.hidden,false);back.onclick();assert.equal(back.hidden,true);
  assert.equal(doc.activeElement.textContent,card.title);assert.equal(field('Search campus quests').value,route.name);
  assert.equal(field('Filter campus quests').value,'unfinished');assert.equal(writes,0);
  row().children.find(e=>e.tag==='button'&&e.textContent===card.title).onclick();
  records.set('uw-campus-codex-v1',JSON.stringify(Object.fromEntries(route.stops.map(id=>[id,true]))));
  back.onclick();assert.equal(row().style.display,'none');assert.equal(doc.activeElement,field('Search campus quests'));
  assert.equal(view.count,route.stops.length);assert.equal(writes,0);
  button('All cards').onclick();assert.equal(back.hidden,true);
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
}
console.log('Quest-stop return restores search, filter and visible keyboard focus');


// The shared next-step control should retain the active quest return context.
{
 const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
 const records=new Map(),doc={};let writes=0;
 class ResumeEl{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.open=false}
  setAttribute(k,v){this[k]=v} append(...a){this.children.push(...a)} replaceChildren(...a){this.children=a}
  showModal(){this.open=true} close(){this.open=false} focus(){doc.activeElement=this}
  contains(el){return this===el||this.children.some(c=>c.contains(el))}
 }
 Object.assign(doc,{body:new ResumeEl('body'),createElement:t=>new ResumeEl(t)});
 try{
  globalThis.document=doc;globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>{writes++;records.set(k,v)}};
  const route=RALLIES.find(r=>r.id==='welcome'),cards=route.stops.map(id=>LORE.find(c=>c.id===id));
  const points=cards.map(c=>({name:c.place}));const progress={state:{visited:[]}};
  const view=mountCodex({progress,landmarks:points});view.open();
  const walk=e=>[e,...e.children.flatMap(walk)],nodes=()=>walk(doc.body),button=t=>nodes().find(e=>e.tag==='button'&&e.textContent===t),
   field=label=>nodes().find(e=>e['aria-label']===label),row=()=>nodes().find(e=>e.className==='gm-sec'&&e.children.some(c=>c.textContent===route.name));
  button('Campus quests').onclick();field('Search campus quests').value=route.name;field('Search campus quests').oninput();
  field('Filter campus quests').value='following';field('Filter campus quests').onchange();
  button('Follow '+route.name).onclick();assert.equal(view.nextTarget.name,cards[0].place);
  const back=button('Back to quest list');button('Next quest step').onclick();
  assert.equal(back.hidden,false);assert.equal(doc.activeElement.textContent,cards[0].title);
  back.onclick();assert.equal(doc.activeElement.textContent,cards[0].title);
  assert.equal(field('Search campus quests').value,route.name);assert.equal(field('Filter campus quests').value,'following');assert.equal(writes,1);
  button('Next quest step').onclick();progress.state.visited.push(cards[0].place);
  button(cards[0].options[cards[0].answer]).onclick();assert.equal(view.nextTarget.name,cards[1].place);
  button('Next quest step').onclick();assert.equal(back.hidden,false);back.onclick();
  assert.equal(doc.activeElement.textContent,cards[1].title);assert.equal(row().style.display,'');assert.equal(writes,2);
  button('All cards').onclick();button('Next quest step').onclick();assert.equal(back.hidden,false);
  back.onclick();assert.equal(field('Filter campus quests').value,'following');assert.equal(writes,2);
  assert.equal(records.get('uw-campus-codex-active-v1'),route.id);
 }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
}
console.log('Next quest step retains active quest list return context');

// Regression: another tab commits during the repair read, before a quota failure.

function secondReadRace({LORE,mountCodex},assert){
 class El{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent=''}setAttribute(k,v){this[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}showModal(){this.open=true}close(){this.open=false}focus(){document.activeElement=this}click(){if(!this.disabled)this.onclick?.()}}
 const d=globalThis.document,s=globalThis.localStorage;
 try{
  const doc={body:new El('body'),createElement:t=>new El(t)};globalThis.document=doc;
  const key='uw-campus-codex-v1',[a,b]=LORE.filter(c=>!c.place);
  let durable='{}',writes=0,reads=0,inject=null;
  globalThis.localStorage={getItem:k=>{if(k!==key)return null;if(inject&&++reads===2){durable=JSON.stringify(inject);inject=null}return durable},setItem:()=>{writes++;throw Error('quota')}};
  const ui=mountCodex({progress:{state:{visited:[]}},landmarks:[]});ui.open();
  const all=e=>[e,...e.children.flatMap(all)],btn=t=>all(doc.body).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
  const feedback=()=>all(doc.body).find(e=>e.role==='status'&&e.textContent.startsWith('Correct!'))?.textContent;
  btn(a.title).click();btn(a.options[a.answer]).click();
  assert.equal(writes,1);assert.ok(feedback().includes('for this session'));
  btn('All cards').click();btn(b.title).click();
  reads=0;inject={[b.id]:true,'future-build-id':true};btn(b.options[b.answer]).click();
  assert.equal(writes,2);assert.ok(feedback().includes('Stamp already collected.'));assert.ok(feedback().includes('Save unavailable for other progress'));assert.ok(!feedback().includes('for this session'));
  assert.ok(all(doc.body).some(e=>e.textContent.startsWith('1 stamp(s) not saved yet')));
  reads=0;inject={[a.id]:true,[b.id]:true,'future-build-id':true};btn(b.options[b.answer]).click();
  assert.equal(writes,2,'second read already contains the full union');
  assert.equal(btn('Retry stamp save').hidden,true);assert.ok(!feedback().includes('Save unavailable'));assert.equal(JSON.parse(durable)['future-build-id'],true);
 }finally{globalThis.document=d;globalThis.localStorage=s}
}
secondReadRace({LORE,mountCodex},assert);
console.log('Codex second-read durable reconciliation passed');

 // Community route audit: mapped stops, shared stamps, visit gating and save compatibility.
 function communityRouteAudit({LORE,RALLIES,routeProg,nextRallyCard,mountCodex},assert){
  const route=RALLIES.find(r=>r.id==='community-route-audit');assert.ok(route);
  const cards=route.stops.map(id=>LORE.find(c=>c.id===id));assert.deepEqual(cards.map(c=>c.place),['Bill & Melinda Gates Center','Mary Gates Hall','Husky Union Building']);
  assert.equal(new Set(LORE.map(c=>c.id)).size,LORE.length);
  assert.equal(new Set(RALLIES.map(r=>r.id)).size,RALLIES.length);
  assert.ok(route.story.startsWith('Fictional activity:'));
  assert.ok(RALLIES.some(r=>r!==route&&r.stops.includes(cards[2].id)));
  for(const c of cards){assert.ok(c.source.startsWith('https://'));assert.ok(c.options[c.answer]);}
  const landmarks=cards.map((c,i)=>({name:c.place,x:i*20,z:0}));
  assert.equal(nextRallyCard(route,{},landmarks.slice(1)).id,cards[1].id);
  assert.equal(nextRallyCard(route,{},[]),null);
  const key='uw-campus-codex-v1',active='uw-campus-codex-active-v1';
  const durable={founding:true,'future-build-id':true,[cards[2].id]:true};
  assert.equal(routeProg(route,durable),1);
  class AuditEl{constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.textContent=''}setAttribute(k,v){this[k]=v}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els}showModal(){this.open=true}close(){this.open=false}focus(){document.activeElement=this}click(){if(!this.disabled)this.onclick?.()}contains(el){return this===el||this.children.some(c=>c.contains(el))}}
  const priorDoc=globalThis.document,priorStorage=globalThis.localStorage;
  try{
   const doc={body:new AuditEl('body'),createElement:t=>new AuditEl(t)};globalThis.document=doc;
   const records=new Map([[key,JSON.stringify(durable)]]);globalThis.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)};
   const progress={state:{visited:[]}},ui=mountCodex({progress,landmarks});ui.open();
   const all=e=>[e,...e.children.flatMap(all)],btn=t=>all(doc.body).find(e=>e.tagName==='BUTTON'&&e.textContent===t);
   btn('Campus quests').click();btn('Follow '+route.name).click();assert.equal(records.get(active),route.id);
   assert.equal(ui.nextTarget.name,cards[0].place);
   btn('Next quest step').click();btn(cards[0].options[cards[0].answer]).click();assert.equal(ui.count,2);assert.ok(!JSON.parse(records.get(key))[cards[0].id]);
   for(const c of cards.slice(0,2)){
    progress.state.visited.push(c.place);btn('Next quest step').click();assert.equal(doc.activeElement.textContent,c.title);
    btn(c.options[(c.answer+1)%c.options.length]).click();assert.ok(!JSON.parse(records.get(key))[c.id]);
    btn(c.options[c.answer]).click();assert.equal(JSON.parse(records.get(key))[c.id],true);
   }
   const final=JSON.parse(records.get(key));assert.equal(routeProg(route,final),3);assert.equal(ui.count,4);assert.equal(ui.nextTarget,null);assert.equal(final.founding,true);assert.equal(final['future-build-id'],true);assert.equal(final[cards[2].id],true);assert.ok(btn('Next quest step').hidden);
  }finally{globalThis.document=priorDoc;globalThis.localStorage=priorStorage}
 }
 communityRouteAudit({LORE,RALLIES,routeProg,nextRallyCard,mountCodex},assert);
 console.log('Community route audit stamps passed');

// Run all staged exercises in the existing campus codex CI step.
await import('./campus-pattern-lab.mjs');
