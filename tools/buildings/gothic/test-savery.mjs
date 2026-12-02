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
assert.equal(high.outer.length,31);assert.equal(high.roofs.length,12);assert.equal(high.portals.length,1);assert.ok(high.gables.length>=4);assert.ok(high.rows.length>low.rows.length);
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

console.log('Savery geometry checks passed');
