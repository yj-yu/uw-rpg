// OSM contributors (ODbL 1.0); original UW geometry. Review only; no image pixels or surveyed dimensions.
export function buildRearSlate(input,building,center){
 const check=(ok,m)=>{if(!ok)throw Error(m)};
 const d=new DataView(input.buffer,input.byteOffset,input.byteLength),n=d.getUint32(12,true),start=28+n;
 check(input.length===321384&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===input.length&&d.getUint32(16,true)===0x4e4f534a&&d.getUint32(24+n,true)===0x004e4942&&start+d.getUint32(20+n,true)===input.length,"Unexpected source GLB");
 const j=JSON.parse(String.fromCharCode(...input.subarray(20,20+n)));
 check(j.asset.generator==="UW Gothic west slate review"&&j.nodes.length===1&&j.nodes[0].name==="Suzzallo west slate review only"&&j.meshes[0].primitives.length===1&&j.materials[0].name==="West roof slate courses"&&JSON.stringify(j.meshes[0].primitives[0].attributes)==='{"POSITION":0,"NORMAL":1,"COLOR_0":2}'&&j.meshes[0].primitives[0].indices===3,"Unexpected source scene");
 const bin=input.slice(start),v=new DataView(bin.buffer),count=8208,ic=12312;
 check(j.accessors.length===4&&j.accessors.every((a,i)=>a.bufferView===i&&a.count===(i===3?ic:count)&&a.componentType===(i===3?5123:5126)&&!a.sparse&&!a.byteOffset)&&j.bufferViews.every((b,i)=>b.buffer===0&&b.byteOffset===i*count*12&&b.byteLength===(i===3?ic*2:count*12)&&!b.byteStride),"Unexpected source accessors");
 check(building?.id==="relation/2955450"&&building.holes?.length===1&&center?.length===2&&center.every(Number.isFinite),"Missing OSM footprint");
 const rings=[building.points,...building.holes].map(r=>r.map(([x,z])=>[x-center[0],z-center[1]]));
 check(rings.every(r=>r.length>=4&&r.every(p=>p.every(Number.isFinite))&&r[0].every((a,i)=>a===r.at(-1)[i])),"Invalid rings");
 const edges=r=>r.slice(1).map((p,i)=>[r[i],p]),inside=(p,r)=>{let hit=false;for(const [[a,b],[c,d]] of edges(r))if((b>p[1])!==(d>p[1])&&p[0]<(c-a)*(p[1]-b)/(d-b)+a)hit=!hit;return hit};
 const distance=(p,r)=>Math.min(...edges(r).map(([a,b])=>{const x=b[0]-a[0],z=b[1]-a[1],den=x*x+z*z,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/den)):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z)}));
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
 const inTri=(p,a,b,c)=>{const x=cross(a,b,p),y=cross(b,c,p),z=cross(c,a,p);return (x>0&&y>0&&z>0)||(x<0&&y<0&&z<0)};
 const safe=p=>inside(p,rings[0])&&!inside(p,rings[1])&&distance(p,rings[0])>.03&&distance(p,rings[1])>.03;
 const {rotation:q,scale}=j.nodes[0];check(q?.length===4&&q[0]===0&&q[2]===0&&Math.abs(Math.hypot(...q)-1)<1e-6&&scale?.length===3&&scale.every(x=>x>0),"Invalid transform");
 // Existing authored hip roof: front eave +0.61, ridge -8.77, rear eave -18.14 m.
 // Reflect existing front courses onto the rear plane, NOT a measured roof.
 const ridge=-8.77,ratio=9.37/9.38,points=[];
 for(let i=0;i<count;i++){
  const p=i*12,z=v.getFloat32(p+8,true);
  check(z>ridge&&z<.65,"Source not on front slope");
  v.setFloat32(p+8,ridge-(z-ridge)*ratio,true);
  const k=count*12+p,x=v.getFloat32(k,true),y=v.getFloat32(k+4,true),nz=-v.getFloat32(k+8,true)/ratio,len=Math.hypot(x,y,nz);
  check(Number.isFinite(len)&&len>.99&&len<1.01,"Bad source normal");
  [x,y,nz].forEach((a,h)=>v.setFloat32(k+h*4,a/len,true));
  const px=v.getFloat32(p,true)*scale[0],pz=v.getFloat32(p+8,true)*scale[2];
  points.push([(1-2*q[1]*q[1])*px+2*q[1]*q[3]*pz,-2*q[1]*q[3]*px+(1-2*q[1]*q[1])*pz]);
 }
 const off=3*count*12,indices=[],used=new Map(),keep=[];
 const allEdges=rings.flatMap(edges);
 function safeTriangle(ids){
  const [a,b,c]=ids.map(i=>points[i]);if(![a,b,c,[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]].every(safe))return false;
  for(const [u,w] of [[a,b],[b,c],[c,a]]){if(allEdges.some(([p,q])=>intersects(u,w,p,q)))return false;const steps=Math.ceil(Math.hypot(w[0]-u[0],w[1]-u[1])/.15);for(let k=1;k<steps;k++)if(!safe([u[0]+(w[0]-u[0])*k/steps,u[1]+(w[1]-u[1])*k/steps]))return false}
  return !rings[1].some(p=>inTri(p,a,b,c));
 }
 // The source is two triangles per independent four-vertex slate tile. Drop whole
 // tiles at uncertain mapped edges, rather than bridging the courtyard.
 for(let i=0;i<ic;i+=6){
  const pair=[0,3].map(k=>[0,2,1].map(h=>v.getUint16(off+2*(i+k+h),true)));
  check(pair.flat().every(a=>a<count)&&new Set(pair.flat()).size===4&&pair.every(t=>new Set(t).size===3),"Unexpected tile topology");
  if(!pair.every(safeTriangle))continue;
  for(const ids of pair){
   const pts=ids.map(k=>[0,1,2].map(h=>v.getFloat32(k*12+4*h,true))),u=pts[1].map((p,h)=>p-pts[0][h]),w=pts[2].map((p,h)=>p-pts[0][h]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
   const normal=[0,1,2].map(h=>v.getFloat32(count*12+ids[0]*12+h*4,true));check(Math.hypot(...c)>1e-8&&c.reduce((s,k,h)=>s+k*normal[h],0)>0,"Invalid reflected triangle");
   for(const id of ids){if(!used.has(id)){used.set(id,keep.length);keep.push(id)}indices.push(used.get(id))}
  }
 }
 check(keep.length>0&&keep.length<count&&indices.length%6===0,"Unexpected clipped coverage");
 const k=keep.length,newBin=new Uint8Array(k*36+indices.length*2),nd=new DataView(newBin.buffer),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let a=0;a<3;a++)keep.forEach((old,i)=>newBin.set(bin.subarray(a*count*12+old*12,a*count*12+old*12+12),a*k*12+i*12));
 keep.forEach((_,i)=>{for(let h=0;h<3;h++){const a=nd.getFloat32(i*12+h*4,true);min[h]=Math.min(min[h],a);max[h]=Math.max(max[h],a)}});
 indices.forEach((a,i)=>nd.setUint16(k*36+i*2,a,true));
 j.accessors.forEach((a,i)=>{a.count=i===3?indices.length:k});j.accessors[0].min=min;j.accessors[0].max=max;j.accessors[3].min=[0];j.accessors[3].max=[k-1];
 j.bufferViews.forEach((b,i)=>{b.byteOffset=i*k*12;b.byteLength=i===3?indices.length*2:k*12});j.buffers[0].byteLength=newBin.length;
 j.asset.generator="UW Gothic estimated rear slate review";j.asset.extras={reviewOnly:true,source:"suzzallo-west-slate-review.glb",estimated:true};
 const s=JSON.stringify(j),pad=(s.length+3)&~3,out=new Uint8Array(28+pad+newBin.length),h=new DataView(out.buffer);
 for(const [i,x] of [[0,0x46546c67],[4,2],[8,out.length],[12,pad],[16,0x4e4f534a],[20+pad,newBin.length],[24+pad,0x004e4942]])h.setUint32(i,x,true);
 out.fill(32,20,20+pad);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(newBin,28+pad);
 return {out,vertices:k,triangles:indices.length/3,discardedTiles:(ic-indices.length)/6};
}
