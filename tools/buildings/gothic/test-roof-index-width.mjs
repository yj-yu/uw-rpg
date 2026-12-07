import assert from 'node:assert/strict';
import {encodeCampusRoofGlb} from './encode-campus-roof-glb.mjs';

// Test the exact glTF/WebGL primitive-restart boundaries without Three.js.
// The production roof is smaller, but future facade exports may cross them.
for (const n of [3,255,256,257,65535,65536]) {
  const pos=new Float32Array(n*3), normal=new Float32Array(n*3);
  const idx=Uint32Array.from({length:Math.ceil(n/3)*3},(_,i)=>Math.min(i,n-1));
  for(let i=0;i<n;i++){pos[i*3]=i;normal[i*3+1]=1;}
  const root={name:'test',position:{x:0,y:0,z:0},children:[{
    name:'mesh',geometry:{attributes:{position:{array:pos,count:n},normal:{array:normal}},index:{array:idx}},
    material:{userData:{},color:{r:1,g:1,b:1},metalness:0,roughness:.85}
  }]};
  const bytes=encodeCampusRoofGlb(root),dv=new DataView(bytes.buffer);
  const len=dv.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(bytes.slice(20,20+len)));
  const a=j.accessors[j.meshes[0].primitives[0].indices],v=j.bufferViews[a.bufferView];
  const expected=n<=255?5121:n<=65535?5123:5125;
  const size=expected===5121?1:expected===5123?2:4;
  assert.equal(a.componentType,expected);
  assert.equal(a.count,idx.length);
  assert.equal(v.byteLength,idx.length*size);
  for(let k=0;k<idx.length;k++){
    const off=28+len+v.byteOffset+k*size;
    const value=size===1?dv.getUint8(off):size===2?dv.getUint16(off,true):dv.getUint32(off,true);
    assert.equal(value,idx[k]);
    assert(value<2**(8*size)-1);
  }
}
console.log('Six roof index-width boundary cases passed.');
