import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuadBloomLOD} from './bloom-lod.mjs';
import {treeSectorLOD} from '../../systems/landcover.js';

// Headless adapter contract. Real Three.js/WebGL rendering is a separate check.
class Vec {
  constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z});}
  copy(v){Object.assign(this,v);return this;}
  negate(){this.x=-this.x;this.y=-this.y;this.z=-this.z;return this;}
}
class PlaneGeometry {
  constructor(width,height){Object.assign(this,{width,height});}
}
class InstancedMesh {
  constructor(geometry,material,count){Object.assign(this,{geometry,material,count,position:new Vec(),visible:true});}
  computeBoundingSphere(){this.boundsComputed=true;}
}
class LOD {
  constructor(){this.position=new Vec();this.levels=[];}
  addLevel(object,distance,hysteresis=0){this.levels.push({object,distance,hysteresis});}
}
const T={PlaneGeometry,InstancedMesh,LOD};
test('Quad bloom LOD retains all live near instances and shares far buffers',()=>{
  const near=new InstancedMesh({curved:true},{map:'flower',alphaTest:.23},768);
  Object.assign(near,{name:'Yoshino cherry bloom clusters',instanceMatrix:{},instanceColor:{},
    boundingSphere:{center:new Vec(42,5,-260),radius:67},castShadow:false,receiveShadow:false});
  const lod=createQuadBloomLOD(T,near,treeSectorLOD);
  const far=lod.levels[1].object;
  assert.equal(lod.levels[0].object,near);
  assert.equal(near.geometry.curved,true);
  assert.equal(far.count,768);
  assert.equal(far.instanceMatrix,near.instanceMatrix);
  assert.equal(far.instanceColor,near.instanceColor);
  assert.equal(far.material,near.material);
  assert.equal(far.geometry.width,1);
  assert.equal(far.geometry.height,1);
  assert.equal(far.visible,false);
  assert.equal(far.boundsComputed,true);
  assert.equal(lod.levels[1].distance,287);
  assert.equal(lod.levels[1].hysteresis,.12);
  assert.deepEqual([lod.position.x+near.position.x,lod.position.y+near.position.y,lod.position.z+near.position.z],[0,0,0]);
  assert.deepEqual(far.position,near.position);
});
test('Quad adapter delegates to the shared donor and does not replace the near geometry',()=>{
  const near={geometry:{curved:true}};
  const sentinel={};
  const got=createQuadBloomLOD(T,near,(namespace,mesh,far)=>{
    assert.equal(namespace,T);
    assert.equal(mesh,near);
    assert.equal(far instanceof PlaneGeometry,true);
    assert.equal(near.geometry.curved,true);
    return sentinel;
  });
  assert.equal(got,sentinel);
});
