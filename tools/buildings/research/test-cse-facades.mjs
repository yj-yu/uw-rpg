import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {researchProfile,researchPlan,createResearchBuilding} from '../../../assets/buildings/research/cse-facades.mjs';
const world=JSON.parse(fs.readFileSync(new URL('../../../data/world.json',import.meta.url)));
const hits=world.buildings.filter(researchProfile);
assert.deepEqual(hits.map(b=>String(b.id)).sort(),['1491155067','222825541']);
for(const b of hits){
 const before=JSON.stringify(b),p=researchPlan(b);
 assert(p.panels.length>50);assert.equal(JSON.stringify(b),before);
 assert.equal(researchPlan({...b,points:[...b.points].reverse()}).panels.length,p.panels.length);
 for(const a of p.panels){assert([a.x,a.y,a.z,a.w,a.ht,a.d,a.angle].every(Number.isFinite));assert(a.w>0&&a.ht>0&&a.d>0);assert(a.y-a.ht/2>=-.001&&a.y+a.ht/2<=p.h+.001);}
 const m=createResearchBuilding(T,b,12);
 m.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(m);
 assert(!bounds.isEmpty());assert([...bounds.min.toArray(),...bounds.max.toArray()].every(Number.isFinite));
 assert(Math.abs(bounds.min.y)<.001);assert(Math.abs(bounds.max.y-p.h)<.001);
 const xs=p.ring.map(q=>q[0]),zs=p.ring.map(q=>q[1]);
 assert(bounds.min.x>=Math.min(...xs)-.8&&bounds.max.x<=Math.max(...xs)+.8);
 assert(bounds.min.z>=Math.min(...zs)-.8&&bounds.max.z<=Math.max(...zs)+.8);
 assert(m.children.length<=14);assert(m.children.some(c=>c.isInstancedMesh));
 console.log(b.id,p.profile.kind,p.panels.length,'instances',m.children.length,'draw objects');
}
assert.equal(createResearchBuilding(T,{id:222719074,tags:{ref:'LAW'},points:hits[0].points},12),null);
