// Exercise the actual Gwanak-derived map handlers with a minimal canvas event harness.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const source=readFileSync(new URL('../systems/ui/gwanak-menu-adapter.js',import.meta.url),'utf8');
const a=source.indexOf(' const pts=new Map();let pan=null,pin=null;');
const z=source.indexOf('\n function select(b,center)',a);
assert.ok(a>=0&&z>a);
const snippet=source.slice(a,z).replace(/\n }\n\s*function zoom/,'\n function zoom');
const factory=new Function('mc','view','named','select','draw','let resetMapPointers; '+snippet+'; return {reset:resetMapPointers,zoom};');
function harness(){
  const events={},view={cx:0,cz:0,s:1};
  let selected=0;
  const mc={addEventListener:(n,f)=>events[n]=f,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:200,height:200})};
  const api=factory(mc,view,[{c:[0,0],b:{}}],()=>selected++,()=>{});
  const send=(n,id,x,y,extra={})=>events[n]({pointerId:id,clientX:x,clientY:y,pointerType:'touch',preventDefault(){},deltaY:-1,...extra});
  return {view,send,api,count:()=>selected};
}
test('single tap selects a named place',()=>{const h=harness();h.send('pointerdown',1,100,100);h.send('pointerup',1,100,100);assert.equal(h.count(),1)});
test('two fingers with no motion do not select',()=>{const h=harness();h.send('pointerdown',1,90,100);h.send('pointerdown',2,110,100);h.send('pointerup',2,110,100);h.send('pointerup',1,90,100);assert.equal(h.count(),0)});
test('pinch uses initial ratio and remaining finger pans without jumping',()=>{const h=harness();h.send('pointerdown',1,90,100);h.send('pointerdown',2,110,100);h.send('pointermove',2,130,100);assert.equal(h.view.s,2);h.send('pointerup',2,130,100);h.send('pointermove',1,94,100);assert.equal(h.view.cx,-2);h.send('pointerup',1,94,100);assert.equal(h.count(),0)});
test('map reset ignores stale pointer release',()=>{const h=harness();h.send('pointerdown',1,100,100);h.api.reset();h.send('pointerup',1,100,100);assert.equal(h.count(),0)});
test('wheel retains the world point beneath cursor',()=>{const h=harness();const before=h.view.cx+50/h.view.s;h.send('wheel',0,150,100);assert.ok(Math.abs(before-(h.view.cx+50/h.view.s))<1e-9)});
test('cancel and capture loss do not select',()=>{const h=harness();for(const ev of ['pointercancel','lostpointercapture']){h.send('pointerdown',1,100,100);h.send(ev,1,100,100);h.send('pointerup',1,100,100)}assert.equal(h.count(),0)});
test('secondary mouse button does not select',()=>{const h=harness();h.send('pointerdown',1,100,100,{pointerType:'mouse',button:2});h.send('pointerup',1,100,100);assert.equal(h.count(),0)});
test('map close and reopen reset gesture state',()=>{assert.match(source,/function closeMap\(\)\{if\(mapEl&&!mapEl.hidden\)\{resetMapPointers\(\)/);assert.match(source,/if\(!mapEl\)buildMap\(\);resetMapPointers\(\);mapEl.hidden=false/)});
