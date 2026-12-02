// Actual menu adapter regression tests with simulated DOM (not WebGL).
const fs=require('node:fs');const path=require('node:path');
function runTests(source){
 const ids=new Map(),listeners={},flags=new Set();let dialog=false,focus=0;
 class El{
 constructor(){this.children=[];this.dataset={};this.hidden=false;this.isConnected=true;this.style={setProperty(){}};this.classList={contains:k=>flags.has(k)};this.textContent="";this.attrs={};}
 set id(v){this._id=v;ids.set(v,this)}get id(){return this._id}
 set innerHTML(s){this.html=s;this.children=[];this.buttons=[];for(const m of s.matchAll(/<(?:button|div|section|span|h2)\b([^>]*)>/g)){const a=m[1],id=a.match(/\bid="([^"]+)"/),act=a.match(/\bdata-a="([^"]+)"/),tab=a.match(/\bdata-t="([^"]+)"/);if(id||act||tab){const n=new El();if(id)n.id=id[1];if(act)n.dataset.a=act[1];if(tab)n.dataset.t=tab[1];if(act||tab)this.buttons.push(n);}}}
 get innerHTML(){return this.html||""}append(...xs){this.children.push(...xs)}appendChild(x){this.append(x);return x}
 setAttribute(k,v){this.attrs[k]=v}addEventListener(k,fn){this[k]=fn}
 querySelectorAll(s){return(this.buttons||[]).filter(b=>s==="[data-a]"?b.dataset.a:b.dataset.t)}
 querySelector(s){return s===".gm-big"?this.buttons?.[0]:new El()}
 remove(){this.isConnected=false;ids.delete(this.id)}focus(){focus++}click(){this.onclick?.()}
 }
 const doc={body:new El(),activeElement:new El(),getElementById:id=>ids.get(id),createElement:()=>new El(),querySelector:s=>s==="dialog[open]"&&dialog?{}:null};
 for(const id of ["day","clock","game-menu-open","map-open","mini","sideToggle","side","card","settings-open"]){const n=new El();n.id=id;}
 ids.get("card").hidden=true;ids.get("settings-open").onclick=()=>{dialog=true};
 const keys=new Set(["w"]),visited=new Set(),w={D:{b:[],poi:[{n:"The Quad",c:[1,2]}]},progress:{state:{xp:275},rank:2},uiPaused:false};
 const uw={keys,buildingName:b=>b.n,getVisited:()=>visited,questProgress:()=>[]},win={};
 new Function("UWRPG","window","document","addEventListener","location","setTimeout","URLSearchParams",source)(uw,win,doc,(k,fn)=>listeners[k]=fn,{search:"?review=1"},fn=>fn(),class{get(k){return k==="review"?"1":null}});uw.initGwanakUI(w);
 const press=code=>listeners.keydown({code,target:{matches:()=>false},preventDefault(){}}),checks=[],ok=(x,m)=>{if(!x)throw Error(m);checks.push(m)};
 press("Escape");ok(w.uiPaused&&keys.size===0&&ids.has("gm-pause"),"Escape pauses and clears movement");
 ok(ids.get("gm-pause").attrs["aria-modal"]==="true","Pause modal semantics");
 press("Escape");ok(!w.uiPaused&&!ids.has("gm-pause")&&focus>0,"Escape resumes and restores focus");
 press("Escape");ids.get("gm-pause").querySelectorAll("[data-a]").find(b=>b.dataset.a==="char").click();ok(w.uiPaused&&ids.has("gm-menu")&&!ids.has("gm-pause"),"Pause transfers to character");
 ok(ids.get("gm-body").innerHTML.includes("Lv 2 · 275 XP")&&ids.get("gm-body").innerHTML.includes("width:37.5%"),"Canonical rank and XP bar");
 win.GameMenu.close();ok(!w.uiPaused,"Closing character resumes");
 press("KeyI");ok(w.uiPaused&&ids.get("gm-h").textContent==="Bag, equipment","I opens bag");
 let sections=ids.get("gm-body").children;ok(sections[0].children[0].children.length===4&&sections[0].children[0].children.every(b=>b.disabled),"Unavailable equipment disabled");
 ok(sections[1].children[0].innerHTML.includes("Your bag is empty"),"Empty inventory explained");
 win.GameMenu.close();visited.add("The Quad");visited.add("<legacy>");press("KeyI");
 sections=ids.get("gm-body").children;let items=sections[1].children[0].children;ok(items.length===2&&!items[0].disabled&&items[1].disabled&&items[1].innerHTML.includes("&lt;legacy&gt;"),"Discovery records escaped and unavailable places disabled");
 win.GameMenu.close();press("Escape");ids.get("gm-pause").querySelectorAll("[data-a]").find(b=>b.dataset.a==="settings").click();ok(dialog&&!ids.has("gm-pause")&&!w.uiPaused,"Settings closes pause");
 press("Escape");ok(!ids.has("gm-pause"),"Native dialog owns Escape");dialog=false;flags.add("pn-edit");press("Escape");ok(!ids.has("gm-pause"),"Layout edit owns Escape");
 return checks;
}
const results=runTests(fs.readFileSync(path.join(__dirname,'../systems/ui/gwanak-menu-adapter.js'),'utf8'));for(const name of results)console.log('PASS '+name);console.log(results.length+' checks passed');
