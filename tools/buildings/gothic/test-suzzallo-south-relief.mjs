import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {planSuzzalloSouthRelief,createSuzzalloSouthRelief} from '../../../assets/buildings/gothic/suzzallo-south-relief.mjs';
import {createSuzzalloLOD} from '../../../assets/buildings/gothic/suzzallo-lod.mjs';
const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));
for(const [detail,count,batches] of [['high',260,4],['low',134,3]]){
 const p=planSuzzalloSouthRelief(b,detail);
 assert(p&&p.L>39&&p.L<41&&p.normal[1]>0);
 assert.deepEqual(planSuzzalloSouthRelief({...b,points:b.points.slice().reverse()},detail),p);
 assert.equal(p.rows.length,count);
 assert.equal(p.rows.filter(r=>r.role==='glazing').length,21);
 assert.equal(p.rows.filter(r=>r.role==='cornice').length,3);
 assert.equal(p.rows.filter(r=>r.role==='pier-base').length,8);
 assert.equal(p.rows.filter(r=>r.role==='pier-neck').length,8);
 const bases=p.rows.filter(r=>r.role==='finial-base'),tips=p.rows.filter(r=>r.role==='finial-tip');
 assert.equal(bases.length,8);assert.equal(tips.length,8);
 for(let i=0;i<8;i++){
   assert.equal(bases[i].t,tips[i].t);
   const chain=['finial-base','finial-shoulder','finial-shaft','finial-tip'].map(role=>p.rows.filter(r=>r.role===role)[i]);
   for(let j=1;j<chain.length;j++){
     const a=chain[j-1],c=chain[j];
     assert.equal(a.t,c.t);
     assert(Math.abs(a.y+a.h/2-(c.y-c.h/2))<1e-9);
     assert(c.w<=a.w&&c.d<=a.d);
   }
   assert.equal(tips[i].kind,'pinnacle');
 }
 const model=createSuzzalloSouthRelief(T,b,detail),bounds=new T.Box3().setFromObject(model);
 assert(bounds.min.y>0&&Math.abs(bounds.max.y-24.7)<1e-5);
 const roof=model.getObjectByName('Suzzallo Grant Lane inset gabled roof');
 assert(roof?.children.length===2);
 const slope=roof.getObjectByName('South wing slate slopes'),geo=slope.geometry;
 assert.equal(geo.index.count/3,detail==='high'?1020:4);
 for(let i=0;i<geo.attributes.normal.count;i++)assert(geo.attributes.normal.getY(i)>0);
 model.updateMatrixWorld(true);
 assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(roof,true).length,0);
 assert.equal(model.children.length,batches+1);
 for(const mesh of model.children.filter(c=>c.isInstancedMesh)){
   const rows=p.rows.filter(r=>mesh.name==='South relief '+r.kind+' '+r.mat);
   const matrix=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();
   assert.equal(mesh.count,rows.length);
   rows.forEach((r,i)=>{
     mesh.getMatrixAt(i,matrix);matrix.decompose(pos,q,scale);
     assert(pos.distanceTo(new T.Vector3(r.x,r.y,r.z))<1e-5);
     assert(scale.distanceTo(new T.Vector3(r.w,r.h,r.d))<1e-5);
     assert(q.angleTo(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r.angle))<.001);
     assert(r.t-r.w/2>=0&&r.t+r.w/2<=p.L);
     assert(r.out+r.d/2<=.4);
   });
 }
}
assert.equal(planSuzzalloSouthRelief({...b,id:222831554}),null);
assert.equal(planSuzzalloSouthRelief({...b,holes:[]}),null);
const root=createSuzzalloLOD(T,b,{baseHeight:5,terrainHeightAt:()=>5});
const camera=new T.PerspectiveCamera();
for(const [d,index] of [[20,0],[100,1],[90,1],[80,0]]){
 camera.position.copy(root.position).x+=d;camera.updateMatrixWorld(true);root.update(camera);
 assert.equal(root.getCurrentLevel(),index);
 assert(root.levels[index].object.visible&&!root.levels[1-index].object.visible);
 assert(root.levels[index].object.getObjectByName('Suzzallo Grant Lane relief'));
}
console.log('Grant Lane relief geometry and LOD checks passed');
