// Repack the checked-in original Suzzallo roof GLBs against the current mapped plan.
// No imagery, silhouette, collision, material, or footprint changes. OSM contributors, ODbL.
function unpack(bytes){
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=dv.getUint32(12,true);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==bytes.length||dv.getUint32(16,true)!==0x4e4f534a||dv.getUint32(24+n,true)!==0x004e4942||dv.getUint32(20+n,true)!==bytes.length-28-n)throw Error("Invalid roof GLB");
 return {j:JSON.parse(String.fromCharCode(...bytes.subarray(20,20+n))),bin:bytes.subarray(28+n)};
}
export function repackCampusRoofGlb(bytes,plan,center){
 const {j,bin}=unpack(bytes),{roof,at}=plan;
 if(j.buffers.length!==1||j.meshes.length!==5||j.accessors.some(a=>a.sparse||a.byteOffset))throw Error("Unexpected roof layout");
 const [ax,az]=at(0,0),[bx,bz]=at(1,0),[cx,cz]=at(0,-1);
 const along=[bx-ax,bz-az],inward=[cx-ax,cz-az];
 const pitch=2*(roof.ridge-roof.eave)/(roof.far-roof.near);
 const srcViews=j.bufferViews.slice(),srcAcc=j.accessors.map(a=>({...a})),parts=[];
 const source=new DataView(bin.buffer,bin.byteOffset,bin.byteLength);
 const components={5121:1,5122:2,5123:2,5125:4,5126:4},counts={SCALAR:1,VEC3:3,VEC4:4};
 let offset=0;
 const read=(id,k)=>{const a=srcAcc[id],v=srcViews[a.bufferView],size=components[a.componentType],c=counts[a.type];if(!size||!c||k<0||k>=a.count)throw Error("Invalid accessor");
  const start=(v.byteOffset||0)+k*(v.byteStride||size*c);
  return Array.from({length:c},(_,i)=>{const p=start+i*size;switch(a.componentType){case 5121:return source.getUint8(p);case 5122:return source.getInt16(p,true);case 5123:return source.getUint16(p,true);case 5125:return source.getUint32(p,true);case 5126:return source.getFloat32(p,true);}});};
 const append=(id,records)=>{const a=j.accessors[id],v=j.bufferViews[a.bufferView],size=components[a.componentType],c=counts[a.type],stride=v.byteStride||size*c;
  const data=new Uint8Array(records.length*stride),d=new DataView(data.buffer);
  records.forEach((record,k)=>record.forEach((x,i)=>{const p=k*stride+i*size;switch(a.componentType){case 5121:d.setUint8(p,x);break;case 5122:d.setInt16(p,x,true);break;case 5123:d.setUint16(p,x,true);break;case 5125:d.setUint32(p,x,true);break;case 5126:d.setFloat32(p,x,true);break;}}));
  v.byteOffset=offset;v.byteLength=data.length;a.count=records.length;
  const pad=(4-data.length%4)%4;parts.push(data,new Uint8Array(pad));offset+=data.length+pad;
 };
 function normalFor(name,pos,n){
   const t=n[0]*along[0]+n[2]*along[1],d=n[0]*inward[0]+n[2]*inward[1];
   const plane=(s,p,up=1)=>{const len=Math.hypot(1,p);return [s*inward[0]*p/len,up/len,s*inward[1]*p/len];};
   const axis=(a,s)=>[s*a[0],0,s*a[1]];
   switch(name){
    case "South wing slate slopes":return plane(d<0?-1:1,pitch);
    case "South wing brick gables":{const x=pos[0]+center[0]-ax,z=pos[2]+center[1]-az;return axis(along,x*along[0]+z*along[1]<(roof.start+roof.end)/2?-1:1);}
    case "South wing folded ridge cap":return Math.abs(t)>.5?axis(along,Math.sign(t)):plane(Math.sign(d),pitch+.065/.14);
    case "South wing stone rake bands":return Math.abs(t)>.5?axis(along,Math.sign(t)):Math.abs(n[1])<.5?axis(inward,Math.sign(d)):plane(Math.sign(d),pitch,Math.sign(n[1]));
    case "South wing slate eave edging":return Math.abs(n[1])>.5?plane(d<0?-1:1,pitch+(.008-.025)/.16):Math.abs(t)>Math.abs(d)?axis(along,t<0?-1:1):axis(inward,d<0?-1:1);
    default:throw Error("Unexpected roof mesh "+name);
   }
 }
 const stats=[];const used=new Set();
 for(const mesh of j.meshes){
  if(mesh.primitives.length!==1)throw Error("Multiple roof primitives");
  const p=mesh.primitives[0],attrs=p.attributes,keys=Object.keys(attrs),ids=keys.map(k=>attrs[k]),idx=p.indices;
  if(p.mode!==4||!keys.includes("POSITION")||!keys.includes("NORMAL")||keys.some(k=>!["POSITION","NORMAL","COLOR_0"].includes(k))||srcAcc[attrs.NORMAL].componentType!==5122||!srcAcc[attrs.NORMAL].normalized)throw Error("Unexpected mesh encoding");
  for(const id of [...ids,idx]){if(used.has(id)||used.has("view"+srcAcc[id].bufferView))throw Error("Shared accessor");used.add(id);used.add("view"+srcAcc[id].bufferView);}
  const before=srcAcc[attrs.POSITION].count,indices=[],records=keys.map(()=>[]),seen=new Map(),remap=new Map();
  let corrected=0,minNormalDot=1,minFaceDot=1;
  for(let i=0;i<srcAcc[idx].count;i++){
   const old=read(idx,i)[0];let next=remap.get(old);
   if(next===undefined){
    const vals=ids.map(id=>read(id,old)),ni=keys.indexOf("NORMAL"),pi=keys.indexOf("POSITION"),n=vals[ni],pos=vals[pi];
    const prior=n.map(x=>Math.max(-1,x/32767)),canonical=normalFor(mesh.name,pos,prior),len=Math.hypot(...canonical);
    if(Math.abs(len-1)>1e-8)throw Error("Non-unit analytic normal");
    const packed=canonical.map(x=>Math.round(Math.max(-1,Math.min(1,x))*32767));
    const after=packed.map(x=>x/32767),dot=prior.reduce((s,x,k)=>s+x*after[k],0);
    if(dot<.9998)throw Error("Normal classification changed orientation");
    minNormalDot=Math.min(minNormalDot,dot);if(n.some((x,k)=>x!==packed[k]))corrected++;
    vals[ni]=packed;
    const key=vals.map(v=>v.map(x=>Object.is(x,-0)?"-0":String(x)).join(",")).join("|");
    next=seen.get(key);if(next===undefined){next=seen.size;seen.set(key,next);vals.forEach((v,k)=>records[k].push(v));}
    remap.set(old,next);
   }
   indices.push([next]);
  }
  if(remap.size!==before||indices.length%3)throw Error("Unused vertices or malformed triangles");
  // Every indexed position/color is exactly preserved; validate the new packed
  // normal on the actual triangle winding, including tiny hard-face returns.
  const pi=keys.indexOf("POSITION"),ni=keys.indexOf("NORMAL");
  for(let i=0;i<indices.length;i+=3){
   const k=indices.slice(i,i+3).map(x=>x[0]),a=k.map(x=>records[pi][x]);
   for(let q=0;q<3;q++)for(let v=0;v<keys.length;v++)if(v!==ni&&!read(ids[v],read(idx,i+q)[0]).every((x,c)=>Object.is(x,records[v][k[q]][c])))throw Error("Vertex attribute changed");
   const u=a[1].map((x,c)=>x-a[0][c]),w=a[2].map((x,c)=>x-a[0][c]),cross=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],length=Math.hypot(...cross);
   if(length<1e-6)throw Error("Degenerate triangle");
   for(const v of k){const n=records[ni][v].map(x=>x/32767),dot=cross.reduce((s,x,c)=>s+x*n[c],0)/length;if(dot<.9999||Math.abs(Math.hypot(...n)-1)>1e-4)throw Error("Packed normal inconsistent with winding");minFaceDot=Math.min(minFaceDot,dot);}
  }
  // Preserve the same component widths, topology, material and position bounds.
  ids.forEach((id,k)=>append(id,records[k]));append(idx,indices);
  stats.push({name:mesh.name,triangles:indices.length/3,before,after:seen.size,corrected,minNormalDot,minFaceDot});
 }
 if(used.size!==j.accessors.length+j.bufferViews.length)throw Error("Unexpected unused GLB layout");
 j.buffers[0].byteLength=offset;
 const json=JSON.stringify(j),n=(json.length+3)&~3,out=new Uint8Array(28+n+offset),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546c67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);dv.setUint32(12,n,true);dv.setUint32(16,0x4e4f534a,true);
 out.fill(32,20,20+n);for(let i=0;i<json.length;i++){if(json.charCodeAt(i)>127)throw Error("Non-ASCII metadata");out[20+i]=json.charCodeAt(i);}
 dv.setUint32(20+n,offset,true);dv.setUint32(24+n,0x004e4942,true);let cursor=28+n;for(const p of parts){out.set(p,cursor);cursor+=p.length;}
 return {bytes:out,stats};
}
