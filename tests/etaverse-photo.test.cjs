// node tests/etaverse-photo.test.cjs
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const src=fs.readFileSync(require("node:path").join(__dirname,"../systems/ui/etaverse-photo.js"),"utf8");
(async()=>{const win={},mem=new Map(),requests=[];let response={ok:true,status:200,json:async()=>({id:18,del:"a".repeat(32)})};
vm.runInNewContext(src,{window:win,document:{createElement:()=>({}),head:{append(){}}},localStorage:{getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v)},fetch:async(u,o)=>{requests.push({u,o});return response;}});
const shot={img:"data:image/jpeg;base64,"+"A".repeat(400),w:960,h:600};
for(const school of ["snu","kaist","postech","uw"]){const r=await win.EtaversePhoto.publish(shot,school,{name:"<test>",caption:"photo"});assert.equal(r.id,18);assert.equal(r.saved,true);const q=requests.at(-1);assert.equal(q.u,"https://univ-world.youngjae4yu.workers.dev/photos");const p=JSON.parse(q.o.body);assert.equal(p.school,school);assert.equal(p.name,"test");assert.equal(q.o.credentials,"omit");}
assert.equal(JSON.parse(mem.get("univ.myphotos"))["18"],"a".repeat(32));response={ok:false,status:429,json:async()=>({error:"daily"})};await assert.rejects(win.EtaversePhoto.publish(shot,"snu"),/daily/);response={ok:true,status:200,json:async()=>({})};await assert.rejects(win.EtaversePhoto.publish(shot,"snu"),/server/);await assert.rejects(win.EtaversePhoto.publish({img:"bad"},"snu"),/jpeg/);console.log("photo contract ok");})().catch(e=>{console.error(e);process.exitCode=1});


function photoShortcutRegression(load, assert){
 const listeners={},trigger={},card={hidden:true},d={open:false,replaceChildren(){},showModal(){this.open=true}};
 let modal=false,ready=true,renders=0,worldReads=0,queries=[];
 const shot="data:image/jpeg;base64,"+"A".repeat(400);
 const element=()=>({append(){},setAttribute(){},getContext(){return {drawImage(){}}},toDataURL(){return shot}});
 const win={addEventListener:(k,fn)=>listeners[k]=fn};
 const doc={getElementById:id=>id==="card"?card:id==="etav-photo-btn"?trigger:id==="etav-photo-dialog"?d:null,
 querySelector:s=>{queries.push(s);return d.open&&s.includes("dialog[open]")||modal&&s.includes(".ui-ov:not([hidden])")?{}:null},createElement:element,head:{append(){}},documentElement:{lang:"en"}};
 load(win,doc);
 win.EtaversePhoto.install({school:"uw",ready:()=>ready,world:()=>{worldReads++;return {renderer:{domElement:{width:960,height:600},render(){renders++}},scene:{},camera:{}}}});
 function key(over={}){let consumed=false;listeners.keydown({code:"KeyP",target:{closest:()=>null},preventDefault(){consumed=true},...over});return consumed;}
 assert.equal(trigger.disabled,false);
 modal=true;assert.equal(key(),false);assert.equal(trigger.onclick(),false);assert.equal(worldReads,0);
 assert.ok(queries[0].includes(".ui-ov:not([hidden])"));assert.ok(queries[0].includes(".gm-ov:not([hidden])"));assert.ok(queries[0].includes("#gm-title"));
 modal=false;card.hidden=false;assert.equal(key(),false);assert.equal(trigger.onclick(),false);card.hidden=true;
 ready=false;assert.equal(key(),false);assert.equal(trigger.onclick(),false);ready=true;
 for(const flag of ["repeat","defaultPrevented","isComposing","ctrlKey","metaKey","altKey","shiftKey"])assert.equal(key({[flag]:true}),false);
 assert.equal(key({code:"KeyQ"}),false);
 assert.equal(key({target:{closest:s=>s.includes("[contenteditable]")?{}:null}}),false);
 assert.equal(worldReads,0);assert.equal(renders,0);
 assert.equal(key(),true);assert.equal(renders,1);assert.equal(d.open,true);
 assert.equal(key(),false);assert.equal(trigger.onclick(),false);assert.equal(renders,1);
 d.open=false;assert.equal(trigger.onclick(),true);assert.equal(renders,2);
}
photoShortcutRegression((window,document)=>vm.runInNewContext(src,{window,document}),assert);
console.log("photo shortcut modal and keyboard regression ok");
