// Review-only: strip exclusively all-white normalized COLOR_0 streams. No geometry or material changes.
// Existing UW asset provenance remains unchanged; OSM contributors, ODbL 1.0.
export function stripNeutralVertexColors(input) {
 const assert=(x,m)=>{if(!x)throw Error(m)};
 function parse(b){
  const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
  assert(b.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
  const end=20+d.getUint32(12,true);
  assert(end%4===0&&end+8<=b.length&&d.getUint32(end+4,true)===0x004e4942&&end+8+d.getUint32(end,true)===b.length,'Invalid BIN');
  let s='';for(let i=20;i<end;i+=8192)s+=String.fromCharCode(...b.subarray(i,Math.min(i+8192,end)));
  const j=JSON.parse(s),bin=b.subarray(end+8);
  assert(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&!j.buffers[0].uri&&!j.images&&!j.textures&&!j.skins&&!j.animations&&(j.extensionsUsed??[]).every(x=>x==='KHR_mesh_quantization')&&!j.extensions,'Unsupported asset');
  return {j,bin};
 }
 const {j,bin}=parse(input), original=JSON.parse(JSON.stringify(j)), seen=new Set(), views=new Set(), drop=new Set(), removed=[];
 let triangles=0;
 for(const mesh of j.meshes)for(const p of mesh.primitives){
  assert((p.mode??4)===4&&!p.targets&&!p.extensions&&Number.isInteger(p.indices),'Unsupported primitive');
  triangles+=j.accessors[p.indices].count/3;
  for(const id of [...Object.values(p.attributes),p.indices]){
   const a=j.accessors[id],v=j.bufferViews[a.bufferView];
   assert(!seen.has(id)&&!views.has(a.bufferView)&&!a.sparse&&!a.extensions&&!v.extensions&&v.buffer===0&&Number.isInteger(v.byteOffset)&&v.byteOffset>=0&&v.byteOffset+v.byteLength<=bin.length,'Unsupported/shared accessor');
   seen.add(id);views.add(a.bufferView);
  }
  const id=p.attributes.COLOR_0;
  if(id===undefined)continue;
  const a=j.accessors[id],v=j.bufferViews[a.bufferView],components=a.type==='VEC3'?3:a.type==='VEC4'?4:0,stride=v.byteStride??components,offset=a.byteOffset??0;
  if(!components||a.componentType!==5121||a.normalized!==true)continue;
  assert(a.count===j.accessors[p.attributes.POSITION].count&&stride>=components&&offset>=0&&a.count>0&&offset+(a.count-1)*stride+components<=v.byteLength,'Invalid color accessor');
  let neutral=true;
  for(let i=0;i<a.count&&neutral;i++)for(let k=0;k<components;k++)if(bin[v.byteOffset+offset+i*stride+k]!==255){neutral=false;break}
  if(neutral){drop.add(id);removed.push({material:j.materials[p.material]?.name,vertices:a.count,bytes:v.byteLength});delete p.attributes.COLOR_0}
 }
 assert(seen.size===j.accessors.length&&views.size===j.bufferViews.length,'Unreferenced data');
 if(!drop.size)return {out:input,report:{triangles,removed:[],beforeBytes:input.length,afterBytes:input.length,verifiedBytes:bin.length}};
 const keep=j.accessors.map((_,i)=>i).filter(i=>!drop.has(i)),remap=new Map(keep.map((id,i)=>[id,i])),chunks=[],newViews=[];
 let length=0,verifiedBytes=0;
 j.accessors=keep.map(id=>{const a=j.accessors[id],v=j.bufferViews[a.bufferView],raw=bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);chunks.push([length,raw]);newViews.push({...v,byteOffset:length});length=Math.ceil((length+raw.length)/4)*4;return {...a,bufferView:newViews.length-1}});
 j.bufferViews=newViews;j.buffers[0].byteLength=length;
 for(const m of j.meshes)for(const p of m.primitives){p.indices=remap.get(p.indices);for(const k of Object.keys(p.attributes))p.attributes[k]=remap.get(p.attributes[k])}
 const s=JSON.stringify(j),n=Math.ceil(s.length/4)*4;
 assert([...s].every(c=>c.charCodeAt(0)<128),'Unexpected metadata encoding');
 const out=new Uint8Array(28+n+length),d=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,length],[24+n,0x004e4942]])d.setUint32(i,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);
 for(const [o,raw] of chunks)out.set(raw,28+n+o);
 const fresh=parse(out),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 assert(same(original.nodes,fresh.j.nodes)&&same(original.scenes,fresh.j.scenes)&&same(original.materials,fresh.j.materials),'Placement or materials changed');
 for(let i=0;i<original.meshes.length;i++)for(let k=0;k<original.meshes[i].primitives.length;k++){
  const a=original.meshes[i].primitives[k],b=fresh.j.meshes[i].primitives[k];
  assert(a.material===b.material&&same(Object.keys(a.attributes).filter(x=>x!=='COLOR_0'||!drop.has(a.attributes[x])),Object.keys(b.attributes)),'Unexpected primitive change');
  const oldIds=[...Object.keys(b.attributes).map(x=>a.attributes[x]),a.indices],newIds=[...Object.values(b.attributes),b.indices];
  for(let h=0;h<oldIds.length;h++){
   const {bufferView:av,...am}=original.accessors[oldIds[h]],{bufferView:bv,...bm}=fresh.j.accessors[newIds[h]],ov=original.bufferViews[av],nv=fresh.j.bufferViews[bv];
   const {byteOffset:ao,...om}=ov,{byteOffset:bo,...nm}=nv;
   assert(same(am,bm)&&same(om,nm)&&bin.subarray(ao,ao+ov.byteLength).every((v,i)=>v===fresh.bin[bo+i]),'Retained accessor changed');
   verifiedBytes+=ov.byteLength;
  }
 }
 return {out,report:{triangles,removed,beforeBytes:input.length,afterBytes:out.length,verifiedBytes}};
}
