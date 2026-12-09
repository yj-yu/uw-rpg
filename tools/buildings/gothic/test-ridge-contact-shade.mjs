import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ridgeCapContactShade} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

// Inspect the actual checked-in GLBs without Three.js or a network dependency.
const roof={start:1.5,end:28.5,near:.75,far:10,eave:20.38,ridge:24.7};
const read=(detail)=>{
  const bytes=readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb',import.meta.url));
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),len=dv.getUint32(12,true);
  assert.equal(dv.getUint32(0,true),0x46546c67);
  assert.equal(dv.getUint32(8,true),bytes.length);
  const j=JSON.parse(bytes.subarray(20,20+len).toString('utf8'));
  const p=j.meshes.find(m=>m.name==='South wing folded ridge cap').primitives[0];
  assert(!('COLOR_0' in p.attributes),'Canonical GLB must remain untextured');
  const a=j.accessors[p.attributes.POSITION],v=j.bufferViews[a.bufferView];
  assert.equal(a.componentType,5126);
  const pos=Array.from({length:a.count},(_,i)=>Array.from({length:3},(_,k)=>dv.getFloat32(28+len+(v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||12)+4*k,true)));
  const ia=j.accessors[p.indices],iv=j.bufferViews[ia.bufferView],size={5121:1,5123:2,5125:4}[ia.componentType];
  assert(size);
  const idx=Array.from({length:ia.count},(_,i)=>{
    const o=28+len+(iv.byteOffset||0)+(ia.byteOffset||0)+i*size;
    return size===1?dv.getUint8(o):size===2?dv.getUint16(o,true):dv.getUint32(o,true);
  });
  assert.equal(idx.length,24);
  assert(idx.every(i=>i<pos.length));
  const shade=pos.map(p=>ridgeCapContactShade(p[1],roof));
  assert(shade.every(v=>Number.isFinite(v)&&v>=.85&&v<=1));
  assert.deepEqual([...new Set(shade)].map(v=>Math.round(v*255)).sort((a,b)=>a-b),[219,243,255]);
  for(let i=0;i<pos.length;i++)for(let k=0;k<pos.length;k++){
    if(pos[i][1]===pos[k][1])assert.equal(shade[i],shade[k]);
    if(pos[i][1]<pos[k][1])assert(shade[i]<=shade[k]);
  }
  return {vertices:pos.length,triangles:idx.length/3,expanded:idx.map(i=>shade[i])};
};
const high=read('high'),low=read('low');
assert.deepEqual(high.expanded,low.expanded);
assert.equal(ridgeCapContactShade(-100,roof),219/255);
assert.equal(ridgeCapContactShade(100,roof),1);
console.log({vertices:[high.vertices,low.vertices],triangles:[high.triangles,low.triangles],levels:[219,243,255]});
