import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {matchesSavery,saveryPlan,createSaveryHall} from '../../../assets/buildings/gothic/savery.mjs';
const fixture=JSON.parse(readFileSync(new URL('./savery-fixture.json',import.meta.url)));
assert.ok(matchesSavery(fixture));
assert.ok(matchesSavery({...fixture,points:[...fixture.points].reverse()}));
const changed=JSON.parse(JSON.stringify(fixture));changed.points[3][0]+=.25;
assert.equal(createSaveryHall(T,changed),null);assert.equal(createSaveryHall(T,{...fixture,id:26447626}),null);
const high=saveryPlan(fixture),low=saveryPlan(fixture,'low');
assert.equal(high.outer.length,31);assert.equal(high.roofs.length,16);assert.equal(high.roofDecks.length,4);assert.equal(high.portals.length,1);assert.ok(high.gables.length>=4);assert.ok(high.rows.length>low.rows.length);
for(const p of [high,low])for(const r of p.rows){assert.ok([r.x,r.y,r.z,r.w,r.h,r.d,r.angle].every(Number.isFinite));assert.ok(r.w>0&&r.h>0&&r.d>0);}
for(const detail of ['high','low']){
 const model=createSaveryHall(T,fixture,{detail});model.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(model);assert.ok(Math.abs(box.min.y)<1e-5);assert.ok(Math.abs(box.max.y-21.2)<1e-5);
 assert.ok(box.min.x>=-69.5&&box.max.x<=16.9&&box.min.z>=-284&&box.max.z<=-185.9);
 const roof=model.getObjectByName('Two inset hipped roofs'),normals=roof.geometry.attributes.normal;
 for(let i=0;i<normals.count;i++)assert.ok(normals.getY(i)>.3);
 model.traverse(m=>{if(m.isMesh){assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));if(m.isInstancedMesh)assert.ok(m.instanceMatrix.array.every(Number.isFinite));}});
}
const foundation=createSaveryHall(T,fixture,{foundationDepth:2});assert.ok(Math.abs(new T.Box3().setFromObject(foundation).min.y+2)<1e-5);

// Front-facing rays verify that the projecting entrance pavilion does not hide
// the upper glazing, and that the principal gable has actual visible glazing.
for(const detail of ['high','low']){
 const p=saveryPlan(fixture,detail),port=p.portals[0],model=createSaveryHall(T,fixture,{detail});
 model.updateMatrixWorld(true);
 const n=new T.Vector3(Math.sin(port.angle),0,Math.cos(port.angle));
 for(const y of [12.6,17.46]){
  const ray=new T.Raycaster(new T.Vector3(port.origin[0],y,port.origin[1]).addScaledVector(n,3),n.clone().negate());
  const hit=ray.intersectObject(model,true)[0];
  assert.equal(hit?.object.name,'savery:glass',detail+' visible glazing at '+y);
 }
 assert.equal(p.rows.filter(r=>r.role==='portal-cornice').length,3);
 assert.equal(p.rows.filter(r=>r.role==='portal-jamb').length,2);
 assert.equal(p.rows.filter(r=>r.role==='portal-relief').length,detail==='high'?6:0);
}

console.log('Savery geometry checks passed');

// Both sides of the nested portal have three distinct stone depths before the door.
for(const detail of ['high','low']){
 const p=saveryPlan(fixture,detail),port=p.portals[0],model=createSaveryHall(T,fixture,{detail});
 model.updateMatrixWorld(true);
 const n=new T.Vector3(Math.sin(port.angle),0,Math.cos(port.angle));
 const u=new T.Vector3(Math.cos(port.angle),0,-Math.sin(port.angle));
 for(const sign of [-1,1]){
  let previous=Infinity;
  for(const [frac,name] of [[0,'Inset entrance'],[.3275,'Inner portal reveal'],[.3725,'Outer portal reveal'],[.4475,'Pointed portal surround']]){
   const ray=new T.Raycaster(new T.Vector3(port.origin[0],3.3,port.origin[1]).addScaledVector(n,3).addScaledVector(u,port.w*frac*sign),n.clone().negate());
   const hit=ray.intersectObject(model,true)[0];
   assert.equal(hit?.object.name,name);
   assert.ok(hit.distance<previous-.02,'Portal reveal must step toward the exterior');
   previous=hit.distance;
  }
 }
}
console.log('Savery layered portal ray checks passed');

// Broad low-slope roof centres are bounded by shared slate edges, not floating slabs.
for(const detail of ['high','low']){
 const p=saveryPlan(fixture,detail),model=createSaveryHall(T,fixture,{detail});
 model.updateMatrixWorld(true);
 assert.equal(p.roofs.length,16);assert.equal(p.roofDecks.length,4);
 const deck=model.getObjectByName('Low-slope roof centres');
 assert.ok(deck);assert.equal(deck.geometry.attributes.position.count,12);
 assert.notEqual(deck.material,model.getObjectByName('Two inset hipped roofs').material);
 for(let i=0;i<deck.geometry.attributes.normal.count;i++)assert.ok(deck.geometry.attributes.normal.getY(i)>.999);
 const key=a=>a.map(x=>x.toFixed(6)).join(',');
 const edge=(a,b)=>[key(a),key(b)].sort().join('|');
 const counts=faces=>{const m=new Map();for(const tri of faces)for(let i=0;i<3;i++){const k=edge(tri[i],tri[(i+1)%3]);m.set(k,(m.get(k)??0)+1);}return m;};
 const slopes=counts(p.roofs),flat=counts(p.roofDecks);
 let seams=0;
 for(const [k,n] of flat)if(n===1){assert.equal(slopes.get(k),1);seams++;}
 assert.equal(seams,8);
 for(const tri of p.roofDecks){
  const center=new T.Vector3(...tri[0]).add(new T.Vector3(...tri[1])).add(new T.Vector3(...tri[2])).multiplyScalar(1/3);
  const ray=new T.Raycaster(center.clone().add(new T.Vector3(0,10,0)),new T.Vector3(0,-1,0));
  const hit=ray.intersectObject(model,true)[0];
  assert.equal(hit?.object.name,'Low-slope roof centres');
  assert.ok(Math.abs(hit.point.y-p.ridge)<1e-4);
 }
}
console.log('Savery low-slope roof centre checks passed');
