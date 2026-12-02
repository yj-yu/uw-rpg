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

// A DEM ridge inside a storefront bay must raise its level sill.
const fixture={id:1,a:[0,0],q:[2.9,0],n:[0,-1],len:2.9,center:[0,5],h:8};
const ridge=(x,z)=>z===5?0:Math.max(0,1.1-Math.abs(x-1.21)*2);
const rv=storefrontVertices([fixture],ridge);
assert.equal(rv.ids.length,1);
let glassMin=Infinity;
for(let i=0;i<rv.positions.length;i+=3)if(rv.colors[i]===.16)glassMin=Math.min(glassMin,rv.positions[i+1]);
assert.ok(glassMin>=1.59);
assert.deepEqual(storefrontVertices([fixture],(x,z)=>z===5?0:5).ids,[]);
const reverse={...fixture,a:fixture.q,q:fixture.a};
assert.equal(storefrontVertices([reverse],ridge).positions.length,rv.positions.length);
for(const p of [...plans,fixture,reverse]){
 const a=storefrontVertices([p],p===fixture||p===reverse?ridge:h);
 for(let i=0;i<a.positions.length;i+=9){
  const [x,y,z,X,Y,Z,U,V,W]=a.positions.slice(i,i+9);
  const nx=(Y-y)*(W-z)-(Z-z)*(V-y),nz=(X-x)*(V-y)-(Y-y)*(U-x);
  assert.ok((nx*p.n[0]+nz*p.n[1])/Math.hypot(nx,nz)>.999999);
 }
}


// A clear midpoint does not prove the entire frontage is visible.
// Non-closed neighboring footprint rings must retain their last vertex.
const partialWorld={origin:[-122.308,47.655],roads:[{id:10,tags:{name:'University Way NE',highway:'secondary'},points:[[-20,-12],[32,-12]]}],buildings:[{id:1,tags:{building:'retail'},points:[[0,0],[12,0],[12,8],[0,8],[0,0]]}]};
const blocker={id:2,tags:{building:'yes'},points:[[0,-6],[3,-6],[3,-3],[0,-3]]};
const clear=planStorefronts(partialWorld);
const withBlocker=points=>planStorefronts({...partialWorld,buildings:[...partialWorld.buildings,{...blocker,points}]});
const partial=withBlocker(blocker.points);
assert.deepEqual(clear[0].visibleBays,[0,1,2,3]);
assert.deepEqual(partial[0].visibleBays,[1,2,3]);
assert.ok(storefrontVertices(partial,()=>0).positions.length<storefrontVertices(clear,()=>0).positions.length);
assert.deepEqual(withBlocker([[-1,-6],[13,-6],[13,-3],[-1,-3],[-1,-6]]),[]);
assert.deepEqual(withBlocker([[-1,-1],[13,-1],[13,1],[-1,1],[-1,-1]]),[]);


// A hollow in the terrain must not leave a storefront hanging beneath the
// straight lower edge of its existing batched wall.
const hollow={id:3,a:[0,0],q:[4.9,0],n:[0,-1],len:4.9,center:[2.45,5],h:8};
const hollowHeight=(x,z)=>z===0?1.1:0;
const hv=storefrontVertices([hollow],hollowHeight);
assert.deepEqual(hv.ids,[3]);
assert.ok(hv.positions.filter((_,i)=>i%3===1).every(y=>y>=.81-1e-9));
assert.deepEqual(storefrontVertices([hollow],(x,z)=>z===0?NaN:0).ids,[]);
const tiltHeight=(x,z)=>z===0?.2+x*.2:0;
const tv=storefrontVertices([hollow],tiltHeight);
assert.deepEqual(tv.ids,[3]);
for(let i=0;i<tv.positions.length;i+=3){
 const [x,y]=tv.positions.slice(i,i+2);
 assert.ok(y>=.2+x*.2-.29-1e-9);
}
