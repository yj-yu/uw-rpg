// Run with the Pages version of three installed.
import assert from 'node:assert/strict';
import * as T from 'three';
import {createStudent,advanceStudent} from '../systems/student.js';
const actor=createStudent(T,0x4422aa,{accessory:'cap'}),shoes=[];
actor.traverse(m=>{if(m.name==='student shoe')shoes.push(m);});
assert.equal(shoes.length,2);
const eps=1e-6;
for(const amount of [0,.15,.61,.7,1]){
 for(let i=0;i<=240;i++){
  actor.userData.animate(i/240*2*Math.PI,amount);
  actor.updateMatrixWorld();
  const heights=shoes.map(s=>new T.Box3().setFromObject(s).min.y);
  assert.ok(Math.abs(Math.min(...heights))<eps,'support shoe grounded');
  assert.ok(Math.max(...heights)<.23,'bounded clearance');
  if(amount===.61&&i>=60&&i<=180){
   const z=shoes[1].getWorldPosition(new T.Vector3()).z;
   assert.ok(Math.abs(z-(i-60)/240*1.36+.40)<eps,'stationary world-space support foot');
  }
 }
}
actor.userData.animate(0,0,null,.6,-.2);
assert.equal(actor.getObjectByName('role cap brim').parent,actor.getObjectByName('student head'));
advanceStudent(actor,.05,0,-.07);
const phase=actor.userData.phase;
assert.ok(Math.abs(phase-2*Math.PI*.07/1.36)<eps);
for(let i=0;i<15;i++)advanceStudent(actor,.05,0,0);
assert.equal(actor.userData.phase,phase);
assert.equal(actor.userData.stride,0);
advanceStudent(actor,0,10,1);
assert.equal(actor.userData.phase,phase);
console.log('PASS stance contact, stride, collision, pause and head attachment');
