// Run: node tests/uw-notify.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../systems/ui/gwanak-notify.js'),'utf8');
const store = new Map();
function boot(){
 const window = {}, document = {readyState:'loading',querySelectorAll:()=>[],body:{classList:{contains:()=>false}}};
 let pending;
 vm.runInNewContext(source,{window,document,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},addEventListener:()=>{},setTimeout:cb=>{pending=cb;return 1;},clearTimeout:()=>{},matchMedia:()=>({matches:false}),console});
 return {N:window.Notify,flush:()=>pending()};
}
const {N,flush}=boot();
const push=title=>N.push({title,type:'reward',action:'quests',logOnly:true,silent:true});
assert.equal(N.unread,0);
assert.equal(push(''),null);
const id=push('Discovered Building 1');
assert.equal(N.unread,1);
assert.equal(push('Discovered Building 1'),id);
assert.equal(N.list()[0].n,2);
assert.notEqual(push('Discovered Building 2'),id);
assert.equal(N.unread,2);
N.readAll();assert.equal(N.unread,0);
assert.equal(N.dnd(true),true);
for(let i=0;i<130;i++)push('Discovery '+i);
assert.equal(N.list().length,120);
flush();
assert.ok(store.has('uw.notify.v1'));
assert.ok(!store.has('gwanak.notify.v1'));
const restored=boot().N;
assert.equal(restored.list().length,120);
assert.equal(restored.list()[0].act,'quests');
assert.ok(restored.push({title:'New discovery',logOnly:true,silent:true})>restored.list()[1].id);
console.log('15 notification assertions passed');

for(const invalid of ['{','{"log":{},"snd":null,"mute":1}','{"log":[null,{"id":"bad","title":"bad"}]}']){
 store.set("uw.notify.v1",invalid);
 const {N}=boot();
 assert.equal(N.list().length,0);
 assert.ok(N.push({title:"Recovered",type:"reward",silent:true,logOnly:true})>0);
}
