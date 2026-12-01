import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const {quadTreeSites,quadRootSegments,createQuadDistrict,replaceQuadTrees}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('./index.js',import.meta.url))).toString('base64'));
const hall=(name,x,z)=>({tags:{name},points:[[x-12,z-25],[x+12,z-25],[x+12,z+25],[x-12,z+25],[x-12,z-25]]});
const w={buildings:[hall('Savery Hall',-38,30),hall('Raitt Hall',-38,-30),hall('Smith Hall',38,30),hall('Miller Hall',38,-30)],roads:[{tags:{highway:'footway'},points:[[0,-90],[0,90]]}],trees:[{point:[-20,10],tags:{species:'Prunus × yedoensis'}},{point:[20,-10],tags:{genus:'Prunus'}},{point:[0,12],tags:{species:'Yoshino cherry'}},{point:[-20,-10],tags:{}},{point:[19,20],tags:{species:'Prunus laurel'}},{point:[-20,10],tags:{species:'Cherry'}},{point:[85,10],tags:{species:'Cherry'}}],treeRows:[{points:[[-20,10],[-20,26]],tags:{genus:'Prunus'}}]};
assert.deepEqual(quadTreeSites(w),[[-20,10],[20,-10]]);
assert.deepEqual(quadTreeSites(w),quadTreeSites(w));
assert.deepEqual(quadTreeSites(w,{blocked:()=>true}),[]);
assert.deepEqual(quadTreeSites({...w,trees:[]}),[]);
assert.deepEqual(quadTreeSites({...w,buildings:w.buildings.slice(0,3)}),[]);
console.log('Mapped node placement fixture passed: no synthetic sites, no duplicate cells, road and species checks');
// Root flares must sit on the supplied terrain without spilling into paths.
const slope=(x,z)=>41+.2*x-.1*z;
const roots=quadRootSegments(10,20,slope,()=>false,.3);
assert.equal(roots.length,10);
for(const [a,b,r] of roots){
 assert([...a,...b,r].every(Number.isFinite));
 assert(Math.hypot(b[0]-10,b[2]-20)<=.671);
}
for(const [,b] of roots.filter((_,i)=>i%2))assert(Math.abs(b[1]-slope(b[0],b[2])-.025)<1e-9);
assert.equal(quadRootSegments(10,20,slope,()=>true,0).length,0);
assert.equal(quadRootSegments(10,20,()=>NaN,()=>false,0).length,0);
assert.equal(quadRootSegments(0,0,x=>x===0?0:NaN,()=>false,.1).length,0);
assert.equal(quadRootSegments(0,0,x=>x===0?0:4,()=>false,.1).length,0);
console.log('Root flares: finite bounds, DEM contact, clearance, invalid height and steep slopes checked');
const worldPath=new URL('../../data/world.json',import.meta.url);
if(existsSync(worldPath)){
 const real=JSON.parse(readFileSync(worldPath,'utf8')),sites=quadTreeSites(real);
 assert(sites.every(p=>real.trees.some(t=>t.point?.[0]===p[0]&&t.point?.[1]===p[1])));
 console.log('Actual mapped, species-tagged Quad sites:',sites.length);
}
let T;
try{T=await import('three')}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;console.log('Three.js geometry test requires npm install three@0.160.1')}
if(T){
 const scene=new T.Scene(),heightAt=(x,z)=>40+x*.04+z*.08;
 const {world,group}=replaceQuadTrees(T,scene,w,{heightAt,season:'spring'});
 assert.equal(group.userData.treeCount,2);assert.equal(group.children.length,3);
 assert.equal(scene.children[0],group);
 const bark=group.children.find(m=>m.name==='Yoshino trunks and branches');
 assert(bark.geometry.attributes.color.count===bark.geometry.attributes.position.count);
 assert.equal(bark.material.vertexColors,true);assert(bark.count>42);assert.equal(w.trees.length,7);assert.equal(world.treeRows.length,0);
 assert(!world.trees.some(t=>t.point[0]===-20&&t.point[1]===10));
 assert(world.trees.some(t=>t.point[0]===-20&&t.point[1]===18));
 assert(world.trees.some(t=>t.point[0]===85&&t.point[1]===10));
 const box=new T.Box3().setFromObject(group);assert(!box.isEmpty());assert(box.min.y>37&&box.max.y>45);
 assert.equal(createQuadDistrict(T,w,{}).userData.treeCount,0);
 assert.equal(createQuadDistrict(T,w,{heightAt,season:'winter'}).children.length,1);
 console.log('Three.js replacement, terrain and geometry checks passed');
}
