import test from 'node:test';
import assert from 'node:assert/strict';
import {cherryPetals} from '../../systems/flowering-cherry.js';

// Exercise the actual live update callback with a minimal Three adapter.
function fixture() {
  class Geometry {setAttribute(){} setIndex(){} computeVertexNormals(){}}
  class Color {setHex(){return this;}}
  class Object3D {
    constructor(){this.position={set:(...v)=>{this.p=v;}};this.rotation={set:(...v)=>{this.r=v;}};this.scale={set:(...v)=>{this.s=v;}};}
    updateMatrix(){this.matrix=[...this.p,...this.r,...this.s];}
  }
  class InstancedMesh {
    constructor(){this.visible=true;this.writes=0;this.matrices=[];this.instanceMatrix={setUsage(){}};}
    setColorAt(){} setMatrixAt(i,m){this.matrices[i]=m;this.writes++;}
  }
  const T={BufferGeometry:Geometry,Float32BufferAttribute:class{},Color,Object3D,InstancedMesh,MeshStandardMaterial:class{}};
  const group={add(mesh){this.mesh=mesh;}};
  const effect=cherryPetals(T,group,[{id:7797158569,point:[34.04,-208.26]}],(x,z)=>.01*x-.02*z);
  return {...effect,mesh:group.mesh};
}
test('culled petals retain elapsed time without hidden matrix writes',()=>{
  const near={x:34,z:-208},far={x:1000,z:1000};
  const a=fixture(),b=fixture(),initial=a.mesh.writes;
  a.update(3,far);
  assert.equal(a.mesh.visible,false);assert.equal(a.mesh.writes,initial);
  a.update(0,near);b.update(3,near);
  assert.equal(a.mesh.visible,true);assert.deepEqual(a.mesh.matrices,b.mesh.matrices);
});
test('invalid and negative delta do not corrupt visible or hidden petal poses',()=>{
  const a=fixture(),near={x:34,z:-208},far={x:1000,z:1000};
  const initial=structuredClone(a.mesh.matrices);
  a.update(NaN,far);a.update(-5,far);a.update(Infinity,near);
  assert.deepEqual(a.mesh.matrices,initial);
});
