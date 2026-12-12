// Review-only distance LOD for the assembled Suzzallo GLB.
// The two named relief overlays are omitted; the original wall, pitched roof,
// tracery, later wings and metric Grant Lane roof remain byte-identical.
// OSM contributors (ODbL 1.0). No runtime registration or distance policy.
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function parse(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 assert(bytes.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===bytes.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
 const n=d.getUint32(12,true),p=20+n;
 assert(n%4===0&&p+8<=bytes.length&&d.getUint32(p+4,true)===0x004e4942&&p+8+d.getUint32(p,true)===bytes.length,'Invalid BIN');
 let s='';for(let i=20;i<p;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,Math.min(i+8192,p)));
 const j=JSON.parse(s),bin=bytes.subarray(p+8);
 assert(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&!j.buffers[0].uri&&!j.images&&!j.textures&&!j.skins&&!j.animations,'Unsupported asset');
 return {j,bin};
}
const triangles=(j,p)=>j.accessors[p.indices].count/3;
function primitiveIds(p){return [...Object.values(p.attributes),p.indices]}
export function buildSuzzalloDistanceLod(input, profile='far'){
 assert(profile==='far'||profile==='mid'||profile==='mid-batched','Unknown distance profile');
 const {j,bin}=parse(input),original=JSON.parse(JSON.stringify(j));
 assert(j.nodes[0].name==='Suzzallo Library'&&j.nodes[0].mesh===0&&same(j.scenes[j.scene].nodes,[0,1])&&j.nodes[1].name==='Suzzallo campus Grant Lane roof refinement','Unexpected source roots');
 const batched=profile==='mid-batched';
 const allNames=['Reading-room brick courses','West roof slate courses'];
 const names=profile==='far'?allNames:allNames.slice(0,1);
 const relief=j.meshes[0].primitives.filter(p=>allNames.includes(j.materials[p.material]?.name));
 assert(relief.length===2&&allNames.every(n=>relief.filter(p=>j.materials[p.material].name===n).length===1)&&same(allNames.map(n=>triangles(j,relief.find(p=>j.materials[p.material].name===n))),[11420,batched?8188:4104]),'Unexpected relief geometry');
 const drop=relief.filter(p=>names.includes(j.materials[p.material].name));
 assert(['Buff red-brown masonry','Weathered gray-green roof'].every(n=>j.meshes[0].primitives.some(p=>j.materials[p.material]?.name===n)),'Missing backing wall or roof');
 const seen=new Set(),views=new Set();
 for(const m of j.meshes)for(const p of m.primitives){
  assert((p.mode??4)===4&&!p.targets&&!p.extensions,'Unsupported primitive');
  for(const id of primitiveIds(p)){const a=j.accessors[id],v=j.bufferViews[a.bufferView];assert(!seen.has(id)&&!views.has(a.bufferView)&&!a.sparse&&v.buffer===0&&!v.extensions&&Number.isInteger(v.byteOffset)&&v.byteOffset>=0&&v.byteOffset+v.byteLength<=bin.length,'Unsupported/shared accessor');seen.add(id);views.add(a.bufferView)}
 }
 assert(seen.size===j.accessors.length&&views.size===j.bufferViews.length,'Unexpected unreferenced data');
 const before=j.meshes.reduce((n,m)=>n+m.primitives.reduce((s,p)=>s+triangles(j,p),0),0);
 const removed=new Set(drop.flatMap(primitiveIds)),keep=j.accessors.map((_,i)=>i).filter(i=>!removed.has(i)),remap=new Map(keep.map((id,i)=>[id,i]));
 j.meshes[0].primitives=j.meshes[0].primitives.filter(p=>!drop.includes(p));
 const chunks=[],newViews=[];let len=0;
 j.accessors=keep.map(id=>{const a=j.accessors[id],v=j.bufferViews[a.bufferView],raw=bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);chunks.push([len,raw]);newViews.push({...v,byteOffset:len});len=(len+raw.length+3)&~3;return {...a,bufferView:newViews.length-1}});
 j.bufferViews=newViews;j.buffers[0].byteLength=len;
 for(const m of j.meshes)for(const p of m.primitives){p.indices=remap.get(p.indices);for(const k of Object.keys(p.attributes))p.attributes[k]=remap.get(p.attributes[k])}
 const s=JSON.stringify(j),n=(s.length+3)&~3;
 assert([...s].every(c=>c.charCodeAt(0)<128),'Unexpected metadata encoding');
 const out=new Uint8Array(28+n+len),d=new DataView(out.buffer);
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,len],[24+n,0x004e4942]])d.setUint32(i,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);
 for(const [offset,raw] of chunks)out.set(raw,28+n+offset);
 const fresh=parse(out);
 assert(same(original.nodes,fresh.j.nodes)&&same(original.materials,fresh.j.materials)&&same(original.scenes,fresh.j.scenes),'Placement or materials changed');
 let retained=0,verifiedBytes=0;
 for(let mi=0;mi<original.meshes.length;mi++){
  const expected=original.meshes[mi].primitives.filter(p=>mi!==0||!names.includes(original.materials[p.material]?.name));
  assert(expected.length===fresh.j.meshes[mi].primitives.length,'Unexpected primitive count');
  for(let pi=0;pi<expected.length;pi++){
   const a=expected[pi],b=fresh.j.meshes[mi].primitives[pi];assert(a.material===b.material&&same(Object.keys(a.attributes),Object.keys(b.attributes)),'Primitive changed');
   const oldIds=primitiveIds(a),newIds=primitiveIds(b);
   for(let k=0;k<oldIds.length;k++){
    const {bufferView:av,...am}=original.accessors[oldIds[k]],{bufferView:bv,...bm}=fresh.j.accessors[newIds[k]],old=original.bufferViews[av],now=fresh.j.bufferViews[bv];
    const {byteOffset:ao,...ov}=old,{byteOffset:bo,...nv}=now;
    assert(same(am,bm)&&same(ov,nv)&&bin.subarray(ao,ao+old.byteLength).every((v,i)=>v===fresh.bin[bo+i]),'Retained accessor changed');verifiedBytes+=old.byteLength;
   }
   retained+=triangles(fresh.j,b);
  }
 }
 assert(before===(batched?84559:80451)&&retained===(batched?73139:profile==='far'?64927:69031),'Unexpected triangle totals');
 if(batched)assert(input.length===3090608&&original.meshes[0].primitives.filter(p=>original.materials[p.material]?.name==='Patinated bronze and iron').some(p=>triangles(original,p)===804),'Missing batched eave geometry');
 return {out,report:{profile,beforeBytes:input.length,afterBytes:out.length,beforeTriangles:before,afterTriangles:retained,removedTriangles:before-retained,verifiedBytes}};
}
