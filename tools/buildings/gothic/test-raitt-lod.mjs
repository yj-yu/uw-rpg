// Run: node tools/buildings/gothic/test-raitt-lod.mjs (Three.js r160).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createRaittLOD} from '../../../assets/buildings/gothic/raitt-lod.mjs';
import {createRaittHall,raittPlan} from '../../../assets/buildings/gothic/raitt.mjs';
const b=JSON.parse(readFileSync(new URL('./raitt-fixture.json',import.meta.url)));
let checks=0;
const check=(value,message)=>{assert.ok(value,message);checks++;};
const plan=raittPlan(b);
const lod=createRaittLOD(T,b,{foundationDepth:2});
check(T.REVISION==='160','pinned engine');
check(lod.isLOD&&lod.userData.osmId===26447626&&lod.userData.osmType==='way');
check(createRaittLOD(T,{...b,id:1})===null);
for(const opts of [{distance:0},{hysteresis:1},{foundationDepth:-1}]){
  assert.throws(()=>createRaittLOD(T,b,opts),RangeError);checks++;
}
check(lod.levels.length===2);
const [high,low]=lod.levels.map(l=>l.object);
const count=m=>m.children.reduce((n,c)=>n+(c.isInstancedMesh?c.count:0),0);
check(count(high)===1075);check(count(low)===406);
check(!!high.getObjectByName('Staggered slate roof courses'));
check(!low.getObjectByName('Staggered slate roof courses'));
const parent=new T.Group();parent.position.y=7;parent.add(lod);parent.updateMatrixWorld(true);
for(const [model,detail] of [[high,'high'],[low,'low']]){
  const reference=createRaittHall(T,b,{detail,foundationDepth:2});
  reference.position.y=7;reference.updateMatrixWorld(true);
  const a=new T.Box3().setFromObject(reference),c=new T.Box3().setFromObject(model);
  check(a.min.distanceTo(c.min)<.001&&a.max.distanceTo(c.max)<.001,'same world bounds as direct factory');
  check(Math.abs(c.min.y-5)<1e-5&&Math.abs(c.max.y-7-plan.ridge)<1e-5);
  const [x,z]=plan.side.at(plan.side.L/2,-7);
  check(new T.Raycaster(new T.Vector3(x,50,z),new T.Vector3(0,-1,0)).intersectObject(model,true).length>0,'roof ray');
}
const camera=new T.PerspectiveCamera();
const move=(d,expected,zoom=1)=>{
  camera.zoom=zoom;camera.position.set(lod.position.x+d,7,lod.position.z);
  camera.updateMatrixWorld(true);lod.update(camera);
  check(lod.getCurrentLevel()===expected);
  check(high.visible===(expected===0)&&low.visible===(expected===1),'one visible model');
};
move(20,0);move(100,1);move(90,1);move(80,0);move(150,0,2);move(200,1,2);
console.log('Raitt LOD checks passed:',checks);
