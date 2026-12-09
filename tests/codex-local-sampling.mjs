import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const source=readFileSync(new URL('../systems/codex-targets.js',import.meta.url),'utf8');
const {appendCodexTargets,CODEX_SITES}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const site=CODEX_SITES[0];
const ring=[[0,0],[10,0],[10,10],[0,10],[0,0]];
function targets(points,blocked=()=>false){
 const world={origin:[-122.3,47.65],buildings:[{id:site.id,tags:{name:site.name},points:ring}],roads:[{id:1,tags:{highway:'footway'},points}]};
 return appendCodexTargets([],world,blocked);
}
test('long OSM segment samples only the local landmark neighborhood',()=>{
 let calls=0;
 const [v]=targets([[-1e9,-5],[1e9,-5]],()=>{calls++;return false});
 assert.ok(v);
 assert.ok(Math.abs(v.x)<1e-6);
 assert.equal(v.z,-5);
 assert.ok(calls<30);
});
test('reverse direction preserves original tie-breaking',()=>{
 const [v]=targets([[1e9,-5],[-1e9,-5]]);
 assert.ok(v);
 assert.ok(Math.abs(v.x-10)<1e-6);
 assert.equal(v.z,-5);
});
test('diagonal with overlapping bounding box but no local intersection',()=>{
 assert.deepEqual(targets([[-50,10],[10,70]]),[]);
});
test('parallel vertical road retains original lattice',()=>{
 const [v]=targets([[-5,-100],[-5,100]]);
 assert.equal(v.x,-5);
 assert.equal(v.z,0);
});
test('blocked first sample does not hide next available sample',()=>{
 const [v]=targets([[-100,-5],[100,-5]],(x,z)=>x<=2);
 assert.equal(v.x,4);
 assert.equal(v.z,-5);
});
test('reject unrepresentable sample count',()=>{
 assert.deepEqual(targets([[-1e20,-5],[1e20,-5]]),[]);
});
