/* Original Gwanak ui-polish.js dock and mini-map shell, adapted to UW capabilities (a58d442588db098b307e39819497ffcd7a21982c). */
// SNU quest-nav.js renderTracker/rowMeta (blob c09fd57989aad870f74f07c7c6baf71dfa4e9bd4).
// Keep the tracked row and its button stable while the actual UW game clock changes.
UWRPG.makeDispatchObjective=function(list,open){
 const row=document.createElement("div");row.className="qr on";row.hidden=true;
 const icon=document.createElement("span");icon.className="ic";icon.textContent="📦";icon.setAttribute("aria-hidden","true");
 const tx=document.createElement("div");tx.className="tx";
 const title=document.createElement("div");title.className="t";
 const sub=document.createElement("div");sub.className="s";
 const meta=document.createElement("div");meta.className="m";
 const button=document.createElement("button");button.type="button";button.className="go";button.textContent="▶";button.setAttribute("aria-label","Open campus dispatch");button.onclick=open;
 tx.append(title,sub,meta);row.append(icon,tx,button);list.before(row);
 const set=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
 return job=>{
  row.hidden=!job;if(!job)return false;
  set(title,(job.pickedUp?"Next: ":"Pickup: ")+job.next);
  set(sub,job.title);
  const seconds=Math.max(0,Math.ceil(job.remaining));
  set(meta,job.pickedUp?Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0")+" remaining":"Timer starts at pickup");
  return true;
 };
};
UWRPG.initGwanakPolish=function(w){
 const $=id=>document.getElementById(id),click=id=>{const b=$(id);if(b){b.click();return true}return false},snd=()=>{};
 function overlay(id,title,items){for(const other of ["hx-more-ov","hx-help-ov"])$(other)?.remove();let el;el=document.createElement("div");el.id=id;el.className="ui-ov";el.setAttribute("role","dialog");el.setAttribute("aria-label",title);const sheet=document.createElement("div");sheet.className="ui-sheet";sheet.style.width="min(420px,100%)";const head=document.createElement("div");head.className="ui-head";const h=document.createElement("h2");h.textContent=title;const x=document.createElement("button");x.textContent="✕";x.onclick=()=>el.remove();head.append(h,x);const body=document.createElement("div");body.className="ui-body";for(const [label,fn] of items){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=()=>{el.remove();fn()};body.append(b)}sheet.append(head,body);el.append(sheet);el.onclick=e=>{if(e.target===el)el.remove()};document.body.append(el)}
 function more(){overlay("hx-more-ov","More",[["⚙ Settings",()=>click("settings-open")],["🎥 Change view (V)",()=>click("view-mode")],["📒 Journal",()=>click("quest-open")],["📦 Campus dispatch",()=>click("research-open")],["🌐 Multiplayer",()=>click("b-multi")],["💬 Chat",()=>{if(w.phoneChat?.chat(true))return;window.Panels?.get("chat")?.open();$("net-box").hidden=false}],["📋 Life",()=>click("sideToggle")],["✥ Edit UI layout (F2)",()=>window.Panels?.edit(true)],["↺ Reset UI layout",()=>window.Panels?.resetAll()],["🗺 Reopen minimap",()=>window.Panels?.get("mini")?.open()],["🎯 Reopen objectives",()=>window.Panels?.get("tracker")?.open()],["💌 Developer letter",()=>click("letter-open")],["💡 Suggestions",()=>window.open("https://github.com/yj-yu/uw-rpg/issues/new","_blank","noopener")]])}
 function help(){overlay("hx-help-ov","Controls",[["WASD / arrow keys · Move",()=>{}],["E · Interact / enter vehicle",()=>{}],["Tab · Menu / M · Map / O · Settings",()=>{}],["F2 · UI layout",()=>window.Panels?.edit(true)]])}
// Direct SNU ui-polish.js action-dock toggles (blob 65998d631e4a58a8bc6d821187716f3f2934ac39).
function openQuests(){const GM=window.GameMenu;if(!GM)return;if(GM.isOpen&&GM.tab==="quests")GM.close();else GM.open("quests");}
function openCharacter(){const GM=window.GameMenu;if(!GM)return;if(GM.isOpen&&GM.tab==="char")GM.close();else GM.open("char");}
function buildBar(){if($("hx-bar"))return;const bar=document.createElement("nav");bar.id="hx-bar";bar.setAttribute("aria-label","Action dock");
  const items=[
    ["hx-menu","☰","Menu","Tab",()=>{const GM=window.GameMenu;if(GM)GM.isOpen?GM.close():GM.open(GM.tab||"char");},"Game menu"],
    ["hx-map","🗺️","Map","M",()=>{const U=window.__ui;if(U)U.mapOpen?U.closeMap():U.openMap();},"Campus map"],
    ["hx-quest","📜","Quests","Q",openQuests,"Quest journal"],
    ["hx-char","🎓","Character","C",openCharacter,"Character info"],
    ["hx-life","📅","Life","",()=>click("sideToggle"),"Campus life"],
    ["hx-multi","🌐","Multiplayer","",()=>click("b-multi"),"Multiplayer lobby"],
    ["hx-side","📒","Journal","",()=>click("quest-open"),"Journal"],
    ["hx-more","⋯","More","",()=>more(),"All features and settings"],
    ["hx-help","？","Help","F1",()=>help(),"Keyboard shortcuts"]];
  for(const [id,i,n,k,fn,tip] of items){const b=document.createElement("button");b.type="button";b.id=id;b.title=tip+(k?` (${k})`:"");b.setAttribute("aria-label",n+(k?`, shortcut ${k}`:""));
    b.innerHTML=`<span class="i" aria-hidden="true">${i}</span><span>${n}</span>${k?`<kbd>${k}</kbd>`:""}`;b.onclick=()=>{snd("click");fn();};if(id==="hx-side"||id==="hx-help"||id==="hx-bag")b.classList.add("hx-desk");/* 휴대폰은 자리가 좁아 🎒 가방(☰ Menu, More에도 있음), Journal, Help을 More로 */bar.appendChild(b);}
  document.body.appendChild(bar);
  if(window.Panels)Panels.make(bar,{id:"bar",title:"Action dock",icon:"⌨️",handle:(()=>{const g=document.createElement("span");g.className="pn-grip";g.textContent="⠿";g.title="Drag to move";bar.prepend(g);return g;})(),min:false,close:false});}


function buildMini(){const mini=$("mini");if(!mini||$("pn-mini"))return;const box=document.createElement("div");box.id="pn-mini";box.className="panel";box.setAttribute("aria-label","Minimap and clock");
  box.innerHTML=`<div class="mh"><span class="clk" id="hx-clk">--:--</span><span class="dy" id="hx-day"></span><span class="msp"><button type="button" id="hx-settings" aria-label="Settings">⚙</button><button type="button" id="hx-online" aria-label="Multiplayer">🌐</button></span></div><div class="mb"><span class="mtag">Map M</span><div class="mz"><button type="button" data-z="in" aria-label="Zoom in" title="Zoom camera in">＋</button><button type="button" data-z="out" aria-label="Zoom out" title="Zoom camera out">－</button></div></div>`;
  document.body.appendChild(box);box.querySelector(".mb").prepend(mini);$("hx-settings").onclick=()=>click("settings-open");$("hx-online").onclick=()=>click("b-multi");
  const zoomIn=box.querySelector('[data-z="in"]'),zoomOut=box.querySelector('[data-z="out"]');
  const syncZoom=()=>{zoomIn.disabled=w.view.dist<=4;zoomOut.disabled=w.view.dist>=120};
  const zoom=f=>e=>{e.stopPropagation();w.view.dist=Math.max(4,Math.min(120,w.view.dist*f));syncZoom()};
  zoomIn.onclick=zoom(1/1.15);zoomOut.onclick=zoom(1.15);syncZoom();w.syncZoom=syncZoom;
  if(window.Notify){const b=Notify.bellBtn();box.querySelector(".mh").appendChild(b);}
  // 시계는 본체가 #clock/#day 글자를 바꿀 때만 따라 바꾼다
  const tag=box.querySelector(".mtag");const sync=()=>{const c=$("clock"),d=$("day");if(c&&$("hx-clk").textContent!==c.textContent)$("hx-clk").textContent=c.textContent;if(d){const t=d.textContent+", Map M";if(tag.textContent!==t)tag.textContent=t;$("hx-clk").title=d.textContent;}};sync();
  const mo=new MutationObserver(sync);for(const id of ["clock","day"]){const el=$(id);if(el)mo.observe(el,{childList:true,characterData:true,subtree:true});}
  if(window.Panels)Panels.make(box,{id:"mini",title:"Minimap",icon:"🗺️",handle:box.querySelector(".mh"),min:true,close:true});
  const rb=()=>{const r=box.getBoundingClientRect();if(!box.classList.contains("pn-closed")&&r.height<80&&!box.classList.contains("pn-min"))return;const v=box.classList.contains("pn-closed")||!r.height?10:Math.round(r.bottom);document.documentElement.style.setProperty("--hud-right-b",v+"px");};
  if(window.ResizeObserver)new ResizeObserver(rb).observe(box);rb();if(window.Panels)Panels.on("change",()=>setTimeout(rb,0));addEventListener("resize",rb);setInterval(rb,2000);}


 const hud=$("hud"),head=hud.querySelector("h1").parentElement;head.id="hx-hudhead";
 const tracker=document.createElement("section");tracker.id="qn-tracker";tracker.className="panel";tracker.innerHTML='<div class="qh"><b>🎯 Objectives</b><button type="button" id="uw-target-fold" aria-label="Collapse objectives">−</button></div><div id="uw-target-list"></div>';document.body.append(tracker);$("uw-target-fold").onclick=()=>tracker.classList.toggle("fold");
 const quest=$("quest");quest.hidden=true; // keep original summary node and module contract
 buildBar();buildMini();UWRPG.initPhoneTooltips();
 const mv=document.createElement("div");mv.id="hx-move";for(const [id,i,n,k,fn] of [["hx-vh","🚗","Enter/exit vehicle","E",()=>click("action")],["hx-view","🎥","View","V",()=>click("view-mode")],["hx-settings-move","⚙","Settings","O",()=>click("settings-open")]]){const b=document.createElement("button");b.className="hx-r";b.id=id;b.title=n;b.setAttribute("aria-label",n);b.innerHTML=i+'<kbd>'+k+'</kbd><span class="tip">'+n+'</span>';b.onclick=fn;mv.append(b)}document.body.append(mv);
 const suggest=document.createElement("div");suggest.id="hx-sug";suggest.innerHTML='<button type="button" class="hx-r" title="Suggestions" aria-label="Suggestions">💡</button>';suggest.firstChild.onclick=()=>window.open("https://github.com/yj-yu/uw-rpg/issues/new","_blank","noopener");document.body.append(suggest);
 const chat=document.createElement("section");chat.id="net-box";chat.className="panel";chat.innerHTML='<div class="ui-chathead"><b>💬 Chat</b> <button type="button" id="hx-chat-join">Multiplayer</button> <button type="button" id="hx-chat-fold">−</button></div><div class="uw-chat-body"></div>';document.body.append(chat);chat.querySelector(".uw-chat-body").append($("mp-chat-log"),$("mp-chat-form"));$("hx-chat-join").onclick=()=>click("b-multi");$("hx-chat-fold").onclick=()=>chat.classList.toggle("chat-fold");if(matchMedia("(max-width:760px)").matches)chat.classList.add("chat-fold");
 if(window.Panels){Panels.make(hud,{id:"hud",title:"Status",icon:"📊",handle:head,min:true,close:false});Panels.make(tracker,{id:"tracker",title:"Objectives",icon:"🎯",handle:tracker.querySelector(".qh b"),min:true,close:true,defMin:{desk:false,phone:true}});Panels.make(chat,{id:"chat",title:"Chat",icon:"💬",handle:chat.querySelector(".ui-chathead"),min:true,close:true})}
 const dispatchObjective=UWRPG.makeDispatchObjective($("uw-target-list"),()=>click("research-open"));
 // Gwanak ui-polish.js (blob 6d34d18d7e608aaf759cac9422a329c22b49d626):
 // consume Escape in the capture phase before the game-menu handler opens a second overlay.
 const typing=t=>t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable);
 addEventListener("keydown",e=>{
   if(document.querySelector("dialog[open]")||typing(e.target))return;
   if(e.key==="Escape"){
     const el=$("hx-help-ov")||$("hx-more-ov");
     if(el){el.remove();e.preventDefault();e.stopImmediatePropagation();return;}
   }
   if((e.key==="?"||e.key==="F1")&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
     e.preventDefault();e.stopImmediatePropagation();
     if(!e.repeat)help();
   }
 },true);
 let sig=null,last=-Infinity;return t=>{if(t-last<400)return;last=t;w.syncZoom?.();const active=dispatchObjective(UWRPG.getActiveDispatch?.()),v=UWRPG.getVisited(),qs=UWRPG.questProgress(v),next=qs.filter(q=>!q.complete).slice(0,active?2:3),k=(active?"dispatch|":"")+next.map(q=>q.name+q.count).join("|");if(k!==sig){sig=k;const list=$("uw-target-list");list.replaceChildren();for(const [i,q] of next.entries()){const row=document.createElement("div");row.className="qr"+(!active&&i===0?" on":"");const ic=document.createElement("span");ic.className="ic";ic.textContent="📖";const tx=document.createElement("div");tx.className="tx";const title=document.createElement("div");title.className="t";title.textContent=q.name;const sub=document.createElement("div");sub.className="s";sub.textContent=q.story;const count=document.createElement("div");count.className="m";count.textContent=q.count+"/"+q.places.length+" · "+q.reward+" XP";tx.append(title,sub,count);const b=document.createElement("button");b.className="go";b.textContent="▶";b.onclick=()=>window.GameMenu.open("quests");row.append(ic,tx,b);list.append(row)}if(!next.length&&!active)list.textContent="Exploration complete"}}
};
/* SNU Online ui-phone.js @ 3db0067fabeba35a1360d11c3702a076cc9c467d
 * blob b49924e649dcdc4987b3600eadb317de8e3a1be2: direct reuse of long-press tooltip rendering and styling.
 * UW adaptation: only existing controls, coarse/touch activation and pointer-scoped suppression.
 * Maintainer-authorized reuse; no upstream network, save or chat data. */
