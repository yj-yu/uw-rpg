import {renderFieldwork,mountQuadSign,mountPathHighlight,facingBuilding} from './quad-fieldwork.js';
import './gwanak-notify.js';
import {mountOptions} from './gwanak-options.mjs';
import {mountPhoneChat} from './snu-phone-chat.mjs';
import {mountAccessibility} from './snu-accessibility.js';
import {mountCodex} from '../campus-codex.js';
import {mapBounds,intersectsMap} from './minimap-bounds.js';
import {DISTRICT_JOBS,dispatchMedal,districtReputation} from '../progression.js';
// SNU ui-polish.js (blob 65998d631e4a58a8bc6d821187716f3f2934ac39):
// typing guard and visible overlay ownership. KAIST player.js (blob
// ca357e0e3305fcd5db7a52fac3d65383fd8ed74a): release held input on editor focus.
// Only UW's existing overlay IDs and Set-based movement input are adapted.
const EDITOR='input,textarea,select,[contenteditable=true],[contenteditable=""],[contenteditable="plaintext-only"]';
export function campusEditor(target){
 return !!(target?.isContentEditable||target?.closest?.(EDITOR));
}
export function campusInputPaused(w,doc){
 return !!(w.uiPaused||doc.querySelector('dialog[open],#hx-more-ov:not([hidden]),#hx-help-ov:not([hidden])')||w.phoneChat?.opened||globalThis.Notify?.isOpen||doc.body.classList.contains('pn-edit')||doc.body.classList.contains('pn-drag-any'));
}
export function ignoreCampusShortcut(e,w,doc){
 return !!(e.defaultPrevented||e.repeat||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey||campusEditor(e.target)||campusInputPaused(w,doc));
}
// UW engine bridge for the directly imported Gwanak/POSTECH UI shells.
export function mountCampusUI({world,player,orbit,keys,progress,landmarks,renderer,reset,interact,T,scene,height,blocked,weather=()=>"clear"}){
 const $=id=>document.getElementById(id);
 let storage;try{storage=window.localStorage}catch(_){}
 mountAccessibility(document,window,storage,window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 const center=p=>{const a=p.length>3&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1]?p.slice(0,-1):p;return [a.reduce((s,q)=>s+q[0],0)/a.length,a.reduce((s,q)=>s+q[1],0)/a.length]};
 const D={r:world.roads.map(r=>({p:r.points,t:r.tags?.highway,tu:r.tags?.tunnel==='yes'})),b:world.buildings.filter(b=>b.points.length>=3).map(b=>({p:b.points,c:center(b.points),n:b.landmark?.name||b.tags?.name||b.tags?.['name:en']||'',d:b.tags?.ref||'',fl:b.tags?.['building:levels']})),a:(world.areas||[]).map(a=>({t:a.tags?.leisure||a.tags?.landuse||a.tags?.natural,p:a.points})),poi:landmarks.map(l=>({n:l.name,c:[l.x,l.z]}))};
 const w={D,avatar:player,progress,uiPaused:false,view:{get dist(){return orbit.distance},set dist(v){orbit.distance=v}},multiplayer:null};
 // Preserve the existing quest interface and stable discovery names, including mapped research notes.
 const targets=landmarks.slice();
 Object.assign(window.UWRPG,{keys,getActiveDispatch:()=>progress.job,buildingName:b=>b.n,getVisited:()=>new Set(progress.state.visited),questProgress:v=>targets.map(p=>({name:'Discover '+p.name,story:p.observation&&p.story?'Fictional research exercise. '+p.story+' Discovery uses the existing 24 m game radius, not a validated walking route. Source: '+p.source+' · '+p.mapEvidence.url:'Explore the campus landmark',count:v.has(p.name)?1:0,places:[p.name],reward:100,complete:v.has(p.name)}))});
 w.showFieldwork=body=>renderFieldwork(body,progress,landmarks,weather);
 if(new URLSearchParams(location.search).get('review')!=='1')mountQuadSign({T,scene,height,blocked,landmarks});
 const show=id=>$(id).showModal();
 const codex=mountCodex({progress,landmarks}); const codexButton=document.createElement('button');codexButton.id='codex-open';codexButton.type='button';codexButton.textContent='Husky History Codex';codexButton.onclick=()=>codex.open();$('side').querySelector('section').append(codexButton);
 $('settings-open').onclick=()=>{$('camera-distance').value=orbit.distance;show('game-options')};
 $('b-multi').onclick=()=>show('multiplayer');
 $('view-mode').onclick=()=>{orbit.distance=orbit.distance>8?5:14};
 $('quest-open').onclick=()=>window.GameMenu.open('quests');
 $('research-open').onclick=()=>{
  const dialog=$('research-dialog');
  const make=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
  const button=(text,action)=>{const e=make('button',text);e.type='button';e.onclick=action;return e};
  dialog.replaceChildren(make('h2','Campus dispatch'),make('p','Fictional exterior deliveries and checkpoint challenges. The clock starts at pickup and pauses in menus. Improve your best time to earn Bronze, Silver or Gold district reputation.'));
  const active=progress.job;
  if(active)dialog.append(make('p',active.title+' | Next: '+active.next),button('Cancel job',()=>{progress.cancelJob();dialog.close()}));
  for(const job of DISTRICT_JOBS){
   const row=make('section','');row.className='gm-sec';
   const best=progress.state.dispatch[job.id],ready=progress.available(job),medal=dispatchMedal(job,best);
   row.append(make('h3',job.title),make('p',job.district+' | Reputation '+districtReputation(progress.state.dispatch,job.district)+' | '+job.banter),make('p',job.stops.join(' > ')),make('p',job.seconds+'s | First reward: '+job.xp+' XP / '+job.cash+' virtual dollars'+(medal?' | Best '+best.toFixed(1)+'s | '+medal:'')));
   const a=make('a','Real campus location information');a.href=job.source;a.target='_blank';a.rel='noopener noreferrer';row.append(a);
   const start=button(ready?(medal?'Replay challenge':'Accept job'):'Mapped stops unavailable',()=>{if(progress.startJob(job.id))dialog.close()});start.disabled=!!active||!ready;row.append(start);dialog.append(row);
  }
  dialog.append(button('Close',()=>dialog.close()));show('research-dialog');
 };
 $('research-open').textContent='Campus dispatch';
 $('letter-open').onclick=()=>show('letter-dialog');
 $('action').onclick=interact;
 $('graphics-quality').onchange=e=>{const v=e.target.value;renderer.setPixelRatio(v==='low'?1:v==='high'?Math.min(2,devicePixelRatio):Math.min(1.5,devicePixelRatio));renderer.setSize(innerWidth,innerHeight)};
 $('ui-layout-edit').onclick=()=>{$('game-options').close();window.Panels?.edit(true)};
 $('ui-layout-reset').onclick=()=>window.Panels?.resetAll();
 $('ui-return').onclick=()=>{$('game-options').close();reset()};
 $('mp-chat-form').onsubmit=e=>{e.preventDefault()};
 // Release stale keyboard movement when a chat/editor takes focus, even before the next frame.
 document.addEventListener('focusin',e=>{if(campusEditor(e.target)||campusInputPaused(w,document))keys.clear()},true);
 addEventListener('keydown',e=>{if(ignoreCampusShortcut(e,w,document))return;if(e.code==='KeyO')window.__ui.openSettings();if(e.code==='KeyV')$('view-mode').click()});
 // SNU audio port from #55, reconciled on current main. Review mode remains silent.
 if(new URLSearchParams(location.search).get("review")!=="1"){
   const named=D.b.filter(b=>b.n);
   window.UWRPG.audioState=()=>{
     const match=/^(\d{2}):(\d{2})$/.exec($("clock")?.textContent||"");
     const minutes=match&&Number(match[1])<24&&Number(match[2])<60?Number(match[1])*60+Number(match[2]):720;
     const pos=progress.position||player.position;
     return {P:{x:pos.x,z:pos.z,riding:!player.visible},t:minutes,NAMED:named,camDist:orbit.distance,paused:campusInputPaused(w,document)};
   };
   import("./gwanak-audio.js").then(()=>mountAudioSettings($("game-options"))).catch(error=>console.warn("Optional campus audio unavailable",error?.name));
 }
 const menu=window.UWRPG.initGwanakUI(w);
 const hud=window.UWRPG.initGwanakPolish(w);
 w.phoneChat=mountPhoneChat({keys});
 window.UIOpt=mountOptions({orbit,dialog:$('game-options'),distance:$('camera-distance'),panel:()=>window.Panels?.get('mini'),storage});
 mountPathHighlight(w,scene,storage);
 const cue=document.createElement('span');cue.className='mtag';cue.hidden=true;
 const square=D.poi.find(p=>p.n==='Red Square');
 const tag=document.querySelector('#pn-mini .mtag');tag?.after(cue);
 function updateCue(){
   const pos=progress.position||player.position;
   const next=square&&Math.hypot(pos.x-square.c[0],pos.z-square.c[1])<=18?'Red Square':facingBuilding(D.b,pos,orbit.yaw);
   if(cue.textContent!==next)cue.textContent=next;
   cue.hidden=!next;if(tag)tag.hidden=!!next;
 }
 let currentState=progress.state;
 const notified=new Set(currentState.visited);
 function notifyDiscoveries(){
   if(progress.state!==currentState){
     currentState=progress.state;notified.clear();
     for(const name of currentState.visited)notified.add(name);
     return;
   }
   for(const name of currentState.visited){
     if(notified.has(name))continue;
     notified.add(name);
     window.Notify?.push({type:'reward',title:'Discovered '+name,text:'+100 XP · +$25',priority:1,action:'quests',key:'discover:'+name});
   }
 }
 const mini=$('mini'),c=mini.getContext('2d');
 // Static OSM geometry: cache extents once rather than scanning every vertex per HUD refresh.
 const miniRoads=D.r.map(r=>[r,mapBounds(r.p)]),miniBuildings=D.b.map(b=>{b.bounds=mapBounds(b.p);return [b,b.bounds]});
 let last=-Infinity;const R=150;
 function drawMini(){
  const pos=progress.position||player.position,x=pos.x,z=pos.z,S=mini.width/(2*R),X=a=>(a-x)*S+mini.width/2,Z=b=>(b-z)*S+mini.height/2;
  c.fillStyle='#304537';c.fillRect(0,0,mini.width,mini.height);
  function path(p){c.beginPath();p.forEach((q,i)=>i?c.lineTo(X(q[0]),Z(q[1])):c.moveTo(X(q[0]),Z(q[1])))}
  const halfZ=mini.height/(2*S),padding=4/S; // include stroke width at the canvas edge
  for(const [r,bounds] of miniRoads){if(r.tu||!intersectsMap(bounds,x,z,R+padding,halfZ+padding))continue;path(r.p);const walking=/foot|path|steps|pedestrian/.test(r.t);c.strokeStyle=walking?(w.highlightPaths?'#ffcf40':'#acae91'):'#dfd8b9';c.lineWidth=walking?(w.highlightPaths?3.5:1.1):2.5;c.stroke()}
  for(const [b,bounds] of miniBuildings){if(!intersectsMap(bounds,x,z,R+padding,halfZ+padding))continue;path(b.p);c.closePath();c.fillStyle='#c1b59b';c.fill()}
  // Only the active, unvisited mapped rally stop is marked; clamp to the edge
  // when off-screen without claiming a walkable route or distance.
  const target=progress.jobTarget||codex.nextTarget;
  if(target){const mx=Math.max(9,Math.min(mini.width-9,X(target.x))),mz=Math.max(9,Math.min(mini.height-9,Z(target.z)));c.beginPath();c.moveTo(mx,mz-7);c.lineTo(mx+7,mz);c.lineTo(mx,mz+7);c.lineTo(mx-7,mz);c.closePath();c.fillStyle=progress.jobTarget?'#ffd46b':'#bfa1ff';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();}
  c.fillStyle='#ffcd58';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(mini.width/2,mini.height/2,5,0,Math.PI*2);c.fill();c.stroke();
 }
 return {get paused(){return campusInputPaused(w,document)},update(t){
   menu(t);hud(t);if(t-last<350)return;last=t;notifyDiscoveries();updateCue();
   $('ui-level').textContent='Lv '+progress.rank;$('ui-cash').textContent=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(progress.state.cash);$('ui-visited').textContent=progress.state.visited.length;$('xp-fill').style.width=(progress.state.xp%200)/2+'%';$('ui-xp').textContent=progress.state.xp+' XP';drawMini();
 }};
}

