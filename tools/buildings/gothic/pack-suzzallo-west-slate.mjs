// Pack the reviewed coarse west slate using the existing native UW attribute layout.
// OSM contributors, ODbL 1.0. Tile geometry is authored, not surveyed or photo-derived.
// The two inputs are already reviewed assets. No engine or collision changes.
const requireThat=(ok,msg)=>{if(!ok)throw Error(msg)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function parse(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 requireThat(bytes.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===bytes.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
 const n=d.getUint32(12,true),e=20+n;
 requireThat(n%4===0&&e+8<=bytes.length&&d.getUint32(e+4,true)===0x004e4942&&e+8+d.getUint32(e,true)===bytes.length,'Invalid BIN');
 const j=JSON.parse(String.fromCharCode(...bytes.subarray(20,e))),bin=bytes.subarray(e+8);
 requireThat(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&!j.buffers[0].uri,'Unexpected external buffer');
 return {j,bin};
}
function read(g,id,type,component,width){
 const a=g.j.accessors[id],v=g.j.bufferViews[a.bufferView],start=(v.byteOffset??0)+(a.byteOffset??0);
 requireThat(a.type===type&&a.componentType===component&&!a.sparse&&!a.normalized&&v.buffer===0&&(!v.byteStride||v.byteStride===width)&&Number.isInteger(a.count)&&a.count>0&&start>=0&&start+a.count*width<=(v.byteOffset??0)+v.byteLength&&start+a.count*width<=g.bin.length,'Unexpected review accessor');
 return {a,bytes:g.bin.subarray(start,start+a.count*width)};
}
export function packWestSlate(base,review){
 const g=parse(base),r=parse(review),j=g.j,p=r.j.meshes[0].primitives[0];
 const {name:baseName,...baseNode}=j.nodes[0],{name:reviewName,...reviewNode}=r.j.nodes[0];
 requireThat(baseName==='Suzzallo Library'&&reviewName==='Suzzallo west slate review only'&&same(baseNode,reviewNode)&&same(j.scenes[j.scene].nodes,[0,1])&&same(r.j.scenes[r.j.scene].nodes,[0]),'Placement mismatch');
 requireThat(r.j.meshes.length===1&&r.j.meshes[0].primitives.length===1&&same(r.j.materials[p.material],j.materials[9])&&j.materials[9].name==='West roof slate courses'&&!j.meshes[0].primitives.some(x=>x.material===9)&&j.extensionsUsed.includes('KHR_mesh_quantization'),'Unexpected slate or base layout');
 const P=read(r,p.attributes.POSITION,'VEC3',5126,12),N=read(r,p.attributes.NORMAL,'VEC3',5126,12),C=read(r,p.attributes.COLOR_0,'VEC3',5126,12),I=read(r,p.indices,'SCALAR',5123,2),count=P.a.count;
 requireThat(count===8208&&N.a.count===count&&C.a.count===count&&I.a.count===12312,'Unexpected review geometry size');
 const normals=new Int8Array(count*4),colors=new Uint8Array(count*4),nd=new DataView(N.bytes.buffer,N.bytes.byteOffset,N.bytes.byteLength),cd=new DataView(C.bytes.buffer,C.bytes.byteOffset,C.bytes.byteLength),pd=new DataView(P.bytes.buffer,P.bytes.byteOffset,P.bytes.byteLength),idx=new DataView(I.bytes.buffer,I.bytes.byteOffset,I.bytes.byteLength);
 let maxAngle=0,maxColorError=0;
 for(let i=0;i<count;i++){
  const n=[0,1,2].map(k=>nd.getFloat32(i*12+k*4,true)),c=[0,1,2].map(k=>cd.getFloat32(i*12+k*4,true));
  const len=Math.hypot(...n);
  requireThat(Math.abs(len-1)<0.0001&&c.every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&[0,1,2].every(k=>Number.isFinite(pd.getFloat32(i*12+k*4,true))),'Invalid slate vertex');
  const q=n.map(v=>Math.round(Math.max(-1,Math.min(1,v))*127));
  const qc=c.map(v=>Math.round(v*255));
  normals.set(q,i*4);colors.set(qc,i*4);
  const dot=n.reduce((s,v,k)=>s+v*q[k],0)/(len*Math.hypot(...q));
  maxAngle=Math.max(maxAngle,Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI);
  maxColorError=Math.max(maxColorError,...c.map((v,k)=>Math.abs(v-qc[k]/255)));
 }
 requireThat(maxAngle<=0.7&&maxColorError<=0.5/255+1e-8,'Quantization error exceeds budget');
 for(let i=0;i<I.a.count;i++)requireThat(idx.getUint16(i*2,true)<count,'Out of range slate index');
 const chunks=[];let size=g.bin.length;
 function append(raw,a,target,extra={}){
  const bytes=new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength),view=j.bufferViews.length,id=j.accessors.length;
  j.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,target,...(extra.stride?{byteStride:extra.stride}:{})});
  j.accessors.push({...a,bufferView:view,byteOffset:0,...(extra.normalized?{normalized:true,componentType:extra.componentType}:{})});
  chunks.push([size,bytes]);size=(size+bytes.length+3)&~3;return id;
 }
 const attrs={POSITION:append(P.bytes,P.a,34962),NORMAL:append(normals,{type:'VEC3',count},34962,{stride:4,normalized:true,componentType:5120}),COLOR_0:append(colors,{type:'VEC3',count},34962,{stride:4,normalized:true,componentType:5121})};
 const indices=append(I.bytes,I.a,34963);
 j.meshes[0].primitives.push({attributes:attrs,indices,material:9});j.buffers[0].byteLength=size;
 const s=JSON.stringify(j),n=(s.length+3)&~3;
 requireThat([...s].every(c=>c.charCodeAt(0)<128),'Unexpected metadata encoding');
 const out=new Uint8Array(28+n+size),d=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,size],[24+n,0x004e4942]])d.setUint32(i,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);
 out.set(g.bin,28+n);for(const [offset,raw] of chunks)out.set(raw,28+n+offset);
 const old=parse(base),fresh=parse(out);
 requireThat(old.bin.every((v,i)=>v===fresh.bin[i])&&same(old.j.nodes,fresh.j.nodes)&&same(old.j.materials,fresh.j.materials)&&same(old.j.meshes[0].primitives,fresh.j.meshes[0].primitives.slice(0,-1))&&same(old.j.meshes.slice(1),fresh.j.meshes.slice(1)),'Existing geometry changed');
 requireThat(chunks.every(([offset,raw])=>raw.every((v,i)=>v===fresh.bin[offset+i])),'Packed attribute bytes changed');
 const triangles=fresh.j.meshes.reduce((n,m)=>n+m.primitives.reduce((sum,q)=>sum+fresh.j.accessors[q.indices].count/3,0),0);
 return {out,report:{bytes:out.length,triangles,slateTriangles:I.a.count/3,slateVertices:count,retainedBaseBytes:g.bin.length,maxNormalAngleDeg:maxAngle,maxColorError}};
}
