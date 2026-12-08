import {mountCodex} from '../campus-codex.js';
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
 return !!(w.uiPaused||doc.querySelector('dialog[open],#hx-more-ov:not([hidden]),#hx-help-ov:not([hidden])')||doc.body.classList.contains('pn-edit'));
}
export function ignoreCampusShortcut(e,w,doc){
 return !!(e.defaultPrevented||e.repeat||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey||campusEditor(e.target)||campusInputPaused(w,doc));
}
// UW engine bridge for the directly imported Gwanak/POSTECH UI shells.
export function mountCampusUI({world,player,orbit,keys,progress,landmarks,renderer,reset,interact}){
 const $=id=>document.getElementById(id);
 const center=p=>{const a=p.length>3&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1]?p.slice(0,-1):p;return [a.reduce((s,q)=>s+q[0],0)/a.length,a.reduce((s,q)=>s+q[1],0)/a.length]};
 const D={r:world.roads.map(r=>({p:r.points,t:r.tags?.highway,tu:r.tags?.tunnel==='yes'})),b:world.buildings.filter(b=>b.points.length>=3).map(b=>({p:b.points,c:center(b.points),n:b.landmark?.name||b.tags?.name||b.tags?.['name:en']||'',d:b.tags?.ref||'',fl:b.tags?.['building:levels']})),a:(world.areas||[]).map(a=>({t:a.tags?.leisure||a.tags?.landuse||a.tags?.natural,p:a.points})),poi:landmarks.map(l=>({n:l.name,c:[l.x,l.z]}))};
 const w={D,avatar:player,uiPaused:false,view:{get dist(){return orbit.distance},set dist(v){orbit.distance=v}},multiplayer:null};
 // Preserve the existing quest interface and stable discovery names, including mapped research notes.
 const targets=landmarks.slice();
 Object.assign(window.UWRPG,{keys,buildingName:b=>b.n,getVisited:()=>new Set(progress.state.visited),questProgress:v=>targets.map(p=>({name:'Discover '+p.name,story:p.observation&&p.story?'Fictional research exercise. '+p.story+' Discovery uses the existing 24 m game radius, not a validated walking route. Source: '+p.source+' · '+p.mapEvidence.url:'Explore the campus landmark',count:v.has(p.name)?1:0,places:[p.name],reward:100,complete:v.has(p.name)}))});
 const show=id=>$(id).showModal();
 const codex=mountCodex({progress,landmarks}); const codexButton=document.createElement('button');codexButton.id='codex-open';codexButton.type='button';codexButton.textContent='Husky History Codex';codexButton.onclick=()=>codex.open();$('side').querySelector('section').append(codexButton);
 $('settings-open').onclick=()=>show('game-options');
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
 $('camera-distance').oninput=e=>orbit.distance=Number(e.target.value);
 $('graphics-quality').onchange=e=>{const v=e.target.value;renderer.setPixelRatio(v==='low'?1:v==='high'?Math.min(2,devicePixelRatio):Math.min(1.5,devicePixelRatio));renderer.setSize(innerWidth,innerHeight)};
 $('ui-layout-edit').onclick=()=>{$('game-options').close();window.Panels?.edit(true)};
 $('ui-layout-reset').onclick=()=>window.Panels?.resetAll();
 $('ui-return').onclick=()=>{$('game-options').close();reset()};
 $('mp-chat-form').onsubmit=e=>{e.preventDefault()};
 // Release stale keyboard movement when a chat/editor takes focus, even before the next frame.
 document.addEventListener('focusin',e=>{if(campusEditor(e.target)||campusInputPaused(w,document))keys.clear()},true);
 addEventListener('keydown',e=>{if(ignoreCampusShortcut(e,w,document))return;if(e.code==='KeyO')window.__ui.openSettings();if(e.code==='KeyV')$('view-mode').click()});
 const menu=window.UWRPG.initGwanakUI(w);
 const hud=window.UWRPG.initGwanakPolish(w);
 const mini=$('mini'),c=mini.getContext('2d');
 let last=-Infinity;const R=150;
 function drawMini(){
  const pos=progress.position||player.position,x=pos.x,z=pos.z,S=mini.width/(2*R),X=a=>(a-x)*S+mini.width/2,Z=b=>(b-z)*S+mini.height/2;
  c.fillStyle='#304537';c.fillRect(0,0,mini.width,mini.height);
  function path(p){c.beginPath();p.forEach((q,i)=>i?c.lineTo(X(q[0]),Z(q[1])):c.moveTo(X(q[0]),Z(q[1])))}
  for(const r of D.r){if(r.tu||!r.p.length||!r.p.some(p=>Math.abs(p[0]-x)<R+80&&Math.abs(p[1]-z)<R+80))continue;path(r.p);c.strokeStyle=/foot|path|steps/.test(r.t)?'#acae91':'#dfd8b9';c.lineWidth=/foot|path|steps/.test(r.t)?1.1:2.5;c.stroke()}
  for(const b of D.b){if(Math.abs(b.c[0]-x)>R+60||Math.abs(b.c[1]-z)>R+60)continue;path(b.p);c.closePath();c.fillStyle='#c1b59b';c.fill()}
  // Only the active, unvisited mapped rally stop is marked; clamp to the edge
  // when off-screen without claiming a walkable route or distance.
  const target=progress.jobTarget||codex.nextTarget;
  if(target){const mx=Math.max(9,Math.min(mini.width-9,X(target.x))),mz=Math.max(9,Math.min(mini.height-9,Z(target.z)));c.beginPath();c.moveTo(mx,mz-7);c.lineTo(mx+7,mz);c.lineTo(mx,mz+7);c.lineTo(mx-7,mz);c.closePath();c.fillStyle=progress.jobTarget?'#ffd46b':'#bfa1ff';c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();}
  c.fillStyle='#ffcd58';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(mini.width/2,mini.height/2,5,0,Math.PI*2);c.fill();c.stroke();
 }
 return {get paused(){return campusInputPaused(w,document)},update(t){
   menu(t);hud(t);if(t-last<350)return;last=t;
   $('ui-level').textContent='Lv '+progress.rank;$('ui-cash').textContent=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(progress.state.cash);$('ui-visited').textContent=progress.state.visited.length;$('xp-fill').style.width=(progress.state.xp%200)/2+'%';$('ui-xp').textContent=progress.state.xp+' XP';drawMini();
 }};
}
