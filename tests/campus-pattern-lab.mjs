// Regression for selective integration of the Pattern Lab from UW PR #85.
import {LORE,RALLIES,mountCodex,dailyCampusSpotlight} from '../systems/campus-codex.js';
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

 // Selective Research Commons integration: unchanged IDs from UW #85.
 body.replaceChildren();landmarks.push({name:'Husky Union Building',x:5,z:5});
 const commons=RALLIES.find(r=>r.id==='uw-commons-poster-trail');
 check(commons.stops.join()==='uw-research-commons-collaboration,uw-symposium-formats,uw-commons-poster-review','commons stable IDs');
 const commonsProgress={state:{visited:[]}};
 const cc=mount({progress:commonsProgress,landmarks},doc,storage);cc.open();
 click('Campus quests');click('Follow '+commons.name);const before=cc.count;
 for(const id of commons.stops.slice(0,2)){
  const card=LORE.find(x=>x.id===id);check(cc.nextTarget.name===card.place,'commons map target');
  click('Next quest step');const n=cc.count;click(card.options[(card.answer+1)%card.options.length]);check(cc.count===n,'commons wrong answer');
  click(card.options[card.answer]);check(cc.count===n,'commons visit gate');
  commonsProgress.state.visited.push(card.place);click(card.options[card.answer]);check(cc.count===n+1,'commons fact stamp');
  click(card.options[card.answer]);check(cc.count===n+1,'commons no duplicate stamp');
 }
 const poster=LORE.find(x=>x.id===commons.stops[2]);check(cc.nextTarget.name===poster.place,'commons poster target');
 click('Continue followed quest');check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'commons fictional label');
 click(poster.exercise[0].options[poster.exercise[0].answer]);check(!button('Next review'),'commons poster visit gate');
 commonsProgress.state.visited.push(poster.place);
 for(const [i,q] of poster.exercise.entries()){
  click(q.options[(q.answer+1)%q.options.length]);check(cc.count===before+2,'commons wrong answer no award');
  click(q.options[q.answer]);if(i<poster.exercise.length-1){check(cc.count===before+2,'commons no partial award');click('Next review');}
 }
 check(cc.count===before+3&&cc.nextTarget===null,'commons completed');
 const finalSave=JSON.parse(store.get('uw-campus-codex-v1'));
 check(commons.stops.every(id=>finalSave[id])&&ids.every(id=>finalSave[id])&&finalSave['future-stamp'],'commons preserves old and future stamps');
 body.replaceChildren();const ccRestored=mount({progress:commonsProgress,landmarks},doc,storage);ccRestored.open();
 check(ccRestored.count===before+3&&ccRestored.nextTarget===null,'commons restored');

 // Nanoscale Notebook: original UW #85 IDs; same existing codex renderer.
 {
 body.replaceChildren();
 const nano=RALLIES.find(r=>r.id==='uw-nanoscale-notebook-trail');
 check(nano.stops.join()==='uw-nme-degree-option,uw-maf-instruments,uw-nano-scale-review','nano stable IDs');
 const np={state:{visited:[]}};
 const nc=mount({progress:np,landmarks},doc,storage);nc.open();
 click('Campus quests');click('Follow '+nano.name);const start=nc.count;
 for(const id of nano.stops.slice(0,2)){
  const card=LORE.find(x=>x.id===id);
  check(nc.nextTarget.name===card.place,'nano mapped target');
  click('Next quest step');const n=nc.count;
  click(card.options[(card.answer+1)%card.options.length]);check(nc.count===n,'nano wrong answer');
  click(card.options[card.answer]);check(nc.count===n,'nano visit gate');
  np.state.visited.push(card.place);click(card.options[card.answer]);check(nc.count===n+1,'nano fact stamp');
  click(card.options[card.answer]);check(nc.count===n+1,'nano duplicate prevented');
 }
 const lab=LORE.find(x=>x.id===nano.stops[2]);check(nc.nextTarget.name===lab.place,'nano final target');
 click('Continue followed quest');
 check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'nano fiction label');
 click(lab.exercise[0].options[lab.exercise[0].answer]);check(!button('Next review'),'nano review visit gate');
 np.state.visited.push(lab.place);
 for(const [i,q] of lab.exercise.entries()){
  click(q.options[(q.answer+1)%q.options.length]);check(nc.count===start+2,'nano wrong answer no stamp');
  click(q.options[q.answer]);if(i<lab.exercise.length-1){check(nc.count===start+2,'nano no partial stamp');click('Next review');}
 }
 check(nc.count===start+3&&nc.nextTarget===null,'nano completed');
 const ns=JSON.parse(store.get('uw-campus-codex-v1'));
 check(nano.stops.every(id=>ns[id])&&commons.stops.every(id=>ns[id])&&ns['future-stamp'],'nano preserves existing and future stamps');
 body.replaceChildren();const nr=mount({progress:np,landmarks},doc,storage);nr.open();
 check(nr.count===start+3&&nr.nextTarget===null,'nano saved completion restored');
 }

 // Commute Trail: real UW transport facts, fictional checklist, stable IDs from #85.
 {
 body.replaceChildren();
 const trail=RALLIES.find(r=>r.id==='campus-commute');
 check(trail.stops.join()==='uw-upass-transit,hub-bike-walk,campus-commute-check','commute stable IDs');
 const cp={state:{visited:[]}};
 const cu=mount({progress:cp,landmarks},doc,storage);cu.open();
 click('Campus quests');click('Follow '+trail.name);const before=cu.count;
 for(const id of trail.stops.slice(0,2)){
  const card=LORE.find(x=>x.id===id);check(cu.nextTarget.name===card.place,'commute mapped target');
  click('Next quest step');const n=cu.count;
  click(card.options[(card.answer+1)%card.options.length]);check(cu.count===n,'commute wrong answer');
  click(card.options[card.answer]);check(cu.count===n,'commute visit gate');
  cp.state.visited.push(card.place);click(card.options[card.answer]);check(cu.count===n+1,'commute fact stamp');
  click(card.options[card.answer]);check(cu.count===n+1,'commute duplicate prevented');
 }
 const task=LORE.find(x=>x.id===trail.stops[2]);check(cu.nextTarget.name===task.place,'commute final target');
 click('Continue followed quest');
 check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'commute fictional label');
 click(task.exercise[0].options[task.exercise[0].answer]);check(!button('Next review'),'commute review visit gate');
 cp.state.visited.push(task.place);
 for(const [i,q] of task.exercise.entries()){
  click(q.options[(q.answer+1)%q.options.length]);check(cu.count===before+2,'commute wrong answer no stamp');
  click(q.options[q.answer]);if(i<task.exercise.length-1){check(cu.count===before+2,'commute no partial stamp');click('Next review');}
 }
 check(cu.count===before+3&&cu.nextTarget===null,'commute completed');
 const cs=JSON.parse(store.get('uw-campus-codex-v1'));
 check(trail.stops.every(id=>cs[id])&&RALLIES.find(r=>r.id==='uw-nanoscale-notebook-trail').stops.every(id=>cs[id])&&cs['future-stamp'],'commute preserves existing and future stamps');
 body.replaceChildren();const cr=mount({progress:cp,landmarks},doc,storage);cr.open();
 check(cr.count===before+3&&cr.nextTarget===null,'commute saved completion restored');
 }

 // Blossom Notebook: preserve existing Quad stamp and same-stop continuation.
 {
 body.replaceChildren();
 const trail=RALLIES.find(r=>r.id==='blossom-research-trail');
 check(trail.stops.join()==='quad,brockman-tree-tour,bloom-observers-2020,bloom-notebook','blossom stable IDs');
 const bp={state:{visited:[]}};
 const bu=mount({progress:bp,landmarks},doc,storage);bu.open();
 click('Campus quests');click('Follow '+trail.name);const before=bu.count;
 check(bu.nextTarget.name==='The Quad','blossom initial map target');
 const first=LORE.find(x=>x.id==='quad');click('Next quest step');
 click(first.options[first.answer]);check(bu.count===before,'blossom requires Quad visit');
 bp.state.visited.push('The Quad');click(first.options[first.answer]);check(bu.count===before+1,'existing Quad stamp earned');
 check(bu.nextTarget===null,'no redundant map target for visited Quad');
 for(const id of trail.stops.slice(1,3)){
  const card=LORE.find(x=>x.id===id);click('Continue followed quest');const n=bu.count;
  check(all(body).some(e=>e.tag==='a'&&e.href===card.source),'blossom official source link');
  click(card.options[(card.answer+1)%card.options.length]);check(bu.count===n,'blossom wrong answer');
  click(card.options[card.answer]);check(bu.count===n+1,'blossom fact stamp');
  click(card.options[card.answer]);check(bu.count===n+1,'blossom duplicate prevented');
 }
 const task=LORE.find(x=>x.id===trail.stops[3]);click('Continue followed quest');
 check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'blossom fictional label');
 for(const [i,q] of task.exercise.entries()){
  click(q.options[(q.answer+1)%q.options.length]);check(bu.count===before+3,'blossom wrong answer no stamp');
  click(q.options[q.answer]);if(i<task.exercise.length-1){check(bu.count===before+3,'blossom no partial award');click('Next review');}
 }
 check(bu.count===before+4&&bu.nextTarget===null,'blossom completed');
 const bs=JSON.parse(store.get('uw-campus-codex-v1'));
 check(trail.stops.every(id=>bs[id])&&bs['future-stamp']&&bs['campus-commute-check'],'blossom preserves previous and future stamps');
 body.replaceChildren();const br=mount({progress:bp,landmarks},doc,storage);br.open();
 check(br.count===before+4&&br.nextTarget===null,'blossom saved completion restored');
 store.set('uw-campus-codex-v1',JSON.stringify({quad:true,'future-stamp':true}));
 body.replaceChildren();const legacy=mount({progress:bp,landmarks},doc,storage);legacy.open();
 check(legacy.count===1,'legacy Quad stamp restored');click('Next quest step');
 check(all(body).some(e=>e.tag==='h3'&&e.textContent==='Beyond the Cherry Grove'),'legacy Quad stamp skips first stage');
 }


 // Mapping Lab: preserve #85 IDs and exercise stages using the existing codex.
 {
 body.replaceChildren();
 const trail=RALLIES.find(r=>r.id==='campus-mapping-trail');
 check(trail.stops.join()==='uw-gis-support,uw-data-visualization,campus-map-review','mapping stable IDs');
 const mp={state:{visited:[]}};
 const mu=mount({progress:mp,landmarks},doc,storage);mu.open();
 click('Campus quests');click('Follow '+trail.name);const start=mu.count;
 for(const id of trail.stops.slice(0,2)){
  const card=LORE.find(x=>x.id===id);
  check(mu.nextTarget.name===card.place,'mapping next landmark');
  click('Next quest step');
  check(all(body).some(e=>e.tag==='a'&&e.href===card.source),'mapping source link');
  const n=mu.count;click(card.options[(card.answer+1)%card.options.length]);check(mu.count===n,'mapping wrong answer');
  click(card.options[card.answer]);check(mu.count===n,'mapping visit required');
  mp.state.visited.push(card.place);click(card.options[card.answer]);check(mu.count===n+1,'mapping stamp');
  click(card.options[card.answer]);check(mu.count===n+1,'mapping idempotent');
 }
 const task=LORE.find(x=>x.id===trail.stops[2]);check(mu.nextTarget.name===task.place,'mapping final target');
 click('Continue followed quest');
 check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'mapping fictional label');
 click(task.exercise[0].options[task.exercise[0].answer]);check(!button('Next review'),'mapping review visit gate');
 mp.state.visited.push(task.place);
 for(const [i,q] of task.exercise.entries()){
  click(q.options[(q.answer+1)%q.options.length]);check(mu.count===start+2,'mapping wrong answer no stamp');
  click(q.options[q.answer]);if(i<task.exercise.length-1){check(mu.count===start+2,'mapping no partial award');click('Next review');}
 }
 check(mu.count===start+3&&mu.nextTarget===null,'mapping completed');
 const saved=JSON.parse(store.get('uw-campus-codex-v1'));
 check(trail.stops.every(id=>saved[id])&&saved.quad&&saved['future-stamp'],'mapping preserves old and future stamps');
 body.replaceChildren();const restored=mount({progress:mp,landmarks},doc,storage);restored.open();
 check(restored.count===start+3&&restored.nextTarget===null,'mapping restored');
 }

 // HUB Community Night: old club stamp, same-location progression and save compatibility.
 {
 body.replaceChildren();const trail=RALLIES.find(r=>r.id==='hub-community');
 check(trail.stops.join()==='hub-rso,hub-games-bowling,hub-asuw-voice,hub-welcome-planner','HUB stable IDs');
 const hp={state:{visited:[]}}, hu=mount({progress:hp,landmarks},doc,storage);hu.open();
 click('Campus quests');click('Follow '+trail.name);const before=hu.count;
 check(hu.nextTarget.name==='Husky Union Building','HUB target');
 for(const [i,id] of trail.stops.slice(0,3).entries()){
  const card=LORE.find(x=>x.id===id);click(i===0?'Next quest step':'Continue followed quest');
  check(all(body).some(e=>e.tag==='a'&&e.href===card.source),'HUB factual source');
  const n=hu.count;click(card.options[(card.answer+1)%card.options.length]);check(hu.count===n,'HUB wrong answer');
  if(i===0){click(card.options[card.answer]);check(hu.count===n,'HUB visit gate');hp.state.visited.push(card.place);}
  click(card.options[card.answer]);check(hu.count===n+1,'HUB stamp');
  click(card.options[card.answer]);check(hu.count===n+1,'HUB duplicate prevented');
  check(hu.nextTarget===null,'HUB same-stop navigation');
 }
 const task=LORE.find(x=>x.id===trail.stops[3]);click('Continue followed quest');
 check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'HUB fiction label');
 for(const [i,q] of task.exercise.entries()){
  click(q.options[(q.answer+1)%q.options.length]);check(hu.count===before+3,'HUB wrong answer no award');
  click(q.options[q.answer]);if(i<task.exercise.length-1){check(hu.count===before+3,'HUB no partial award');click('Next review');}
 }
 check(hu.count===before+4&&hu.nextTarget===null,'HUB finished');
 const hs=JSON.parse(store.get('uw-campus-codex-v1'));
 check(trail.stops.every(id=>hs[id])&&hs['campus-map-review']&&hs['future-stamp'],'HUB preserves existing records');
 body.replaceChildren();const hr=mount({progress:hp,landmarks},doc,storage);hr.open();check(hr.count===before+4&&hr.nextTarget===null,'HUB restored');
 store.set('uw-campus-codex-v1',JSON.stringify({'hub-rso':true,'future-stamp':true}));
 body.replaceChildren();const legacy=mount({progress:hp,landmarks},doc,storage);legacy.open();
 check(legacy.count===1,'legacy HUB stamp restored');click('Campus quests');click('✓ Find Your People');check(!button('Continue followed quest').hidden,'collected step can continue without repeating quiz');check(all(body).some(e=>e.textContent==='Stamp already collected. You may revisit this activity.'),'collected status displayed');click('Continue followed quest');check(all(body).some(e=>e.tag==='h3'&&e.textContent==='A Break Between Classes'),'collected step continues directly');click('Next quest step');
 check(all(body).some(e=>e.tag==='h3'&&e.textContent==='A Break Between Classes'),'legacy HUB stamp skips first stage');
 }

 // Refresh stamps from another tab before selecting the next quest step.
 {
 body.replaceChildren();
 store.set('uw-campus-codex-v1',JSON.stringify({'future-stamp':true}));
 store.set('uw-campus-codex-active-v1',route.id);
 const live=mount({progress,landmarks},doc,storage);live.open();
 store.set('uw-campus-codex-v1',JSON.stringify({'future-stamp':true,[ids[0]]:true}));
 click('Next quest step');
 check(all(body).some(e=>e.tag==='h3'&&e.textContent===LORE.find(x=>x.id===ids[1]).title),'resume skips externally earned stamp');
 check(live.count===1,'resume refreshes collection');
 const done={'future-stamp':true};for(const id of ids)done[id]=true;
 store.set('uw-campus-codex-v1',JSON.stringify(done));
 click('Next quest step');
 check(live.count===3&&live.nextTarget===null,'resume recognizes external completion');
 check(button('Next quest step').hidden,'completed quest hides resume');
 check(doc.activeElement.textContent.includes('Quest complete!'),'completion focuses visible guidance');
 check(all(body).some(e=>e.textContent==='3 / '+LORE.length+' history stamps'),'resume updates stamp count');
 }

 // Live cross-tab updates, without a dialog rebuild or per-frame storage reads.
 {
 body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({'future-stamp':true}));store.set('uw-campus-codex-active-v1',route.id);
 let listener;doc.defaultView={addEventListener:(kind,fn)=>{check(kind==='storage','storage listener type');listener=fn;}};
 const live=mount({progress:{state:{visited:[]}},landmarks},doc,storage);live.open();
 const search=all(body).find(e=>e.tag==='input');search.focus();
 const first=LORE.find(x=>x.id===ids[0]),second=LORE.find(x=>x.id===ids[1]);
 check(live.nextTarget.name===first.place,'initial map guidance');
 store.set('uw-campus-codex-v1',JSON.stringify({'future-stamp':true,[first.id]:true}));
 listener({key:'unrelated',storageArea:storage});check(live.count===0,'ignore unrelated events');
 listener({key:'uw-campus-codex-v1',storageArea:{}});check(live.count===0,'ignore session storage events');
 listener({key:'uw-campus-codex-v1',storageArea:storage});check(live.count===1&&live.nextTarget.name===second.place,'live HUD and next map target');
 check(doc.activeElement===search,'live event preserves search focus');check(!!button('✓ '+first.title),'live list stamp label');
 click('Campus quests');click(second.title);const heading=doc.activeElement;
 const done={'future-stamp':true};for(const id of ids)done[id]=true;store.set('uw-campus-codex-v1',JSON.stringify(done));
 listener({key:'uw-campus-codex-v1',storageArea:storage});check(live.count===3&&live.nextTarget===null,'live completion clears map target');
 check(doc.activeElement===heading,'live event preserves detail focus');check(button('Next quest step').hidden&&button('Continue followed quest').hidden,'live completion hides continuation');
 check(all(body).some(e=>e.textContent.includes('Stamp already collected in another tab')),'live detail external stamp message');
 click('Back to campus quests');check(all(body).some(e=>e.textContent==='3 / 3 stamps · Quest complete!'),'live route summary');delete doc.defaultView;
 }
 // Live followed quest selection stays consistent with the shared UW save key.
 {
 body.replaceChildren();store.set('uw-campus-codex-v1','{}');store.set('uw-campus-codex-active-v1',route.id);
 let listener;doc.defaultView={addEventListener:(_,fn)=>{listener=fn;}};
 const live=mount({progress:{state:{visited:[]}},landmarks},doc,storage);live.open();
 click('Campus quests');const follow=button('Stop following');follow.focus();
 const another=RALLIES.find(r=>r.id==='hub-community');
 const otherButton=button('Follow '+another.name);
 store.set('uw-campus-codex-active-v1',another.id);
 listener({key:'uw-campus-codex-active-v1',storageArea:{}});
 check(live.nextTarget.name===landmarks[0].name,'ignore session route event');
 listener({key:'uw-campus-codex-active-v1',storageArea:storage});
 check(live.nextTarget.name==='Husky Union Building','external route selects map target');
 check(follow.textContent==='Follow '+route.name&&follow['aria-pressed']==='false','old follow control updates in place');
 check(otherButton.textContent==='Stop following'&&otherButton['aria-pressed']==='true','new follow control updates in place');
 check(doc.activeElement===follow,'route change preserves focus');
 click('Next quest step');const heading=doc.activeElement;
 store.set('uw-campus-codex-active-v1','');
 listener({key:'uw-campus-codex-active-v1',storageArea:storage});
 check(live.nextTarget===null&&button('Next quest step').hidden,'external unfollow clears target and resume');
 check(doc.activeElement===heading,'external unfollow preserves detail');
 store.set('uw-campus-codex-active-v1','unknown-future-route');
 listener({key:'uw-campus-codex-active-v1',storageArea:storage});
 check(live.nextTarget===null,'unknown route safe');
 check(store.get('uw-campus-codex-active-v1')==='unknown-future-route','unknown route not overwritten');
 delete doc.defaultView;
 }
 // Library Lifeline: sourced factual visits, fictional source triage, and delayed route event.
 {
 body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
 const trail=RALLIES.find(r=>r.id==='uw-library-lifeline');
 check(trail.stops.join()==='uw-library-course-reserves,uw-library-research-help,uw-library-source-triage','library stable IDs');
 const lp={state:{visited:[]}}, lu=mount({progress:lp,landmarks},doc,storage);lu.open();
 click('Campus quests');click('Follow '+trail.name);check(lu.nextTarget.name==='Odegaard Undergraduate Library','library target');
 for(const [i,id] of trail.stops.slice(0,2).entries()){
  const c=LORE.find(x=>x.id===id);click(i?'Continue followed quest':'Next quest step');
  check(all(body).some(e=>e.tag==='a'&&e.href===c.source),'library source');
  click(c.options[(c.answer+1)%c.options.length]);check(lu.count===i+1,'library wrong answer');
  if(!i){click(c.options[c.answer]);check(lu.count===1,'library visit gate');lp.state.visited.push(c.place);}
  click(c.options[c.answer]);check(lu.count===i+2,'library stamp');click(c.options[c.answer]);check(lu.count===i+2,'library duplicate');
 }
 check(lu.nextTarget.name==='The Quad','library next mapped stop');
 click('Continue followed quest');const c=LORE.find(x=>x.id===trail.stops[2]);
 check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'library fiction label');
 check(!all(body).some(e=>e.tag==='a'),'no fake library citation');
 click(c.exercise[0].options[c.exercise[0].answer]);check(lu.count===3&&!button('Next review'),'fictional visit gate');lp.state.visited.push(c.place);
 for(const [i,q] of c.exercise.entries()){
  click(q.options[(q.answer+1)%q.options.length]);check(lu.count===3,'library review retry');
  click(q.options[q.answer]);if(i<c.exercise.length-1){check(lu.count===3,'library partial not awarded');click('Next review');}
 }
 check(lu.count===4&&lu.nextTarget===null,'library complete');
 const ls=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>ls[id])&&ls.founding&&ls['future-stamp'],'library save preservation');
 body.replaceChildren();const lr=mount({progress:lp,landmarks},doc,storage);lr.open();check(lr.count===4,'library restore');
 }
 {
 body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({[ids[0]]:true}));store.set('uw-campus-codex-active-v1',route.id);
 const live=mount({progress:{state:{visited:[]}},landmarks},doc,storage);live.open();
 click('Campus quests');click('✓ '+LORE.find(x=>x.id===ids[0]).title);
 const heading=doc.activeElement;store.set('uw-campus-codex-active-v1','hub-community');
 click('Continue followed quest');
 check(doc.activeElement===heading,'stale continuation does not open unrelated quest');
 check(button('Continue followed quest').hidden,'stale continuation hidden');
 check(live.nextTarget.name==='Husky Union Building','latest route map target without event');
 store.set('uw-campus-codex-active-v1',route.id);
 click('Next quest step');check(all(body).some(e=>e.tag==='h3'&&e.textContent===LORE.find(x=>x.id===ids[1]).title),'resume reads latest route before queued event');
 }

 // Interleaved cross-tab writes: event payloads can contain earned IDs absent from the current snapshot.
 {
 body.replaceChildren();const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
 store.set(key,'{}');store.set(activeKey,route.id);
 let listener;doc.defaultView={addEventListener:(_,fn)=>{listener=fn;}};
 let writes=0;const counted={getItem:storage.getItem,setItem:(k,v)=>{writes++;storage.setItem(k,v);}};
 const live=mount({progress:{state:{visited:[]}},landmarks},doc,counted);live.open();
 const first=LORE.find(x=>x.id===ids[0]),second=LORE.find(x=>x.id===ids[1]);
 store.set(key,JSON.stringify({[second.id]:true,'future-second':true}));
 listener({key,storageArea:counted,oldValue:JSON.stringify({'future-first':true}),newValue:JSON.stringify({[first.id]:true})});
 check(live.count===2,'queued event preserves overwritten stamp');
 check(live.nextTarget.name===landmarks[2].name,'queued event advances map target');
 const union=JSON.parse(store.get(key));
 check(union[first.id]&&union[second.id]&&union['future-first']&&union['future-second'],'repair persists valid known and future ids');
 check(writes===1,'missing IDs repaired once');
 listener({key,storageArea:counted,oldValue:'{}',newValue:JSON.stringify(union)});
 check(writes===1,'identical repair does not echo');
 listener({key,storageArea:counted,oldValue:'{',newValue:JSON.stringify({'invalid key':true,founding:false})});
 check(writes===1&&live.count===2,'invalid event values ignored');
 store.set(activeKey,'hub-community');
 listener({key,storageArea:counted,newValue:JSON.stringify(union)});
 check(live.nextTarget.name==='Husky Union Building','stamp event reads latest followed route');
 store.delete(key);listener({key,storageArea:counted,oldValue:JSON.stringify(union),newValue:null});
 check(!store.has(key),'deletion event does not repopulate storage');
 delete doc.defaultView;
 }

 // A queued active-route event must not leave a newly earned stamp pointing at the old quest.
 {
 body.replaceChildren();store.set('uw-campus-codex-v1','{}');store.set('uw-campus-codex-active-v1',route.id);
 const first=LORE.find(x=>x.id===ids[0]);
 const live=mount({progress:{state:{visited:[first.place]}},landmarks},doc,storage);live.open();
 click('Campus quests');click(first.title);
 store.set('uw-campus-codex-active-v1','hub-community');
 click(first.options[first.answer]);
 check(live.count===1,'queued route change still awards correct stamp');
 check(live.nextTarget.name==='Husky Union Building','grant reads latest followed route');
 check(button('Continue followed quest').hidden,'grant hides old-route continuation');
 check(doc.activeElement.textContent.includes('History stamp collected'),'grant focuses visible feedback');
 store.set('uw-campus-codex-active-v1',route.id);
 click('Back to campus quests');
 store.set('uw-campus-codex-active-v1','hub-community');
 click('✓ '+first.title);
 check(button('Continue followed quest').hidden,'detail reads latest route before queued event');
 check(live.nextTarget.name==='Husky Union Building','detail reconciles latest map target');
 }

