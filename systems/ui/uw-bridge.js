// UW engine bridge for the directly imported Gwanak/POSTECH UI shells.
export function mountCampusUI({world,player,orbit,keys,progress,landmarks,renderer,reset,interact}){
 const $=id=>document.getElementById(id);
 const center=p=>{const a=p.length>3&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1]?p.slice(0,-1):p;return [a.reduce((s,q)=>s+q[0],0)/a.length,a.reduce((s,q)=>s+q[1],0)/a.length]};
 const D={r:world.roads.map(r=>({p:r.points,t:r.tags?.highway,tu:r.tags?.tunnel==='yes'})),b:world.buildings.filter(b=>b.points.length>=3).map(b=>({p:b.points,c:center(b.points),n:b.landmark?.name||b.tags?.name||b.tags?.['name:en']||'',d:b.tags?.ref||'',fl:b.tags?.['building:levels']})),a:(world.areas||[]).map(a=>({t:a.tags?.leisure||a.tags?.landuse||a.tags?.natural,p:a.points})),poi:landmarks.map(l=>({n:l.name,c:[l.x,l.z]}))};
 const w={D,avatar:player,uiPaused:false,view:{get dist(){return orbit.distance},set dist(v){orbit.distance=v}},multiplayer:null};
 const targetNames=landmarks.map(l=>l.name);
 Object.assign(window.UWRPG,{keys,buildingName:b=>b.n,getVisited:()=>new Set(progress.state.visited),questProgress:v=>targetNames.map(name=>({name:'Discover '+name,story:'Explore the campus landmark',count:v.has(name)?1:0,places:[name],reward:100,complete:v.has(name)}))});
 const show=id=>$(id).showModal();
 $('settings-open').onclick=()=>show('game-options');
 $('b-multi').onclick=()=>show('multiplayer');
 $('view-mode').onclick=()=>{orbit.distance=orbit.distance>8?5:14};
 $('quest-open').onclick=()=>window.GameMenu.open('quests');
 $('research-open').onclick=()=>show('research-dialog');
 $('letter-open').onclick=()=>show('letter-dialog');
 $('action').onclick=interact;
 $('camera-distance').oninput=e=>orbit.distance=Number(e.target.value);
 $('graphics-quality').onchange=e=>{const v=e.target.value;renderer.setPixelRatio(v==='low'?1:v==='high'?Math.min(2,devicePixelRatio):Math.min(1.5,devicePixelRatio));renderer.setSize(innerWidth,innerHeight)};
 $('ui-layout-edit').onclick=()=>{$('game-options').close();window.Panels?.edit(true)};
 $('ui-layout-reset').onclick=()=>window.Panels?.resetAll();
 $('ui-return').onclick=()=>{$('game-options').close();reset()};
 $('mp-chat-form').onsubmit=e=>{e.preventDefault()};
 addEventListener('keydown',e=>{if(e.repeat||e.target.matches?.('input,textarea,select,[contenteditable=true]')||document.querySelector('dialog[open]'))return;if(e.code==='KeyO')window.__ui.openSettings();if(e.code==='KeyV')$('view-mode').click()});
 // SNU audio port: the optional import must not prevent campus boot or review screenshots.
 let audioVisits=progress.state.visited.length;
 if(new URLSearchParams(location.search).get("review")!=="1"){
   const named=D.b.filter(b=>b.n);
   const pacific=new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
   let clockAt=-Infinity,minutes=0;
   window.UWRPG.audioState=()=>{
     const now=performance.now();
     if(now-clockAt>1000){const parts=pacific.formatToParts(new Date());minutes=Number(parts.find(p=>p.type==="hour").value)*60+Number(parts.find(p=>p.type==="minute").value);clockAt=now;}
     return {P:{x:player.position.x,z:player.position.z,riding:!player.visible},t:minutes,NAMED:named,camDist:orbit.distance,paused:w.uiPaused||!!document.querySelector("dialog[open]")||document.body.classList.contains("pn-edit")};
   };
   import("./gwanak-audio.js").then(()=>mountAudioSettings($("game-options"))).catch(error=>console.warn("Optional campus audio unavailable",error?.name));
 }
 const menu=window.UWRPG.initGwanakUI(w);
 const hud=window.UWRPG.initGwanakPolish(w);
 const mini=$('mini'),c=mini.getContext('2d');
 let last=-Infinity;const R=150;
 function drawMini(){
  const x=player.position.x,z=player.position.z,S=mini.width/(2*R),X=a=>(a-x)*S+mini.width/2,Z=b=>(b-z)*S+mini.height/2;
  c.fillStyle='#304537';c.fillRect(0,0,mini.width,mini.height);
  function path(p){c.beginPath();p.forEach((q,i)=>i?c.lineTo(X(q[0]),Z(q[1])):c.moveTo(X(q[0]),Z(q[1])))}
  for(const r of D.r){if(r.tu||!r.p.length||!r.p.some(p=>Math.abs(p[0]-x)<R+80&&Math.abs(p[1]-z)<R+80))continue;path(r.p);c.strokeStyle=/foot|path|steps/.test(r.t)?'#acae91':'#dfd8b9';c.lineWidth=/foot|path|steps/.test(r.t)?1.1:2.5;c.stroke()}
  for(const b of D.b){if(Math.abs(b.c[0]-x)>R+60||Math.abs(b.c[1]-z)>R+60)continue;path(b.p);c.closePath();c.fillStyle='#c1b59b';c.fill()}
  c.fillStyle='#ffcd58';c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(mini.width/2,mini.height/2,5,0,Math.PI*2);c.fill();c.stroke();
 }
 return {get paused(){return w.uiPaused||!!document.querySelector('dialog[open]')||document.body.classList.contains('pn-edit')},update(t){
   menu(t);hud(t);if(t-last<350)return;last=t;
   if(progress.state.visited.length>audioVisits)window.__audio?.play("good");audioVisits=progress.state.visited.length;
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
 <p class="note">Music is composed and synthesized locally in your browser. Sound changes with campus location and Seattle time.</p>`;
 dialog.insertBefore(section,dialog.querySelector("form"));
 section.querySelectorAll("input[type=range]").forEach(inp=>{inp.addEventListener("input",()=>{inp.nextElementSibling.textContent=inp.value;A.unlock();A.set(inp.dataset.k,inp.value/100);});inp.addEventListener("keydown",e=>e.stopPropagation());});
 const mb=section.querySelector("#ui-muteAll"),sync=()=>{mb.textContent=A.S.mute?"Unmute":"Mute all";mb.setAttribute("aria-pressed",String(A.S.mute));};sync();
 mb.onclick=()=>{A.unlock();A.set("mute",!A.S.mute);sync();};
 section.querySelector("#ui-test").onclick=()=>{A.unlock();setTimeout(()=>A.play("badge"),60);};
 const cg=section.querySelector("#ui-college");cg.checked=A.S.college!==false;cg.onchange=()=>{A.unlock();A.set("college",cg.checked);};
}
