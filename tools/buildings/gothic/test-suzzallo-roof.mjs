// Verify outward winding and checked-in GLB parity for the mapped reading-room roof.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createSuzzallo,suzzalloPlan} from '../../../assets/buildings/gothic/suzzallo.mjs';
const b=JSON.parse(readFileSync(new URL('./suzzallo-fixture.json',import.meta.url)));
const p=suzzalloPlan(b),a=p.at(0),c=p.at(p.L);
const u=new T.Vector3(c[0]-a[0],0,c[1]-a[1]).normalize();
for(const detail of ['high','low']){
  const model=createSuzzallo(T,b,{detail});
  model.updateMatrixWorld(true);
  const bytes=readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-'+detail+'.glb',import.meta.url));
  const n=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+n).toString()),start=28+n;
  for(const name of ['Inset slate reading-room roof','Reading-room roof gables']){
    const mesh=model.getObjectByName(name),pos=mesh.geometry.attributes.position.array,norm=mesh.geometry.attributes.normal.array;
    const node=j.nodes.find(n=>n.name===name),prim=j.meshes[node.mesh].primitives[0];
    assert.equal(prim.indices,undefined);
    const colors=mesh.geometry.attributes.color?.array;
    if(name.includes('slate')){
      assert.equal(!!colors,detail==='high');
      assert.equal(pos.length/9,detail==='high'?2*(10*Math.ceil((p.roof.end-p.roof.start)/1.5)+5)*2:4);
      assert.equal(mesh.material.side,T.FrontSide);
      if(colors)assert(colors.every(v=>v>=.87999&&v<=1));
    }
    for(const [key,arr] of [['POSITION',pos],['NORMAL',norm],...(colors?[['COLOR_0',colors]]:[])]){
      const acc=j.accessors[prim.attributes[key]],v=j.bufferViews[acc.bufferView];
      assert.equal(acc.count*3,arr.length);
      for(let i=0;i<arr.length;i++)assert(Math.abs(bytes.readFloatLE(start+(v.byteOffset||0)+(acc.byteOffset||0)+4*i)-arr[i])<1e-6);
    }
    const proxy=new T.Mesh(mesh.geometry,new T.MeshBasicMaterial({side:T.FrontSide}));
    proxy.updateMatrixWorld(true);
    for(let i=0;i<pos.length;i+=9){
      const nn=new T.Vector3(...norm.slice(i,i+3));
      assert(Math.abs(nn.length()-1)<1e-6);
      if(name.includes('slate'))assert(nn.y>.65);
      else assert(nn.dot(u)*(i===0?-1:1)>.999);
      const center=new T.Vector3();
      for(let k=0;k<9;k+=3)center.add(new T.Vector3(...pos.slice(i+k,i+k+3)));
      center.multiplyScalar(1/3);
      assert(new T.Raycaster(center.clone().addScaledVector(nn,1),nn.clone().negate()).intersectObject(proxy).length);
    }
    proxy.material.dispose();
  }
}
console.log('Suzzallo roof: outward winding, front-side rays and both GLB buffers passed');