/* SNU ui.js sound settings section: retain the slider and output pattern and controls.
   Recorded tracks are not present in UW, so the recorded selector is deliberately omitted. */
function mountAudioSettings(dialog){
 const A=window.__audio;if(!A||!dialog||dialog.querySelector("#uw-audio-settings"))return;
 const section=document.createElement("section");section.id="uw-audio-settings";
 const sl=(k,l)=>`<label class="ui-sl"><span>${l}</span><input type="range" min="0" max="100" step="1" data-k="${k}" value="${Math.round(A.S[k]*100)}"><output>${Math.round(A.S[k]*100)}</output></label>`;
 section.innerHTML=`<h3>Sound</h3>${sl("master","Master")}${sl("music","Music")}${sl("sfx","Effects")}${sl("amb","Ambience")}
 <div class="ui-row"><span>Now playing</span><b id="ui-musNow">—</b><span style="flex:1"></span><button type="button" id="ui-musNext" disabled>Next song</button></div>
 <label class="ui-chk"><input type="checkbox" id="ui-college"> Location-based music</label>
 <div class="btns"><button type="button" id="ui-muteAll"></button><button type="button" id="ui-test">Test sound</button></div>
 <p class="note">Music is composed and synthesized locally in your browser. Sound changes with campus location and the displayed game clock.</p>`;
 dialog.insertBefore(section,dialog.querySelector("form"));
 section.querySelectorAll("input[type=range]").forEach(inp=>{inp.addEventListener("input",()=>{inp.nextElementSibling.textContent=inp.value;A.unlock();A.set(inp.dataset.k,inp.value/100);});inp.addEventListener("keydown",e=>e.stopPropagation());});
 const mb=section.querySelector("#ui-muteAll"),sync=()=>{mb.textContent=A.S.mute?"Unmute":"Mute all";mb.setAttribute("aria-pressed",String(A.S.mute));};sync();
 mb.onclick=()=>{A.unlock();A.set("mute",!A.S.mute);sync();};
 section.querySelector("#ui-test").onclick=()=>{A.unlock();setTimeout(()=>A.play("badge"),60);};
 const cg=section.querySelector("#ui-college");cg.checked=A.S.college!==false;cg.onchange=()=>{A.unlock();A.set("college",cg.checked);};
}
