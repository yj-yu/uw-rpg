// Run with node tests/gwanak-menu-keyboard.test.cjs; mock DOM, no WebGL.
function run(source) {
  const ids=new Map(), listeners={}, doc={activeElement:null};
  function element(id) {
    const el={id,hidden:false,dataset:{},attrs:{},handlers:{},tabIndex:0,style:{setProperty(){}},
      setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){this.handlers[k]=fn;},
      focus(){doc.activeElement=this;},getClientRects(){return this.hidden?[]:[{}];},
      remove(){for(const k of [...ids.keys()])if(k.startsWith("gm-")||k.startsWith("gmt-"))ids.delete(k);},
      appendChild(c){this.children.push(c);return c;},append(...children){this.children.push(...children);},children:[],querySelector(s){return ids.get(s===".gm-tabs"?"tabs":"gm-page");},
      querySelectorAll(s){return s===".gm-tabs button"?tabs: [...tabs,ids.get("gm-x"),...ids.get("gm-body").children.filter(c=>c.tag==="button")];}};
    if(id)ids.set(id,el);return el;
  }
  const tabs=["char","quests","campus","ach","bag","lobby","save","settings"].map(id=>{const e=element("gmt-"+id);e.dataset.t=id;return e;});
  for(const id of ["tabs","gm-page","gm-h","gm-sub","gm-body","gm-x","game-menu-open","map-open","mini","sideToggle"])element(id);
  Object.defineProperty(ids.get("gm-body"),"innerHTML",{set(){this.children=[];}});
  doc.getElementById=id=>ids.get(id);doc.createElement=tag=>{const el=element();el.tag=tag;return el;};
  doc.body={appendChild(el){ids.set(el.id,el);}};doc.querySelector=()=>null;
  const uw={keys:new Set(),getVisited:()=>new Set(),questProgress:()=>[],buildingName:()=>null};
  const win={};const w={progress:{state:{xp:0},rank:1},D:{b:[],poi:[]},avatar:{position:{x:0,z:0}}};
  const ReviewParams=class{get(k){return k==="review"?"1":null;}};
  new Function("UWRPG","document","window","addEventListener","location","URLSearchParams","setTimeout",source)(uw,doc,win,(k,f)=>listeners[k]=f,{search:"?review=1"},ReviewParams,()=>{});
  uw.initGwanakUI(w);win.GameMenu.open("char");const menu=ids.get("gm-menu");
  let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
  const active=()=>tabs.filter(b=>b.tabIndex===0&&b.attrs["aria-selected"]==="true");
  const key=(target,k,shiftKey=false)=>{const e={key:k,shiftKey,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}};target.handlers.keydown(e);return e;};
  check(active().length===1&&active()[0]===tabs[0],"single active tab");
  check(doc.activeElement===tabs[0],"initial focus");
  check(ids.get("gm-page").attrs["aria-labelledby"]==="gmt-char","panel labelled");
  const right=key(ids.get("tabs"),"ArrowRight");check(right.prevented&&right.stopped&&doc.activeElement===tabs[1],"arrow selects next");
  key(ids.get("tabs"),"End");check(active()[0]===tabs.at(-1),"End selects final");
  key(ids.get("tabs"),"ArrowRight");check(active()[0]===tabs[0],"wrap");
  key(ids.get("tabs"),"End");key(ids.get("tabs"),"Home");check(doc.activeElement===tabs[0],"Home selects first");
  const normal=key(menu,"Tab");check(normal.stopped&&!normal.prevented,"native Tab reaches page controls");
  const last=ids.get("gm-body").children[0];last.focus();const wrap=key(menu,"Tab");check(wrap.prevented&&doc.activeElement===tabs[0],"forward focus wraps");
  const reverse=key(menu,"Tab",true);check(reverse.prevented&&doc.activeElement===last,"reverse focus wraps");
  win.GameMenu.open("settings");check(doc.activeElement===tabs.at(-1),"reopen focuses selected tab immediately");
  win.GameMenu.close();check(!w.uiPaused,"close restores play");
  return checks;
}
if(typeof module!=="undefined"){const fs=require("node:fs"),path=require("node:path");console.log(run(fs.readFileSync(path.join(__dirname,"../systems/ui/gwanak-menu-adapter.js"),"utf8"))+" menu keyboard checks passed");}
