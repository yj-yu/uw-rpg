const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const hud = read('systems/ui/gwanak-hud-adapter.js');
const bridge = read('systems/ui/uw-bridge.js');
function el(tag) {
 return {tag,children:[],attrs:{},hidden:false,textContent:'',
  append(...nodes){this.children.push(...nodes);},
  setAttribute(k,v){this.attrs[k]=v;},
  before(node){this.beforeNode=node;}
 };
}
const UWRPG = {};
vm.runInNewContext(hud,{UWRPG,document:{createElement:el}});
const list=el('div');let opened=0;
const update=UWRPG.makeDispatchObjective(list,()=>opened++);
const row=list.beforeNode,[icon,tx,button]=row.children,[title,sub,meta]=tx.children;
assert.equal(row.hidden,true);
assert.equal(update(null),false);
assert.equal(update({title:'Poster Panic',next:'The Quad',pickedUp:false,remaining:150}),true);
assert.equal(row.hidden,false);
assert.equal(title.textContent,'Pickup: The Quad');
assert.equal(meta.textContent,'Timer starts at pickup');
assert.equal(sub.textContent,'Poster Panic');
update({title:'Poster Panic',next:'The HUB',pickedUp:true,remaining:61.1});
assert.equal(title.textContent,'Next: The HUB');
assert.equal(meta.textContent,'1:02 remaining');
update({title:'Poster Panic',next:'The HUB',pickedUp:true,remaining:0});
assert.equal(meta.textContent,'0:00 remaining');
assert.equal(list.beforeNode,row);
assert.equal(row.children[2],button);
button.onclick();
assert.equal(opened,1);
assert.equal(button.attrs['aria-label'],'Open campus dispatch');
update(null);
assert.equal(row.hidden,true);
assert.match(bridge,/getActiveDispatch:\s*\(\)=>progress\.job/);
assert.match(hud,/dispatchObjective\(UWRPG\.getActiveDispatch\?\.\(\)\)/);
assert.match(hud,/slice\(0,active\?2:3\)/);
assert.match(hud,/!active&&i===0/);
assert.match(hud,/!next\.length&&!active/);
console.log('20 dispatch objective checks passed');
