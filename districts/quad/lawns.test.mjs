// Node 22; npm install --no-save --no-package-lock three@0.160.1
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {triangleHeight,validateGrid} from '../../systems/terrain.js';
import {partitionQuadLawns,buildQuadLandcover,lawnPixels} from './lawns.mjs';
const world=JSON.parse(fs.readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
const dem=JSON.parse(fs.readFileSync(new URL('../../data/terrain.json',import.meta.url),'utf8'));
const g=dem.grid;validateGrid(g);
const values=Float32Array.from(g.heights),height=(x,z)=>triangleHeight(g,values,x,z);
const ground={parameters:{widthSegments:g.nx-1,heightSegments:g.nz-1},attributes:{position:{
 count:g.nx*g.nz,getX:i=>Math.fround(g.x+i%g.nx*g.dx),getZ:i=>Math.fround(g.z+Math.floor(i/g.nx)*g.dz),getY:i=>values[i]}}};
const p=partitionQuadLawns(world);
assert(p.lawns.length>0);assert.equal(p.park.id,253552729);
assert.equal(p.remaining.length+p.lawns.length+1,world.areas.length);
assert(p.lawns.every(a=>world.areas.includes(a)&&!p.remaining.includes(a)));
assert.equal(partitionQuadLawns({...world,origin:[0,0]}).lawns.length,0);
assert.equal(partitionQuadLawns({...world,areas:p.remaining}).lawns.length,0);
const scene=new T.Scene();let calls=0;
const result=buildQuadLandcover(T,scene,world,height,()=>false,ground,(t,s,d,h,b,gr)=>{
 calls++;assert.equal(d.roads,world.roads);assert.equal(d.trees,world.trees);assert.equal(d.treeRows,world.treeRows);
 assert.deepEqual(d.areas,p.remaining);assert.equal(gr,ground);return {ok:true};
});
assert.equal(calls,1);assert.equal(result.quadLawns,p.lawns.length);assert.equal(scene.children.length,1);
assert.deepEqual(result.mesh.userData.osmAreaIds,p.lawns.map(a=>a.id));
const geo=result.mesh.geometry,pos=geo.attributes.position,uv=geo.attributes.uv,idx=geo.index;
assert.equal(pos.count,uv.count);assert(uv.array.every(Number.isFinite));assert(idx.count>0);
let residual=0;
for(let i=0;i<idx.count;i+=3){
 const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
 const x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3,y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3;
 residual=Math.max(residual,Math.abs(y-height(x,z)-.045));
 const winding=(pos.getX(b)-pos.getX(a))*(pos.getZ(c)-pos.getZ(a))-(pos.getZ(b)-pos.getZ(a))*(pos.getX(c)-pos.getX(a));
 assert(winding<0);
}
assert(residual<.002);assert(result.mesh.material.map===result.mesh.material.bumpMap);
assert.deepEqual(lawnPixels(),lawnPixels());assert.equal(lawnPixels().length,64*64*4);
const fallback=buildQuadLandcover(T,new T.Scene(),world,height,()=>false,null,(t,s,d)=>{assert.equal(d,world);return true});
assert.equal(fallback.quadLawns,0);assert.equal(fallback.mesh,null);
console.log({lawns:result.quadLawns,triangles:idx.count/3,centroidResidualMetres:residual,mappedTrees:world.trees?.length,mappedRows:world.treeRows?.length});
