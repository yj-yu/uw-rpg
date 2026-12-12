// Original UW authored roof geometry; OSM contributors, ODbL 1.0.
// Optional review-only candidate: retain the near scene and extend its existing slate draw.
export function buildDoubleSlope(near,rear){
 const check=(ok,msg)=>{if(!ok)throw Error(msg)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
 function parse(b){
  const d=view(b);check(b.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a,'Bad GLB');
  const n=d.getUint32(12,true),start=28+n;
  check(n%4===0&&start<=b.length&&d.getUint32(24+n,true)===0x004e4942&&start+d.getUint32(20+n,true)===b.length,'Bad chunks');
  let s='';for(let i=20;i<20+n;i+=8192)s+=String.fromCharCode(...b.subarray(i,Math.min(i+8192,20+n)));
  const j=JSON.parse(s),bin=b.subarray(start);check(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&!j.buffers[0].uri,'External buffer');return {j,bin};
 }
 const a=parse(near),r=parse(rear),j=a.j,k=r.j,f=8208,b=8168,fi=12312,bi=12252;
 check(near.length===2901804&&rear.length===319924&&j.bufferViews.length===64&&j.accessors.length===64&&k.bufferViews.length===4&&k.accessors.length===4,'Unexpected input layout');
 const p=j.meshes[0].primitives.filter(x=>x.material===9),rp=k.meshes[0].primitives[0];
 check(p.length===1&&same(p[0],{attributes:{POSITION:60,NORMAL:61,COLOR_0:62},indices:63,material:9})&&same(rp,{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0})&&k.meshes.length===1&&k.meshes[0].primitives.length===1,'Unexpected slate layout');
 const {name:an,...at}=j.nodes[0],{name:rn,...rt}=k.nodes[0];
 check(an==='Suzzallo Library'&&rn==='Suzzallo west slate review only'&&same(at,rt)&&same(j.materials[9],k.materials[0])&&same(j.scenes[j.scene].nodes,[0,1])&&same(k.scenes[k.scene].nodes,[0])&&k.asset.extras?.estimated===true,'Placement mismatch');
 function read(g,i,count,type,component,width){
  const v=g.j.bufferViews[i],x=g.j.accessors[i];
  check(x.bufferView===i&&x.count===count&&x.type===type&&x.componentType===component&&!x.sparse&&(x.byteOffset??0)===0&&v.buffer===0&&v.byteLength===count*width&&(v.byteStride??width)===width&&Number.isInteger(v.byteOffset)&&v.byteOffset>=0&&v.byteOffset+v.byteLength<=g.bin.length,'Unexpected accessor');
  return g.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);
 }
 const old=[read(a,60,f,'VEC3',5126,12),read(a,61,f,'VEC3',5120,4),read(a,62,f,'VEC3',5121,4),read(a,63,fi,'SCALAR',5123,2)];
 const raw=[read(r,0,b,'VEC3',5126,12),read(r,1,b,'VEC3',5126,12),read(r,2,b,'VEC3',5126,12),read(r,3,bi,'SCALAR',5123,2)];
 check(j.accessors[61].normalized===true&&j.accessors[62].normalized===true&&k.accessors.every(x=>!x.normalized),'Normalization mismatch');
 const prefix=j.bufferViews[60].byteOffset;let end=prefix;
 for(let i=60;i<64;i++){check(j.bufferViews[i].byteOffset===end,'Not at tail');end+=j.bufferViews[i].byteLength}
 check(end===a.bin.length&&j.bufferViews.slice(0,60).every(v=>v.byteOffset+v.byteLength<=prefix)&&j.meshes.flatMap(m=>m.primitives).filter(q=>q!==p[0]).every(q=>[...Object.values(q.attributes),q.indices].every(id=>id<60)),'Shared tail');
 const n=new Uint8Array(b*4),c=new Uint8Array(b*4),idx=new Uint8Array(bi*2),nd=view(raw[1]),cd=view(raw[2]),pd=view(raw[0]),id=view(raw[3]),od=view(idx);
 let normalError=0,colorError=0;const min=[...j.accessors[60].min],max=[...j.accessors[60].max];
 for(let i=0;i<b;i++){
  const pos=[0,1,2].map(h=>pd.getFloat32(i*12+h*4,true)),norm=[0,1,2].map(h=>nd.getFloat32(i*12+h*4,true)),col=[0,1,2].map(h=>cd.getFloat32(i*12+h*4,true));
  check(pos.every(Number.isFinite)&&pos[2]<-8.77&&pos[2]>-18.2&&Math.abs(Math.hypot(...norm)-1)<.0001&&col.every(x=>Number.isFinite(x)&&x>=0&&x<=1),'Bad rear vertex');
  const q=norm.map(x=>Math.round(x*127)),qc=col.map(x=>Math.round(x*255));q.forEach((x,h)=>n[i*4+h]=x&255);qc.forEach((x,h)=>c[i*4+h]=x);
  normalError=Math.max(normalError,Math.acos(Math.max(-1,Math.min(1,norm.reduce((s,x,h)=>s+x*q[h],0)/(Math.hypot(...norm)*Math.hypot(...q)))))*180/Math.PI);
  colorError=Math.max(colorError,...col.map((x,h)=>Math.abs(x-qc[h]/255)));pos.forEach((x,h)=>{min[h]=Math.min(min[h],x);max[h]=Math.max(max[h],x)});
 }
 check(normalError<=.7&&colorError<=.5/255+1e-8,'Quantization error');
 let maxIndex=0;
 for(let i=0;i<bi;i+=3){
  const ids=[0,1,2].map(h=>id.getUint16((i+h)*2,true));check(ids.every(x=>x<b)&&new Set(ids).size===3,'Bad rear indices');
  const pts=ids.map(x=>[0,1,2].map(h=>pd.getFloat32(x*12+h*4,true))),u=pts[1].map((x,h)=>x-pts[0][h]),v=pts[2].map((x,h)=>x-pts[0][h]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  check(Math.hypot(...cross)>1e-8&&cross.reduce((s,x,h)=>s+x*nd.getFloat32(ids[0]*12+h*4,true),0)>0,'Bad rear winding');
  ids.forEach((x,h)=>{od.setUint16((i+h)*2,f+x,true);maxIndex=Math.max(maxIndex,f+x)});
 }
 const add=[raw[0],n,c,idx],total=prefix+old.reduce((s,x,i)=>s+x.length+add[i].length,0),bin=new Uint8Array(total);bin.set(a.bin.subarray(0,prefix));
 let offset=prefix;
 for(let i=0;i<4;i++){const v=j.bufferViews[i+60];v.byteOffset=offset;v.byteLength=old[i].length+add[i].length;bin.set(old[i],offset);bin.set(add[i],offset+old[i].length);offset+=v.byteLength;j.accessors[i+60].count=i===3?fi+bi:f+b}
 j.accessors[60].min=min;j.accessors[60].max=max;j.accessors[63].max=[maxIndex];j.buffers[0].byteLength=total;
 const s=JSON.stringify(j),pad=(s.length+3)&~3,out=new Uint8Array(28+pad+total),d=view(out);
 check([...s].every(x=>x.charCodeAt(0)<128),'Non-ASCII metadata');
 for(const [i,x] of [[0,0x46546c67],[4,2],[8,out.length],[12,pad],[16,0x4e4f534a],[20+pad,total],[24+pad,0x004e4942]])d.setUint32(i,x,true);
 out.fill(32,20,20+pad);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(bin,28+pad);
 const fresh=parse(out),base=parse(near);
 check(same(base.j.nodes,fresh.j.nodes)&&same(base.j.meshes,fresh.j.meshes)&&same(base.j.materials,fresh.j.materials)&&same(base.j.scenes,fresh.j.scenes)&&same(base.j.accessors.slice(0,60),fresh.j.accessors.slice(0,60))&&same(base.j.bufferViews.slice(0,60),fresh.j.bufferViews.slice(0,60))&&base.bin.subarray(0,prefix).every((x,i)=>x===fresh.bin[i]),'Non-roof data changed');
 for(let i=0;i<4;i++){const o=fresh.j.bufferViews[60+i].byteOffset;check(old[i].every((x,h)=>x===fresh.bin[o+h])&&add[i].every((x,h)=>x===fresh.bin[o+old[i].length+h]),'Slate data changed')}
 const triangles=j.meshes.flatMap(m=>m.primitives).reduce((s,q)=>s+j.accessors[q.indices].count/3,0);check(triangles===84535,'Unexpected triangles');
 return {out,report:{triangles,slateTriangles:(fi+bi)/3,slateVertices:f+b,primitiveCount:j.meshes.flatMap(m=>m.primitives).length,bytes:out.length,retainedPrefixBytes:prefix,maxNormalAngleDeg:normalError,maxColorError:colorError}};
}
