/* Direct Gwanak menu shell (menus.js @ a58d442588db098b307e39819497ffcd7a21982c); local data bindings only. */
UWRPG.initGwanakUI=function(w){
 const $=id=>document.getElementById(id),E=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),snd=()=>{};
 const G={get speed(){return w.uiPaused?0:1},setSpeed(v){w.uiPaused=!v;UWRPG.keys.clear()}};
 const TABS=[{id:"char",n:"Character",k:"C",c:"#f0b33a"},{id:"quests",n:"Quests",k:"Q",c:"#7f9cff"},{id:"campus",n:"Campus life",k:"",c:"#5ec2b0"},{id:"lobby",n:"Multiplayer",k:"",c:"#6fd69a"},{id:"settings",n:"Settings",k:"O",c:"#a7b3bd"}];
 let titleEl=null,pauseEl=null,menuEl=null,cur="char",menuSpeed=null;
 function hideTitle(){if(titleEl){titleEl.remove();titleEl=null;G.setSpeed(1)}}
 function resume(){if(pauseEl){pauseEl.remove();pauseEl=null;G.setSpeed(1)}}
 function go(id){close();hideTitle();$(id).click()}
function open(tab){if(titleEl)hideTitle();if(pauseEl)resume(true);tab=TABS.some(t=>t.id===tab)?tab:"char";
  if(!menuEl){menuEl=document.createElement("div");menuEl.id="gm-menu";menuEl.className="gm-ov";menuEl.setAttribute("role","dialog");menuEl.setAttribute("aria-label","Game menu");
    menuEl.innerHTML=`<div class="book"><div class="gm-tabs" role="tablist" aria-label="Menu">${TABS.map(t=>`<button type="button" role="tab" id="gmt-${t.id}" data-t="${t.id}" style="--tc:${t.c}">${E(t.n)}${t.k?`<kbd>${t.k}</kbd>`:""}</button>`).join("")}</div>
      <section class="gm-page" role="tabpanel"><div class="gm-head"><h2 id="gm-h"></h2><span class="sub" id="gm-sub"></span><span class="sp"></span><button type="button" class="gm-x" id="gm-x" aria-label="Close menu">✕</button></div><div class="gm-body" id="gm-body"></div></section></div>`;
    document.body.appendChild(menuEl);
    menuEl.addEventListener("click",e=>{if(e.target===menuEl)close();});$("gm-x").onclick=close;
    menuEl.querySelectorAll(".gm-tabs button").forEach(b=>b.onclick=()=>{snd("click");show(b.dataset.t);});
    menuEl.querySelector(".gm-tabs").addEventListener("keydown",e=>{if(e.key!=="ArrowDown"&&e.key!=="ArrowUp"&&e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();e.stopPropagation();
      const i=TABS.findIndex(t=>t.id===cur),d=(e.key==="ArrowDown"||e.key==="ArrowRight")?1:-1;const n=TABS[(i+d+TABS.length)%TABS.length].id;show(n);$("gmt-"+n).focus();});
    if(menuSpeed==null){menuSpeed=G.speed||1;}try{G.setSpeed(0);}catch(_){}snd("open");}
  else menuEl.hidden=false;
  show(tab);setTimeout(()=>{const b=$("gmt-"+tab);b&&b.focus();},30);}
function close(){if(!menuEl)return;menuEl.remove();menuEl=null;snd("close");try{G.setSpeed(menuSpeed||1);}catch(_){}menuSpeed=null;}
function show(tab){cur=tab;const T=TABS.find(t=>t.id===tab);menuEl.querySelectorAll(".gm-tabs button").forEach(b=>b.setAttribute("aria-selected",b.dataset.t===tab?"true":"false"));
  menuEl.querySelector(".gm-page").style.setProperty("--tc",T.c);$("gm-h").textContent=T.n;$("gm-sub").textContent="";
  const body=$("gm-body");try{body.innerHTML="";R[tab](body);if(tab==="char")renderCampusRoles(body);}catch(e){console.warn("menu",tab,e);body.innerHTML=`<p class="gm-empty">This screen could not be loaded. Try reopening it.</p>`;}}
const rerender=()=>{if(menuEl)show(cur);};
const sub=t=>{const s=$("gm-sub");if(s)s.textContent=t;};
const btn=(label,fn,pri)=>{const b=document.createElement("button");b.type="button";b.textContent=label;if(pri)b.className="pri";b.onclick=e=>{e.stopPropagation();fn();};return b;};


 /* Role model adapted from SNU rpg.js rolePicker(), pinned d4ede5159c1ae6197e5128a2640ba63ccff93cef. */
 function createCampusRoles(storage,poi){
 const KEY="uw.role.v1";
 const ROLES={
  student:{icon:"🎓",name:"Undergraduate",pitch:"Find study spaces and campus gathering places.",match:/library|quad|red square|hall|hub/i,goal:3},
  postdoc:{icon:"🔬",name:"Postdoctoral researcher",pitch:"Explore Seattle research buildings and laboratories.",match:/research|ai2|allen|gates|lab|science|engineering|northlake/i,goal:3},
  staff:{icon:"🪪",name:"University staff",pitch:"Get familiar with campus services and shared spaces.",match:/hub|hall|union|village|red square|fountain/i,goal:3},
  visitor:{icon:"🧭",name:"Visitor",pitch:"Discover the campus landmarks at your own pace.",match:/./,goal:2}
 };
 const valid=k=>typeof k==="string"&&Object.prototype.hasOwnProperty.call(ROLES,k);
 let role=null;
 try{const saved=JSON.parse(storage().getItem(KEY)||"null");if(valid(saved))role=saved;}catch(_){}
 const names=[...new Set((poi||[]).map(p=>p.n).filter(n=>typeof n==="string"&&n.trim()))];
 function choose(k){if(!valid(k))return false;role=k;try{storage().setItem(KEY,JSON.stringify(k));}catch(_){}return true;}
 function objective(k,visited){
  if(!valid(k))return null;
  const r=ROLES[k],matches=names.filter(n=>r.match.test(n)),fallback=matches.length===0;
  const targets=fallback?names:matches,goal=Math.min(r.goal,targets.length);
  const count=Math.min(goal,targets.filter(n=>visited.has(n)).length);
  return {targets,goal,count,complete:goal>0&&count===goal,fallback};
 }
 return {ROLES,choose,objective,get role(){return role}};
}

 // SNU rpg.js rolePicker() grid loop, adapted to the existing SNU menu CSS.
 // No SNU student records, schedules, perks, or gameplay saves are imported.
 const campusRoles=createCampusRoles(()=>localStorage,w.D.poi);
 function renderCampusRoles(body){
   const roles=campusRoles,ROLES=roles.ROLES,visited=UWRPG.getVisited();
   const section=document.createElement("div");section.className="gm-sec";
   const heading=document.createElement("h3");heading.textContent="Campus role";section.appendChild(heading);
   const grid=document.createElement("div");grid.className="gm-bag";grid.setAttribute("aria-label","Choose a campus role");
   // Directly adapted from upstream rolePicker: iterate roles, render icon/name/pitch, choose on click.
   for(const k in ROLES){const ro=ROLES[k];const b=document.createElement("button");b.type="button";b.dataset.role=k;b.className="gm-item";
     b.setAttribute("aria-pressed",String(roles.role===k));b.innerHTML=`<span class="n">${ro.icon} ${E(ro.name)}</span><span class="d">${E(ro.pitch)}</span><span class="a">${roles.role===k?"Selected":"Choose role"}</span>`;
     b.onclick=()=>{roles.choose(k);rerender();const selected=body.querySelector('[data-role="'+k+'"]');selected?.focus();};grid.appendChild(b);}
   section.appendChild(grid);
   const note=document.createElement("p");note.className="note";note.textContent="Roles set personal exploration goals. Switching roles keeps your existing XP, cash and discoveries.";section.appendChild(note);
   if(roles.role){const ro=ROLES[roles.role],o=roles.objective(roles.role,visited);sub(ro.icon+" "+ro.name);
     const avatar=body.querySelector(".gm-id .gm-avatar"),name=body.querySelector(".gm-id .nm");
     if(avatar)avatar.textContent=ro.icon;if(name&&!w.multiplayer?.you?.name)name.textContent=ro.name;
     const row=document.createElement("div");row.className="gm-q"+(o.complete?" done":"");
     row.innerHTML=`<span class="ck">${o.complete?"✓":""}</span><div><div class="t">${o.fallback?"Discover available campus landmarks":"Explore role-related campus landmarks"}</div><div class="src">${o.goal?o.count+"/"+o.goal:"No mapped discovery targets yet"}</div><div class="pg"><i style="width:${o.goal?100*o.count/o.goal:0}%"></i></div></div>`;
     section.appendChild(row);
     if(o.targets.length){const list=document.createElement("ul");list.className="note";for(const name of o.targets){const item=document.createElement("li");item.textContent=(visited.has(name)?"✓ ":"")+name;list.appendChild(item)}section.appendChild(list);}
   }
   body.appendChild(section);
 }

 const R={
 char(body){const v=UWRPG.getVisited(),qs=UWRPG.questProgress(v),xp=v.size*10+qs.filter(q=>q.complete).reduce((s,q)=>s+q.reward,0),level=1+Math.floor(xp/100);body.innerHTML='<div class="gm-id"><div class="gm-avatar">🎓</div><div><div class="nm">'+E(w.multiplayer?.you?.name||"UW student")+'</div><div class="meta">Lv '+level+' · '+xp+' XP</div><div class="gm-xp"><i style="width:'+(xp%100)+'%"></i></div></div></div><div class="gm-sec"><h3>Campus exploration</h3><dl class="gm-kv"><dt>Visited places</dt><dd>'+v.size+'/'+w.D.poi.length+'</dd><dt>Completed quests</dt><dd>'+qs.filter(q=>q.complete).length+'/'+qs.length+'</dd></dl></div>';body.append(btn("Campus map",()=>{close();openMap()},true));},
 quests(body){for(const q of UWRPG.questProgress(UWRPG.getVisited())){const row=document.createElement("div");row.className="gm-q"+(q.complete?" done":"");row.innerHTML='<span class="ck">'+(q.complete?"✓":"")+'</span><div><div class="t">'+E(q.name)+'</div><div class="src">'+E(q.story)+' · '+q.count+'/'+q.places.length+'</div><div class="pg"><i style="width:'+(100*q.count/q.places.length)+'%"></i></div></div>';body.append(row)}body.append(btn("Journal",()=>go("quest-open"),true))},
 campus(body){body.append(btn("Campus life panel",()=>{close();$("side").hidden=false},true),btn("Husky History Codex",()=>go("codex-open")), btn("Research activities",()=>go("research-open")),btn("Letter to players",()=>go("letter-open")));const l=document.createElement("a");l.href="https://github.com/yj-yu/uw-rpg/issues/new";l.target="_blank";l.rel="noopener noreferrer";l.textContent="Suggestions";body.append(document.createElement("p"),l)},
 lobby(body){body.append(btn("Multiplayer lobby",()=>go("b-multi"),true));const p=document.createElement("p");p.className="note";p.textContent=w.multiplayer?.you?"Online":"A dedicated UW server is required to play together.";body.append(p)},
 settings(body){body.append(btn("Display and camera",()=>go("settings-open"),true))}
 };
 // Campus map: Gwanak map structure and colour/road palette, actual UW footprints.
 let mapEl=null,mc=null,view=null,selection=null;
 const D=w.D,named=(D.b||[]).filter(b=>UWRPG.buildingName(b)&&b.p?.length).map(b=>({b,c:b.c||b.p[0],n:UWRPG.buildingName(b)}));for(const p of D.poi||[])if(p.c)named.push({b:null,c:p.c,n:p.n});
 function closeMap(){if(mapEl){mapEl.hidden=true;G.setSpeed(1)}}
 function openMap(){hideTitle();close();if(!mapEl)buildMap();mapEl.hidden=false;G.setSpeed(0);view={cx:w.avatar.position.x,cz:w.avatar.position.z,s:innerWidth<760?.55:.8};selection=null;$("ui-search").value="";$("ui-results").hidden=true;$("ui-pick").hidden=true;draw()}
 function buildMap(){mapEl=document.createElement("div");mapEl.id="ui-map";mapEl.className="ui-ov";mapEl.hidden=true;mapEl.setAttribute("role","dialog");mapEl.setAttribute("aria-label","Campus map");mapEl.innerHTML='<div class="ui-sheet"><div class="ui-head"><h2>Campus map</h2><input id="ui-search" type="search" placeholder="Building name" autocomplete="off" aria-label="Find a building"><span class="sp"></span><button type="button" class="ui-x" id="ui-mapX">✕</button></div><div class="ui-mapwrap"><canvas id="ui-mapc"></canvas><div id="ui-results" hidden></div><div class="ui-zoom"><button id="ui-zi">＋</button><button id="ui-zo">－</button><button id="ui-me">Me</button></div><div class="ui-legend">■ Buildings　━ Roads　● You</div><div id="ui-pick" hidden></div></div></div>';document.body.append(mapEl);mc=$("ui-mapc");$("ui-mapX").onclick=closeMap;mapEl.onclick=e=>{if(e.target===mapEl)closeMap()};$("ui-zi").onclick=()=>zoom(1.4);$("ui-zo").onclick=()=>zoom(1/1.4);$("ui-me").onclick=()=>{view.cx=w.avatar.position.x;view.cz=w.avatar.position.z;draw()};$("ui-search").oninput=()=>{const q=$("ui-search").value.trim().toLowerCase(),r=$("ui-results");r.replaceChildren();if(q)for(const b of named.filter(b=>b.n.toLowerCase().includes(q)||String(b.b?.d||"").toLowerCase().includes(q)).slice(0,20)){r.append(btn(b.n,()=>select(b,true)))}r.hidden=!r.children.length};
 const pts=new Map();let moved=0;mc.addEventListener("pointerdown",e=>{pts.set(e.pointerId,[e.clientX,e.clientY]);mc.setPointerCapture(e.pointerId);moved=0});mc.addEventListener("pointermove",e=>{const p=pts.get(e.pointerId);if(!p)return;const old=[...pts.values()];const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.hypot(dx,dy);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){const a=[...pts.values()],d0=Math.hypot(old[0][0]-old[1][0],old[0][1]-old[1][1]),d1=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);if(d0>1)zoom(d1/d0);return}view.cx-=dx/view.s;view.cz-=dy/view.s;draw()});mc.addEventListener("pointerup",e=>{pts.delete(e.pointerId);if(moved>5)return;const r=mc.getBoundingClientRect(),x=view.cx+(e.clientX-r.left-r.width/2)/view.s,z=view.cz+(e.clientY-r.top-r.height/2)/view.s;const b=named.map(b=>({b,d:Math.hypot(x-b.c[0],z-b.c[1])})).sort((a,b)=>a.d-b.d)[0];if(b&&b.d<45/view.s)select(b.b,false)});for(const ev of ["pointercancel","lostpointercapture"])mc.addEventListener(ev,e=>pts.delete(e.pointerId));mc.addEventListener("wheel",e=>{e.preventDefault();zoom(e.deltaY>0?.85:1.18)},{passive:false});}
 function zoom(f){view.s=Math.max(.08,Math.min(4,view.s*f));draw()}
 function select(b,center){selection=b;if(center){view.cx=b.c[0];view.cz=b.c[1]}$("ui-results").hidden=true;const pick=$("ui-pick");pick.hidden=false;pick.replaceChildren();const title=document.createElement("h3");title.textContent=b.n;pick.append(title);if(b.b){const p=document.createElement("p");p.textContent=[b.b.d,b.b.fl?b.b.fl+" floors":""].filter(Boolean).join(" · ");pick.append(p)}draw()}
 function draw(){if(!mapEl||mapEl.hidden)return;const r=mc.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),W=Math.round(r.width*dpr),H=Math.round(r.height*dpr);if(!W||!H)return;mc.width=W;mc.height=H;const c=mc.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);const s=view.s,X=x=>(x-view.cx)*s+r.width/2,Z=z=>(z-view.cz)*s+r.height/2;
 c.fillStyle="#e3e7da";c.fillRect(0,0,r.width,r.height);const path=pts=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(X(p[0]),Z(p[1])):c.moveTo(X(p[0]),Z(p[1])))};
 const AC={wood:"#bccca6",forest:"#bccca6",scrub:"#c6d3ad",park:"#c9dbb0",grass:"#cfe0b6",garden:"#cfe0b6",pitch:"#b6d29f",water:"#a9cde0",pond:"#a9cde0",parking:"#d6d3cc",stadium:"#d8ccb0"};
 for(const a of D.a||[]){if(!AC[a.t]||!a.p?.length)continue;c.fillStyle=AC[a.t];path(a.p);c.closePath();c.fill()}
 const RW={trunk:12,primary:11,secondary:10,tertiary:9,residential:7,service:5,pedestrian:5,footway:2.6,path:2.2,steps:3,unclassified:6,living_street:6,track:3};
 for(const pass of [0,1])for(const rd of D.r||[]){if(rd.tu||rd.t==="waterway"||!rd.p?.length)continue;const wd=(RW[rd.t]||3)*s;c.strokeStyle=pass?(/foot|path|steps|track/.test(rd.t)?"#f6f3ea":"#ffffff"):"#c9c3b5";c.lineWidth=Math.max(pass?.8:1.6,wd+(pass?0:2));c.lineCap="round";c.lineJoin="round";path(rd.p);c.stroke()}
 for(const b of D.b||[]){if(!b.p?.length)continue;c.fillStyle="#c9bfae";path(b.p);c.closePath();c.fill();c.strokeStyle=b===selection?.b?"#f0b33a":"#8f8676";c.lineWidth=b===selection?.b?3:.8;c.stroke()}
 c.font="11px system-ui";c.textAlign="center";for(const b of named){if(s<.45&&b!==selection)continue;const x=X(b.c[0]),z=Z(b.c[1]);if(x<0||z<0||x>r.width||z>r.height)continue;c.fillStyle=b===selection?"#96344d":"#273746";c.fillText(b.n,x,z)}
 c.fillStyle="#e9776b";c.strokeStyle="#fff";c.lineWidth=2;c.beginPath();c.arc(X(w.avatar.position.x),Z(w.avatar.position.z),6,0,Math.PI*2);c.fill();c.stroke();
 }
 function title(){if(titleEl)return;G.setSpeed(0);titleEl=document.createElement("div");titleEl.id="gm-title";titleEl.setAttribute("role","dialog");titleEl.innerHTML='<h1 class="brand">UW<span class="sub">Online</span></h1><div class="stripe" aria-hidden="true"></div><p class="tag">Live your own day on the real Seattle campus.</p><nav><button class="gm-big" data-a="play">Start game <small>Campus exploration</small></button><button class="gm-big" data-a="lobby">Multiplayer <small>Explore with friends</small></button><button class="gm-big" data-a="settings">Settings</button></nav><p class="foot">Map © OpenStreetMap contributors · Unofficial fan project</p>';document.body.append(titleEl);for(const b of titleEl.querySelectorAll("[data-a]"))b.onclick=()=>{const a=b.dataset.a;hideTitle();if(a==="lobby")go("b-multi");if(a==="settings")go("settings-open")}}
 $("game-menu-open").onclick=()=>open("char");$("map-open").onclick=openMap;$("mini").onclick=openMap;$("mini").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openMap()}};$("sideToggle").onclick=()=>$("side").hidden=!$("side").hidden;
 addEventListener("keydown",e=>{if(e.repeat||e.target.matches?.("input,textarea,select,[contenteditable=true]")||document.querySelector("dialog[open]"))return;if(e.code==="Escape"){if(titleEl)hideTitle();else if(menuEl)close();else if(mapEl&&!mapEl.hidden)closeMap();else if(!$("card").hidden)return;else open("char")}else if(e.code==="Tab"){e.preventDefault();if(menuEl)close();else open("char")}else if(e.code==="KeyM"){if(mapEl&&!mapEl.hidden)closeMap();else openMap()}else if(e.code==="KeyQ")open("quests");else if(e.code==="KeyC")open("char")});
 if(new URLSearchParams(location.search).get("review")!=="1")title();window.GameMenu={open,close,title};window.__ui={openMap,closeMap,openSettings:()=>go("settings-open")};let last=-Infinity;return t=>{if(t-last<500)return;last=t;/* The Seattle sky game clock owns #clock/#day; the SNU minimap mirrors them. Do not overwrite with wall time, including during pause or review. */if(mapEl&&!mapEl.hidden)draw()};
};