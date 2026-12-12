// Run: node --test tests/snu-panel-input.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const panels=readFileSync(require('node:path').join(__dirname,'../systems/ui/gwanak-panels.js'),'utf8');
const bridge=readFileSync(require('node:path').join(__dirname,'../systems/ui/uw-bridge.js'),'utf8');
function boot(keys,legacy){
 const classes=new Set(),listeners={};
 const element=()=>({classList:{contains:n=>classes.has(n),toggle:(n,on)=>on?classes.add(n):classes.delete(n),remove:n=>classes.delete(n)},style:{},setAttribute(){},appendChild(){},querySelector(){return {}},hidden:false});
 const body=element(),document={body,head:element(),getElementById:()=>null,createElement:element,addEventListener(){}};
 const window={UWRPG:keys===undefined?undefined:{keys},__g:legacy?{keys:legacy}:undefined};
 const run=new Function('window','document','matchMedia','localStorage','addEventListener','setInterval','setTimeout','clearInterval','clearTimeout',panels);
 run(window,document,()=>({matches:false}),{getItem:()=>null},(n,f)=>{(listeners[n]??=[]).push(f)},()=>1,()=>1,()=>{},()=>{});
 return {api:window.Panels,classes,listeners};
}
test('entering SNU edit mode clears UW Set keys',()=>{const keys=new Set(['w','arrowup']);const x=boot(keys);x.api.edit(true);assert.equal(keys.size,0);assert.equal(x.api.editing,true);x.api.edit(false);assert.equal(x.api.editing,false);});
test('SNU legacy object key map remains compatible',()=>{const keys={w:true,a:true};boot(undefined,keys).api.edit(true);assert.deepEqual(keys,{w:false,a:false});});
test('missing input provider does not break edit mode',()=>{assert.doesNotThrow(()=>boot().api.edit(true));});
test('keyboard movement is consumed in edit and drag modes',()=>{const x=boot(new Set());for(const cls of ['pn-edit','pn-drag-any']){x.classes.clear();x.classes.add(cls);let stopped=0,prevented=0;x.listeners.keydown[0]({key:'w',target:{tagName:'BODY'},stopImmediatePropagation(){stopped++},preventDefault(){prevented++}});assert.equal(stopped,1);assert.equal(prevented,1);}});
test('bridge pauses simulation during layout edit or drag',()=>{const m=bridge.match(/get paused\(\)\{return ([^\n]+?)\},update\(t\)/);assert.ok(m);const guard=bridge.slice(bridge.indexOf('function campusInputPaused'),bridge.indexOf('export function ignoreCampusShortcut'));const paused=new Function('w','document',guard+';return '+m[1]);for(const [edit,drag,dialog,ui,want] of [[false,false,false,false,false],[true,false,false,false,true],[false,true,false,false,true],[false,false,true,false,true],[false,false,false,true,true]]){const document={querySelector:()=>dialog?{}:null,body:{classList:{contains:n=>n==='pn-edit'?edit:drag}}};assert.equal(paused({uiPaused:ui},document),want);}});
