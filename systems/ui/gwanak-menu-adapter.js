/* Direct Gwanak menu shell (menus.js @ a58d442588db098b307e39819497ffcd7a21982c); local data bindings only. */
UWRPG.initGwanakUI=function(w){
 const $=id=>document.getElementById(id),E=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),snd=()=>{};
 const G={get speed(){return w.uiPaused?0:1},setSpeed(v){w.uiPaused=!v;UWRPG.keys.clear()}};
 const TABS=[{id:"char",n:"Character",k:"C",c:"#f0b33a"},{id:"quests",n:"Quests",k:"Q",c:"#7f9cff"},{id:"campus",n:"Campus life",k:"",c:"#5ec2b0"},{id:"ach",n:"Achievements",k:"",c:"#f0b33a"},{id:"bag",n:"Bag, equipment",k:"I",c:"#e7ae73"},{id:"lobby",n:"Multiplayer",k:"",c:"#6fd69a"},{id:"save",n:"Exploration saves",k:"",c:"#c6a6e8"},{id:"settings",n:"Settings",k:"O",c:"#a7b3bd"}];
 let titleEl=null,pauseEl=null,menuEl=null,cur="char",menuSpeed=null,pauseSpeed=1,pauseFocus=null;
 function hideTitle(){if(titleEl){titleEl.remove();titleEl=null;G.setSpeed(1)}}

 /* Pause shell directly adapted from SNU menus.js blob 9a00e5c50ea8aba2c02463572f72eb2ef9a530a3. */
 function pause(){if(pauseEl||titleEl||menuEl||(mapEl&&!mapEl.hidden))return;pauseFocus=document.activeElement;pauseSpeed=G.speed||1;try{G.setSpeed(0);}catch(_){}
  pauseEl=document.createElement("div");pauseEl.id="gm-pause";pauseEl.className="gm-ov";pauseEl.setAttribute("role","dialog");pauseEl.setAttribute("aria-label","Paused");pauseEl.setAttribute("aria-modal","true");
  pauseEl.innerHTML=`<div class="box"><h2>Paused</h2><div class="when">${E($("day").textContent)} ${E($("clock").textContent)}</div><nav>
    <button type="button" class="gm-big" data-a="resume">Resume</button>
    <button type="button" class="gm-big" data-a="char">Game menu <small>Tab</small></button>
    <button type="button" class="gm-big" data-a="map">Campus map <small>M</small></button>
    <button type="button" class="gm-big" data-a="settings">Settings</button>
    <button type="button" class="gm-big" data-a="title">Return to title</button></nav></div>`;
  document.body.appendChild(pauseEl);snd("open");
  pauseEl.addEventListener("click",e=>{if(e.target===pauseEl)resume();});
  pauseEl.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{const a=b.dataset.a;
    if(a==="resume")resume();else if(a==="map"){resume();openMap();}else if(a==="settings"){resume();go("settings-open");}
    else if(a==="title"){resume();title();}else{resume(true);open(a);}});
  setTimeout(()=>pauseEl&&pauseEl.querySelector(".gm-big").focus(),30);}
function resume(keepPaused){if(!pauseEl)return;pauseEl.remove();pauseEl=null;snd("close");if(!keepPaused){try{G.setSpeed(pauseSpeed||1);}catch(_){}if(pauseFocus?.isConnected)pauseFocus.focus();}else menuSpeed=pauseSpeed;pauseFocus=null;}
 function go(id){close();hideTitle();if(pauseEl)resume();if(mapEl&&!mapEl.hidden)closeMap();$(id).click()}
