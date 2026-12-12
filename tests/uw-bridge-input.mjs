import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// Browser .js modules are loaded through a data URL with their two unrelated
// imports removed for a dependency-free Node test of the actual bridge source.
const source=await readFile(new URL('../systems/ui/uw-bridge.js',import.meta.url),'utf8');
const {campusEditor,campusInputPaused,ignoreCampusShortcut}=await import('data:text/javascript,'+encodeURIComponent(source.replace(/^import .*;\n/gm,'')));
const w={uiPaused:false};
let overlay=false,edit=false,drag=false;
const doc={querySelector(s){assert.equal(s,'dialog[open],#hx-more-ov:not([hidden]),#hx-help-ov:not([hidden])');return overlay?{}:null},body:{classList:{contains(s){if(s==='pn-drag-any')return drag;assert.equal(s,'pn-edit');return edit}}}};
const event={code:'KeyV',target:{closest:()=>null}};
assert.equal(campusInputPaused(w,doc),false);
assert.equal(ignoreCampusShortcut(event,w,doc),false);
assert.equal(ignoreCampusShortcut({...event,code:'KeyO'},w,doc),false);
for(const flag of ['defaultPrevented','repeat','isComposing','ctrlKey','metaKey','altKey']){
 assert.equal(ignoreCampusShortcut({...event,[flag]:true},w,doc),true,flag);
}
assert.equal(ignoreCampusShortcut({...event,keyCode:229},w,doc),true);
assert.equal(campusEditor({isContentEditable:true}),true);
assert.equal(campusEditor({closest:s=>s.includes('textarea')?{}:null}),true);
assert.equal(campusEditor(null),false);
assert.equal(ignoreCampusShortcut({...event,target:{isContentEditable:true}},w,doc),true);
assert.equal(ignoreCampusShortcut({...event,target:{closest:()=>({})}},w,doc),true);
w.uiPaused=true;assert.equal(ignoreCampusShortcut(event,w,doc),true);w.uiPaused=false;
overlay=true;assert.equal(campusInputPaused(w,doc),true);assert.equal(ignoreCampusShortcut(event,w,doc),true);overlay=false;
edit=true;assert.equal(campusInputPaused(w,doc),true);assert.equal(ignoreCampusShortcut(event,w,doc),true);edit=false;
assert.equal(ignoreCampusShortcut(event,w,doc),false);
drag=true;assert.equal(campusInputPaused(w,doc),true);drag=false;
w.phoneChat={opened:true};assert.equal(campusInputPaused(w,doc),true);w.phoneChat.opened=false;
globalThis.Notify={isOpen:true};assert.equal(campusInputPaused(w,doc),true);delete globalThis.Notify;
assert.equal(campusInputPaused(w,doc),false);
assert.match(source,/get paused\(\)\{return campusInputPaused\(w,document\)\}/);
assert.match(source,/focusin',e=>\{if\(campusEditor\(e.target\)\|\|campusInputPaused\(w,document\)\)keys.clear\(\)/);
assert.match(source,/keydown',e=>\{if\(ignoreCampusShortcut\(e,w,document\)\)return;/);
console.log('UW bridge input ownership: pass');
