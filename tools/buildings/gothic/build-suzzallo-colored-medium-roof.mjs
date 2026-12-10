// Original UW slate geometry and colors. OSM contributors, ODbL 1.0. No photo pixels copied.
function buildColoredMediumRoof(medium,high) {
  // Keep the original planar silhouette and masonry. Sample only authored slate colors.
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  function parse(b) {
    const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getUint32(12,true),p=20+n;
    assert(d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a&&d.getUint32(p+4,true)===0x004e4942&&p+8+d.getUint32(p,true)===b.length,"Invalid GLB");
    const j=JSON.parse(String.fromCharCode(...b.subarray(20,p))),bin=b.subarray(p+8);
    assert(j.buffers.length===1&&j.buffers[0].byteLength===bin.length,"Unexpected buffer");
    return {j,bin};
  }
  const m=parse(medium),h=parse(high),j=m.j,k=h.j;
  const mp=j.meshes[0].primitives[0],hp=k.meshes[0].primitives[0];
  assert(j.meshes[0].name==="South wing slate slopes"&&k.meshes[0].name===j.meshes[0].name&&j.meshes.length===5&&JSON.stringify(j.nodes)===JSON.stringify(k.nodes),"Unexpected roof layout");
  function view(g,id,ct,type,stride,count) {
    const a=g.j.accessors[id],v=g.j.bufferViews[a.bufferView];
    assert(a.componentType===ct&&a.type===type&&a.count===count&&!a.byteOffset&&(v.byteStride||stride)===stride&&v.byteLength===count*stride,"Unexpected accessor");
    return new DataView(g.bin.buffer,g.bin.byteOffset+v.byteOffset,v.byteLength);
  }
  const p=view(m,mp.attributes.POSITION,5126,"VEC3",12,8),n=view(m,mp.attributes.NORMAL,5122,"VEC3",8,8),ix=view(m,mp.indices,5121,"SCALAR",1,12);
  const hi=view(h,hp.attributes.POSITION,5126,"VEC3",12,5865),hc=view(h,hp.attributes.COLOR_0,5121,"VEC4",4,5865);
  const pos=(d,i)=>[0,1,2].map(k=>d.getFloat32(i*12+k*4,true));
  const norm=i=>[0,1,2].map(k=>n.getInt16(i*8+k*2,true));
  const samples=Array.from({length:5865},(_,i)=>({p:pos(hi,i),rgb:[0,1,2].map(k=>hc.getUint8(i*4+k))}));
  const sourcePoints=Array.from({length:8},(_,i)=>pos(p,i));
  const vertices=[],indices=[],colors=[],normals=[];
  let maxPlaneError=0,sourceArea=0,newArea=0,minSupport=Infinity;
  const sub=4,subv=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function sampleColor(q) {
    let weight=0,count=0,rgb=[0,0,0];
    for(const s of samples){const d2=s.p.reduce((sum,x,i)=>sum+(x-q[i])**2,0);if(d2>2.25)continue;const w=1/(0.16+d2);weight+=w;count++;for(let k=0;k<3;k++)rgb[k]+=w*s.rgb[k];}
    assert(count>0,"No nearby authored slate sample");minSupport=Math.min(minSupport,count);
    return [...rgb.map(x=>Math.round(x/weight)),255];
  }
  for(let t=0;t<12;t+=3){
    const ids=[0,1,2].map(i=>ix.getUint8(t+i)),[a,b,c]=ids.map(i=>sourcePoints[i]),nn=norm(ids[0]);
    assert(ids.every(i=>i<8)&&ids.every(i=>JSON.stringify(norm(i))===JSON.stringify(nn)),"Nonplanar source normal");
    const face=cross(subv(b,a),subv(c,a)),area=Math.hypot(...face)/2;
    assert(area>0&&dot(face,nn)>0,"Unexpected source winding");sourceArea+=area;
    const grid=[];
    for(let u=0;u<=sub;u++){
      grid[u]=[];
      for(let v=0;v<=sub-u;v++){
        const q=a.map((x,k)=>Math.fround((x*(sub-u-v)+b[k]*u+c[k]*v)/sub));
        const error=Math.abs(dot(subv(q,a),face))/Math.hypot(...face);maxPlaneError=Math.max(maxPlaneError,error);
        assert(error<1e-5,"Subdivision changed plane");
        grid[u][v]=vertices.length;vertices.push(q);normals.push(nn);colors.push(sampleColor(q));
      }
    }
    function emit(x,y,z){
      const [a,b,c]=[x,y,z].map(i=>vertices[i]),f=cross(subv(b,a),subv(c,a));assert(dot(f,face)>0,"Subdivision changed winding");newArea+=Math.hypot(...f)/2;indices.push(x,y,z);
    }
    for(let u=0;u<sub;u++)for(let v=0;v<sub-u;v++){
      emit(grid[u][v],grid[u+1][v],grid[u][v+1]);
      if(u+v<sub-1)emit(grid[u+1][v],grid[u+1][v+1],grid[u][v+1]);
    }
  }
  assert(vertices.length===60&&indices.length===192&&Math.abs(sourceArea-newArea)<1e-4,"Subdivision area/count changed");
  const pa=j.accessors[mp.attributes.POSITION],na=j.accessors[mp.attributes.NORMAL],ia=j.accessors[mp.indices];
  const bounds=[0,1,2].map(k=>[Math.min(...vertices.map(v=>v[k])),Math.max(...vertices.map(v=>v[k]))]);
  assert(bounds.every(([lo,hi],k)=>lo===pa.min[k]&&hi===pa.max[k]),"Silhouette bounds changed");
  const pb=new Uint8Array(vertices.length*12),nb=new Uint8Array(vertices.length*8),cb=new Uint8Array(vertices.length*4),pd=new DataView(pb.buffer),nd=new DataView(nb.buffer);
  vertices.forEach((q,i)=>q.forEach((x,k)=>pd.setFloat32(i*12+k*4,x,true)));
  normals.forEach((q,i)=>q.forEach((x,k)=>nd.setInt16(i*8+k*2,x,true)));
  colors.forEach((q,i)=>cb.set(q,i*4));
  const replacements=new Map([[pa.bufferView,pb],[na.bufferView,nb],[ia.bufferView,Uint8Array.from(indices)]]);
  pa.count=vertices.length;na.count=vertices.length;ia.count=indices.length;
  const colorView=j.bufferViews.length,colorAccessor=j.accessors.length;
  j.bufferViews.push({buffer:0,byteOffset:0,byteLength:cb.length,target:34962});
  j.accessors.push({bufferView:colorView,componentType:5121,count:vertices.length,type:"VEC4",normalized:true});
  replacements.set(colorView,cb);mp.attributes.COLOR_0=colorAccessor;
  j.materials[mp.material]=k.materials[hp.material];
  let offset=0;const chunks=[];
  for(let i=0;i<j.bufferViews.length;i++){
    const v=j.bufferViews[i],raw=m.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),bytes=replacements.get(i)||raw;
    chunks.push({offset,bytes,raw,i});v.byteOffset=offset;v.byteLength=bytes.length;offset=(offset+bytes.length+3)&~3;
  }
  const bin=new Uint8Array(offset);for(const c of chunks)bin.set(c.bytes,c.offset);j.buffers[0].byteLength=offset;
  const s=JSON.stringify(j);assert([...s].every(c=>c.charCodeAt(0)<128),"Non-ASCII metadata");const size=(s.length+3)&~3,out=new Uint8Array(28+size+bin.length),d=new DataView(out.buffer);
  for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,size],[16,0x4e4f534a],[20+size,bin.length],[24+size,0x004e4942]])d.setUint32(i,v,true);
  out.fill(32,20,20+size);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(bin,28+size);
  const verified=parse(out);let preservedViews=0;
  for(const c of chunks){assert(c.bytes.every((v,k)=>verified.bin[c.offset+k]===v),"Serialized view changed");if(!replacements.has(c.i))preservedViews++;}
  return {out,sourceArea,newArea,maxPlaneError,minSupport,preservedViews,slateTriangles:indices.length/3,slateVertices:vertices.length,totalTriangles:190,colorVariants:new Set(colors.map(x=>x.join(","))).size};
}
export {buildColoredMediumRoof};
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const root=new URL('../../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
 const medium=read('assets/buildings/gothic/suzzallo-single-asset-roof-medium.glb'),high=read('assets/buildings/gothic/suzzallo-single-asset-roof-compact.glb');
 const blob=b=>createHash('sha1').update('blob '+b.length+String.fromCharCode(0)).update(b).digest('hex');
 if(blob(medium)!=='6cdceeec60c7b6b8e06ea15e5e337f2dbe9a8c8e'||blob(high)!=='5385aa8daaff5c8b1433fba3be98f5080d7bd0ee')throw Error('Source roof changed');
 const {out,...report}=buildColoredMediumRoof(medium,high);
 const path=new URL('assets/buildings/gothic/suzzallo-single-asset-roof-medium-colored.glb',root);
 if(process.argv.includes('--write'))writeFileSync(path,out);
 else if(!Buffer.from(out).equals(readFileSync(path)))throw Error('Stored colored roof differs');
 console.log({...report,bytes:out.length});
}
