import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {raittPlan,createRaittHall} from '../../../assets/buildings/gothic/raitt.mjs';
import {raittSlateCourses} from '../../../assets/buildings/gothic/raitt-slate.mjs';
const fixture=JSON.parse(readFileSync(new URL('./raitt-fixture.json',import.meta.url),'utf8'));
const plan=raittPlan(fixture);
assert.ok(plan);
assert.equal(plan.outer.length,17);
assert.ok(raittPlan({...fixture,points:[...fixture.points].reverse()}));
assert.equal(raittPlan({...fixture,id:26447622}),null);
assert.equal(raittPlan({...fixture,points:fixture.points.map(([x,z])=>[x+1,z])}),null);
assert.ok(plan.rows.every(r=>[r.x,r.y,r.z,r.w,r.h,r.d,r.angle].every(Number.isFinite)&&r.w>0&&r.h>0&&r.d>0&&r.y-r.h/2>=-1e-8));
assert.equal(plan.faces.length,6);
assert.equal(plan.arches.length,4);
assert.deepEqual(plan.arches.slice(0,3).map(a=>a.aperture.w),[2.98,2.70,2.43]);
const slate=raittSlateCourses(plan);
assert.ok(slate.tiles>1000&&slate.tiles<10000);
assert.equal(slate.positions.length,slate.shades.length*3);
assert.equal(slate.positions.length%9,0);
assert.ok(slate.positions.every(Number.isFinite));
assert.ok(slate.positions.every((v,i)=>i%3!==1||v<=plan.ridge+1e-8));
// Fine glazing grids: each full-size window has three lights and 7 cames per light.
const leads=plan.rows.filter(r=>r.role.startsWith('came-'));
const vertical=leads.filter(r=>r.role==='came-vertical'), horizontal=leads.filter(r=>r.role==='came-horizontal');
assert.equal(vertical.length,150);
assert.equal(horizontal.length,375);
assert.ok(leads.every(r=>r.mat==='lead'&&r.w>0&&r.h>0&&r.d>0));
const glazing=plan.rows.filter(r=>r.role==='glazing');
for(const row of leads){
  const candidates=glazing.filter(g=>{
    if(g.angle!==row.angle)return false;
    const dx=row.x-g.x,dz=row.z-g.z;
    const tangent=dx*Math.cos(g.angle)-dz*Math.sin(g.angle);
    const normal=dx*Math.sin(g.angle)+dz*Math.cos(g.angle);
    return Math.abs(normal-.047)<1e-6&&Math.abs(tangent)+row.w/2<=g.w/2+1e-6&&Math.abs(row.y-g.y)+row.h/2<=g.h/2+1e-6;
  });
  assert.equal(candidates.length,1,'each came must lie in one glazing panel');
  const g=candidates[0];
  assert.ok(Math.abs(row.y-g.y-g.h*.26)>=row.h/2+.065-1e-6,'no came crosses the stone transom');
}
assert.equal(new Set(leads.map(r=>JSON.stringify(r))).size,leads.length);

// Stepped gable uses solid geometry and stays inside the existing height envelope.
assert.equal(plan.gable.coping.length,8);
assert.equal(plan.rows.filter(r=>r.role.startsWith('gable-')).length,8);
assert.ok(plan.gable.depth>0);

