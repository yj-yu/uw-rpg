import assert from 'node:assert/strict';
import {verifyRoofCollisionFit as verify} from './verify-suzzallo-live-roof.mjs';
// A single triangle makes the edge and enclosed-hole regressions independent
// of asset vertex density. Actual UW assets are covered by the staging suite.
function triangleFixture(){
  const json={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'Suzzallo campus Grant Lane roof refinement',mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],buffers:[{byteLength:44}],bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:6}],accessors:[{bufferView:0,componentType:5126,type:'VEC3',count:3},{bufferView:1,componentType:5123,type:'SCALAR',count:3}]};
  const s=JSON.stringify(json),n=(s.length+3)&~3,bytes=new Uint8Array(28+n+44),d=new DataView(bytes.buffer);for(const [i,v] of [[0,0x46546c67],[4,2],[8,bytes.length],[12,n],[16,0x4e4f534a],[20+n,44],[24+n,0x004e4942]])d.setUint32(i,v,true);
  bytes.fill(32,20,20+n);for(let i=0;i<s.length;i++)bytes[20+i]=s.charCodeAt(i);
  [1,0,1,9,0,1,1,0,9].forEach((v,i)=>d.setFloat32(28+n+4*i,v,true));[0,1,2].forEach((v,i)=>d.setUint16(28+n+36+2*i,v,true));return bytes;
}
const box=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h],[x,z]];
const fixture=triangleFixture(),make=hole=>({id:'relation/2955450',points:box(0,0,10,10),holes:[hole]});
assert.deepEqual(verify(fixture,make(box(8,8,1,1)),[0,0]),{liveRoofVertices:3,liveRoofTriangles:1});
assert.throws(()=>verify(fixture,make(box(4,.5,1,1)),[0,0]),/Roof edge crosses/);
assert.throws(()=>verify(fixture,make(box(2,2,.5,.5)),[0,0]),/Roof triangle encloses/);
assert.throws(()=>verify(fixture,make(box(.5,.5,1,1)),[0,0]),/Roof vertex outside/);
console.log('Live roof crossing and courtyard regressions passed');
