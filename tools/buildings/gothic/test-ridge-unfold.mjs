// Validate both checked-in folded-cap GLBs, including the two end UV islands.
import {readFileSync} from 'node:fs';
import {ridgeCapUV,ridgeCapTint,ridgeCapFaceNormal,planCampusSuzzalloRoof,compactRidgeCapCorners} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';
function readGlb(bytes){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),len=dv.getUint32(12,true),j=JSON.parse(String.fromCharCode(...bytes.slice(20,20+len))),bin=28+len;
 const read=k=>{const a=j.accessors[k],v=j.bufferViews[a.bufferView],n=a.type==="VEC3"?3:1,sz={5126:4,5122:2,5121:1,5123:2,5125:4}[a.componentType],stride=v.byteStride||sz*n;return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,c)=>{let p=bin+(v.byteOffset||0)+(a.byteOffset||0)+i*stride+c*sz;return a.componentType===5126?dv.getFloat32(p,true):a.componentType===5122?Math.max(-1,dv.getInt16(p,true)/32767):a.componentType===5121?dv.getUint8(p):a.componentType===5123?dv.getUint16(p,true):dv.getUint32(p,true)}))};
 const mesh=name=>{const p=j.meshes.find(x=>x.name===name).primitives[0];return {pos:read(p.attributes.POSITION),norm:read(p.attributes.NORMAL),idx:read(p.indices).flat()}};
 return {mesh};
}

function verify(high,low){
 const roof={start:1.5,end:28.5,near:.75,far:10,eave:20.38,ridge:24.7};
 const eaves=low.mesh("South wing slate slopes").pos.filter(p=>Math.abs(p[1]-roof.eave)<1e-4);
 const p0=eaves.slice().sort((a,b)=>Math.hypot(a[0]-38.4,a[2]-37.8)-Math.hypot(b[0]-38.4,b[2]-37.8))[0];
 const p1=eaves.find(p=>Math.abs(Math.hypot(p[0]-p0[0],p[2]-p0[2])-27)<.001);
 const p2=eaves.find(p=>Math.abs(Math.hypot(p[0]-p0[0],p[2]-p0[2])-9.25)<.001);
 if(!p1||!p2)throw Error("Missing roof basis");
 const u=[(p1[0]-p0[0])/27,(p1[2]-p0[2])/27],v=[(p2[0]-p0[0])/9.25,(p2[2]-p0[2])/9.25];
 let triangles=0,checks=0,maxError=0,maxSeam=0;
 const check=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
 for(const glb of [high,low]){
  const {pos,norm,idx}=glb.mesh("South wing folded ridge cap");
  check(idx.length===24,"Unexpected folded cap topology");
  const local=pos.map(([x,y,z])=>[(x-p0[0])*u[0]+(z-p0[2])*u[1],(x-p0[0])*v[0]+(z-p0[2])*v[1]-4.625,y]);
  const out=[];
  for(let i=0;i<idx.length;i+=3){
   const ids=idx.slice(i,i+3),side=Math.sign(ids.reduce((sum,k)=>sum+local[k][1],0));
   const end=Math.abs(norm[ids[0]][0]*u[0]+norm[ids[0]][2]*u[1])>.5;
   const uv=ids.map(k=>ridgeCapUV(...local[k],end,roof,side));
   for(let k=0;k<3;k++){
    const l=(k+1)%3,metric=Math.hypot(...pos[ids[k]].map((x,j)=>x-pos[ids[l]][j]));
    const error=Math.abs(metric-.75*Math.hypot(uv[k][0]-uv[l][0],uv[k][1]-uv[l][1]));
    maxError=Math.max(maxError,error);check(error<.0001,"UV edge error "+error);
   }
   ids.forEach((id,k)=>out.push({id,uv:uv[k],end,side}));triangles++;
  }
  for(const a of out)for(const b of out)if(a.end!==b.end&&pos[a.id].every((x,j)=>x===pos[b.id][j])){
   const gap=.75*Math.hypot(a.uv[0]-b.uv[0],a.uv[1]-b.uv[1]);
   maxSeam=Math.max(maxSeam,gap);check(gap<.0001,"Top/end seam gap "+gap);
  }
 }
 for(let x=0;x<32;x++)for(let y=0;y<16;y++){
  const q=ridgeCapTint(x,y);
  check(q>=231&&q<=255&&q===ridgeCapTint(x,15-y),"Invalid cross-fold tint");
 }
 return {checks,triangles,maxError,maxSeam};
}
const glbs=['high','low'].map(detail=>readGlb(readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb',import.meta.url))));
console.log(verify(...glbs));

// Verify actual checked-in near/far cap streams after runtime UV unfolding.
// Use the real OSM projection, not a basis recovered from rounded GLB edges.
const readJSON=path=>JSON.parse(readFileSync(new URL('../../../'+path,import.meta.url),'utf8'));
const site=readJSON('data/landmark-sites.json').buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=readJSON('data/world.json').origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const p=planCampusSuzzalloRoof({id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',footprint:rings[0],holes:rings.slice(1)});
if(!p)throw Error('OSM plan rejected');
const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
const along=[bx-ax,bz-az],inward=[cx-ax,cz-az],mid=(p.roof.near+p.roof.far)/2;
let checks=0;
const check=(ok,msg)=>{checks++;if(!ok)throw Error(msg)};
for(const glb of glbs){
 const {pos,norm,idx}=glb.mesh('South wing folded ridge cap');
 const local=pos.map(([x,y,z])=>{
  x+=-52.057917-ax;z+=-95.220800-az;
  return [x*along[0]+z*along[1]-p.roof.start,x*inward[0]+z*inward[1]-mid];
 });
 const pp=[],nn=[],uu=[];
 for(let i=0;i<idx.length;i+=3){
  const ids=idx.slice(i,i+3),side=Math.sign(ids.reduce((a,k)=>a+local[k][1],0));
  for(const k of ids){
   const [t,d]=local[k],end=Math.abs(norm[k][0]*along[0]+norm[k][2]*along[1])>.5;
   pp.push(...pos[k]);nn.push(...ridgeCapFaceNormal(norm[k],along,inward,p.roof));
   uu.push(...ridgeCapUV(t,d,pos[k][1],end,p.roof,side));
  }
 }
 const P=Float32Array.from(pp),N=Float32Array.from(nn),U=Float32Array.from(uu);
 const c=compactRidgeCapCorners(P,N,U);
 check(c.indices.length===24,'triangle count');
 check(c.positions.length/3===19,'expected 19 exact corner tuples');
 for(let i=0;i<c.indices.length;i++){
  const k=c.indices[i];
  for(const [a,b,w] of [[P,c.positions,3],[N,c.normals,3],[U,c.uv,2]])
   for(let j=0;j<w;j++)check(Object.is(a[i*w+j],b[k*w+j]),'changed expanded attribute stream');
 }
 const isEnd=k=>Math.abs(c.normals[k*3]*along[0]+c.normals[k*3+2]*along[1])>.5;
 for(let j=0;j<c.positions.length/3;j++)for(let k=j+1;k<c.positions.length/3;k++){
  if(isEnd(j)===isEnd(k)||Math.hypot(...Array.from({length:3},(_,v)=>c.positions[j*3+v]-c.positions[k*3+v]))>1e-6)continue;
  check(Math.hypot(c.uv[j*2]-c.uv[k*2],c.uv[j*2+1]-c.uv[k*2+1])<.00002,'seam gap');
 }
}
console.log({compactionChecks:checks,verticesPerLOD:19,trianglesPerLOD:8});
