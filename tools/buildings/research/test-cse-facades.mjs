import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {researchProfile,researchPlan,createResearchBuilding} from '../../../assets/buildings/research/cse-facades.mjs';
const world=JSON.parse(fs.readFileSync(new URL('../../../data/world.json',import.meta.url)));
const hits=world.buildings.filter(researchProfile);
assert.deepEqual(hits.map(b=>String(b.id)).sort(),['1256658649','1491155067','222825541','522343055']);
for(const b of hits){
 const before=JSON.stringify(b),p=researchPlan(b);
 assert(p.panels.length>50);assert.equal(JSON.stringify(b),before);
 assert.deepEqual(researchPlan({...b,points:[...b.points].reverse()}),p);
 const rotated=[...p.ring.slice(1),p.ring[0],p.ring[1]];
 assert.deepEqual(researchPlan({...b,points:rotated}),p);
 if(p.profile.kind==='allen'){
  const atrium=p.panels.filter(a=>a.mat==='glass'&&Math.abs(a.ht-(p.h/6-.10))<1e-6);
  assert.equal(atrium.length,5);assert.equal(new Set(atrium.map(a=>`${a.x},${a.z}`)).size,1);
  assert(p.panels.some(a=>a.mat==='metal'&&a.d===.56));
 }
 if(p.profile.kind==='gates'){
  const clay=p.panels.filter(a=>/^clay[0-3]$/.test(a.mat));
  for(const a of clay){
   const f=Math.floor(a.y/(p.h/5)),dy=(f%2===1?1:-1)*p.h/5;
   assert(clay.some(q=>q.mat===a.mat&&Math.abs(q.x-a.x)<1e-8&&Math.abs(q.z-a.z)<1e-8&&Math.abs(q.y-a.y-dy)<1e-8));
  }
  assert.equal(new Set(clay.map(a=>a.mat)).size,4);
  assert.equal(p.panels.filter(a=>a.mat==='metal'&&a.d===.075).length,2);
 }
 if(p.profile.kind==='ieb'){
  assert(p.panels.some(a=>a.mat==='iebAccent'));
  assert(p.panels.some(a=>a.mat==='iebTrim'&&a.d>=.48));
  const returns=p.panels.filter(a=>a.mat==='glass'&&a.d===.035&&a.w===.40);
  const popouts=p.panels.filter(a=>a.mat==='iebTrim'&&a.d===.48);
  assert.equal(returns.length,popouts.length*2);
  for(const box of popouts){
   const pair=returns.filter(a=>Math.abs(a.y-box.y)<1e-8&&Math.abs(a.angle-box.angle-Math.PI/2)<1e-8&&Math.hypot(a.x-box.x,a.z-box.z)<2.5);
   assert.equal(pair.length,2);
   const ux=Math.cos(box.angle),uz=-Math.sin(box.angle);
   const sides=pair.map(a=>(a.x-box.x)*ux+(a.z-box.z)*uz);
   assert(sides[0]*sides[1]<0);
  }
 }
 if(p.profile.kind==='lsb'){
  const fins=p.panels.filter(a=>a.mat==='pv');assert(fins.length>=400);assert(fins.every(a=>a.w===.028&&a.d===.52));
  for(const a of fins){assert(Math.sin(a.angle)<-.30&&Math.cos(a.angle)>.30);assert(a.y-a.ht/2>=p.h/3);}
  assert.equal(new Set(fins.map(a=>a.y)).size,4);
 }
 for(const a of p.panels){assert([a.x,a.y,a.z,a.w,a.ht,a.d,a.angle].every(Number.isFinite));assert(a.w>0&&a.ht>0&&a.d>0);assert(a.y-a.ht/2>=-.001&&a.y+a.ht/2<=p.h+.001);}
 const m=createResearchBuilding(T,b,12);
 m.updateMatrixWorld(true);
 assert.equal(m.userData.height,p.h);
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
assert.equal(researchProfile({id:762382399,tags:{ref:'LSB'}}),null);
