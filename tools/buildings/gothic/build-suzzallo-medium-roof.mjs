// Existing UW roof geometry, no new photo pixels. OSM contributors, ODbL 1.0.
function buildMediumRoof(high,low,site){
  // Far slate surface plus near masonry and trim; use the far slate material because it has no vertex colors.
  let checks=0,triangles=0,vertices=0;
  const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function parse(b){const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getUint32(12,true),p=n+20;
    check(d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a&&d.getUint32(p+4,true)===0x004e4942&&p+8+d.getUint32(p,true)===b.length,"Invalid GLB");
    const j=JSON.parse(String.fromCharCode(...b.subarray(20,p))),bin=b.subarray(p+8);
    check(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&j.meshes.length===5&&j.nodes.length===6&&!j.images&&!j.textures&&!j.skins&&!j.animations,"Unexpected scene");return {j,bin};
  }
  const a=parse(high),b=parse(low),j=JSON.parse(JSON.stringify(a.j));
  check(eq(a.j.nodes,b.j.nodes)&&eq(a.j.scenes,b.j.scenes)&&eq(a.j.materials.slice(1),b.j.materials.slice(1))&&eq(a.j.extensionsRequired,b.j.extensionsRequired),"LOD scene/material mismatch");
  check(site?.id==="relation/2955450"&&site.tags?.name==="Suzzallo Library"&&site.rings?.[0]?.length===36&&site.rings?.[1]?.length===12,"Footprint mismatch");
  check(a.j.meshes[0].name==="South wing slate slopes"&&a.j.accessors[a.j.meshes[0].primitives[0].indices].count===13611&&b.j.accessors[b.j.meshes[0].primitives[0].indices].count===12,"Unexpected slate detail");
  const pa=a.j.accessors[a.j.meshes[0].primitives[0].attributes.POSITION],pb=b.j.accessors[b.j.meshes[0].primitives[0].attributes.POSITION];
  check(eq(pa.min,pb.min)&&eq(pa.max,pb.max),"Slate silhouette bounds changed");
  j.materials[0]=b.j.materials[0];j.accessors=[];j.bufferViews=[];const chunks=[];let offset=0;
  const rings=site.rings.map(r=>r.map(([lon,lat])=>[(lon+122.308)*111320*Math.cos(47.655*Math.PI/180)+52.057917,-(lat-47.655)*111320+95.2208]));
  function inside(x,z,r){let hit=false;for(let i=0,k=r.length-1;i<r.length;k=i++){const [a,b]=r[i],[c,d]=r[k];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit}return hit}
  function copy(g,id){const ac=g.j.accessors[id],v=g.j.bufferViews[ac.bufferView];check(!ac.sparse&&v.buffer===0&&v.byteOffset+v.byteLength<=g.bin.length,"Invalid source view");const bytes=g.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),view=j.bufferViews.length;chunks.push({offset,bytes});j.bufferViews.push({...v,byteOffset:offset});offset=(offset+bytes.length+3)&~3;const i=j.accessors.length;j.accessors.push({...ac,bufferView:view});return i}
  for(let i=0;i<5;i++){
    const g=i===0?b:a,m=g.j.meshes[i],p=m.primitives[0];
    check(m.name===a.j.meshes[i].name&&m.primitives.length===1&&p.mode===4,"Unexpected primitive");
    const pos=g.j.accessors[p.attributes.POSITION],pv=g.j.bufferViews[pos.bufferView],idx=g.j.accessors[p.indices],iv=g.j.bufferViews[idx.bufferView];
    check(pos.type==="VEC3"&&pos.componentType===5126&&!pos.byteOffset&&!pv.byteStride&&idx.type==="SCALAR"&&idx.count%3===0&&!idx.byteOffset&&!iv.byteStride,"Unexpected vertex format");
    const v=new DataView(g.bin.buffer,g.bin.byteOffset,g.bin.byteLength),points=[];
    for(let k=0;k<pos.count;k++){const p=[0,1,2].map(t=>v.getFloat32(pv.byteOffset+k*12+t*4,true));check(p.every(Number.isFinite)&&p[1]>=20.37&&p[1]<=24.78&&inside(p[0],p[2],rings[0])&&!inside(p[0],p[2],rings[1]),"Position outside footprint or roof height");points.push(p);vertices++}
    check(idx.componentType===5121||idx.componentType===5123,"Unsupported index type");
    const index=k=>idx.componentType===5123?v.getUint16(iv.byteOffset+k*2,true):v.getUint8(iv.byteOffset+k);
    for(let k=0;k<idx.count;k+=3){const ids=[index(k),index(k+1),index(k+2)];check(ids.every(x=>x<pos.count)&&new Set(ids).size===3,"Invalid index");const [a,b,c]=ids.map(x=>points[x]),u=b.map((x,t)=>x-a[t]),w=c.map((x,t)=>x-a[t]);check(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>1e-9,"Degenerate triangle");triangles++}
    j.meshes[i]={...m,primitives:[{...p,attributes:Object.fromEntries(Object.entries(p.attributes).map(([key,id])=>[key,copy(g,id)])),indices:copy(g,p.indices)}]};
  }
  check(triangles===130&&vertices===192,"Unexpected medium counts");
  const bin=new Uint8Array(offset);for(const c of chunks)bin.set(c.bytes,c.offset);j.buffers[0].byteLength=offset;
  const meta=JSON.stringify(j);check([...meta].every(c=>c.charCodeAt(0)<128),"Non ASCII metadata");const n=(meta.length+3)&~3,out=new Uint8Array(28+n+offset),d=new DataView(out.buffer);
  for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,offset],[24+n,0x004e4942]])d.setUint32(i,v,true);
  out.fill(32,20,20+n);for(let i=0;i<meta.length;i++)out[20+i]=meta.charCodeAt(i);out.set(bin,28+n);
  const result=parse(out);for(const c of chunks)check(c.bytes.every((v,i)=>result.bin[c.offset+i]===v),"Copied geometry changed");
  return {out,triangles,vertices,checks};
}
export {buildMediumRoof};
