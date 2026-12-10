// Reuse the original fitted UW west roof tile mesh, not photo pixels.
// OSM contributors, ODbL 1.0. Authored tile sizes/colors are estimates.
// Restore coarse slate courses on near-light without rebuilding the roof or moving its registration.
function check(ok,msg){if(!ok)throw Error(msg)}
function parse(b){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 check(b.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
 const e=20+d.getUint32(12,true);
 check(e+8<=b.length&&d.getUint32(e+4,true)===0x004e4942&&e+8+d.getUint32(e,true)===b.length,'Invalid BIN');
 const j=JSON.parse(String.fromCharCode(...b.subarray(20,e))),bin=b.subarray(e+8);
 check(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&!j.buffers[0].uri,'Unexpected buffer');
 return {j,bin};
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const close=(a,b,t=0.00002)=>Math.abs(a-b)<=t;
function reader(g,id,type,component,width){
 const a=g.j.accessors[id],v=g.j.bufferViews[a.bufferView];
 const offset=(v.byteOffset||0)+(a.byteOffset||0);
 check(a.type===type&&a.componentType===component&&!a.sparse&&!a.normalized&&v.buffer===0&&(!v.byteStride||v.byteStride===width)&&offset+a.count*width<=g.bin.length,'Unexpected authored slate accessor');
 const d=new DataView(g.bin.buffer,g.bin.byteOffset+offset,a.count*width);
 return {count:a.count,get:i=>type==='VEC3'?[0,1,2].map(k=>d.getFloat32(i*12+k*4,true)):d.getUint16(i*2,true)};
}
export function restoreWestSlate(native,light){
 const src=parse(native),dst=parse(light),j=dst.j;
 const p=src.j.meshes[0].primitives[9];
 check(src.j.nodes[0].name==='Suzzallo Library'&&equal(src.j.nodes[0],j.nodes[0])&&equal(j.scenes[j.scene].nodes,[0,1])&&j.nodes[1].name==='Suzzallo campus Grant Lane roof refinement','Native transform or candidate scene changed');
 check(src.j.materials[p.material].name==='West roof slate courses'&&equal(src.j.materials[p.material],j.materials[9])&&!j.meshes[0].primitives.some(x=>x.material===9),'Slate material missing or already present');
 const pos=reader(src,p.attributes.POSITION,'VEC3',5126,12),norm=reader(src,p.attributes.NORMAL,'VEC3',5126,12),color=reader(src,p.attributes.COLOR_0,'VEC3',5126,12),idx=reader(src,p.indices,'SCALAR',5123,2);
 check(pos.count===31844&&norm.count===pos.count&&color.count===pos.count&&idx.count===47766,'Authored tile count changed');
 const groups=[],tiles=[];
 for(let q=0;q<pos.count/4;q++){
  const i=q*4,P=[0,1,2,3].map(k=>pos.get(i+k)),N=norm.get(i),C=color.get(i);
  check([0,1,2,0,2,3].every((v,k)=>idx.get(q*6+k)===i+v),'Unexpected authored tile winding');
  check(P.flat().every(Number.isFinite)&&N.every(Number.isFinite)&&C.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'Non-finite slate');
  check(P[1][0]>P[0][0]&&P[2][1]>P[1][1]&&P[2][2]<P[1][2]&&close(P[0][0],P[3][0])&&close(P[1][0],P[2][0])&&[1,2,3].every(k=>norm.get(i+k).every((v,d)=>close(v,N[d]))&&color.get(i+k).every((v,d)=>close(v,C[d]))),'Unexpected tile plane/color');
  const t={P,N,C};tiles.push(t);
  const group=groups.at(-1),last=group?.at(-1);
  const gap=last?P[0][0]-last.P[1][0]:Infinity;
  // Only combine adjacent tiles on the same slope row. Preserve row seams and end extents.
  if(group&&group.length<4&&gap>=-0.00002&&gap<=0.04&&[1,2].every(k=>close(P[0][k],last.P[1][k])&&close(P[3][k],last.P[2][k]))&&N.every((v,k)=>close(v,last.N[k])))group.push(t);
  else groups.push([t]);
 }
 const count=groups.length*4;
 check(count<pos.count&&count<65535&&groups.reduce((n,g)=>n+g.length,0)===tiles.length,'Unexpected coarse tile grouping');
 const pv=new Float32Array(count*3),nv=new Float32Array(count*3),cv=new Float32Array(count*3),iv=new Uint16Array(groups.length*6);
 const mins=[Infinity,Infinity,Infinity],maxs=[-Infinity,-Infinity,-Infinity];
 let planeError=0;
 groups.forEach((g,q)=>{
  const a=g[0],z=g.at(-1),corners=[a.P[0],z.P[1],z.P[2],a.P[3]],N=a.N;
  const C=[0,1,2].map(k=>g.reduce((s,t)=>s+t.C[k],0)/g.length);
  const origin=corners[0],plane=p=>Math.abs(p.reduce((s,v,k)=>s+(v-origin[k])*N[k],0));
  const width=corners[1][0]-corners[0][0];
  check(width>0&&corners[2][1]>corners[1][1],'Degenerate coarse slate');
  for(const t of g)for(const p of t.P){check(p[0]>=corners[0][0]-0.00002&&p[0]<=corners[1][0]+0.00002,'Tile outside grouped span');planeError=Math.max(planeError,plane(p))}
  corners.forEach((p,k)=>{pv.set(p,(q*4+k)*3);nv.set(N,(q*4+k)*3);cv.set(C,(q*4+k)*3);for(let d=0;d<3;d++){mins[d]=Math.min(mins[d],p[d]);maxs[d]=Math.max(maxs[d],p[d])}});
  iv.set([0,1,2,0,2,3].map(i=>q*4+i),q*6);
 });
 check(planeError<0.00002,'Coarse tile plane changed');
 check(mins.every((v,k)=>close(v,src.j.accessors[p.attributes.POSITION].min[k]))&&maxs.every((v,k)=>close(v,src.j.accessors[p.attributes.POSITION].max[k])),'West slate silhouette bounds changed');
 const chunks=[],oldBin=dst.bin;let size=oldBin.length;
 function append(array,type,component,target,n,min,max){
  const raw=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);const view=j.bufferViews.length,id=j.accessors.length;
  j.bufferViews.push({buffer:0,byteOffset:size,byteLength:raw.length,target});chunks.push([size,raw]);size=(size+raw.length+3)&~3;
  j.accessors.push({bufferView:view,componentType:component,count:n,type,...(min?{min,max}:{})});return id;
 }
 const attributes={POSITION:append(pv,'VEC3',5126,34962,count,mins,maxs),NORMAL:append(nv,'VEC3',5126,34962,count),COLOR_0:append(cv,'VEC3',5126,34962,count)};
 const indices=append(iv,'SCALAR',5123,34963,iv.length,[0],[count-1]);
 j.meshes[0].primitives.push({attributes,indices,material:9});
 j.buffers[0].byteLength=size;
 const s=JSON.stringify(j),n=(s.length+3)&~3;
 check([...s].every(c=>c.charCodeAt(0)<128),'Unexpected non-ASCII metadata');
 const out=new Uint8Array(28+n+size),d=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,size],[24+n,0x004e4942]])d.setUint32(i,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);
 out.set(oldBin,28+n);for(const [offset,raw] of chunks)out.set(raw,28+n+offset);
 const before=parse(light),after=parse(out);
 check(before.bin.every((v,i)=>v===after.bin[i])&&equal(before.j.nodes,after.j.nodes)&&equal(before.j.materials,after.j.materials)&&equal(before.j.meshes[0].primitives,after.j.meshes[0].primitives.slice(0,-1))&&equal(before.j.meshes.slice(1),after.j.meshes.slice(1)),'Existing near-light geometry altered');
 const total=after.j.meshes.reduce((n,m)=>n+m.primitives.reduce((s,p)=>s+after.j.accessors[p.indices].count/3,0),0);
 return {out,report:{sourceTiles:tiles.length,coarseTiles:groups.length,coarseTriangles:iv.length/3,totalTriangles:total,bytes:out.length,maxPlaneError:planeError,retainedBytes:oldBin.length}};
}

