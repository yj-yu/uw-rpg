import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const source=await readFile(new URL('../systems/camera.js',import.meta.url),'utf8');
const {orbitControls}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function fixture(){
 const target=()=>({events:new Map(),addEventListener(n,f){const list=this.events.get(n)||[];list.push(f);this.events.set(n,list)},fire(n,e={}){for(const f of this.events.get(n)||[])f(e)}});
 const win=target(),doc=target(),orientation=target(),canvas=target();
 globalThis.addEventListener=win.addEventListener.bind(win);globalThis.document=doc;globalThis.screen={orientation};
 const captured=new Set();canvas.setPointerCapture=id=>{if(canvas.fail)throw Error('capture unavailable');captured.add(id)};
 canvas.hasPointerCapture=id=>captured.has(id);canvas.releasePointerCapture=id=>{captured.delete(id);canvas.fire('lostpointercapture',{pointerId:id})};
 const state=orbitControls(canvas);
 const send=(n,id,x=0,y=0,type='touch',extra={})=>canvas.fire(n,{pointerId:id,clientX:x,clientY:y,pointerType:type,button:0,buttons:1,...extra});
 return {state,canvas,doc,win,orientation,captured,send};
}
test('capture failure neither throws nor leaves a camera owner',()=>{const f=fixture();f.canvas.fail=true;assert.doesNotThrow(()=>f.send('pointerdown',1));f.send('pointermove',1,50);assert.equal(f.state.yaw,0);f.canvas.fail=false;f.send('pointerdown',2);f.send('pointermove',2,20);assert.equal(f.state.yaw,-.1)});
test('background tab clears capture; foreground requires a new press',()=>{const f=fixture();f.send('pointerdown',1);f.doc.hidden=true;f.doc.fire('visibilitychange');f.doc.hidden=false;f.doc.fire('visibilitychange');f.send('pointermove',1,50);assert.equal(f.state.yaw,0);assert.equal(f.captured.size,0);f.send('pointerdown',2);f.send('pointermove',2,20);assert.equal(f.state.yaw,-.1)});
test('physical screen rotation clears a held pinch',()=>{const f=fixture();f.send('pointerdown',1);f.send('pointerdown',2,100);f.orientation.fire('change');f.send('pointermove',2,200);assert.equal(f.state.distance,14);assert.equal(f.captured.size,0)});
test('window blur and editable focus release camera capture',()=>{const f=fixture();f.send('pointerdown',1);f.win.fire('blur');assert.equal(f.captured.size,0);f.send('pointerdown',2);f.doc.fire('focusin',{target:{closest:()=>true}});f.send('pointermove',2,100);assert.equal(f.state.yaw,0);assert.equal(f.captured.size,0)});
test('two-finger pinch and transition to one-finger orbit remain continuous',()=>{const f=fixture();f.send('pointerdown',1);f.send('pointerdown',2,100);f.send('pointermove',2,200);assert.equal(f.state.distance,7);assert.equal(f.state.yaw,0);f.send('pointerup',2);f.send('pointermove',1,20);assert.equal(f.state.yaw,-.1)});
test('unrelated cancel and third touch cannot steal a pinch',()=>{const f=fixture();f.send('pointerdown',1);f.send('pointerdown',2,100);f.send('pointerdown',3,50);f.send('pointercancel',99);f.send('pointermove',2,200);assert.equal(f.state.distance,7);assert.equal(f.captured.has(3),false)});
test('mouse and touch cannot form a mixed pinch; stale mouse move is ignored',()=>{const f=fixture();f.send('pointerdown',1,0,0,'mouse');f.send('pointerdown',2,100);f.send('pointermove',1,20,0,'mouse');assert.equal(f.state.yaw,-.1);f.send('pointermove',1,90,0,'mouse',{buttons:0});assert.equal(f.state.yaw,-.1);assert.equal(f.state.distance,14)});
test('right mouse button ignored; wheel zoom remains bounded',()=>{const f=fixture();f.send('pointerdown',1,0,0,'mouse',{button:2});f.send('pointermove',1,100,0,'mouse');assert.equal(f.state.yaw,0);for(let i=0;i<20;i++)f.canvas.fire('wheel',{deltaY:300,preventDefault(){}});assert.equal(f.state.distance,120);for(let i=0;i<20;i++)f.canvas.fire('wheel',{deltaY:-300,preventDefault(){}});assert.equal(f.state.distance,4)});