UWRPG.initPhoneTooltips=function(){
 const $=id=>document.getElementById(id);
 if($("uw-ph-tip-css"))return;
 const style=document.createElement("style");style.id="uw-ph-tip-css";style.textContent="#ph-tip{position:fixed;z-index:80;pointer-events:none;background:#17222cf5;color:var(--ink,#f3ecd9);border:1px solid var(--amber,#f0b33a);border-radius:10px;padding:6px 10px;font:600 13px/1.3 var(--body,system-ui);box-shadow:0 6px 18px #000a;max-width:min(260px,80vw);white-space:normal}";document.head.appendChild(style);
 const LP_SEL="#hx-move .hx-r,#hx-sug .hx-r,#hx-bar>button,#pn-mini button";
 const mq=matchMedia("(max-width:768px),(max-height:500px) and (pointer:coarse)");
 const isOn=()=>mq.matches;
 let lp=null,tipEl=null,eatClick=null,hideT=0,eatT=0;
 function tipOf(b){let t=b.getAttribute("aria-label")||b.title||"";const s=b.querySelector(".tip");if(s&&s.textContent.trim())t=s.textContent.trim();return t||(b.textContent||"").trim();}
function showTip(b){const t=tipOf(b);if(!t)return;if(!tipEl){tipEl=document.createElement("div");tipEl.id="ph-tip";tipEl.setAttribute("role","tooltip");document.body.appendChild(tipEl);}
  tipEl.textContent=t;tipEl.hidden=false;const r=b.getBoundingClientRect(),w=tipEl.offsetWidth,h=tipEl.offsetHeight;
  let x=r.left+r.width/2-w/2,y=r.top-h-10;if(y<8)y=r.bottom+10;x=Math.max(8,Math.min(innerWidth-w-8,x));tipEl.style.left=x+"px";tipEl.style.top=y+"px";
  try{navigator.vibrate&&navigator.vibrate(12);}catch(_){}}
function hideTip(){if(tipEl)tipEl.hidden=true;}

 function clearPress(){if(lp)clearTimeout(lp.t);lp=null;}
 function reset(){clearPress();clearTimeout(hideT);clearTimeout(eatT);eatClick=null;hideTip();}
 document.addEventListener("pointerdown",e=>{
   if(!isOn()||e.pointerType!=="touch"||e.button!==0||!e.isPrimary)return;
   const b=e.target.closest?.(LP_SEL);if(!b)return;
   reset();
   lp={b,x:e.clientX,y:e.clientY,id:e.pointerId,shown:false,t:setTimeout(()=>{
     if(lp&&lp.b.isConnected){lp.shown=true;showTip(lp.b);}
   },450)};
 },true);
 document.addEventListener("pointermove",e=>{
   if(lp&&e.pointerId===lp.id&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>12){
     clearTimeout(lp.t);if(!lp.shown)lp=null;else hideTip();
   }
 },true);
 document.addEventListener("pointerup",e=>{
   if(!lp||e.pointerId!==lp.id)return;
   if(lp.shown){eatClick=lp.b;eatT=setTimeout(()=>{eatClick=null;},400);hideT=setTimeout(hideTip,900);}
   clearPress();
 },true);
 document.addEventListener("pointercancel",e=>{if(lp&&e.pointerId===lp.id)reset();},true);
 document.addEventListener("click",e=>{
   if(!eatClick||e.detail===0||e.target.closest?.(LP_SEL)!==eatClick)return;
   eatClick=null;clearTimeout(eatT);e.stopImmediatePropagation();e.preventDefault();
 },true);
 document.addEventListener("contextmenu",e=>{
   if(isOn()&&e.target.closest?.(LP_SEL)&&(lp||eatClick))e.preventDefault();
 },true);
 addEventListener("blur",reset);
 addEventListener("resize",reset);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)reset();});
};
