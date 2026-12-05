// Run with node tests/snu-discovery-achievements.test.cjs from the repo root.
function run(source){
 const needle=" // Campus map:";
 if(!source.includes(needle))throw Error("adapter boundary missing");
 const body={children:[],innerHTML:"",appendChild(el){this.children.push(el)}};
 const sub={textContent:""};
 const doc={getElementById(id){return id==="gm-sub"?sub:null},createElement(){return {className:"",innerHTML:""}}};
 let visited=new Set(),poi=[];
 const U={keys:new Set(),getVisited:()=>visited};
 const patched=source.replace(needle," return {R,TABS};\n"+needle);
 const api=new Function("UWRPG","document",patched+"\nreturn UWRPG;")(U,doc);
 const w={D:{get poi(){return poi}}};
 const {R,TABS}=api.initGwanakUI(w);
 let checks=0;
 const ok=(condition,message)=>{if(!condition)throw Error(message);checks++};
 function render(names,seen){poi=names.map(n=>({n}));visited=new Set(seen);body.children=[];body.innerHTML="";R.ach(body);return body.children[0]?.innerHTML||body.innerHTML}
 ok(TABS.some(t=>t.id==="ach"&&t.n==="Achievements"),"tab exists");
 ok(render([],["old"]).includes("No mapped achievements"),"empty targets");
 ok(sub.textContent==="0/0 earned","empty summary");
 let html=render(["A","B","C","D","E","F"],[]);
 ok(body.children[0].className==="gm-ach","original grid");
 ok(sub.textContent==="0/4 earned","four achievable goals");
 ok(!html.includes('class="got"'),"no false unlock");
 ok(!html.includes("Campus cartographer"),"unreachable milestones hidden");
 html=render(["A","A","B","C",null,""],["A","old"]);
 ok(sub.textContent==="1/2 earned","duplicates and stale saves ignored");
 ok(html.includes("1/1 mapped landmarks")&&html.includes("1/3 mapped landmarks"),"correct progress");
 ok(html.indexOf("First discovery")<html.indexOf("Beyond the Quad"),"earned first");
 html=render(["A","B","C"],["A","B","C","old"]);
 ok(sub.textContent==="2/2 earned","all complete");
 ok((html.match(/class="got"/g)||[]).length===2,"earned class");
 html=render(["A"],[]);
 ok(sub.textContent==="0/1 earned"&&html.includes("Beyond the Quad"),"single target no duplicate threshold");
 html=render(["A"],["A"]);
 ok(sub.textContent==="1/1 earned","live progress updates");
 ok(visited.size===1&&visited.has("A"),"read-only visit state");
 return checks;
}
if(typeof require==="function"){const fs=require("node:fs");console.log(run(fs.readFileSync("systems/ui/gwanak-menu-adapter.js","utf8"))+" checks passed");}
