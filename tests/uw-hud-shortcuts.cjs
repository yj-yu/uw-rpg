// Run: node tests/uw-hud-shortcuts.cjs
// Execute the actual capture listener from the HUD adapter with isolated DOM fixtures.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const src=fs.readFileSync(require("node:path").join(__dirname,"../systems/ui/gwanak-hud-adapter.js"),"utf8");
const start=src.indexOf(" const typing=t=>"),end=src.indexOf(' let sig=',start);
assert.ok(start>=0&&end>start);
new vm.Script(src);
let listener,capture,helps=0,dialog=false;
const panels=new Map();
const ctx={document:{querySelector:()=>dialog?{}:null},$:id=>panels.get(id),help:()=>helps++,addEventListener:(type,fn,options)=>{assert.equal(type,"keydown");listener=fn;capture=options;}};
vm.runInNewContext(src.slice(start,end),ctx);
assert.equal(capture,true);
function open(id){panels.set(id,{remove:()=>panels.delete(id)});}
function event(key,extra={}){let stopped=false,prevented=false;listener({key,target:{tagName:"BODY"},preventDefault(){prevented=true},stopImmediatePropagation(){stopped=true},...extra});return [stopped,prevented];}
open("hx-more-ov");assert.deepEqual(event("Escape"),[true,true]);assert.equal(panels.size,0);
open("hx-help-ov");assert.deepEqual(event("Escape"),[true,true]);assert.equal(panels.size,0);
assert.deepEqual(event("Escape"),[false,false]);
assert.deepEqual(event("F1"),[true,true]);assert.equal(helps,1);
assert.deepEqual(event("?"),[true,true]);assert.equal(helps,2);
assert.deepEqual(event("F1",{repeat:true}),[true,true]);assert.equal(helps,2);
for(const mod of ["ctrlKey","metaKey","altKey"])assert.deepEqual(event("F1",{[mod]:true}),[false,false]);
for(const tagName of ["INPUT","TEXTAREA","SELECT"])assert.deepEqual(event("F1",{target:{tagName}}),[false,false]);
assert.deepEqual(event("?",{target:{tagName:"DIV",isContentEditable:true}}),[false,false]);
dialog=true;assert.deepEqual(event("F1"),[false,false]);open("hx-more-ov");assert.deepEqual(event("Escape"),[false,false]);assert.equal(panels.size,1);
dialog=false;assert.deepEqual(event("w"),[false,false]);assert.equal(helps,2);
console.log("UW HUD shortcut regression passed");
