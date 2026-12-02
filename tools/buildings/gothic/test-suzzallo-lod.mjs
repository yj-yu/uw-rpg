import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createSuzzalloLOD} from '../../../assets/buildings/gothic/suzzallo-lod.mjs';
import {createSuzzallo} from '../../../assets/buildings/gothic/suzzallo.mjs';
const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));
const lod=createSuzzalloLOD(T,b), reference=createSuzzallo(T,b);
assert(lod.isLOD);assert.equal(lod.userData.osmId,2955450);
assert.equal(createSuzzalloLOD(T,{...b,id:222831554}),null);
assert.throws(()=>createSuzzalloLOD(T,b,{distance:0}),RangeError);
assert.throws(()=>createSuzzalloLOD(T,b,{hysteresis:1}),RangeError);
assert.equal(lod.levels.length,2);
const [high,low]=lod.levels.map(l=>l.object);
const count=m=>m.children.reduce((n,c)=>n+(c.isInstancedMesh?c.count:0),0);
assert.equal(count(high),1815);assert.equal(count(low),650);
const parent=new T.Group();parent.position.y=7;parent.add(lod);parent.updateMatrixWorld(true);
reference.position.y=7;reference.updateMatrixWorld(true);
const refBox=new T.Box3().setFromObject(reference);
for(const model of [high,low]){
  const box=new T.Box3().setFromObject(model);
  assert(box.min.distanceTo(refBox.min)<.001&&box.max.distanceTo(refBox.max)<.001);
  const core=model.children.find(c=>c.name==='OSM outer shell and open courtyard');
  const ray=(x,z)=>new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(core).length;
  assert(ray(-55,-67)>0);assert.equal(ray(-35,-75),0);
}
const camera=new T.PerspectiveCamera();
const move=(d,expected,zoom=1)=>{
  camera.zoom=zoom;camera.position.set(lod.position.x+d,7,lod.position.z);
  camera.updateMatrixWorld(true);lod.update(camera);
  assert.equal(lod.getCurrentLevel(),expected);
  assert.equal(high.visible,expected===0);assert.equal(low.visible,expected===1);
};
move(20,0);move(100,1);move(90,1);move(80,0);move(150,0,2);move(200,1,2);
console.log('Suzzallo LOD: one visible level, stable anchor, ground/courtyard and zoom/hysteresis checks passed');