// Standalone review artifact only; never register this as another building.
// Retain the native root transform so the overlay can be inspected in the same local coordinates.
export function extractWestSlateReview(full){
 const {j,bin}=parse(full),p=j.meshes[0].primitives.at(-1);
 check(p.material===9&&j.materials[9].name==='West roof slate courses','Missing coarse west slate');
 const ids=[p.attributes.POSITION,p.attributes.NORMAL,p.attributes.COLOR_0,p.indices];
 const accessors=[],bufferViews=[],chunks=[];let size=0;
 for(const id of ids){
  const a=j.accessors[id],v=j.bufferViews[a.bufferView],start=v.byteOffset||0;
  check(v.buffer===0&&start+v.byteLength<=bin.length,'Invalid coarse slate buffer');
  accessors.push({...a,bufferView:bufferViews.length});
  bufferViews.push({...v,byteOffset:size});
  chunks.push([size,bin.subarray(start,start+v.byteLength)]);
  size=(size+v.byteLength+3)&~3;
 }
 const review={asset:{version:'2.0',generator:'UW Gothic west slate review'},scene:0,scenes:[{nodes:[0]}],nodes:[{...j.nodes[0],name:'Suzzallo west slate review only',mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0}]}],materials:[j.materials[9]],accessors,bufferViews,buffers:[{byteLength:size}]};
 const s=JSON.stringify(review),n=(s.length+3)&~3,out=new Uint8Array(28+n+size),d=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,size],[24+n,0x004e4942]])d.setUint32(i,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);
 for(const [offset,raw] of chunks)out.set(raw,28+n+offset);
 const parsed=parse(out);
 check(chunks.every(([offset,raw])=>raw.every((v,i)=>v===parsed.bin[offset+i])),'Review geometry changed');
 return out;
}
