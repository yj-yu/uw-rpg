import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {matchesSuzzalloFoundation,planSuzzalloFoundation,createSuzzalloFoundation,indexSuzzalloFoundation,planSuzzalloFoundationJoints,indexSuzzalloFoundationJoints} from '../../../assets/buildings/gothic/suzzallo-foundation.mjs';
const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));
const grid={x:-100,z:-160,dx:5,dz:5,nx:40,nz:40},height=(x,z)=>2+.02*x+.01*z;
assert(matchesSuzzalloFoundation(b));
assert(matchesSuzzalloFoundation({...b,points:b.points.slice().reverse(),holes:[b.holes[0].slice().reverse()]}));
assert(!matchesSuzzalloFoundation({...b,id:222831554}));
assert(!matchesSuzzalloFoundation({...b,holes:[]}));
const altered=structuredClone(b);altered.points[1][0]+=.5;
assert(!matchesSuzzalloFoundation(altered));
const p=planSuzzalloFoundation(b,5,height,grid);
assert(p.counts.length===2&&p.counts.every(n=>n>11));
assert.equal(p.positions.length,p.counts.reduce((a,b)=>a+b,0)*18);
assert(p.positions.every(Number.isFinite));
assert.deepEqual(planSuzzalloFoundation({...b,points:b.points.slice().reverse(),holes:[b.holes[0].slice().reverse()]},5,height,grid),p);
assert.throws(()=>planSuzzalloFoundation(b,5,()=>NaN,grid),RangeError);
assert.throws(()=>planSuzzalloFoundation(b,5,height,{...grid,nx:2}),RangeError);
const mesh=createSuzzalloFoundation(T,b,5,height,grid);
assert(mesh.isMesh);
const joints=planSuzzalloFoundationJoints(p),joint=mesh.children[0];
assert(joint?.isMesh);
assert.equal(joint.geometry.index.count,joints.indices.length);
const compact=indexSuzzalloFoundationJoints(joints);
assert.equal(joint.geometry.attributes.position.count,compact.positions.length/3);
assert(compact.positions.length<=joints.positions.length);
assert.equal(compact.indices.length,joints.indices.length);
for(let i=0;i<compact.indices.length;i++)for(let k=0;k<3;k++){
 assert.equal(compact.positions[compact.indices[i]*3+k],Math.fround(joints.positions[joints.indices[i]*3+k]));
 assert.equal(compact.normals[compact.indices[i]*3+k],Math.fround(joints.normals[joints.indices[i]*3+k]));
}
assert.equal(createSuzzalloFoundation(T,b,5,()=>5,grid).children.length,0);
for(let i=0;i<joints.positions.length;i+=3){
 const [x,y,z]=joints.positions.slice(i,i+3);
 assert(y>=height(x-5.545,z-86.1)-5-.0002);
 assert(y<0);
}

// Staggered vertical mortar joints keep the original horizontal geometry available.
const horizontal=planSuzzalloFoundationJoints(p,{vertical:false});
assert(joints.indices.length>horizontal.indices.length);
for(let i=0;i<joint.geometry.index.count;i+=3){
 const at=j=>new T.Vector3().fromBufferAttribute(joint.geometry.attributes.position,joint.geometry.index.getX(i+j));
 const a=at(0),b=at(1),c=at(2),n=b.sub(a).cross(c.sub(a));
 const outward=new T.Vector3().fromBufferAttribute(joint.geometry.attributes.normal,joint.geometry.index.getX(i));
 assert(n.length()>1e-12&&n.dot(outward)>0);
}

const jn=joint.geometry.attributes.normal;
for(let i=0;i<jn.count;i++){
 assert(Math.abs(jn.getY(i))<1e-5);
 assert(Math.abs(Math.hypot(jn.getX(i),jn.getZ(i))-1)<1e-5);
}
assert.deepEqual(planSuzzalloFoundationJoints(planSuzzalloFoundation({...b,points:b.points.slice().reverse(),holes:[b.holes[0].slice().reverse()]},5,height,grid)),joints);
const indexed=indexSuzzalloFoundation(p);
assert.equal(mesh.geometry.attributes.position.count,indexed.positions.length/3);
assert.equal(mesh.geometry.index.count,p.positions.length/3);
assert(indexed.positions.length<p.positions.length);
assert.equal(p.edgeCounts.length,46);
for(let i=0;i<indexed.indices.length;i++)for(let c=0;c<3;c++)
  assert.equal(indexed.positions[indexed.indices[i]*3+c],p.positions[i*3+c]);
