// Optional offline medium/far-distance Suzzallo assets. Retains the authored UW envelope,
// stone tracery and south roof; removes only shallow west brick/slate overlay meshes.
// No new photos, measurements, runtime LOD switch or shared registration edits.
export function reduceFarEnvelope(input, level='far') {
  if(level!=='medium'&&level!=='far')throw Error('Unknown envelope LOD');
  const d=new DataView(input.buffer,input.byteOffset,input.byteLength);
  if(input.length<28||d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==input.length||d.getUint32(16,true)!==0x4e4f534a)throw Error('Invalid GLB');
  const p=20+d.getUint32(12,true);
  if(p+8>input.length||d.getUint32(p+4,true)!==0x004e4942||p+8+d.getUint32(p,true)!==input.length)throw Error('Invalid GLB BIN');
  const j=JSON.parse(new TextDecoder().decode(input.subarray(20,p))),bin=input.subarray(p+8);
  if(j.buffers.length!==1||j.buffers[0].byteLength!==bin.length||j.nodes[0]?.name!=='Suzzallo Library'||j.nodes[1]?.name!=='Suzzallo campus Grant Lane roof refinement'||JSON.stringify(j.scenes[j.scene].nodes)!=='[0,1]'||j.images||j.textures||j.animations||j.skins||j.accessors.some(a=>a.sparse)||j.meshes.some(m=>m.primitives.some(pr=>pr.targets||pr.extensions)))throw Error('Unexpected candidate layout');
  const first=j.meshes[0],names=first.primitives.map(pr=>j.materials[pr.material].name);
  if(names.length!==14||names[0]!=='Buff red-brown masonry'||names[3]!=='Weathered gray-green roof'||names[8]!=='Reading-room brick courses'||names[9]!=='West roof slate courses')throw Error('Unexpected native overlay slots');
  // Exact source index counts; do not remove structural or decorative primitives.
  const removed=first.primitives.slice(8,10);
  if(j.accessors[removed[0].indices].count!==34260||j.accessors[removed[1].indices].count!==47766)throw Error('Unexpected overlay geometry');
  const triangles=()=>j.meshes.reduce((n,m)=>n+m.primitives.reduce((s,pr)=>s+j.accessors[pr.indices].count/3,0),0);
  const before=triangles();
  // Keep authored west brick relief in medium; only far removes both overlays.
  const keep=first.primitives.filter((_,i)=>i!==9&&(level==='medium'||i!==8));
  first.primitives=keep;
  const ids=new Set(j.meshes.flatMap(m=>m.primitives.flatMap(pr=>[pr.indices,...Object.values(pr.attributes)])));
  const ai=[...ids].sort((a,b)=>a-b),am=new Map(ai.map((id,i)=>[id,i]));
  const vi=[...new Set(ai.map(id=>j.accessors[id].bufferView))].sort((a,b)=>a-b),vm=new Map(vi.map((id,i)=>[id,i]));
  const chunks=[];let size=0;
  const views=vi.map(id=>{const v=j.bufferViews[id],start=v.byteOffset||0;
    if(v.buffer!==0||start+v.byteLength>bin.length)throw Error('Invalid original view');
    chunks.push({data:bin.subarray(start,start+v.byteLength),offset:size});
    const next={...v,byteOffset:size};size=(size+v.byteLength+3)&~3;return next;});
  j.accessors=ai.map(id=>({...j.accessors[id],bufferView:vm.get(j.accessors[id].bufferView)}));
  j.bufferViews=views;
  for(const m of j.meshes)for(const pr of m.primitives){
    pr.indices=am.get(pr.indices);pr.attributes=Object.fromEntries(Object.entries(pr.attributes).map(([k,v])=>[k,am.get(v)]));
  }
  j.buffers[0].byteLength=size;
  const raw=new TextEncoder().encode(JSON.stringify(j)),n=(raw.length+3)&~3;
  const out=new Uint8Array(28+n+size),o=new DataView(out.buffer);
  for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,size],[24+n,0x004e4942]])o.setUint32(i,v,true);
  out.fill(32,20,20+n);out.set(raw,20);
  for(const c of chunks)out.set(c.data,28+n+c.offset);
  for(const c of chunks)if(!c.data.every((v,i)=>v===out[28+n+c.offset+i]))throw Error('Retained buffer altered');
  const after=triangles();
  if(before-after!==(level==='medium'?15922:27342))throw Error('Unexpected triangle reduction');
  return {out,report:{beforeTriangles:before,afterTriangles:after,removedTriangles:before-after,retainedViews:views.length,beforeBytes:input.length,afterBytes:out.length}};
}
