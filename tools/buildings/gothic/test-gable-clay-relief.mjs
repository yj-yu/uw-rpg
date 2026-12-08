// CPU-only verification of actual baked gable meshes and the relief field.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {gableBrickHeight,gableBrickU} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
function readGlb(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),len=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...bytes.slice(20,20+len))),bin=28+len;
 const read=k=>{const a=j.accessors[k],v=j.bufferViews[a.bufferView],n=a.type==='VEC3'?3:1,sz={5126:4,5122:2,5121:1,5123:2,5125:4}[a.componentType],stride=v.byteStride||sz*n;return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,c)=>{const p=bin+(v.byteOffset||0)+(a.byteOffset||0)+i*stride+c*sz;return a.componentType===5126?d.getFloat32(p,true):a.componentType===5122?Math.max(-1,d.getInt16(p,true)/32767):a.componentType===5121?d.getUint8(p):a.componentType===5123?d.getUint16(p,true):d.getUint32(p,true)}))};
 return name=>{const p=j.meshes.find(m=>m.name===name).primitives[0];return {pos:read(p.attributes.POSITION),norm:read(p.attributes.NORMAL),idx:read(p.indices).flat()}};
}
function verify(high,low){
 let checks=0,triangles=0,maxError=0,changed=0;
 const check=(v,msg)=>{checks++;assert(v,msg);};
 const levels=new Set();
 for(let y=0;y<32;y++)for(let x=0;x<64;x++){
  const u=(x+Math.floor(y/16)*16)%32,v=y%16,distance=Math.min(u,32-u,v,16-v);
  const q=gableBrickHeight(x,y);
  check(Number.isInteger(q),'byte');
  check(q===gableBrickHeight(x+64,y-32),'periodic');
  if(distance<=2)check(q===(distance===0?96:distance===1?192:224),'mortar and arris unchanged');
  else {check(q>=217&&q<=231,'bounded relief');levels.add(q);if(q!==224)changed++;}
 }
 check(levels.size>=12&&changed>500,'non-flat clay relief');
 const eaves=low('South wing slate slopes').pos.filter(p=>Math.abs(p[1]-20.38)<1e-4);
 const a=eaves.slice().sort((a,b)=>Math.hypot(a[0]-38.4,a[2]-37.8)-Math.hypot(b[0]-38.4,b[2]-37.8))[0];
 const b=eaves.find(p=>Math.abs(Math.hypot(p[0]-a[0],p[2]-a[2])-27)<.001);
 const c=eaves.find(p=>Math.abs(Math.hypot(p[0]-a[0],p[2]-a[2])-9.25)<.001);
 check(!!b&&!!c,'metric roof basis');
 const u=[(b[0]-a[0])/27,(b[2]-a[2])/27],v=[(c[0]-a[0])/9.25,(c[2]-a[2])/9.25];
 for(const glb of [high,low]){
  const {pos,norm,idx}=glb('South wing brick gables');
  const uv=pos.map(([x,y,z],i)=>{
   const depth=(x-a[0])*v[0]+(z-a[2])*v[1]+.75;
   const t=(x-a[0])*u[0]+(z-a[2])*u[1];
   const sign=t<13.5?-1:1;
   check(Math.abs(t-(sign<0?0:27))<.0001,'gable plane');
   check(sign*(norm[i][0]*u[0]+norm[i][2]*u[1])>.9999,'outward normal');
   return [gableBrickU(depth,.75,sign),(y-20.38)/.30];
  });
  for(let i=0;i<idx.length;i+=3){
   const ids=idx.slice(i,i+3);triangles++;
   for(let k=0;k<3;k++){
    const j=ids[k],l=ids[(k+1)%3],metric=Math.hypot(...pos[j].map((q,n)=>q-pos[l][n]));
    const projected=Math.hypot(.88*(uv[j][0]-uv[l][0]),.30*(uv[j][1]-uv[l][1]));
    const err=Math.abs(metric-projected);maxError=Math.max(maxError,err);check(err<.0001,'metric gable UV');
   }
  }
 }
 return {checks,triangles,maxError,changedInteriorTexels:changed,levels:levels.size};
}
const glbs=['high','low'].map(detail=>readGlb(readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb',import.meta.url))));
console.log(verify(...glbs));