assert(Math.abs(mesh.geometry.boundingBox.max.y-.08)<1e-6);
assert(mesh.geometry.boundingBox.min.y<0);
const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
for(let i=0;i<pos.count;i++){
 assert(Number.isFinite(norm.getX(i))&&Number.isFinite(norm.getY(i))&&Number.isFinite(norm.getZ(i)));
 assert(Math.abs(norm.getY(i))<1e-5);
}
mesh.position.set(-5.545,5,-86.1);mesh.updateMatrixWorld(true);
const ray=new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0));
assert.equal(ray.intersectObject(mesh).length,0);
console.log('Suzzallo foundation:',p.counts,'samples,',mesh.geometry.index.count/3,'triangles');


// The distant level hides only decorative joints, never the mapped skirt.
// Match the building's LOD anchor and use Three.js's own distance/zoom logic.
const detailed=createSuzzalloFoundation(T,b,5,height,grid,{jointLodDistance:95,jointLodHysteresis:.15});
const jointLOD=detailed.children[0];
assert(jointLOD.isLOD);
assert.equal(jointLOD.levels.length,2);
assert.equal(jointLOD.levels[0].object.geometry.index.count,joint.geometry.index.count);
assert.deepEqual(Array.from(detailed.geometry.index.array),Array.from(mesh.geometry.index.array));
assert.deepEqual(Array.from(detailed.geometry.attributes.position.array),Array.from(mesh.geometry.attributes.position.array));
assert.deepEqual(Array.from(jointLOD.levels[0].object.geometry.attributes.position.array),Array.from(joint.geometry.attributes.position.array));
detailed.position.set(-5.545,5,-86.1);detailed.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera();
const checkJointLOD=(distance,near,zoom=1)=>{
 camera.position.set(-5.545+distance,5,-86.1);camera.zoom=zoom;camera.updateMatrixWorld(true);
 jointLOD.update(camera);
 assert.equal(jointLOD.levels[0].object.visible,near);
 assert.equal(jointLOD.levels[1].object.visible,!near);
 assert.equal(detailed.visible,true);
};
checkJointLOD(30,true);
checkJointLOD(100,false);
checkJointLOD(90,false);
checkJointLOD(79,true);
checkJointLOD(150,true,2);
checkJointLOD(210,false,2);
assert.equal(createSuzzalloFoundation(T,b,5,()=>5,grid,{jointLodDistance:95}).children.length,0);
assert.throws(()=>createSuzzalloFoundation(T,b,5,height,grid,{jointLodDistance:0}),RangeError);
assert.throws(()=>createSuzzalloFoundation(T,b,5,height,grid,{jointLodDistance:95,jointLodHysteresis:1}),RangeError);

// Optional real Seattle DEM from the checked-out main, using the runtime sampler.
if(process.argv[2]){
 const {triangleHeight}=await import('../../../systems/terrain.js');
 const g=JSON.parse(readFileSync(process.argv[2],'utf8')).grid;
 const values=new Float32Array(g.heights),sample=(x,z)=>triangleHeight(g,values,x,z);
 const base=sample(-5.545,-86.1);
 const plan=planSuzzalloFoundation(b,base,sample,g),q=indexSuzzalloFoundation(plan);
 const real=createSuzzalloFoundation(T,b,base,sample,g);
 assert.equal(real.geometry.index.count,plan.positions.length/3);
 assert.equal(real.geometry.attributes.position.count,q.positions.length/3);
 assert(q.positions.length<plan.positions.length);
 for(let i=0;i<q.indices.length;i++)for(let c=0;c<3;c++)
   assert.equal(q.positions[q.indices[i]*3+c],plan.positions[i*3+c]);
 const normals=real.geometry.attributes.normal;
 for(let i=0;i<normals.count;i++){
   assert(Math.abs(normals.getY(i))<1e-5);
   assert(Math.abs(Math.hypot(normals.getX(i),normals.getY(i),normals.getZ(i))-1)<1e-5);
 }
 real.position.set(-5.545,base,-86.1);real.updateMatrixWorld(true);
 assert.equal(ray.intersectObject(real).length,0);
 console.log('Seattle DEM foundation:',plan.counts,'samples,',real.geometry.index.count/3,'triangles,',q.positions.length/3,'vertices');
}
