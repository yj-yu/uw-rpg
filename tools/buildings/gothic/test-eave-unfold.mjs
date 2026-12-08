// Validate metric unfolding against both checked-in GLB meshes, not synthetic vertices.
import {readFileSync} from 'node:fs';
import {eaveReturnUV} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
function readGlb(bytes){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),len=dv.getUint32(12,true),j=JSON.parse(String.fromCharCode(...bytes.slice(20,20+len))),bin=28+len;
 const read=k=>{const a=j.accessors[k],v=j.bufferViews[a.bufferView],n=a.type==="VEC3"?3:1,sz={5126:4,5122:2,5121:1,5123:2,5125:4}[a.componentType],stride=v.byteStride||sz*n;return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,c)=>{let p=bin+(v.byteOffset||0)+(a.byteOffset||0)+i*stride+c*sz;return a.componentType===5126?dv.getFloat32(p,true):a.componentType===5122?Math.max(-1,dv.getInt16(p,true)/32767):a.componentType===5121?dv.getUint8(p):a.componentType===5123?dv.getUint16(p,true):dv.getUint32(p,true)}))};
 const mesh=name=>{const p=j.meshes.find(x=>x.name===name).primitives[0];return {pos:read(p.attributes.POSITION),norm:read(p.attributes.NORMAL),idx:read(p.indices).flat()}};
 return {mesh};
}
function verify(eaveReturnUV,high,low){
 const roof={start:1.5,end:28.5,near:.75,far:10,eave:20.38,ridge:24.7};
 const tile=.75,course=(roof.far-roof.near)/32,topPitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near)+(.008-.025)/.16,topLength=Math.hypot(1,topPitch);
 const {pos}=low.mesh("South wing slate slopes"),eaves=pos.filter(p=>Math.abs(p[1]-roof.eave)<1e-4);
 // The original plan's approximate near-start corner is used only to select
 // the actual GLB vertex; all basis vectors come from the exported mesh.
 const p0=eaves.slice().sort((a,b)=>Math.hypot(a[0]-38.4,a[2]-37.8)-Math.hypot(b[0]-38.4,b[2]-37.8))[0];
 const p1=eaves.find(p=>Math.abs(Math.hypot(p[0]-p0[0],p[2]-p0[2])-27)<.001);
 const p2=eaves.find(p=>Math.abs(Math.hypot(p[0]-p0[0],p[2]-p0[2])-9.25)<.001);
 if(!p1||!p2)throw Error("Failed to recover basis");
 const u=[(p1[0]-p0[0])/27,(p1[2]-p0[2])/27],v=[(p2[0]-p0[0])/9.25,(p2[2]-p0[2])/9.25];
 let checks=0,maxError=0,maxCorner=0,faces=0;
 const check=(condition,msg)=>{checks++;if(!condition)throw Error(msg)};
 for(const glb of [high,low]){
  const {pos,norm,idx}=glb.mesh("South wing slate eave edging");
  check(pos.length===40&&idx.length===60,"Unexpected eave topology");
  const uv=pos.map(([x,y,z],i)=>{
   const t=(x-p0[0])*u[0]+(z-p0[2])*u[1],d=roof.near+(x-p0[0])*v[0]+(z-p0[2])*v[1];
   const depth=Math.min(d-roof.near,roof.far-d),phase=d>(roof.near+roof.far)/2?.5:0;
   const n=norm[i],nt=Math.abs(n[0]*u[0]+n[2]*u[1]),nd=Math.abs(n[0]*v[0]+n[2]*v[1]);
   if(Math.abs(n[1])>.5)return [t/tile+phase,depth/(2*course)];
   return eaveReturnUV(t,d,y,nt,nd,roof);
  });
  for(let i=0;i<idx.length;i+=3){
   const ids=idx.slice(i,i+3);faces++;
   for(let k=0;k<3;k++){
    const a=ids[k],b=ids[(k+1)%3],p=pos[a],q=pos[b];
    const metric=Math.hypot(...p.map((x,j)=>x-q[j]));
    const mapped=Math.hypot((uv[a][0]-uv[b][0])*tile,(uv[a][1]-uv[b][1])*2*course*topLength);
    const error=Math.abs(metric-mapped);maxError=Math.max(error,maxError);
    check(error<.00015,"Metric UV stretch "+error);
   }
  }
  // Check every coincident top/return corner without requiring lower return
  // islands to share a seam: those are independent unfolded faces.
  for(let a=0;a<pos.length;a++)if(Math.abs(norm[a][1])>.5)for(let b=0;b<pos.length;b++)if(Math.abs(norm[b][1])<.5&&pos[a].every((x,j)=>x===pos[b][j])){
   const gap=Math.hypot(uv[a][0]-uv[b][0],uv[a][1]-uv[b][1]);maxCorner=Math.max(maxCorner,gap);
   check(gap<.00015,"Top/return phase discontinuity "+gap);
  }
  for(const d of [roof.near,roof.far,roof.near+.16,roof.far-.16]){
   const depth=Math.min(d-roof.near,roof.far-d),top=roof.eave+2*(roof.ridge-roof.eave)/(roof.far-roof.near)*depth+.025+(.008-.025)*Math.min(1,depth/.16);
   const topUV=eaveReturnUV(4,d,top,0,1,roof),bottomUV=eaveReturnUV(4,d,top-.008,0,1,roof);
   check(depth<.08?bottomUV[1]<topUV[1]:bottomUV[1]>topUV[1],"Long return must unfold away from lip");
  }
 }
 return {checks,faces,maxError,maxCorner};
}
const glbs=['high','low'].map(detail=>readGlb(readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb',import.meta.url))));
console.log(verify(eaveReturnUV,...glbs));
