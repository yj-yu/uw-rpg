// Run with Node 22 and npm install --no-save --no-package-lock three@0.160.1
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {partitionQuadRoads,buildQuadStreets,quadBorderPixels,pavingCoverage} from './paving.mjs';
import {triangleHeight,validateGrid} from '../../systems/terrain.js';
// Junction clipping preserves union area and suppresses identical triangles.
const area=p=>p.reduce((s,q)=>s+Math.abs(q.slice(1,-1).reduce((n,b,i)=>{
 const a=q[0],c=q[i+2];return n+(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
},0))/2,0);
const a=[[0,0],[2,0],[0,2]],b=[[0,0],[2,0],[2,2]];
const cover=pavingCoverage();
assert(Math.abs(area(cover.claim(a))-2)<1e-7);
assert(Math.abs(area(cover.claim(b))-1)<1e-7);
assert.equal(cover.claim(a).length,0);
assert.equal(cover.overlaps,2);
const edge=pavingCoverage();edge.claim(a);
assert(Math.abs(area(edge.claim([[2,0],[2,2],[0,2]]))-2)<1e-7);
const reversed=pavingCoverage();reversed.claim([...a].reverse());
assert(Math.abs(area(reversed.claim(b))-1)<1e-7);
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
assert(geo.userData.clippedOverlapTriangles>0);assert.equal(pos.count,uv.count);assert(uv.array.every(Number.isFinite));let error=0,minLift=Infinity,maxLift=-Infinity;
for(let i=0;i<pos.count;i+=3){
 const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3,y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
 const lift=y-h(x,z);minLift=Math.min(minLift,lift);maxLift=Math.max(maxLift,lift);
 if(i>=geo.groups[1].start)error=Math.max(error,Math.abs(lift-.065));for(let j=i;j<i+3;j++)assert(n.getY(j)>0);
}
assert(error<.002);
assert(minLift>=.053&&minLift<.061&&maxLift<=.067);
assert(result.mesh.material.every(m=>m.map&&m.bumpMap===m.map&&m.bumpScale===.003));
const pixels=quadBorderPixels();assert.equal(pixels.length,64*64*4);assert(pixels[0]<pixels[4*(32*64+32)]);
const fallback=buildQuadStreets(T,new T.Scene(),world,h,null,(t,s,r)=>{assert.equal(r,world.roads);return true});
assert.equal(fallback.quadPavedWays,0);
console.log({ways:result.quadPavedWays,triangles:pos.count/3,clippedOverlapTriangles:geo.userData.clippedOverlapTriangles,centroidResidualMetres:error,minLift,maxLift,mappedTrees:world.trees?.length,mappedRows:world.treeRows?.length});