if(process.argv.includes('--three')){
 const T=await import('three');
 const model=createRaittHall(T,fixture);model.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(model);
 assert.ok(Math.abs(box.min.y)<1e-5);
 assert.ok(Math.abs(box.max.y-plan.ridge)<1e-5);
 assert.equal(model.children.filter(x=>x.isInstancedMesh).reduce((s,x)=>s+x.count,0),plan.rows.length);
 const roof=plan.side.at(plan.side.L/2,-7);
 assert.ok(new T.Raycaster(new T.Vector3(roof[0],40,roof[1]),new T.Vector3(0,-1,0)).intersectObject(model,true).length);
 const gable=model.getObjectByName('South gable'),coping=model.getObjectByName('Stepped stone gable coping');
 for(const mesh of [gable,coping]){
   mesh.geometry.computeBoundingBox();
   assert.ok(mesh.geometry.boundingBox.max.z-mesh.geometry.boundingBox.min.z>.17);
   assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
   assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
 }
 assert.ok(new T.Raycaster(gable.localToWorld(new T.Vector3(0,2,2)),new T.Vector3(0,0,-1).transformDirection(gable.matrixWorld)).intersectObject(gable).length);
 const arch=model.getObjectByName('Portal arch surround');
 const dir=new T.Vector3(0,0,-1).transformDirection(arch.matrixWorld);
 assert.equal(new T.Raycaster(arch.localToWorld(new T.Vector3(0,2,1)),dir).intersectObject(arch).length,0);
 assert.ok(new T.Raycaster(arch.localToWorld(new T.Vector3(1.65,2,1)),dir).intersectObject(arch).length);
 assert.ok(Math.abs(new T.Box3().setFromObject(createRaittHall(T,fixture,{foundationDepth:2})).min.y+2)<1e-5);
 // New portal bay and LOD must preserve the mapped shell and expose the upper glazing.
 const low=createRaittHall(T,fixture,{detail:'low'});low.updateMatrixWorld(true);
 const tileMesh=model.getObjectByName('Staggered slate roof courses');
 assert.ok(tileMesh&&!low.getObjectByName(tileMesh.name));
 assert.equal(tileMesh.userData.tileCount,slate.tiles);
 assert.ok(tileMesh.geometry.attributes.normal.array.every((v,i)=>Number.isFinite(v)&&(i%3!==1||v>0)));
 for(let i=0;i<slate.positions.length;i+=9*97){
   const a=slate.positions.slice(i,i+9);
   const x=(a[0]+a[3]+a[6])/3,z=(a[2]+a[5]+a[8])/3;
   assert.ok(new T.Raycaster(new T.Vector3(x,40,z),new T.Vector3(0,-1,0)).intersectObject(tileMesh).length);
 }
 assert.equal(model.children.filter(x=>x.isInstancedMesh).reduce((n,x)=>n+x.count,0),1075);
 assert.equal(low.children.filter(x=>x.isInstancedMesh).reduce((n,x)=>n+x.count,0),406);
 for(const m of [model,low]){
   const bounds=new T.Box3().setFromObject(m);
   assert.ok(Math.abs(bounds.min.y)<1e-5&&Math.abs(bounds.max.y-plan.ridge)<1e-5);
   // The three concentric stone faces must reveal successively deeper surfaces.
   const names=['Portal arch surround','Portal middle moulding','Portal inner moulding','Inset door panel'];
   const rings=names.map(name=>m.getObjectByName(name));
   for(const ring of rings){
     assert.ok(ring);
     assert.ok(ring.geometry.attributes.position.array.every(Number.isFinite));
     assert.ok(ring.geometry.attributes.normal.array.every(Number.isFinite));
   }
   const [rx,rz]=plan.end.at(plan.end.L/2,2),n=plan.end.n,u=plan.end.u;
   const hits=[1.65,1.42,1.28,0].map(t=>new T.Raycaster(
     new T.Vector3(rx+u[0]*t,3,rz+u[1]*t),new T.Vector3(-n[0],0,-n[1])
   ).intersectObjects(rings,false)[0]);
   assert.deepEqual(hits.map(h=>h?.object.name),names);
   assert.ok(hits.every((h,i)=>i===0||h.distance>hits[i-1].distance));
   const portal=m.getObjectByName('Chamfered portal bay');
   assert.ok(portal.geometry.attributes.position.array.every(Number.isFinite));
   assert.ok(portal.geometry.attributes.normal.array.every(Number.isFinite));
   const [x,z]=plan.end.at(plan.end.L/2+.20,2);
   const ray=new T.Raycaster(new T.Vector3(x,11.55,z),new T.Vector3(-plan.end.n[0],0,-plan.end.n[1]));
   assert.equal(ray.intersectObject(m,true)[0].object.name,'raitt:glass','upper portal glazing is visible');
   const [xx,zz]=plan.end.at(plan.end.L/2+2.58,2);
   const hit=new T.Raycaster(new T.Vector3(xx,10.3,zz),new T.Vector3(-plan.end.n[0],0,-plan.end.n[1])).intersectObject(portal)[0];
   assert.ok(hit);
   const offset=(hit.point.x-xx)*plan.end.n[0]+(hit.point.z-zz)*plan.end.n[1]+2;
   assert.ok(offset>.02&&offset<.15,'shoulder is chamfered');
 }

}
console.log('Raitt Hall checks passed:',plan.rows.length,'instances',plan.arches.length,'arch meshes');
