// Lossless arch indexing for the existing Suzzallo GLBs. Exact byte tuples
// retain flat normals, UV seams, triangle order, material and instance transforms.
function parse(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.length||d.getUint32(16,true)!==0x4e4f534a)throw Error('Invalid GLB');
 const n=d.getUint32(12,true),p=20+n;
 if(d.getUint32(p+4,true)!==0x004e4942||p+8+d.getUint32(p,true)!==bytes.length)throw Error('Invalid GLB binary');
 const j=JSON.parse(Array.from(bytes.subarray(20,p),v=>String.fromCharCode(v)).join(''));
 if(j.buffers.length!==1||j.buffers[0].uri)throw Error('Expected embedded buffer');
 const views=j.bufferViews.map(v=>bytes.slice(p+8+(v.byteOffset||0),p+8+(v.byteOffset||0)+v.byteLength));
 return {j,views};
}
function pack(j,views){
 let n=0;
 for(let i=0;i<views.length;i++){n=(n+3)&~3;j.bufferViews[i].byteOffset=n;j.bufferViews[i].byteLength=views[i].length;n+=views[i].length;}
 j.buffers[0].byteLength=n;
 const s=JSON.stringify(j).replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
 const l=(s.length+3)&~3,b=(n+3)&~3,u=new Uint8Array(28+l+b),d=new DataView(u.buffer);
 [0x46546c67,2,u.length,l,0x4e4f534a].forEach((v,i)=>d.setUint32(i*4,v,true));
 u.fill(32,20,20+l);for(let i=0;i<s.length;i++)u[20+i]=s.charCodeAt(i);
 d.setUint32(20+l,b,true);d.setUint32(24+l,0x004e4942,true);
 for(let i=0;i<views.length;i++)u.set(views[i],28+l+j.bufferViews[i].byteOffset);
 return u;
}
export function indexSuzzalloArches(bytes){
 const {j,views}=parse(bytes);const stats=[];
 const root=j.nodes.find(n=>n.extras?.osmId===2955450&&n.extras?.osmType==='relation');
 if(!root||root.extras.landmarkType!=='suzzallo')throw Error('Wrong Suzzallo model');
 const targets=j.nodes.filter(n=>n.name?.startsWith('arch:'));
 if(targets.length!==6||new Set(targets.map(n=>n.mesh)).size!==6)throw Error('Unexpected arch batches');
 for(const node of targets){
  const mesh=j.meshes[node.mesh],p=mesh.primitives[0];
  if(mesh.primitives.length!==1||p.mode!==undefined&&p.mode!==4||p.targets)throw Error('Unexpected arch primitive');
  if(p.indices!==undefined)continue;
  const ids=Object.values(p.attributes),acc=ids.map(i=>j.accessors[i]),count=acc[0].count;
  if(!count||count%3||count>65535||Object.keys(p.attributes).sort().join(',')!=='NORMAL,POSITION,TEXCOORD_0')throw Error('Unexpected arch attributes');
  const attrs=acc.map(a=>{
   const view=j.bufferViews[a.bufferView],width=a.type==='VEC3'?12:a.type==='VEC2'?8:0;
   if(!width||a.componentType!==5126||a.count!==count||a.sparse||a.normalized||a.byteOffset||view.byteStride!==undefined&&view.byteStride!==width||views[a.bufferView].length!==count*width||
     j.accessors.filter(x=>x.bufferView===a.bufferView).length!==1)throw Error('Unsupported arch accessor');
   return {a,width,src:views[a.bufferView]};
  });
  if(j.meshes.flatMap(m=>m.primitives).some(q=>q!==p&&Object.values(q.attributes).some(i=>ids.includes(i))))throw Error('Shared arch accessor');
  const seen=new Map(),unique=[],indices=new Uint16Array(count);
  for(let i=0;i<count;i++){
   const key=attrs.map(({src,width})=>Array.from(src.subarray(i*width,(i+1)*width)).join(',')).join('|');
   if(!seen.has(key)){seen.set(key,unique.length);unique.push(i);}
   indices[i]=seen.get(key);
  }
  if(unique.length===count)continue;
  for(const {a,width,src} of attrs){
   const dst=new Uint8Array(unique.length*width);
   unique.forEach((i,k)=>dst.set(src.subarray(i*width,(i+1)*width),k*width));
   views[a.bufferView]=dst;a.count=unique.length;
  }
  const indexBytes=new Uint8Array(count*2),dv=new DataView(indexBytes.buffer);
  indices.forEach((v,i)=>dv.setUint16(i*2,v,true));
  const bufferView=views.length;views.push(indexBytes);j.bufferViews.push({buffer:0,byteLength:indexBytes.length,target:34963});
  p.indices=j.accessors.length;j.accessors.push({bufferView,componentType:5123,count,type:'SCALAR',min:[0],max:[unique.length-1]});
  stats.push({name:node.name,before:count,after:unique.length});
 }
 return {bytes:stats.length?pack(j,views):bytes,stats};
}
// Verify every expanded arch attribute byte and every untouched buffer view.
export function verifySuzzalloArchIndex(before,after){
 const a=parse(before),b=parse(after);let corners=0,bytes=0;
 const modified=new Set();
 for(const node of a.j.nodes.filter(n=>n.name?.startsWith('arch:'))){
  const p=a.j.meshes[node.mesh].primitives[0],q=b.j.meshes[node.mesh].primitives[0];
  if(p.indices!==undefined)throw Error('Expected original unindexed arch');
  const idx=b.j.accessors[q.indices],iv=new DataView(b.views[idx.bufferView].buffer);
  if(idx.componentType!==5123||idx.count!==a.j.accessors[p.attributes.POSITION].count)throw Error('Index count mismatch');
  for(const [key,id] of Object.entries(p.attributes)){
   const x=a.j.accessors[id],y=b.j.accessors[q.attributes[key]],w=x.type==='VEC3'?12:8;
   modified.add(x.bufferView);
   for(let i=0;i<x.count;i++){
    const k=iv.getUint16(i*2,true);if(k>=y.count)throw Error('Index out of range');
    for(let j=0;j<w;j++){if(a.views[x.bufferView][i*w+j]!==b.views[y.bufferView][k*w+j])throw Error('Expanded attribute changed');bytes++;}
   }
  }
  if(p.material!==q.material)throw Error('Material changed');
  corners+=idx.count;
 }
 for(let i=0;i<a.views.length;i++)if(!modified.has(i)){
  const x=a.views[i],y=b.views[i];if(x.length!==y.length||x.some((v,k)=>v!==y[k]))throw Error('Unrelated buffer changed');
 }
 for(const k of ['nodes','materials','scenes','extensionsRequired','extensionsUsed'])if(JSON.stringify(a.j[k])!==JSON.stringify(b.j[k]))throw Error('Changed '+k);
 return {corners,bytes};
}