// Follow buttons honor the displayed action even before another tab's event arrives.
{
 body.replaceChildren();const key='uw-campus-codex-active-v1';store.set('uw-campus-codex-v1','{}');store.set(key,route.id);
 const live=mount({progress:{state:{visited:[]}},landmarks},doc,storage);live.open();click('Campus quests');
 store.set(key,'hub-community');
 click('Stop following');
 check(store.get(key)==='hub-community','stale stop must not clear another tab route');
 check(live.nextTarget.name==='Husky Union Building','stale stop preserves current map destination');
 check(doc.activeElement===button('Follow '+route.name),'stale stop keeps row focus');
 click('Stop following');check(store.get(key)==='','current stop clears its route');
 store.set(key,route.id);
 click('Follow '+route.name);
 check(store.get(key)===route.id,'stale follow remains explicit follow');
 check(live.nextTarget.name===landmarks[0].name,'follow map target');
 click('Stop following');check(live.nextTarget===null,'explicit stop clears target');
}

 // Archive to Stage: location gates, source links, staged fictional review and legacy saves.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
  const trail=RALLIES.find(r=>r.id==='uw-archive-arts-trail');
  check(!!trail,'archive route present');
  check(trail.stops.join()==='uw-archive-special-collections,uw-meany-creative-learning,uw-archive-exhibit-review','archive stable IDs');
  const points=[{name:'Allen Library',x:1,z:1},{name:'Meany Hall',x:2,z:2},{name:'The Quad',x:3,z:3}];
  const ap={state:{visited:[]}},au=mount({progress:ap,landmarks:points},doc,storage);au.open();
  click('Campus quests');click('Follow '+trail.name);
  for(const [i,id] of trail.stops.slice(0,2).entries()){
   const c=LORE.find(x=>x.id===id);check(au.nextTarget?.name===c.place,'archive map destination');
   click(i?'Continue followed quest':'Next quest step');
   check(all(body).some(e=>e.tag==='a'&&e.href===c.source),'archive fact source');
   click(c.options[(c.answer+1)%c.options.length]);check(au.count===i+1,'archive wrong answer');
   click(c.options[c.answer]);check(au.count===i+1,'archive visit required');
   ap.state.visited.push(c.place);click(c.options[c.answer]);check(au.count===i+2,'archive award');
   click(c.options[c.answer]);check(au.count===i+2,'archive repeat safe');
  }
  check(au.nextTarget?.name==='The Quad','archive exhibit destination');
  click('Continue followed quest');const c=LORE.find(x=>x.id===trail.stops[2]);
  check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'archive fictional label');
  check(!all(body).some(e=>e.tag==='a'),'archive fictional exercise has no invented citation');
  click(c.exercise[0].options[c.exercise[0].answer]);check(au.count===3&&!button('Next review'),'archive exercise visit required');
  ap.state.visited.push(c.place);
  for(const [i,q] of c.exercise.entries()){
   click(q.options[(q.answer+1)%q.options.length]);check(au.count===3,'archive incorrect retry');
   click(q.options[q.answer]);if(i<c.exercise.length-1){check(au.count===3,'archive no partial award');click('Next review');}
  }
  check(au.count===4&&au.nextTarget===null,'archive completed');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'archive existing and unknown stamps preserved');
  body.replaceChildren();const ar=mount({progress:ap,landmarks:points},doc,storage);ar.open();check(ar.count===4&&ar.nextTarget===null,'archive restore');
 }

 // Husky On Air: sourced HUB cards, then fictional Quad radio exercise.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
  const trail=RALLIES.find(r=>r.id==='uw-radio-field-trail');
  check(!!trail,'radio route present');
  check(trail.stops.join()==='uw-rainy-dawg-origin,uw-rainy-dawg-volunteer,uw-radio-segment-review','radio stable IDs');
  const points=[{name:'Husky Union Building',x:1,z:1},{name:'The Quad',x:3,z:3}];
  const rp={state:{visited:[]}},ru=mount({progress:rp,landmarks:points},doc,storage);ru.open();
  click('Campus quests');click('Follow '+trail.name);
  for(const [i,id] of trail.stops.slice(0,2).entries()){
   const card=LORE.find(x=>x.id===id);
   if(i===0)check(ru.nextTarget?.name===card.place,'radio HUB target');
   else check(ru.nextTarget===null,'radio same visited stop needs no extra travel');
   click(i?'Continue followed quest':'Next quest step');
   check(all(body).some(e=>e.tag==='a'&&e.href===card.source),'radio source link');
   click(card.options[(card.answer+1)%card.options.length]);check(ru.count===i+1,'radio wrong answer');
   if(i===0){click(card.options[card.answer]);check(ru.count===1,'radio requires visit');rp.state.visited.push(card.place);}
   click(card.options[card.answer]);check(ru.count===i+2,'radio award');
   click(card.options[card.answer]);check(ru.count===i+2,'radio repeat safe');
  }
  check(ru.nextTarget?.name==='The Quad','radio Quad destination');
  click('Continue followed quest');const card=LORE.find(x=>x.id===trail.stops[2]);
  check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'radio fictional label');
  check(!all(body).some(e=>e.tag==='a'),'radio fiction has no fabricated source');
  click(card.exercise[0].options[card.exercise[0].answer]);check(ru.count===3&&!button('Next review'),'radio exercise requires visit');
  rp.state.visited.push(card.place);
  for(const [i,q] of card.exercise.entries()){
   click(q.options[(q.answer+1)%q.options.length]);check(ru.count===3,'radio incorrect retry');
   click(q.options[q.answer]);if(i<card.exercise.length-1){check(ru.count===3,'radio no partial award');click('Next review');}
  }
  check(ru.count===4&&ru.nextTarget===null,'radio route complete');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'radio legacy and unknown stamps preserved');
  body.replaceChildren();const rr=mount({progress:rp,landmarks:points},doc,storage);rr.open();check(rr.count===4&&rr.nextTarget===null,'radio restore');
 }


 // A queued route change must not leave keyboard focus on a hidden continuation.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1','{}');store.set('uw-campus-codex-active-v1',route.id);
  const first=LORE.find(x=>x.id===ids[0]);
  const live=mount({progress:{state:{visited:[first.place]}},landmarks},doc,storage);live.open();
  click('Next quest step');click(first.options[first.answer]);
  const continuation=button('Continue followed quest');
  check(doc.activeElement===continuation,'continuation initially focused');
  store.set('uw-campus-codex-active-v1','hub-community');
  click('Continue followed quest');
  check(continuation.hidden,'stale continuation hidden');
  check(doc.activeElement!==continuation&&doc.activeElement.textContent.includes('HUB Community Night'),'stale continuation moves focus to current guidance');
  check(live.count===1,'stale continuation does not grant another stamp');
 }


 // A delivered storage event can hide the currently focused route navigation button.
 {
  body.replaceChildren();const key='uw-campus-codex-active-v1',stampKey='uw-campus-codex-v1';
  store.set(stampKey,'{}');store.set(key,route.id);
  let listener;doc.defaultView={addEventListener:(_,fn)=>{listener=fn;}};
  const first=LORE.find(x=>x.id===ids[0]);
  const live=mount({progress:{state:{visited:[first.place]}},landmarks},doc,storage);live.open();
  const resume=button('Next quest step');resume.focus();
  store.set(key,'');listener({key,storageArea:storage});
  check(resume.hidden,'external unfollow hides resume');
  check(doc.activeElement===button('Campus quests'),'external unfollow focuses visible quest control');
  store.set(key,route.id);listener({key,storageArea:storage});
  resume.focus();click('Next quest step');click(first.options[first.answer]);
  const continuation=button('Continue followed quest');
  check(doc.activeElement===continuation,'external change test focuses continuation');
  store.set(key,'hub-community');listener({key,storageArea:storage});
  check(continuation.hidden,'external route change hides continuation');
  check(doc.activeElement.textContent.includes('HUB Community Night'),'external route change focuses current guidance');
  store.set(key,route.id);listener({key,storageArea:storage});
  continuation.focus();
  store.set(stampKey,JSON.stringify(Object.fromEntries(ids.map(id=>[id,true]))));listener({key:stampKey,storageArea:storage});
  check(continuation.hidden&&resume.hidden,'external completion hides both navigation controls');
  check(doc.activeElement.textContent.includes('Quest complete!'),'external completion focuses completed guidance');
  store.set(key,'hub-community');listener({key,storageArea:storage});resume.focus();
  click('Close');const outside=new El('button');outside.focus();
  store.set(key,'');listener({key,storageArea:storage});
  check(doc.activeElement===outside,'closed dialog never steals outside focus');
  delete doc.defaultView;
 }
 // Husky Access Lab: actual mounted controls, visit gates, source links and fictional review.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
  const trail=RALLIES.find(r=>r.id==='uw-access-design-trail');
  check(!!trail,'access trail present');
  check(trail.stops.join()==='uw-access-taskar,uw-access-barriers,uw-access-review','access stable IDs');
  const points=[{name:'Paul G. Allen Center',x:1,z:1},{name:'Husky Union Building',x:2,z:2},{name:'The Quad',x:3,z:3}];
  const ap={state:{visited:[]}},au=mount({progress:ap,landmarks:points},doc,storage);au.open();
  click('Campus quests');click('Follow '+trail.name);
  for(const [i,id] of trail.stops.slice(0,2).entries()){
   const c=LORE.find(x=>x.id===id);
   check(au.nextTarget?.name===c.place,'access map destination');
   click(i?'Continue followed quest':'Next quest step');
   check(all(body).some(e=>e.tag==='a'&&e.href===c.source),'access fact source');
   click(c.options[(c.answer+1)%c.options.length]);check(au.count===i+1,'access wrong answer');
   click(c.options[c.answer]);check(au.count===i+1,'access visit gate');
   ap.state.visited.push(c.place);click(c.options[c.answer]);check(au.count===i+2,'access award');
   click(c.options[c.answer]);check(au.count===i+2,'access repeat safe');
  }
  check(au.nextTarget?.name==='The Quad','access review destination');
  click('Continue followed quest');const c=LORE.find(x=>x.id===trail.stops[2]);
  check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'access fictional label');
  check(!all(body).some(e=>e.tag==='a'),'access fiction no invented source');
  click(c.exercise[0].options[c.exercise[0].answer]);check(au.count===3&&!button('Next review'),'access review visit gate');
  ap.state.visited.push(c.place);
  for(const [i,q] of c.exercise.entries()){
   click(q.options[(q.answer+1)%q.options.length]);check(au.count===3,'access incorrect retry');
   click(q.options[q.answer]);if(i<c.exercise.length-1){check(au.count===3,'access no partial award');click('Next review');}
  }
  check(au.count===4&&au.nextTarget===null,'access complete');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'access existing and unknown stamps preserved');
  body.replaceChildren();const restored=mount({progress:ap,landmarks:points},doc,storage);restored.open();check(restored.count===4&&restored.nextTarget===null,'access restore');
 }

 // Cross-tab collection can remove the focused card under the missing-stamps filter.
 {
  body.replaceChildren();const key='uw-campus-codex-v1';
  store.set(key,'{}');store.set('uw-campus-codex-active-v1','');
  let listener;doc.defaultView={addEventListener:(_,fn)=>{listener=fn;}};
  const live=mount({progress:{state:{visited:[]}},landmarks},doc,storage);live.open();
  const filter=all(body).find(e=>e.tag==='select'&&e['aria-label']==='Filter history stamps');
  filter.value='missing';filter.onchange();
  const first=LORE.find(c=>c.id==='founding'),target=button(first.title);
  target.focus();
  const newValue=JSON.stringify({founding:true});
  store.set(key,newValue);listener({key,newValue,storageArea:storage});
  check(live.count===1,'external collection updates count');
  check(target.textContent==='✓ '+first.title,'external collection updates row');
  check(all(body).some(e=>e.children.includes(target)&&e.style.display==='none'),'collected card excluded by missing filter');
  check(doc.activeElement===filter,'filtered focused card restores visible filter focus');
  const other=button(LORE.find(c=>c.id==='quad').title);other.focus();
  const secondValue=JSON.stringify({founding:true,life:true});
  store.set(key,secondValue);listener({key,newValue:secondValue,storageArea:storage});
  check(doc.activeElement===other,'unaffected visible card keeps focus');
  click('Close');const outside=new El('button');outside.focus();
  const thirdValue=JSON.stringify({founding:true,life:true,quad:true});
  store.set(key,thirdValue);listener({key,newValue:thirdValue,storageArea:storage});
  check(doc.activeElement===outside,'closed filtered dialog preserves outside focus');
  delete doc.defaultView;
 }


 // Husky Surplus Squad: source links, visit gates, staged review and save compatibility.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
  const trail=RALLIES.find(r=>r.id==='uw-food-recovery-trail');
  check(!!trail,'surplus trail exists');
  check(trail.stops.join()==='uw-food-pantry-guide,uw-food-gleaning-team,uw-food-recovery-review','surplus stable IDs');
  const points=[{name:'Husky Union Building',x:1,z:1},{name:'The Quad',x:2,z:2}];
  const p={state:{visited:[]}},ui=mount({progress:p,landmarks:points},doc,storage);ui.open();
  click('Campus quests');click('Follow '+trail.name);
  check(ui.nextTarget?.name==='Husky Union Building','surplus HUB map target');
  for(const [i,id] of trail.stops.slice(0,2).entries()){
   const c=LORE.find(x=>x.id===id);click(i?'Continue followed quest':'Next quest step');
   check(all(body).some(e=>e.tag==='a'&&e.href===c.source),'surplus official source');
   click(c.options[(c.answer+1)%c.options.length]);check(ui.count===i+1,'surplus wrong answer');
   if(!i){click(c.options[c.answer]);check(ui.count===1,'surplus visit required');p.state.visited.push(c.place);}
   click(c.options[c.answer]);check(ui.count===i+2,'surplus fact award');
   click(c.options[c.answer]);check(ui.count===i+2,'surplus repeat safe');
  }
  check(ui.nextTarget?.name==='The Quad','surplus Quad map target');
  click('Continue followed quest');const c=LORE.find(x=>x.id===trail.stops[2]);
  check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'surplus fiction label');
  check(!all(body).some(e=>e.tag==='a'),'surplus no invented source');
  click(c.exercise[0].options[c.exercise[0].answer]);check(ui.count===3&&!button('Next review'),'surplus review visit gate');
  p.state.visited.push('The Quad');
  for(const [i,q] of c.exercise.entries()){
   click(q.options[(q.answer+1)%q.options.length]);check(ui.count===3,'surplus wrong retry');
   click(q.options[q.answer]);if(i<c.exercise.length-1){check(ui.count===3,'surplus no partial award');click('Next review');}
  }
  check(ui.count===4&&ui.nextTarget===null,'surplus complete');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'surplus preserves old and unknown stamps');
  body.replaceChildren();const restored=mount({progress:p,landmarks:points},doc,storage);restored.open();check(restored.count===4&&restored.nextTarget===null,'surplus restore');
 }

 // Astronomy: existing information stops, invented observation exercise.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
  const trail=RALLIES.find(r=>r.id==='uw-astronomy-notebook-trail');
  check(trail.stops.join()==='uw-astro-digital-dome,uw-astro-student-league,uw-astro-observation-review','astronomy stable IDs');
  const points=[{name:'Odegaard Undergraduate Library',x:1,z:1},{name:'Husky Union Building',x:2,z:2},{name:'The Quad',x:3,z:3}];
  const p={state:{visited:[]}},ui=mount({progress:p,landmarks:points},doc,storage);ui.open();
  click('Campus quests');click('Follow '+trail.name);
  for(const [i,id] of trail.stops.slice(0,2).entries()){
   const c=LORE.find(x=>x.id===id);check(ui.nextTarget?.name===c.place,'astronomy map target');
   click(i?'Continue followed quest':'Next quest step');
   check(all(body).some(e=>e.tag==='a'&&e.href===c.source),'astronomy official source');
   click(c.options[(c.answer+1)%c.options.length]);check(ui.count===i+1,'astronomy wrong answer');
   click(c.options[c.answer]);check(ui.count===i+1,'astronomy visit gate');
   p.state.visited.push(c.place);click(c.options[c.answer]);check(ui.count===i+2,'astronomy award');
   click(c.options[c.answer]);check(ui.count===i+2,'astronomy repeat safe');
  }
  check(ui.nextTarget?.name==='The Quad','astronomy review target');
  click('Continue followed quest');const c=LORE.find(x=>x.id===trail.stops[2]);
  check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'astronomy fictional label');
  check(!all(body).some(e=>e.tag==='a'),'astronomy no invented source');
  click(c.exercise[0].options[c.exercise[0].answer]);check(ui.count===3&&!button('Next review'),'astronomy review visit gate');
  p.state.visited.push(c.place);
  for(const [i,q] of c.exercise.entries()){
   click(q.options[(q.answer+1)%q.options.length]);check(ui.count===3,'astronomy retry');
   click(q.options[q.answer]);if(i<c.exercise.length-1){check(ui.count===3,'astronomy no partial award');click('Next review');}
  }
  check(ui.count===4&&ui.nextTarget===null,'astronomy complete');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'astronomy legacy and unknown stamps preserved');
  body.replaceChildren();const restored=mount({progress:p,landmarks:points},doc,storage);restored.open();check(restored.count===4&&restored.nextTarget===null,'astronomy restored');
 }

 // Growing Room: source links, map destinations, fictional staged review, old save IDs.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
  const trail=RALLIES.find(r=>r.id==='uw-growing-room-trail');
  check(!!trail,'growing room trail exists');
  check(trail.stops.join()==='uw-urban-farm-learning,uw-indoor-farm-sensors,uw-growing-room-review','growing room stable IDs');
  const points=[{name:'Husky Union Building',x:1,z:1},{name:'Paul G. Allen Center',x:2,z:2},{name:'The Quad',x:3,z:3}];
  const p={state:{visited:[]}},ui=mount({progress:p,landmarks:points},doc,storage);ui.open();
  click('Campus quests');click('Follow '+trail.name);
  for(const [i,id] of trail.stops.slice(0,2).entries()){
   const card=LORE.find(x=>x.id===id);check(ui.nextTarget?.name===card.place,'growing room map target');
   click(i?'Continue followed quest':'Next quest step');
   check(all(body).some(e=>e.tag==='a'&&e.href===card.source),'growing room source');
   click(card.options[(card.answer+1)%card.options.length]);check(ui.count===i+1,'growing room wrong answer');
   click(card.options[card.answer]);check(ui.count===i+1,'growing room visit required');
   p.state.visited.push(card.place);click(card.options[card.answer]);check(ui.count===i+2,'growing room fact award');
   click(card.options[card.answer]);check(ui.count===i+2,'growing room repeat safe');
  }
  check(ui.nextTarget?.name==='The Quad','growing room review target');
  click('Continue followed quest');const card=LORE.find(x=>x.id===trail.stops[2]);
  check(all(body).some(e=>e.textContent.startsWith('Fictional game activity:')),'growing room fictional label');
  check(!all(body).some(e=>e.tag==='a'),'growing room no invented source');
  click(card.exercise[0].options[card.exercise[0].answer]);check(ui.count===3&&!button('Next review'),'growing room visit gate');
  p.state.visited.push(card.place);
  for(const [i,q] of card.exercise.entries()){
   click(q.options[(q.answer+1)%q.options.length]);check(ui.count===3,'growing room incorrect retry');
   click(q.options[q.answer]);if(i<card.exercise.length-1){check(ui.count===3,'growing room no partial award');click('Next review');}
  }
  check(ui.count===4&&ui.nextTarget===null,'growing room complete');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'growing room old and unknown stamps preserved');
  body.replaceChildren();const restored=mount({progress:p,landmarks:points},doc,storage);restored.open();check(restored.count===4&&restored.nextTarget===null,'growing room restored');
 }


 // Research Toolkit: integration of the main worker's three stable, sourced map stops.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.set('uw-campus-codex-active-v1','');
  const trail=RALLIES.find(r=>r.id==='research-toolkit');
  check(!!trail,'toolkit trail exists');
  check(trail.stops.join()==='odegaard-research-question,allen-research-commons,gates-robotics','toolkit stable IDs');
  const points=['Odegaard Undergraduate Library','Allen Library','Bill & Melinda Gates Center'].map((name,i)=>({name,x:i,z:i}));
  const p={state:{visited:[]}},ui=mount({progress:p,landmarks:points},doc,storage);ui.open();
  click('Campus quests');click('Follow '+trail.name);
  for(const [i,id] of trail.stops.entries()){
   const card=LORE.find(c=>c.id===id);
   check(ui.nextTarget?.name===points[i].name,'toolkit sequential map target');
   click(i?'Continue followed quest':'Next quest step');
   check(all(body).some(e=>e.tag==='a'&&e.href===card.source),'toolkit retained source');
   click(card.options[(card.answer+1)%card.options.length]);check(ui.count===i+1,'toolkit wrong answer');
   click(card.options[card.answer]);check(ui.count===i+1,'toolkit visit gate');
   p.state.visited.push(card.place);click(card.options[card.answer]);check(ui.count===i+2,'toolkit award');
   click(card.options[card.answer]);check(ui.count===i+2,'toolkit idempotent stamp');
  }
  check(ui.count===4&&ui.nextTarget===null,'toolkit completed');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'toolkit preserves old and unknown stamps');
  body.replaceChildren();const restored=mount({progress:p,landmarks:points},doc,storage);restored.open();check(restored.count===4&&restored.nextTarget===null,'toolkit restored');
 }

 // Main #175: keep progress and map hints live across tabs without replacing controls.
 {
  body.replaceChildren();const key='uw-campus-codex-v1';
  store.set(key,JSON.stringify({founding:true,quad:true}));store.delete('uw-campus-codex-active-v1');
  let listener;doc.defaultView={addEventListener:(_,fn)=>{listener=fn;}};
  const points=[{name:'The Quad',x:0,z:0},{name:'Odegaard Undergraduate Library',x:1,z:1}];
  const p={state:{visited:[]}},ui=mount({progress:p,landmarks:points},doc,storage);ui.open();click('Campus quests');
  const row=all(body).find(e=>e.className==='gm-sec'&&e.children.some(c=>c.tag==='h3'&&c.textContent==='Welcome Week Walk'));
  const meter=row.children.find(e=>e.tag==='progress');
  check(meter?.max===3&&meter.value===1,'welcome meter initial');
  check(meter['aria-label']==='Welcome Week Walk stamp progress','meter accessible label');
  const has=t=>all(row).some(e=>e.textContent===t);
  check(has('Next suggested stop: Odegaard Undergraduate Library'),'initial next stop');
  check(has('1 remaining map stop is unavailable in this build.'),'unavailable stop shown');
  click('Follow Welcome Week Walk');
  const activeRow=all(body).find(e=>e.className==='gm-sec'&&e.children.some(c=>c.tag==='h3'&&c.textContent==='Welcome Week Walk'));
  const liveMeter=activeRow.children.find(e=>e.tag==='progress');
  const liveFollow=button('Stop following');liveFollow.focus();
  const route=RALLIES.find(r=>r.name==='Welcome Week Walk');
  const second=route.stops.find(id=>LORE.find(c=>c.id===id).place==='Odegaard Undergraduate Library');
  const newValue=JSON.stringify({founding:true,quad:true,[second]:true});
  store.set(key,newValue);listener({key,newValue,storageArea:storage});
  check(liveMeter.value===2,'cross-tab meter updates in place');
  check(doc.activeElement===liveFollow,'cross-tab meter preserves focus');
  check(!all(activeRow).some(e=>e.textContent.startsWith('Next suggested stop:')),'no suggestion for unavailable stop');
  check(ui.nextTarget===null,'unavailable map stop no target');
  const allDone=JSON.stringify(Object.fromEntries(['founding',...route.stops].map(id=>[id,true])));
  store.set(key,allDone);listener({key,newValue:allDone,storageArea:storage});
  check(liveMeter.value===3,'cross-tab completion meter');
  check(!all(activeRow).some(e=>e.textContent.includes('remaining map stop')),'no missing stop after completion');
  check(all(activeRow).some(e=>e.textContent==='3 / 3 stamps · Quest complete!'),'completion summary live');
  check(doc.activeElement===liveFollow,'completion preserves focus');
  delete doc.defaultView;
 }

 // Main #176 milestones: live updates, stable focus, no new save state.
 {
  body.replaceChildren();const key='uw-campus-codex-v1';
  store.set(key,JSON.stringify({foreign:true}));store.delete('uw-campus-codex-active-v1');
  let listener;doc.defaultView={addEventListener:(_,fn)=>{listener=fn;}};
  const p={state:{visited:[]}},ui=mount({progress:p,landmarks:[{name:'The Quad',x:0,z:0}]},doc,storage);ui.open();click('Campus quests');
  const section=all(body).find(e=>e['aria-label']==='Quest milestones');
  check(!!section,'milestone section exists');
  const has=t=>all(section).some(e=>e.textContent===t);
  check(has('0 / 5 milestones earned'),'unknown stamp ignored');
  check(has('First stamp · 0 / 1'),'first milestone empty');
  check(has('Complete campus codex · 0 / '+LORE.length),'catalog denominator');
  const focus=button('Follow Welcome Week Walk');focus.focus();
  const route=RALLIES.find(r=>r.name==='Welcome Week Walk');
  const nextValue=JSON.stringify(Object.fromEntries(['foreign',...route.stops].map(id=>[id,true])));
  store.set(key,nextValue);listener({key,newValue:nextValue,storageArea:storage});
  check(has('2 / 5 milestones earned'),'first stamp and first quest earned in another tab');
  check(has('✓ First completed quest · 1 / 1'),'quest milestone live');
  check(has('Ten campus stamps · 3 / 10'),'stamp count live');
  check(doc.activeElement===button('Campus quests'),'completed route transfers focus to quest navigation');
  check(all(body).includes(section),'milestone section not replaced');
  const allValue=JSON.stringify(Object.fromEntries(['foreign',...LORE.map(c=>c.id)].map(id=>[id,true])));
  store.set(key,allValue);listener({key,newValue:allValue,storageArea:storage});
  check(has('5 / 5 milestones earned'),'all milestones earned');
  check(has('✓ Stamp rally master · '+RALLIES.length+' / '+RALLIES.length),'all quest denominator');
  check(JSON.parse(store.get(key)).foreign===true,'unknown stamp preserved');
  check(doc.activeElement===button('Campus quests'),'full completion preserves navigation focus');
  delete doc.defaultView;
 }

 // Creative Campus integration.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1',JSON.stringify({founding:true,'future-stamp':true}));store.delete('uw-campus-codex-active-v1');
  const trail=RALLIES.find(r=>r.id==='creative-campus');
  check(trail?.stops.join()==='odegaard-wellness,hub-esports,meany-studio','creative route IDs');
  const points=['Odegaard Undergraduate Library','Husky Union Building','Meany Hall'].map((name,i)=>({name,x:i,z:i}));
  const p={state:{visited:[]}},ui=mount({progress:p,landmarks:points},doc,storage);ui.open();click('Campus quests');click('Follow '+trail.name);
  for(const [i,id] of trail.stops.entries()){
   const card=LORE.find(x=>x.id===id);check(ui.nextTarget?.name===points[i].name,'creative target');
   click(i?'Continue followed quest':'Next quest step');check(all(body).some(e=>e.tag==='a'&&e.href===card.source),'creative source');
   click(card.options[(card.answer+1)%card.options.length]);check(ui.count===i+1,'creative wrong answer');
   click(card.options[card.answer]);check(ui.count===i+1,'creative visit gate');
   p.state.visited.push(card.place);click(card.options[card.answer]);check(ui.count===i+2,'creative award');
   click(card.options[card.answer]);check(ui.count===i+2,'creative idempotent award');
  }
  check(ui.nextTarget===null,'creative complete');
  const saved=JSON.parse(store.get('uw-campus-codex-v1'));check(trail.stops.every(id=>saved[id])&&saved.founding&&saved['future-stamp'],'creative preserved saves');
 }
 // Native exercise progress counts completed steps only, including retries.
 {
  body.replaceChildren();store.set('uw-campus-codex-v1','{}');store.delete('uw-campus-codex-active-v1');
  const card=LORE.find(c=>c.id==='uw-math-puzzle-review');
  const p={state:{visited:[card.place]}},ui=mount({progress:p,landmarks:[{name:card.place,x:0,z:0}]},doc,storage);ui.open();
  click(card.title);
  const meter=()=>all(body).find(e=>e.tag==='progress'&&e['aria-label']==='Review steps completed');
  for(const [i,q] of card.exercise.entries()){
   check(meter()?.max===card.exercise.length&&meter().value===i,'exercise completed progress at start');
   click(q.options[(q.answer+1)%q.options.length]);check(meter().value===i,'wrong answer leaves meter');
   click(q.options[q.answer]);check(meter().value===i+1,'correct answer advances meter');
   check(ui.count===(i===card.exercise.length-1?1:0),'progress does not change stamp gate');
   if(i<card.exercise.length-1)click('Next review');
  }
 }

 // Preserve main #178's guarded navigation with live storage and legacy active routes.
 {
  body.replaceChildren();const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
  const welcome=RALLIES.find(r=>r.id==='welcome'),research=RALLIES.find(r=>r.id==='research');
  const complete=Object.fromEntries(welcome.stops.map(id=>[id,true]));
  store.set(key,JSON.stringify(complete));store.delete(activeKey);
  const points=[{name:'Paul G. Allen Center',x:0,z:0}];
  const ui=mount({progress:{state:{visited:[]}},landmarks:points},doc,storage);ui.open();click('Campus quests');click('Follow '+research.name);
  check(ui.nextTarget?.name===points[0].name,'research guidance');
  const done=button('Completed: '+welcome.name),missing=button('Unavailable: The Neighborhood Notebook');
  check(done?.disabled===true,'completed route disabled');check(missing?.disabled===true,'unavailable route disabled');
  done.onclick();missing.onclick();check(store.get(activeKey)===research.id,'disabled routes cannot replace guidance');
  click('Stop following');const stale=button('Follow '+research.name);stale.focus();
  store.set(key,JSON.stringify({...complete,...Object.fromEntries(research.stops.map(id=>[id,true]))}));
  stale.onclick();check(store.get(activeKey)==='','stale completed route rejected');
  check(button('Completed: '+research.name)?.disabled===true,'stale route updates disabled state');
  check(doc.activeElement===button('Campus quests'),'stale route transfers focus');
  store.set(activeKey,welcome.id);
  ui.open();click('Campus quests');check(button('Stop following')?.disabled===false,'completed saved active route stoppable');
  click('Stop following');check(store.get(activeKey)==='','completed active route clears');
 }

 // Daily spotlight: Seattle civil date, visit gating and in-place cross-tab updates.
 {
  body.replaceChildren();const key='uw-campus-codex-v1',activeKey='uw-campus-codex-active-v1';
  store.set(key,JSON.stringify({founding:true,'future-stamp':true}));store.delete(activeKey);
  const before=new Date('2026-12-06T07:59:59Z'),after=new Date('2026-12-06T08:00:00Z');
  const points=[{name:'The Quad'},{name:'Husky Union Building'},{name:'Odegaard Undergraduate Library'}];
  check(dailyCampusSpotlight(points,before).date==='2026-12-05','Seattle winter before midnight');
  check(dailyCampusSpotlight(points,after).date==='2026-12-06','Seattle winter after midnight');
  const pick=dailyCampusSpotlight(points,after);
  check(points.some(p=>p.name===pick.card.place)&&!pick.card.fiction,'mapped factual card');
  check(dailyCampusSpotlight([...points].reverse(),after).card.id===pick.card.id,'landmark order independent');
  check(dailyCampusSpotlight([],after).card===null,'empty map no spotlight');
  check(dailyCampusSpotlight(points,new Date('2026-07-01T06:59:59Z')).date==='2026-06-30','Seattle summer before midnight');
  check(dailyCampusSpotlight(points,new Date('2026-07-01T07:00:00Z')).date==='2026-07-01','Seattle summer after midnight');
  // A single mapped place must expose every sourced factual card over one cycle.
  const hub=[{name:'Husky Union Building'}];
  const expected=LORE.filter(c=>!c.fiction&&c.source&&c.place===hub[0].name);
  check(expected.length>1,'multi-card spotlight fixture');
  const cycle=expected.map((_,i)=>dailyCampusSpotlight(hub,new Date(Date.UTC(2026,11,1+i,20))).card);
  check(new Set(cycle.map(c=>c.id)).size===expected.length,'every local fact rotates into spotlight');
  check(cycle.every(c=>expected.includes(c)),'no fictional or unmapped spotlight');
  check(dailyCampusSpotlight(hub,new Date(Date.UTC(2026,11,1+expected.length,20))).card.id===cycle[0].id,'local rotation repeats after full cycle');
  let handler;const previousView=doc.defaultView;doc.defaultView={addEventListener:(type,fn)=>{if(type==='storage')handler=fn;}};
  try{
   const p={state:{visited:[]}},ui=mount({progress:p,landmarks:[{name:'The Quad'}]},doc,storage);ui.open();
   const section=()=>all(body).find(e=>e['aria-label']==='Daily campus spotlight');
   check(!!section(),'daily section mounted');const view=button('Open daily spotlight');
   check(all(section()).some(e=>e.textContent==='Visit The Quad to earn its stamp'),'spotlight visit gate');
   const featured=dailyCampusSpotlight([{name:'The Quad'}]).card;
   check(all(section()).some(e=>e.textContent.includes(featured.title)),'current daily title');
   view.focus();const snapshot=store.get(key);const newValue=JSON.stringify({...JSON.parse(snapshot),[featured.id]:true});store.set(key,newValue);
   handler({key,oldValue:snapshot,newValue,storageArea:storage});
   check(button('Open daily spotlight')===view&&doc.activeElement===view,'live update retains focus');
   check(all(section()).some(e=>e.textContent==='Stamp collected — revisit the fact.'),'live spotlight completion');
   check(ui.count===2,'live stamp count');click('Open daily spotlight');
   check(all(body).some(e=>e.textContent.startsWith('Real campus fact:')),'daily factual label');
   check(all(body).some(e=>e.tag==='a'&&e.href===featured.source),'daily source link');click(featured.options[featured.answer]);
   check(ui.count===2&&JSON.parse(store.get(key))['future-stamp'],'daily replay and legacy save');
   body.replaceChildren();store.set(key,'{}');const noVisit=mount({progress:p,landmarks:[{name:'The Quad'}]},doc,storage);noVisit.open();click('Open daily spotlight');click(featured.options[featured.answer]);
   check(noVisit.count===0&&store.get(key)==='{}','daily cannot bypass visiting');
   body.replaceChildren();const empty=mount({progress:p,landmarks:[]},doc,storage);empty.open();check(!section(),'no spotlight on missing map');
  }finally{doc.defaultView=previousView;}
 }

 // Daily spotlight rollover while open; preserve the visible button and quiz.
 {
  body.replaceChildren();const key='uw-campus-codex-v1';
  store.set(key,'{}');store.delete('uw-campus-codex-active-v1');
  const points=[{name:'Husky Union Building'}];
  let now=new Date('2026-12-06T07:59:59Z'),tick,starts=0,stops=0;
  const previousView=doc.defaultView;
  doc.defaultView={addEventListener:()=>{},setInterval:(fn,ms)=>{check(ms===30000,'bounded spotlight polling');tick=fn;starts++;return starts;},clearInterval:()=>{stops++;}};
  try{
   const ui=mount({progress:{state:{visited:[]}},landmarks:points,dailyNow:()=>now},doc,storage);
   ui.open();const first=dailyCampusSpotlight(points,now).card;
   const section=()=>all(body).find(e=>e['aria-label']==='Daily campus spotlight');
   check(all(section()).some(e=>e.textContent.includes('2026-12-05')&&e.textContent.includes(first.title)),'initial Seattle spotlight date');
   const view=button('Open daily spotlight');view.focus();
   now=new Date('2026-12-06T08:00:00Z');const second=dailyCampusSpotlight(points,now).card;
   check(first.id!==second.id,'rollover fixture distinct');
   tick();
   check(all(section()).some(e=>e.textContent.includes('2026-12-06')&&e.textContent.includes(second.title)),'open home updates at midnight');
   check(button('Open daily spotlight')===view&&doc.activeElement===view,'midnight retains button and focus');
   click('Open daily spotlight');check(all(body).some(e=>e.tag==='a'&&e.href===second.source),'rollover click matches displayed fact');
   now=new Date('2026-12-07T08:00:00Z');tick();
   check(!section()&&all(body).some(e=>e.tag==='h3'&&e.textContent===second.title),'midnight leaves open detail intact');
   click('All cards');check(all(section()).some(e=>e.textContent.includes('2026-12-07')),'return uses current day');
   ui.open();check(starts===1,'reopening does not duplicate timer');
   click('Close');check(stops===1,'close clears timer');
   ui.open();check(starts===2,'reopening restarts timer');
   click('Close');check(stops===2,'second close clears timer');
   check(store.get(key)==='{}','rollover does not grant or write stamps');
  }finally{doc.defaultView=previousView;}
 }

return count;
}
console.log('Pattern Lab assertions passed:',run());
