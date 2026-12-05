import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createSuzzalloLOD} from '../../../assets/buildings/gothic/suzzallo-lod.mjs';
import {SUZZALLO_ANCHOR,planSuzzalloFoundation,indexSuzzalloFoundation} from '../../../assets/buildings/gothic/suzzallo-foundation.mjs';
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
assert.equal(count(high),1881);assert.equal(count(low),650);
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

const terrainLOD=createSuzzalloLOD(T,b,{baseHeight:5,
  terrainHeightAt:(x,z)=>2+.02*x+.01*z,terrainGrid:{x:-100,z:-160,dx:5,dz:5,nx:40,nz:40}});
assert(terrainLOD.isLOD);assert.equal(terrainLOD.position.y,5);
assert.equal(terrainLOD.children.length,3);assert.equal(terrainLOD.levels.length,2);
const skirt=terrainLOD.children.find(m=>m.name==='Suzzallo mapped outer and courtyard foundation');
assert(skirt?.isMesh);
for(const [distance,index] of [[20,0],[100,1],[80,0]]){
  camera.zoom=1;camera.position.set(terrainLOD.position.x+distance,5,terrainLOD.position.z);
  camera.updateMatrixWorld(true);terrainLOD.update(camera);
  assert.equal(terrainLOD.getCurrentLevel(),index);
  assert(terrainLOD.levels[index].object.visible);
  assert(!terrainLOD.levels[1-index].object.visible);assert(skirt.visible);
}
const courtyardRay=new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0));
assert.equal(courtyardRay.intersectObject(skirt).length,0);
assert.equal(createSuzzalloLOD(T,{...b,holes:[]},{terrainHeightAt:()=>0}),null);

// Simulate the millimetre-scale difference between rounded fixtures and precise
// OSM projection; the foundation's local anchor must not drift from the shell.
const precise=structuredClone(b);
precise.id='relation/2955450';
precise.points=precise.points.map(([x,z])=>[x+.004,z-.003]);
precise.holes=precise.holes.map(r=>r.map(([x,z])=>[x+.004,z-.003]));
const terrainHeightAt=(x,z)=>2+.02*x+.01*z;
for(const item of [b,precise]){
  const root=createSuzzalloLOD(T,item,{baseHeight:5,terrainHeightAt});
  assert(root?.isLOD);
  assert.equal(root.position.x,SUZZALLO_ANCHOR[0]);
  assert.equal(root.position.z,SUZZALLO_ANCHOR[1]);
  const foundation=root.children.find(m=>m.name==='Suzzallo mapped outer and courtyard foundation');
  const expected=indexSuzzalloFoundation(planSuzzalloFoundation(item,5,terrainHeightAt));
  const pos=foundation.geometry.attributes.position;
  assert.equal(pos.count,expected.positions.length/3);
  for(let i=0;i<pos.count;i++){
    const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(foundation.matrixWorld);
    assert(Math.abs(v.x-expected.positions[i*3]-SUZZALLO_ANCHOR[0])<.00001);
    assert(Math.abs(v.y-expected.positions[i*3+1]-5)<.00001);
    assert(Math.abs(v.z-expected.positions[i*3+2]-SUZZALLO_ANCHOR[1])<.00001);
  }
}
