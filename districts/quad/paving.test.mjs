// Run with Node 22 and npm install --no-save --no-package-lock three@0.160.1
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {partitionQuadRoads,buildQuadStreets} from './paving.mjs';
import {triangleHeight,validateGrid} from '../../systems/terrain.js';
const world=JSON.parse(fs.readFileSync(new URL('../../data/world.json',import.meta.url),'utf8'));
const dem=JSON.parse(fs.readFileSync(new URL('../../data/terrain.json',import.meta.url),'utf8'));
const g=dem.grid;validateGrid(g);
const values=Float32Array.from(g.heights),h=(x,z)=>triangleHeight(g,values,x,z);
// Exact grid interface of the renderer; Quad is dry, so no water lowering.
const ground={parameters:{widthSegments:g.nx-1,heightSegments:g.nz-1},attributes:{position:{
 count:g.nx*g.nz,getX:i=>Math.fround(g.x+i%g.nx*g.dx),getZ:i=>Math.fround(g.z+Math.floor(i/g.nx)*g.dz),getY:i=>values[i]}}};
const p=partitionQuadRoads(world);
assert(p.pavers.length>0);assert.equal(p.pavers.length+p.remaining.length,world.roads.length);
assert(p.pavers.every(r=>world.roads.includes(r)));
assert.equal(partitionQuadRoads({...world,origin:[0,0]}).pavers.length,0);
assert.equal(partitionQuadRoads({...world,roads:[{...p.pavers[0],tags:{highway:'steps',surface:'paving_stones'}}]}).pavers.length,0);
const scene=new T.Scene();let calls=0;
const result=buildQuadStreets(T,scene,world,h,ground,(t,s,roads)=>{calls++;assert.deepEqual(roads,p.remaining);return roads.length});
assert.equal(calls,1);assert.equal(result.quadPavedWays,p.pavers.length);
assert.equal(scene.children.length,1);assert.equal(result.mesh.geometry.groups.length,2);
assert.deepEqual(result.mesh.userData.osmWayIds,p.pavers.map(r=>r.id));
const geo=result.mesh.geometry,pos=geo.attributes.position,uv=geo.attributes.uv,n=geo.attributes.normal;
assert.equal(pos.count,uv.count);assert(uv.array.every(Number.isFinite));let error=0;
for(let i=0;i<pos.count;i+=3){
 const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3,y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
 error=Math.max(error,Math.abs(y-h(x,z)-.065));for(let j=i;j<i+3;j++)assert(n.getY(j)>0);
}
assert(error<.002);
const fallback=buildQuadStreets(T,new T.Scene(),world,h,null,(t,s,r)=>{assert.equal(r,world.roads);return true});
assert.equal(fallback.quadPavedWays,0);
console.log({ways:result.quadPavedWays,triangles:pos.count/3,centroidResidualMetres:error,mappedTrees:world.trees?.length,mappedRows:world.treeRows?.length});
