import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planStorefronts,storefrontVertices,addStorefronts} from './storefronts.mjs';
// The shared terrain file is ESM served to browsers; the data URL imports the exact module in Node without changing the project's package type.
const {triangleHeight,validateGrid}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('../../systems/terrain.js',import.meta.url),'utf8')).toString('base64'));
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const world=read('../../data/world.json'),dem=read('../../data/terrain.json');
validateGrid(dem.grid);
assert.deepEqual(dem.origin,world.origin);
const h=(x,z)=>triangleHeight(dem.grid,dem.grid.heights,x,z);
const plans=planStorefronts(world),v=storefrontVertices(plans,h);
assert.ok(plans.length>0);assert.ok(v.ids.length>0);
assert.equal(v.positions.length,v.colors.length);assert.equal(v.positions.length%9,0);
assert.ok(v.positions.every(Number.isFinite));
assert.equal(new Set(plans.map(p=>p.id)).size,plans.length);
assert.ok(plans.every(p=>p.dist>=6&&p.dist<=32));
assert.deepEqual(planStorefronts({...world,origin:[127,36]}),[]);
assert.deepEqual(planStorefronts({...world,roads:[]}),[]);
assert.deepEqual(storefrontVertices(plans,()=>NaN).ids,[]);
assert.ok(v.ids.every(id=>plans.some(p=>p.id===id)));
assert.ok(plans.every(p=>Math.abs(Math.hypot(...p.n)-1)<1e-9));
// Real Three.js geometry smoke test when installed for review.
if(process.argv.includes('--three')){
 const T=await import('three'),scene=new T.Scene();
 const r=addStorefronts(T,scene,world,h);
 assert.equal(r.count,v.ids.length);assert.ok(r.mesh.geometry.boundingSphere.radius>0);
 assert.equal(scene.children.length,1);
}
console.log(JSON.stringify({planned:plans.length,rendered:v.ids.length,triangles:v.positions.length/9}));
