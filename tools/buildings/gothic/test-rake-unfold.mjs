// Validate the actual checked-in stone trim GLB accessors at both LODs.
import {readFileSync} from 'node:fs';
import {rakeBandUV} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
function readGlb(bytes){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),len=dv.getUint32(12,true),j=JSON.parse(String.fromCharCode(...bytes.slice(20,20+len))),bin=28+len;
 const read=k=>{const a=j.accessors[k],v=j.bufferViews[a.bufferView],n=a.type==="VEC3"?3:1,sz={5126:4,5122:2,5121:1,5123:2,5125:4}[a.componentType],stride=v.byteStride||sz*n;return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,c)=>{let p=bin+(v.byteOffset||0)+(a.byteOffset||0)+i*stride+c*sz;return a.componentType===5126?dv.getFloat32(p,true):a.componentType===5122?Math.max(-1,dv.getInt16(p,true)/32767):a.componentType===5121?dv.getUint8(p):a.componentType===5123?dv.getUint16(p,true):dv.getUint32(p,true)}))};
 const mesh=name=>{const p=j.meshes.find(x=>x.name===name).primitives[0];return {pos:read(p.attributes.POSITION),norm:read(p.attributes.NORMAL),idx:read(p.indices).flat()}};
 return {mesh};
}
function verify(uvFn,high,low){
 const roof={start:1.5,end:28.5,near:.75,far:10,eave:20.38,ridge:24.7};
 const {pos}=low.mesh("South wing slate slopes"),eaves=pos.filter(p=>Math.abs(p[1]-roof.eave)<1e-4);
 const p0=eaves.slice().sort((a,b)=>Math.hypot(a[0]-38.4,a[2]-37.8)-Math.hypot(b[0]-38.4,b[2]-37.8))[0];
 const p1=eaves.find(p=>Math.abs(Math.hypot(p[0]-p0[0],p[2]-p0[2])-27)<.001);
 const p2=eaves.find(p=>Math.abs(Math.hypot(p[0]-p0[0],p[2]-p0[2])-9.25)<.001);
 if(!p1||!p2)throw Error("Failed to recover basis");
 const u=[(p1[0]-p0[0])/27,(p1[2]-p0[2])/27],v=[(p2[0]-p0[0])/9.25,(p2[2]-p0[2])/9.25];
 let checks=0,maxError=0,maxSeam=0,faces=0,seams=0;
 const check=(condition,msg)=>{checks++;if(!condition)throw Error(msg)};
 for(const glb of [high,low]){
  const {pos,norm,idx}=glb.mesh("South wing stone rake bands");
  check(idx.length===96,"Unexpected rake topology");
  const n=norm.map(([x,y,z])=>[x*u[0]+z*u[1],x*v[0]+z*v[1],y]);
  const uv=pos.map(([x,y,z],i)=>uvFn((x-p0[0])*u[0]+(z-p0[2])*u[1],(x-p0[0])*v[0]+(z-p0[2])*v[1],y-roof.eave,...n[i],roof));
  for(let i=0;i<idx.length;i+=3){const ids=idx.slice(i,i+3);faces++;
   for(let k=0;k<3;k++){const a=ids[k],b=ids[(k+1)%3];const metric=Math.hypot(...pos[a].map((x,j)=>x-pos[b][j]));const mapped=.48*Math.hypot(uv[a][0]-uv[b][0],uv[a][1]-uv[b][1]);const error=Math.abs(metric-mapped);maxError=Math.max(maxError,error);check(error<.0002,"Metric UV stretch "+error);}
  }
  for(let a=0;a<pos.length;a++)if(Math.abs(n[a][0])>.5)for(let b=0;b<pos.length;b++)if(Math.abs(n[b][0])<.5&&pos[a].every((x,j)=>x===pos[b][j])){seams++;const gap=.48*Math.hypot(uv[a][0]-uv[b][0],uv[a][1]-uv[b][1]);maxSeam=Math.max(maxSeam,gap);check(gap<.0002,"Front seam gap "+gap);}
 }
 check(seams>0,"No seams checked");
 return {checks,faces,seams,maxError,maxSeam};
}
const glbs=['high','low'].map(detail=>readGlb(readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb',import.meta.url))));
console.log(verify(rakeBandUV,...glbs));
