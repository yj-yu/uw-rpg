// Lossless vertex welding for the existing single-asset Suzzallo candidates.
// OSM contributors (ODbL 1.0); original UW geometry, no new imagery.
// Merge vertices only within a material primitive when EVERY stored attribute byte matches.
// Preserve triangle order, normals, colors, material slots, node transforms and all positions.
const requireThat=(test,msg)=>{if(!test)throw Error(msg)};
function parse(input){
 const d=new DataView(input.buffer,input.byteOffset,input.byteLength);
 requireThat(input.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===input.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
 const p=20+d.getUint32(12,true);
 requireThat(p+8<=input.length&&d.getUint32(p+4,true)===0x004e4942&&p+8+d.getUint32(p,true)===input.length,'Invalid BIN');
 const j=JSON.parse(new TextDecoder().decode(input.subarray(20,p))),bin=input.subarray(p+8);
 requireThat(j.buffers?.length===1&&!j.buffers[0].uri&&j.buffers[0].byteLength===bin.length&&j.nodes[0]?.name==='Suzzallo Library'&&j.nodes[1]?.name==='Suzzallo campus Grant Lane roof refinement'&&JSON.stringify(j.scenes[j.scene].nodes)==='[0,1]'&&!j.images&&!j.textures&&!j.skins&&!j.animations,'Unsupported asset layout');
 return {j,bin};
}
const bytesOf={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function layout(g,id){
 const a=g.j.accessors[id],v=g.j.bufferViews[a.bufferView],width=bytesOf[a.componentType]*components[a.type],stride=v.byteStride||width,start=(v.byteOffset||0);
 requireThat(width>0&&stride>=width&&!a.sparse&&!a.byteOffset&&!v.extensions&&v.buffer===0&&v.byteLength===stride*a.count&&start+v.byteLength<=g.bin.length,'Unsupported accessor layout');
 return {a,v,width,stride,raw:g.bin.subarray(start,start+v.byteLength)};
}
function indexAt(l,i){
 const v=new DataView(l.raw.buffer,l.raw.byteOffset,l.raw.byteLength),o=i*l.stride;
 if(l.a.componentType===5121)return v.getUint8(o);
 if(l.a.componentType===5123)return v.getUint16(o,true);
 if(l.a.componentType===5125)return v.getUint32(o,true);
 throw Error('Invalid index component');
}
function keyAt(ls,i){return ls.map(l=>String.fromCharCode(...l.raw.subarray(i*l.stride,(i+1)*l.stride))).join('')}
function same(a,b){return a.length===b.length&&a.every((v,i)=>v===b[i])}
export function weldSuzzallo(input){
 const g=parse(input),{j}=g,seen=new Set(),chunks=new Map();
 let beforeVertices=0,afterVertices=0,triangles=0;
 for(const m of j.meshes)for(const pr of m.primitives){
  requireThat((pr.mode??4)===4&&!pr.targets&&!pr.extensions&&pr.attributes.POSITION!==undefined,'Unsupported primitive');
  const ids=Object.values(pr.attributes),ls=ids.map(id=>layout(g,id)),ix=layout(g,pr.indices),n=ls[0].a.count;
  requireThat(ls.every(l=>l.a.count===n)&&ix.a.type==='SCALAR'&&ix.a.count%3===0&&!ix.v.byteStride&&!ix.a.normalized,'Invalid primitive counts');
  for(const l of [...ls,ix]){requireThat(!seen.has(l.a.bufferView),'Shared buffer view');seen.add(l.a.bufferView)}
  const map=new Map(),remap=new Uint32Array(n),keep=[];
  for(let i=0;i<n;i++){const key=keyAt(ls,i);let k=map.get(key);if(k===undefined){k=keep.length;map.set(key,k);keep.push(i)}remap[i]=k}
  beforeVertices+=n;afterVertices+=keep.length;triangles+=ix.a.count/3;
  for(const l of ls){const raw=new Uint8Array(keep.length*l.stride);keep.forEach((old,i)=>raw.set(l.raw.subarray(old*l.stride,(old+1)*l.stride),i*l.stride));l.a.count=keep.length;chunks.set(l.a.bufferView,raw)}
  const size=keep.length<=256?1:keep.length<=65536?2:4,raw=new Uint8Array(ix.a.count*size),dv=new DataView(raw.buffer);
  let min=Infinity,max=-1;
  for(let i=0;i<ix.a.count;i++){const old=indexAt(ix,i);requireThat(old<n,'Index out of range');const next=remap[old];min=Math.min(min,next);max=Math.max(max,next);if(size===1)dv.setUint8(i,next);else if(size===2)dv.setUint16(i*2,next,true);else dv.setUint32(i*4,next,true)}
  ix.a.componentType=size===1?5121:size===2?5123:5125;if(ix.a.min)ix.a.min=[min];if(ix.a.max)ix.a.max=[max];chunks.set(ix.a.bufferView,raw);
 }
 requireThat(seen.size===j.bufferViews.length&&j.accessors.length===seen.size,'Unreferenced or shared accessor');
 let len=0;for(let i=0;i<j.bufferViews.length;i++){const v=j.bufferViews[i],raw=chunks.get(i);v.byteOffset=len;v.byteLength=raw.length;len=(len+raw.length+3)&~3}
 j.buffers[0].byteLength=len;
 const json=new TextEncoder().encode(JSON.stringify(j)),size=(json.length+3)&~3,out=new Uint8Array(28+size+len),d=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,size],[16,0x4e4f534a],[20+size,len],[24+size,0x004e4942]])d.setUint32(i,v,true);
 out.fill(32,20,20+size);out.set(json,20);for(let i=0;i<j.bufferViews.length;i++)out.set(chunks.get(i),28+size+j.bufferViews[i].byteOffset);
 const checked=verifyWeld(input,out);
 return {out,report:{beforeBytes:input.length,afterBytes:out.length,beforeVertices,afterVertices,triangles,checkedCorners:checked}};
}
export function verifyWeld(before,after){
 const a=parse(before),b=parse(after);
 for(const k of Object.keys(a.j))if(!['accessors','bufferViews','buffers'].includes(k))requireThat(JSON.stringify(a.j[k])===JSON.stringify(b.j[k]),'Scene metadata changed: '+k);
 let checked=0;
 for(let m=0;m<a.j.meshes.length;m++)for(let p=0;p<a.j.meshes[m].primitives.length;p++){
  const x=a.j.meshes[m].primitives[p],y=b.j.meshes[m].primitives[p],ia=layout(a,x.indices),ib=layout(b,y.indices),la=Object.values(x.attributes).map(id=>layout(a,id)),lb=Object.values(y.attributes).map(id=>layout(b,id));
  requireThat(ia.a.count===ib.a.count,'Triangle count changed');
  for(let k=0;k<la.length;k++){const {count:ca,...ma}=la[k].a,{count:cb,...mb}=lb[k].a;requireThat(cb<=ca&&JSON.stringify(ma)===JSON.stringify(mb)&&la[k].stride===lb[k].stride,'Attribute metadata changed')}
  for(let i=0;i<ia.a.count;i++){const u=indexAt(ia,i),v=indexAt(ib,i);requireThat(u<la[0].a.count&&v<lb[0].a.count,'Index out of bounds');for(let k=0;k<la.length;k++){const l=la[k],r=lb[k];requireThat(same(l.raw.subarray(u*l.stride,(u+1)*l.stride),r.raw.subarray(v*r.stride,(v+1)*r.stride)),'Triangle corner bytes changed')}checked++}
 }
 return checked;
}
