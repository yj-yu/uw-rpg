// node tests/etaverse-photo.test.cjs
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const src=fs.readFileSync(require("node:path").join(__dirname,"../systems/ui/etaverse-photo.js"),"utf8");
(async()=>{const win={},mem=new Map(),requests=[];let response={ok:true,status:200,json:async()=>({id:18,del:"a".repeat(32)})};
vm.runInNewContext(src,{window:win,document:{createElement:()=>({}),head:{append(){}}},localStorage:{getItem:k=>mem.get(k)||null,setItem:(k,v)=>mem.set(k,v)},fetch:async(u,o)=>{requests.push({u,o});return response;}});
const shot={img:"data:image/jpeg;base64,"+"A".repeat(400),w:960,h:600};
for(const school of ["snu","kaist","postech","uw"]){const r=await win.EtaversePhoto.publish(shot,school,{name:"<test>",caption:"photo"});assert.equal(r.id,18);assert.equal(r.saved,true);const q=requests.at(-1);assert.equal(q.u,"https://univ-world.youngjae4yu.workers.dev/photos");const p=JSON.parse(q.o.body);assert.equal(p.school,school);assert.equal(p.name,"test");assert.equal(q.o.credentials,"omit");}
assert.equal(JSON.parse(mem.get("univ.myphotos"))["18"],"a".repeat(32));response={ok:false,status:429,json:async()=>({error:"daily"})};await assert.rejects(win.EtaversePhoto.publish(shot,"snu"),/daily/);response={ok:true,status:200,json:async()=>({})};await assert.rejects(win.EtaversePhoto.publish(shot,"snu"),/server/);await assert.rejects(win.EtaversePhoto.publish({img:"bad"},"snu"),/jpeg/);console.log("photo contract ok");})().catch(e=>{console.error(e);process.exitCode=1});
