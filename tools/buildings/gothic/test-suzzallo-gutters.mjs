import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planCampusSuzzalloRoof,planSuzzalloGutterMesh} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'));
const site=read('data/landmark-sites.json').buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=read('data/world.json').origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const p=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',footprint:rings[0],holes:rings.slice(1)});
assert(p);const mesh=planSuzzalloGutterMesh(p,[-52.057917,-95.2208]);assert(mesh);
assert.equal(mesh.positions.length,120);assert.equal(mesh.indices.length,60);assert.equal(mesh.probes.length,20);
for(let i=0;i<mesh.indices.length;i+=3){const [a,b,c]=[0,1,2].map(k=>mesh.positions.slice(mesh.indices[i+k]*3,mesh.indices[i+k]*3+3));const u=b.map((v,k)=>v-a[k]),v=c.map((v,k)=>v-a[k]);assert(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-5);}
const hole=[[1,0],[1,1],[2,1],[2,0],[1,0]].map(([t,d])=>p.at(t,-d));
assert.equal(planSuzzalloGutterMesh({...p,b:{...p.b,holes:[...p.b.holes,hole]}}),null);
const origin=planSuzzalloGutterMesh(p);for(let i=0;i<mesh.positions.length;i++)assert(Math.abs(mesh.positions[i]+(i%3===0?-52.057917:i%3===2?-95.2208:0)-origin.positions[i])<1e-5);
console.log('Estimated gutter topology, mapped clearance and model datum passed; native support rays and WebGL still required');