// SNU menus.js (blob 4be7e06b5a5dc3f2bb846bb7adf2b824bd164164) and ui.js (blob 454c580d51516a60fe04de6281f43a90b00bae74): expose real overlay state.
function open(tab){if(titleEl)hideTitle();if(pauseEl)resume(true);if(mapEl&&!mapEl.hidden)closeMap();tab=TABS.some(t=>t.id===tab)?tab:"char";
  if(!menuEl){menuEl=document.createElement("div");menuEl.id="gm-menu";menuEl.className="gm-ov";menuEl.setAttribute("role","dialog");menuEl.setAttribute("aria-label","Game menu");
    menuEl.innerHTML=`<div class="book"><div class="gm-tabs" role="tablist" aria-label="Menu">${TABS.map(t=>`<button type="button" role="tab" id="gmt-${t.id}" data-t="${t.id}" aria-controls="gm-page" tabindex="-1" style="--tc:${t.c}">${E(t.n)}${t.k?`<kbd>${t.k}</kbd>`:""}</button>`).join("")}</div>
      <section id="gm-page" class="gm-page" role="tabpanel"><div class="gm-head"><h2 id="gm-h"></h2><span class="sub" id="gm-sub"></span><span class="sp"></span><button type="button" class="gm-x" id="gm-x" aria-label="Close menu">✕</button></div><div class="gm-body" id="gm-body"></div></section></div>`;
    document.body.appendChild(menuEl);
    menuEl.addEventListener("click",e=>{if(e.target===menuEl)close();});$("gm-x").onclick=close;
    menuEl.querySelectorAll(".gm-tabs button").forEach(b=>b.onclick=()=>{snd("click");show(b.dataset.t);});
    // Preserve Gwanak menus.js arrow navigation (blob 4be7e06b5a5dc3f2bb846bb7adf2b824bd164164); add keyboard tab semantics.
    menuEl.querySelector(".gm-tabs").addEventListener("keydown",e=>{if(!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();e.stopPropagation();
      const i=TABS.findIndex(t=>t.id===cur),d=(e.key==="ArrowDown"||e.key==="ArrowRight")?1:-1;
      const n=TABS[e.key==="Home"?0:e.key==="End"?TABS.length-1:(i+d+TABS.length)%TABS.length].id;show(n);$("gmt-"+n).focus();});
    // Tab opens the menu from the world; inside it Tab reaches the active page's controls.
    menuEl.addEventListener("keydown",e=>{if(e.key!=="Tab")return;e.stopPropagation();
      const nodes=[...menuEl.querySelectorAll('button,a[href],input,select,textarea,[tabindex]')].filter(b=>!b.disabled&&b.tabIndex>=0&&b.getClientRects().length);
      if(!nodes.length)return;const i=nodes.indexOf(document.activeElement);
      if(i<0||(e.shiftKey?i===0:i===nodes.length-1)){e.preventDefault();nodes[e.shiftKey?nodes.length-1:0].focus();}
    });
    if(menuSpeed==null){menuSpeed=G.speed||1;}try{G.setSpeed(0);}catch(_){}snd("open");}
  else menuEl.hidden=false;
  show(tab);$("gmt-"+tab)?.focus();}
function close(){if(!menuEl)return;menuEl.remove();menuEl=null;snd("close");try{G.setSpeed(menuSpeed||1);}catch(_){}menuSpeed=null;}
function show(tab){cur=tab;const T=TABS.find(t=>t.id===tab);menuEl.querySelectorAll(".gm-tabs button").forEach(b=>{const active=b.dataset.t===tab;b.setAttribute("aria-selected",String(active));b.tabIndex=active?0:-1;});$("gm-page").setAttribute("aria-labelledby","gmt-"+tab);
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
 char(body){const v=UWRPG.getVisited(),qs=UWRPG.questProgress(v),/* SNU menus.js @ 4be7e06b5a5dc3f2bb846bb7adf2b824bd164164 (blob): authoritative progression and accessible XP meter. */ xp=w.progress.state.xp,level=w.progress.rank,pct=(xp%200)/2;body.innerHTML='<div class="gm-id"><div class="gm-avatar">🎓</div><div><div class="nm">'+E(w.multiplayer?.you?.name||"UW student")+'</div><div class="meta">Lv '+level+' · '+xp+' XP</div><div class="gm-xp" role="progressbar" aria-label="Progress to next level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><i style="width:'+pct+'%"></i></div></div></div><div class="gm-sec"><h3>Campus exploration</h3><dl class="gm-kv"><dt>Visited places</dt><dd>'+v.size+'/'+w.D.poi.length+'</dd><dt>Completed quests</dt><dd>'+qs.filter(q=>q.complete).length+'/'+qs.length+'</dd></dl></div>';body.append(btn("Campus map",()=>{close();openMap()},true));},
 quests(body){for(const q of UWRPG.questProgress(UWRPG.getVisited())){const row=document.createElement("div");row.className="gm-q"+(q.complete?" done":"");row.innerHTML='<span class="ck">'+(q.complete?"✓":"")+'</span><div><div class="t">'+E(q.name)+'</div><div class="src">'+E(q.story)+' · '+q.count+'/'+q.places.length+'</div><div class="pg"><i style="width:'+(100*q.count/q.places.length)+'%"></i></div></div>';body.append(row)}body.append(btn("Journal",()=>go("quest-open"),true))},
 campus(body){w.showFieldwork?.(body);body.append(btn("Campus life panel",()=>{close();$("side").hidden=false},true),btn("Husky History Codex",()=>go("codex-open")), btn("Research activities",()=>go("research-open")),btn("Letter to players",()=>go("letter-open")));const l=document.createElement("a");l.href="https://github.com/yj-yu/uw-rpg/issues/new";l.target="_blank";l.rel="noopener noreferrer";l.textContent="Suggestions";body.append(document.createElement("p"),l)},
 lobby(body){body.append(btn("Multiplayer lobby",()=>go("b-multi"),true));const p=document.createElement("p");p.className="note";p.textContent=w.multiplayer?.you?"Online":"A dedicated UW server is required to play together.";body.append(p)},
 bag(body){
   // SNU menus.js bag layout: equipment doll + counted item grid. UW has no equipment backend yet; discovery records are the real inventory.
   const visited=UWRPG.getVisited();sub(`${visited.size} discovery records`);
   const doll=document.createElement("div");doll.className="gm-doll";
   for(const slot of ["Head","Body","Feet","Accessory"]){const b=document.createElement("button");b.type="button";b.className="gm-slot";b.disabled=true;b.innerHTML=`<span class="k">${slot}</span><span class="n">Not available yet</span>`;doll.appendChild(b);}
   const sec1=document.createElement("div");sec1.className="gm-sec";sec1.innerHTML="<h3>Equipment</h3><p class=\"note\">Equipment gameplay is not connected in this preview.</p>";sec1.appendChild(doll);
   const sec2=document.createElement("div");sec2.className="gm-sec";sec2.innerHTML="<h3>Discovery keepsakes</h3>";
   const grid=document.createElement("div");grid.className="gm-bag";
   for(const name of visited){const b=document.createElement("button");b.type="button";b.className="gm-item";const place=named.find(p=>p.n===name);b.innerHTML=`<span class="n">${E(name)}</span><span class="d">Campus discovery record</span><span class="a">${place?"View on campus map":"Location unavailable in this map"}</span>`;b.disabled=!place;b.onclick=()=>{if(place){openMap();select(place,true)}};grid.appendChild(b);}
   if(!grid.children.length)grid.innerHTML=`<p class="gm-empty">Your bag is empty. Explore campus landmarks to collect discovery records.</p>`;
   sec2.appendChild(grid);body.append(sec1,sec2);},

 // SNU menus.js ach(body), upstream 508148e95e010fa36327b0ed1cd8001e073ad68b (blob 9a00e5c50ea8aba2c02463572f72eb2ef9a530a3).
 // Keep the original achievement grid; derive progress from existing UW discoveries only.
 ach(body){
   const names=new Set((w.D.poi||[]).map(p=>p?.n).filter(n=>typeof n==="string"&&n.trim()));
   const visited=UWRPG.getVisited(),count=[...names].filter(n=>visited.has(n)).length,total=names.size;
   const milestones=[[1,"First discovery"],[3,"Campus wanderer"],[5,"Campus explorer"],[10,"Campus cartographer"]].filter(([goal])=>goal<total);
   if(total>0)milestones.push([total,"Beyond the Quad"]);
   const out=milestones.map(([goal,n])=>({got:count>=goal,n,d:`${Math.min(count,goal)}/${goal} mapped landmarks discovered`}));
   const got=out.filter(o=>o.got).length;sub(`${got}/${out.length} earned`);
   if(!out.length){body.innerHTML=`<p class="gm-empty">No mapped achievements are available yet.</p>`;return;}
   out.sort((p,q)=>q.got-p.got);
   const g=document.createElement("div");g.className="gm-ach";g.innerHTML=out.map(o=>`<div class="${o.got?"got":""}"><b>${o.got?"🏅 ":""}${E(o.n)}</b><span>${E(o.d)}</span></div>`).join("");body.appendChild(g);
 },
 // SNU menus.js save(body) row/list layout and existing gm-save CSS; UW exploration adapter.
 save(body){const S=w.progress?.slots;const list=document.createElement("div");list.className="gm-slots";
   if(!S){body.textContent="Exploration saves are unavailable.";return;}
   const slots=S.list();sub("Local exploration only · no character, location or multiplayer data");
   const names={auto:"Auto"};
   const action=(fn,success)=>{const ok=fn();rerender();sub(ok?success:"Browser storage is unavailable or the save is invalid.");};
   for(const sl of S.slots){const info=slots.find(x=>x&&String(x.slot)===String(sl))||null;
     const el=document.createElement("div");el.className="gm-save"+(sl==="auto"?" auto":"");
     const live=sl==="auto",ready=info?.status==="ready",data=info?.progress;
     const title=data?"Lv "+(Math.floor(data.xp/200)+1)+" · "+data.xp+" XP · "+data.visited.length+" discoveries":info?.status==="invalid"?"Invalid save":info?.status==="unavailable"?"Storage unavailable":"Empty";
     const detail=live?"Current exploration is saved on each discovery.":ready?new Date(info.savedAt).toLocaleString("en-US"):info?.status==="invalid"?"Replace or delete this invalid slot.":"Save your exploration progress here.";
     el.innerHTML=`<div class="no">${names[sl]||sl}</div><div><div class="t">${E(title)}</div><div class="m">${E(detail)}</div></div><div class="acts"></div>`;
     const acts=el.querySelector(".acts");
     if(!live&&info?.status!=="unavailable")acts.appendChild(btn(ready||info?.status==="invalid"?"Overwrite":"Save",()=>{if(info?.status!=="empty"&&!window.confirm("Replace exploration slot "+sl+"?"))return;action(()=>S.save(sl),"Saved exploration slot "+sl+".");},!ready));
     if(ready)acts.appendChild(btn("Load",()=>{if(w.progress.job){sub("Finish or cancel the current dispatch before loading a save.");return;}if(!window.confirm("Replace current exploration progress with slot "+sl+"? Location, role and settings stay unchanged."))return;action(()=>S.load(sl),"Loaded exploration slot "+sl+".");}));
     if(!live&&(ready||info?.status==="invalid"))acts.appendChild(btn("Delete",()=>{if(!window.confirm("Delete exploration slot "+sl+"?"))return;action(()=>S.del(sl),"Deleted exploration slot "+sl+".");}));
     list.appendChild(el);}
   body.appendChild(list);},
 settings(body){body.append(btn("Display and camera",()=>go("settings-open"),true))}
 };
 // Campus map: Gwanak map structure and colour/road palette, actual UW footprints.
 let mapEl=null,mc=null,view=null,selection=null,resetMapPointers=()=>{};
 const D=w.D,named=(D.b||[]).filter(b=>UWRPG.buildingName(b)&&b.p?.length).map(b=>({b,c:b.c||b.p[0],n:UWRPG.buildingName(b)}));for(const p of D.poi||[])if(p.c)named.push({b:null,c:p.c,n:p.n});
 function closeMap(){if(mapEl&&!mapEl.hidden){resetMapPointers();mapEl.hidden=true;G.setSpeed(1)}}
 function openMap(){hideTitle();if(pauseEl)resume();close();if(!mapEl)buildMap();resetMapPointers();mapEl.hidden=false;G.setSpeed(0);view={cx:w.avatar.position.x,cz:w.avatar.position.z,s:innerWidth<760?.55:.8};selection=null;$("ui-search").value="";$("ui-results").hidden=true;$("ui-pick").hidden=true;draw()}
 function buildMap(){mapEl=document.createElement("div");mapEl.id="ui-map";mapEl.className="ui-ov";mapEl.hidden=true;mapEl.setAttribute("role","dialog");mapEl.setAttribute("aria-label","Campus map");mapEl.innerHTML='<div class="ui-sheet"><div class="ui-head"><h2>Campus map</h2><input id="ui-search" type="search" placeholder="Building name" autocomplete="off" aria-label="Find a building"><span class="sp"></span><button type="button" class="ui-x" id="ui-mapX">✕</button></div><div class="ui-mapwrap"><canvas id="ui-mapc"></canvas><div id="ui-results" hidden></div><div class="ui-zoom"><button id="ui-zi">＋</button><button id="ui-zo">－</button><button id="ui-me">Me</button></div><div class="ui-legend">■ Buildings　━ Roads　● You</div><div id="ui-pick" hidden></div></div></div>';document.body.append(mapEl);mc=$("ui-mapc");$("ui-mapX").onclick=closeMap;mapEl.onclick=e=>{if(e.target===mapEl)closeMap()};$("ui-zi").onclick=()=>zoom(1.4);$("ui-zo").onclick=()=>zoom(1/1.4);$("ui-me").onclick=()=>{view.cx=w.avatar.position.x;view.cz=w.avatar.position.z;draw()};$("ui-search").oninput=()=>{const q=$("ui-search").value.trim().toLowerCase(),r=$("ui-results");r.replaceChildren();if(q)for(const b of named.filter(b=>b.n.toLowerCase().includes(q)||String(b.b?.d||"").toLowerCase().includes(q)).slice(0,20)){r.append(btn(b.n,()=>select(b,true)))}r.hidden=!r.children.length};
 // SNU ui.js map pointer gestures and zoomAt (blob 9e5b727313b6cbdf8ea8595f9687a6be95fd031b); UW bounds and landmark selection.
 const pts=new Map();let pan=null,pin=null;
 const reset=()=>{pts.clear();pan=null;pin=null;};
 resetMapPointers=reset;
 const distance=()=>{const [a,b]=[...pts.values()];return Math.hypot(a[0]-b[0],a[1]-b[1]);};
 mc.addEventListener("pointerdown",e=>{
   if(e.button>0||pts.has(e.pointerId)||pts.size>=2)return;
   try{mc.setPointerCapture(e.pointerId);}catch(_){return;}
   pts.set(e.pointerId,[e.clientX,e.clientY]);
   if(pts.size===1)pan={x:e.clientX,y:e.clientY,m:0};
   else{pin={d:distance(),s:view.s};pan&&(pan.m=99);}
 });
 mc.addEventListener("pointermove",e=>{
   if(!pts.has(e.pointerId))return;
   pts.set(e.pointerId,[e.clientX,e.clientY]);
   if(pin&&pts.size===2){const d=distance();if(pin.d<=1){if(d>1)pin={d,s:view.s};return;}view.s=Math.max(.08,Math.min(4,pin.s*d/pin.d));draw();return;}
   if(pan){const dx=e.clientX-pan.x,dy=e.clientY-pan.y;pan.m+=Math.abs(dx)+Math.abs(dy);pan.x=e.clientX;pan.y=e.clientY;view.cx-=dx/view.s;view.cz-=dy/view.s;draw();}
 });
 const finish=(e,cancel)=>{
   if(!pts.has(e.pointerId))return;
   const tap=!cancel&&pan&&pan.m+Math.abs(e.clientX-pan.x)+Math.abs(e.clientY-pan.y)<8&&pts.size===1;
   pts.delete(e.pointerId);pin=null;
   if(pts.size===1){const [p]=pts.values();pan={x:p[0],y:p[1],m:99};}else pan=null;
   if(tap){const r=mc.getBoundingClientRect(),x=view.cx+(e.clientX-r.left-r.width/2)/view.s,z=view.cz+(e.clientY-r.top-r.height/2)/view.s;
     const b=named.map(b=>({b,d:Math.hypot(x-b.c[0],z-b.c[1])})).sort((a,b)=>a.d-b.d)[0];
     if(b&&b.d<45/view.s)select(b.b,false);
   }
 };
 mc.addEventListener("pointerup",e=>finish(e,false));
 for(const ev of ["pointercancel","lostpointercapture"])mc.addEventListener(ev,e=>finish(e,true));
 mc.addEventListener("wheel",e=>{e.preventDefault();const r=mc.getBoundingClientRect();zoomAt(e.deltaY<0?1.2:1/1.2,e.clientX-r.left,e.clientY-r.top);},{passive:false});
 if(globalThis.window?.ResizeObserver)new ResizeObserver(()=>{if(!mapEl.hidden)draw();}).observe(mc);
 }
  function zoomAt(f,px,py){const r=mc.getBoundingClientRect();if(px===undefined){px=r.width/2;py=r.height/2;}const wx=(px-r.width/2)/view.s+view.cx,wz=(py-r.height/2)/view.s+view.cz;view.s=Math.max(.08,Math.min(4,view.s*f));view.cx=wx-(px-r.width/2)/view.s;view.cz=wz-(py-r.height/2)/view.s;draw();}
 function zoom(f){zoomAt(f)}
 function select(b,center){selection=b;if(center){view.cx=b.c[0];view.cz=b.c[1]}$("ui-results").hidden=true;const pick=$("ui-pick");pick.hidden=false;pick.replaceChildren();const title=document.createElement("h3");title.textContent=b.n;pick.append(title);if(b.b){const p=document.createElement("p");p.textContent=[b.b.d,b.b.fl?b.b.fl+" floors":""].filter(Boolean).join(" · ");pick.append(p)}draw()}
 function draw(){if(!mapEl||mapEl.hidden)return;const r=mc.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),W=Math.round(r.width*dpr),H=Math.round(r.height*dpr);if(!W||!H)return;if(mc.width!==W||mc.height!==H){mc.width=W;mc.height=H;}const c=mc.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);const s=view.s,X=x=>(x-view.cx)*s+r.width/2,Z=z=>(z-view.cz)*s+r.height/2;
 c.fillStyle="#e3e7da";c.fillRect(0,0,r.width,r.height);const path=pts=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(X(p[0]),Z(p[1])):c.moveTo(X(p[0]),Z(p[1])))};
 const AC={wood:"#bccca6",forest:"#bccca6",scrub:"#c6d3ad",park:"#c9dbb0",grass:"#cfe0b6",garden:"#cfe0b6",pitch:"#b6d29f",water:"#a9cde0",pond:"#a9cde0",parking:"#d6d3cc",stadium:"#d8ccb0"};
 for(const a of D.a||[]){if(!AC[a.t]||!a.p?.length)continue;c.fillStyle=AC[a.t];path(a.p);c.closePath();c.fill()}
 const RW={trunk:12,primary:11,secondary:10,tertiary:9,residential:7,service:5,pedestrian:5,footway:2.6,path:2.2,steps:3,unclassified:6,living_street:6,track:3};
 for(const pass of [0,1])for(const rd of D.r||[]){if(rd.tu||rd.t==="waterway"||!rd.p?.length)continue;const wd=(RW[rd.t]||3)*s;const highlighted=w.highlightPaths&&/foot|path|steps|pedestrian/.test(rd.t);c.strokeStyle=highlighted?(pass?"#ffcf40":"#835800"):pass?(/foot|path|steps|track/.test(rd.t)?"#f6f3ea":"#ffffff"):"#c9c3b5";c.lineWidth=Math.max(highlighted?(pass?2.5:4):pass?.8:1.6,wd+(pass?0:2));c.lineCap="round";c.lineJoin="round";path(rd.p);c.stroke()}
 for(const b of D.b||[]){if(!b.p?.length)continue;c.fillStyle="#c9bfae";path(b.p);c.closePath();c.fill();c.strokeStyle=b===selection?.b?"#f0b33a":"#8f8676";c.lineWidth=b===selection?.b?3:.8;c.stroke()}
 c.font="11px system-ui";c.textAlign="center";for(const b of named){if(s<.45&&b!==selection)continue;const x=X(b.c[0]),z=Z(b.c[1]);if(x<0||z<0||x>r.width||z>r.height)continue;c.fillStyle=b===selection?"#96344d":"#273746";c.fillText(b.n,x,z)}
 c.fillStyle="#e9776b";c.strokeStyle="#fff";c.lineWidth=2;c.beginPath();c.arc(X(w.avatar.position.x),Z(w.avatar.position.z),6,0,Math.PI*2);c.fill();c.stroke();
 }
 function title(){if(titleEl)return;close();if(pauseEl)resume();if(mapEl&&!mapEl.hidden)closeMap();G.setSpeed(0);titleEl=document.createElement("div");titleEl.id="gm-title";titleEl.setAttribute("role","dialog");titleEl.innerHTML='<h1 class="brand">UW<span class="sub">Online</span></h1><div class="stripe" aria-hidden="true"></div><p class="tag">Live your own day on the real Seattle campus.</p><nav><button class="gm-big" data-a="play">Start game <small>Campus exploration</small></button><button class="gm-big" data-a="lobby">Multiplayer <small>Explore with friends</small></button><button class="gm-big" data-a="settings">Settings</button></nav><p class="foot">Map © OpenStreetMap contributors · Unofficial fan project</p>';document.body.append(titleEl);for(const b of titleEl.querySelectorAll("[data-a]"))b.onclick=()=>{const a=b.dataset.a;hideTitle();if(a==="lobby")go("b-multi");if(a==="settings")go("settings-open")}}
 $("game-menu-open").onclick=()=>open("char");$("map-open").onclick=openMap;$("mini").onclick=openMap;$("mini").onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openMap()}};$("sideToggle").onclick=()=>$("side").hidden=!$("side").hidden;
 addEventListener("keydown",e=>{if(e.repeat||e.defaultPrevented||e.target.matches?.("input,textarea,select,[contenteditable=true]")||document.querySelector("dialog[open]")||document.body.classList?.contains("pn-edit")||document.body.classList?.contains("pn-drag-any")||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey||w.phoneChat?.opened||window.Notify?.isOpen)return;if($("hx-more-ov")?.isConnected||$("hx-help-ov")?.isConnected)return;if(e.code==="Escape"){if(titleEl)hideTitle();else if(pauseEl)resume();else if(menuEl)close();else if(mapEl&&!mapEl.hidden)closeMap();else if(!$("card").hidden)return;else if(!document.querySelector(".ui-ov:not([hidden])"))pause()}else if(e.code==="Tab"){e.preventDefault();if(menuEl)close();else open("char")}else if(e.code==="KeyM"){if(mapEl&&!mapEl.hidden)closeMap();else openMap()}else if(e.code==="KeyI")open("bag");else if(e.code==="KeyQ")open("quests");else if(e.code==="KeyC")open("char")});
 if(new URLSearchParams(location.search).get("review")!=="1")title();window.GameMenu={open,close,title,pause,resume,get tab(){return cur},get isOpen(){return !!menuEl}};window.__ui={openMap,closeMap,openSettings:()=>go("settings-open"),get mapOpen(){return !!mapEl&&!mapEl.hidden}};let last=-Infinity;return t=>{if(t-last<500)return;last=t;/* The Seattle sky game clock owns #clock/#day; the SNU minimap mirrors them. Do not overwrite with wall time, including during pause or review. */if(mapEl&&!mapEl.hidden)draw()};
};
