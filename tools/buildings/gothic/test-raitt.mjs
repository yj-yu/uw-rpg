import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {raittPlan,createRaittHall} from '../../../assets/buildings/gothic/raitt.mjs';
const fixture=JSON.parse(readFileSync(new URL('./raitt-fixture.json',import.meta.url),'utf8'));
const plan=raittPlan(fixture);
assert.ok(plan);
assert.equal(plan.outer.length,17);
assert.ok(raittPlan({...fixture,points:[...fixture.points].reverse()}));
assert.equal(raittPlan({...fixture,id:26447622}),null);
assert.equal(raittPlan({...fixture,points:fixture.points.map(([x,z])=>[x+1,z])}),null);
assert.ok(plan.rows.every(r=>[r.x,r.y,r.z,r.w,r.h,r.d,r.angle].every(Number.isFinite)&&r.w>0&&r.h>0&&r.d>0&&r.y-r.h/2>=-1e-8));
assert.equal(plan.faces.length,6);
if(process.argv.includes('--three')){
 const T=await import('three');
 const model=createRaittHall(T,fixture);model.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(model);
 assert.ok(Math.abs(box.min.y)<1e-5);
 assert.ok(Math.abs(box.max.y-plan.ridge)<1e-5);
 assert.equal(model.children.filter(x=>x.isInstancedMesh).reduce((s,x)=>s+x.count,0),plan.rows.length);
 const roof=plan.side.at(plan.side.L/2,-7);
 assert.ok(new T.Raycaster(new T.Vector3(roof[0],40,roof[1]),new T.Vector3(0,-1,0)).intersectObject(model,true).length);
 const arch=model.getObjectByName('Portal arch surround');
 const dir=new T.Vector3(0,0,-1).transformDirection(arch.matrixWorld);
 assert.equal(new T.Raycaster(arch.localToWorld(new T.Vector3(0,2,1)),dir).intersectObject(arch).length,0);
 assert.ok(new T.Raycaster(arch.localToWorld(new T.Vector3(1.65,2,1)),dir).intersectObject(arch).length);
 assert.ok(Math.abs(new T.Box3().setFromObject(createRaittHall(T,fixture,{foundationDepth:2})).min.y+2)<1e-5);
}
console.log('Raitt Hall checks passed:',plan.rows.length,'instances',plan.arches.length,'arch meshes');
