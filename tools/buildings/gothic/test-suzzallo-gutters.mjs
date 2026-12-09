import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planCampusSuzzalloRoof,planSuzzalloGutterMesh,fitSuzzalloGutterSupport,compactSuzzalloGutterMesh} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'));
const site=read('data/landmark-sites.json').buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=read('data/world.json').origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const p=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',footprint:rings[0],holes:rings.slice(1)});
assert(p);const mesh=planSuzzalloGutterMesh(p,[-52.057917,-95.2208]);assert(mesh);
assert.equal(mesh.positions.length,336);assert.equal(mesh.indices.length,168);assert.equal(mesh.probes.length,20);
for(let i=0;i<mesh.indices.length;i+=3){const [a,b,c]=[0,1,2].map(k=>mesh.positions.slice(mesh.indices[i+k]*3,mesh.indices[i+k]*3+3));const u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);assert(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-5);}
const hole=[[1,0],[1,1],[2,1],[2,0],[1,0]].map(([t,d])=>p.at(t,-d));
assert.equal(planSuzzalloGutterMesh({...p,b:{...p.b,holes:[...p.b.holes,hole]}}),null);
const origin=planSuzzalloGutterMesh(p);for(let i=0;i<mesh.positions.length;i++)assert(Math.abs(mesh.positions[i]+(i%3===0?-52.057917:i%3===2?-95.2208:0)-origin.positions[i])<1e-5);
console.log('Estimated gutter topology, mapped clearance and model datum passed; native support rays and WebGL still required');

// Exact-position weld is for validation only: retain flat face normals at folds.
for(let side=0;side<2;side++){
  const edges=new Map();let volume=0;
  for(let i=side*84;i<(side+1)*84;i+=3){
    const points=[0,1,2].map(k=>Array.from(mesh.positions.slice(mesh.indices[i+k]*3,mesh.indices[i+k]*3+3)));
    const [a,b,c]=points;
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    for(let j=0;j<3;j++){
      const a=points[j].join(','),b=points[(j+1)%3].join(','),forward=a<b,key=forward?a+'|'+b:b+'|'+a;
      const e=edges.get(key)||[0,0];e[0]++;e[1]+=forward?1:-1;edges.set(key,e);
    }
  }
  for(const [count,balance] of edges.values()){assert.equal(count,2);assert.equal(balance,0);}
  assert(volume>.015&&volume<.04);
}
assert(Math.min(...Array.from(mesh.positions).filter((v,i)=>i%3===1))>20.401);
console.log('Closed gutter sheet topology, outward winding and native slab clearance passed');

// Compare the actual fitted draw stream, including analytic hard-face normals.
const fit=fitSuzzalloGutterSupport(mesh,[...Array(10).fill(20.423),...Array(10).fill(20.378)]);
assert(fit);const compact=compactSuzzalloGutterMesh(mesh,fit.positions);assert(compact);
assert.equal(compact.positions.length,288);assert.equal(compact.indices.length,mesh.indices.length);
for(let i=0;i<mesh.indices.length;i++)for(let j=0;j<3;j++){
  assert.equal(compact.positions[3*compact.indices[i]+j],fit.positions[3*mesh.indices[i]+j]);
  assert.equal(compact.normals[3*compact.indices[i]+j],mesh.normals[3*mesh.indices[i]+j]);
}
for(let i=0;i<compact.indices.length;i+=3){
  const [a,b,c]=[0,1,2].map(k=>Array.from(compact.positions.slice(3*compact.indices[i+k],3*compact.indices[i+k]+3)));
  const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]);
  const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const normal=compact.normals.slice(3*compact.indices[i],3*compact.indices[i]+3);
  assert(cross.reduce((s,x,k)=>s+x*normal[k],0)/Math.hypot(...cross)>.99999);
}
assert.equal(compactSuzzalloGutterMesh({...mesh,normals:new Float32Array(336)},fit.positions),null);
assert.equal(compactSuzzalloGutterMesh(mesh,new Float32Array(3)),null);
console.log('Analytic gutter normals and exact indexed corner stream passed');
