// Run with: node tests/snu-role-picker.test.cjs
const fs=require("node:fs"),path=require("node:path");
function run(source){
 const checks=[];const check=(name,ok)=>{if(!ok)throw Error(name);checks.push(name)};
 new Function("UWRPG",source)({});check("whole adapter parses",true);
 const start=source.indexOf("function createCampusRoles"),end=source.indexOf("// SNU rpg.js rolePicker()",start);
 if(start<0||end<0)throw Error("Role model not found");
 const model=source.slice(start,end),create=new Function(model+";return createCampusRoles;")();
 const data=new Map(),storage=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
 const poi=[{n:"The Quad"},{n:"Allen Center"},{n:"Ai2 — Northlake Commons"},{n:"Allen Center"},{n:"Red Square"}];
 const roles=create(storage,poi);
 check("no default role",roles.role===null);
 check("unknown/inherited role rejected",!roles.choose("constructor")&&!roles.choose("bad"));
 check("choose role",roles.choose("postdoc")&&roles.role==="postdoc");
 check("independent save",data.size===1&&data.get("uw.role.v1")==='"postdoc"');
 check("reload",create(storage,poi).role==="postdoc");
 const o=roles.objective("postdoc",new Set(["The Quad","Allen Center"]));
 check("deduplicate research targets",o.targets.length===2);
 check("cap goal",o.goal===2);
 check("unrelated visits excluded",o.count===1&&!o.complete);
 check("real discovery completion",roles.objective("postdoc",new Set(["Allen Center","Ai2 — Northlake Commons"])).complete);
 check("empty map cannot complete",!create(storage,[]).objective("visitor",new Set()).complete);
 check("fallback stated",create(storage,[{n:"The Quad"}]).objective("postdoc",new Set()).fallback);
 check("unavailable storage",create(()=>{throw Error("blocked")},poi).choose("staff"));
 data.set("uw.role.v1","{");check("corrupt save ignored",create(storage,poi).role===null);
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.textContent="";this.innerHTML="";}
  appendChild(el){this.children.push(el);return el}
  setAttribute(k,v){this.attrs[k]=v}
  focus(){this.focused=true}
  querySelector(sel){if(sel===".gm-id .gm-avatar")return this.avatar;if(sel===".gm-id .nm")return this.name;const match=sel.match(/data-role="([^"]+)"/);if(!match)return null;return this.find(x=>x.dataset.role===match[1]);}
  find(f){if(f(this))return this;for(const c of this.children){const r=c.find(f);if(r)return r}return null}
 }
 const body=new El("body");body.avatar=new El("span");body.name=new El("span");
 let sub="",visits=new Set(["Allen Center"]),render;
 const ui=source.slice(end,source.indexOf("\n const R={",end));
 const env=new Function("localStorage","w","UWRPG","document","E","sub","rerender",model+ui+";return renderCampusRoles;");
 render=env(storage(),{D:{poi}}, {getVisited:()=>visits},{createElement:t=>new El(t)},String,v=>{sub=v},()=>{body.children=[];render(body)});
 render(body);
 check("four actual role buttons",body.children[0].children[1].children.length===4);
 const button=body.querySelector('[data-role="postdoc"]');button.onclick();
 const active=body.querySelector('[data-role="postdoc"]');
 check("selected accessible state",active.attrs["aria-pressed"]==="true");
 check("focus retained after rerender",active.focused===true);
 check("character card role reflected",body.name.textContent==="Postdoctoral researcher"&&body.avatar.textContent==="🔬"&&sub.includes("Postdoctoral"));
 check("role goal rendered from actual visit",body.find(x=>x.className==="gm-q")?.innerHTML.includes("1/2"));
 visits.add("Ai2 — Northlake Commons");body.children=[];render(body);
 check("completed goal UI",!!body.find(x=>x.className==="gm-q done"));
 check("selected role persists after click",data.get("uw.role.v1")==='"postdoc"');
 return checks;
}
const checks=run(fs.readFileSync(path.join(__dirname,"../systems/ui/gwanak-menu-adapter.js"),"utf8"));for(const name of checks)console.log("PASS",name);console.log(checks.length+" checks passed");
