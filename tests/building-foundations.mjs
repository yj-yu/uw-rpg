import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createBuildingBatches,footprintFoundation} from '../systems/building-batches.js';

const points=[[0,0],[12,0],[12,8],[0,8]];
const dip=(x,z)=>z===0?Math.abs(x-4):8;
test('foundation math: interior edge depression, flat ground, winding and closing point',()=>{
 assert.equal(footprintFoundation(points,dip),-.3);
 assert.equal(footprintFoundation(points,()=>5),4.7);
 assert.equal(footprintFoundation(points.slice().reverse(),dip),-.3);
 assert.equal(footprintFoundation([...points,points[0]],dip),-.3);
 assert.equal(footprintFoundation(points,(x,z)=>x-z),-8.3);
 assert.ok(Math.min(dip(...points[0]),dip(...points[1]))-.3>dip(4,0));
});
test('actual Three.js batched wall and roof on a sloped footprint',async()=>{
 const T=await import('three');
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({fillRect(){}})})};
 try{
  const scene=new T.Scene();
  const b={id:1,points:[...points,points[0]],tags:{}};
  const batch=createBuildingBatches(T,scene,dip);
  batch.add(b,12);assert.equal(batch.finish(),1);
  assert.equal(scene.children.length,2);
  const wall=scene.children[0].geometry.attributes.position;
  const roof=scene.children[1].geometry.attributes.position;
  assert.equal(wall.count,24);
  for(let i=0;i<wall.count;i++)assert.ok(Math.abs(wall.getY(i)-(i%6===0||i%6===2||i%6===3?-.3:20))<1e-5);
  for(let i=0;i<roof.count;i++)assert.equal(roof.getY(i),20);
  assert.equal(scene.children[0].geometry.attributes.uv.count,wall.count);
  assert.deepEqual(b.points,[...points,points[0]]);
 }finally{globalThis.document=previous;}
});
test('Seattle checked-in DEM: sampled foundation covers real OSM wall stations',()=>{
 const world=JSON.parse(readFileSync(new URL('../data/world.json',import.meta.url)));
 const {grid:g}=JSON.parse(readFileSync(new URL('../data/terrain.json',import.meta.url)));
 const h=(x,z)=>{
  const u=Math.max(0,Math.min(g.nx-1,(x-g.x)/g.dx)),v=Math.max(0,Math.min(g.nz-1,(z-g.z)/g.dz));
  const i=Math.min(g.nx-2,Math.floor(u)),j=Math.min(g.nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*g.nx+i;
  const [nw,ne,sw,se]=[g.heights[k],g.heights[k+1],g.heights[k+g.nx],g.heights[k+g.nx+1]];
  return a+b<=1?nw+(ne-nw)*a+(sw-nw)*b:se+(sw-se)*(1-a)+(ne-se)*(1-b);
 };
 assert.deepEqual(world.origin,[-122.308,47.655]);
 assert.equal(g.verticalDatum,'NAVD88');
 // OSM way 222712286 was an endpoint-only raw-DEM gap candidate.
 const b=world.buildings.find(b=>String(b.id)==='222712286');
 assert.ok(b);
 const ring=b.points.slice();
 if(ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1])ring.pop();
 const bottom=footprintFoundation(ring,h);
 let oldGap=0;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/4));
  for(let j=0;j<=n;j++){
   const t=j/n,y=h(a[0]+(q[0]-a[0])*t,a[1]+(q[1]-a[1])*t);
   oldGap=Math.max(oldGap,h(...a)+(h(...q)-h(...a))*t-.3-y);
   assert.ok(bottom<=y-.3+1e-8);
  }
 }
 assert.ok(oldGap>1,'Expected an endpoint-only wall gap in checked-in raw DEM');
 console.log('OSM way',b.id,'raw DEM gap at sample stations:',oldGap.toFixed(3),'m; foundation:',bottom.toFixed(3),'m');
});
