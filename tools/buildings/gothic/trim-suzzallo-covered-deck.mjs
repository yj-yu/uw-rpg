// Original UW native deck and roof. OSM contributors, ODbL 1.0. No photo pixels copied.
function trimCoveredDeck(native,roof){
 const fail=s=>{throw Error(s)};
 function parse(b){const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getUint32(12,true),p=n+20;if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(p+4,true)!==0x004e4942||p+8+d.getUint32(p,true)!==b.length)fail("Invalid GLB");const j=JSON.parse(String.fromCharCode(...b.subarray(20,p)));if(j.buffers.length!==1||j.buffers[0].byteLength!==b.length-p-8)fail("Unexpected buffer");return {j,bin:b.subarray(p+8)}}
 const a=parse(native),k=parse(roof),j=a.j;
 const node=j.nodes[0],pr=j.meshes[0].primitives[10],rp=k.j.meshes[0].primitives[0];
 if(j.nodes.length!==1||node.name!=="Suzzallo Library"||JSON.stringify(node.rotation)!=="[0,-0.7659884095191956,0,0.6428543925285339]"||JSON.stringify(node.scale)!=="[0.8472676873207092,1,1]"||j.materials[pr.material].name!=="Later wings muted roof"||k.j.meshes[0].name!=="South wing slate slopes")fail("Unexpected pinned deck or roof");
 function view(g,id,ct,type){const ac=g.j.accessors[id],v=g.j.bufferViews[ac.bufferView];if(ac.componentType!==ct||ac.type!==type||ac.byteOffset||v.byteStride||v.buffer!==0||g.j.accessors.filter(x=>x.bufferView===ac.bufferView).length!==1)fail("Unexpected accessor");return {ac,v,d:new DataView(g.bin.buffer,g.bin.byteOffset+(v.byteOffset||0),v.byteLength)}}
 const p=view(a,pr.attributes.POSITION,5126,"VEC3"),norm=view(a,pr.attributes.NORMAL,5126,"VEC3"),col=view(a,pr.attributes.COLOR_0,5126,"VEC3"),ix=view(a,pr.indices,5123,"SCALAR"),slate=view(k,rp.attributes.POSITION,5126,"VEC3"),si=view(k,rp.indices,5123,"SCALAR");
 if(p.ac.count!==32||norm.ac.count!==32||col.ac.count!==32||ix.ac.count!==96||slate.ac.count!==5865)fail("Unexpected geometry counts");
 const vec=(v,i)=>[0,1,2].map(c=>v.d.getFloat32(i*12+c*4,true));
 const roofPoints=Array.from({length:slate.ac.count},(_,i)=>vec(slate,i));
 const corners=[roofPoints.reduce((a,b)=>a[0]<b[0]?a:b),roofPoints.reduce((a,b)=>a[2]<b[2]?a:b),roofPoints.reduce((a,b)=>a[0]>b[0]?a:b),roofPoints.reduce((a,b)=>a[2]>b[2]?a:b)].map(v=>[v[0],v[2]]);
 // Clip 20 cm inside the gable projection, leaving the original deck under its eaves.
 const inset=0.20,edges=corners.map((v,i)=>{const w=corners[(i+1)%4],x=w[0]-v[0],z=w[1]-v[1],len=Math.hypot(x,z);return q=>(x*(q[1]-v[1])-z*(q[0]-v[0]))/len-inset});
 if(corners.some((v,i)=>edges[(i+1)%4](v)<0))fail("Roof plan is not convex");
 const q=node.rotation[1],w=node.rotation[3],c=1-2*q*q,s=2*q*w,scale=node.scale[0];
 const world=v=>[c*v[0]*scale+s*v[2],-s*v[0]*scale+c*v[2]];
 const area=(a,b,c)=>{const [x,z]=world(a),[y,t]=world(b),[u,v]=world(c);return ((y-x)*(v-z)-(t-z)*(u-x))/2};
 const eps=1e-9;
 function split(poly,edge){const inside=[],outside=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=edge(world(a)),db=edge(world(b));(da>=0?inside:outside).push(a);if((da>=0)!==(db>=0)){const t=da/(da-db),v=a.map((x,k)=>x+(b[k]-x)*t);inside.push(v);outside.push(v)}}return [inside,outside]}
 const original=Array.from({length:p.ac.count},(_,i)=>[...vec(p,i),...vec(norm,i),...vec(col,i)]);
 if(original.some(v=>!v.every(Number.isFinite)||Math.abs(v[1]-20.4)>1e-5||Math.abs(Math.hypot(...v.slice(3,6))-1)>1e-5))fail("Deck is not planar");
 const retained=[],removed=[];let beforeArea=0,afterArea=0,cutArea=0;
 function fan(poly,dst,sign){let sum=0;for(let i=1;i+1<poly.length;i++){const t=[poly[0],poly[i],poly[i+1]],ar=area(...t);if(Math.abs(ar)<=eps)continue;if(Math.sign(ar)!==sign)fail("Winding changed");dst.push(t);sum+=Math.abs(ar)}return sum}
 for(let i=0;i<ix.ac.count;i+=3){let poly=[0,1,2].map(k=>original[ix.d.getUint16((i+k)*2,true)]),ar=area(...poly),sign=Math.sign(ar);if(!sign)fail("Degenerate original triangle");beforeArea+=Math.abs(ar);for(const edge of edges){if(!poly.length)break;const [inPart,outPart]=split(poly,edge);afterArea+=fan(outPart,retained,sign);poly=inPart}cutArea+=fan(poly,removed,sign)}
 if(cutArea<200||Math.abs(beforeArea-afterArea-cutArea)>1e-5)fail("Unexpected deck area partition");
 // Verify the removed region against the actual projected slate triangles, not just their bounding box.
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const slateTriangles=[];for(let i=0;i<si.ac.count;i+=3){const t=[0,1,2].map(k=>{const v=roofPoints[si.d.getUint16((i+k)*2,true)];return [v[0],v[2]]});if(Math.abs(cross(...t))>1e-8)slateTriangles.push(t)}
 const covered=p=>slateTriangles.some(t=>{const a=cross(t[0],t[1],p),b=cross(t[1],t[2],p),c=cross(t[2],t[0],p);return (a>=-1e-5&&b>=-1e-5&&c>=-1e-5)||(a<=1e-5&&b<=1e-5&&c<=1e-5)});
 let coverageSamples=0;
 for(const t of removed){const p=t.map(world);const n=Math.max(1,Math.ceil(Math.max(...p.map((a,i)=>Math.hypot(a[0]-p[(i+1)%3][0],a[1]-p[(i+1)%3][1])))/0.4));for(let i=0;i<=n;i++)for(let z=0;z<=n-i;z++){const u=i/n,v=z/n,x=[0,1].map(k=>p[0][k]*(1-u-v)+p[1][k]*u+p[2][k]*v);if(!covered(x))fail("Removed deck sample not covered by slate");coverageSamples++}}
 const verts=[],indices=[],map=new Map();
 for(const t of retained)for(const v of t){const f=v.map(Math.fround),key=f.join(",");if(!map.has(key)){map.set(key,verts.length);verts.push(f)}indices.push(map.get(key))}
 if(verts.length>65535||!indices.length)fail("Invalid trimmed deck");
 const replacement=new Map();
 for(const [v,start] of [[p,0],[norm,3],[col,6]]){const bytes=new Uint8Array(verts.length*12),d=new DataView(bytes.buffer);for(let i=0;i<verts.length;i++)for(let k=0;k<3;k++)d.setFloat32(i*12+k*4,verts[i][start+k],true);v.ac.count=verts.length;if(v===p){v.ac.min=[0,1,2].map(k=>Math.min(...verts.map(a=>a[k])));v.ac.max=[0,1,2].map(k=>Math.max(...verts.map(a=>a[k])))}replacement.set(v.ac.bufferView,bytes)}
 const ind=new Uint8Array(indices.length*2),id=new DataView(ind.buffer);indices.forEach((v,i)=>id.setUint16(i*2,v,true));ix.ac.count=indices.length;replacement.set(ix.ac.bufferView,ind);
 for(let i=0;i<indices.length;i+=3){const t=indices.slice(i,i+3).map(k=>verts[k]);if(new Set(indices.slice(i,i+3)).size!==3||Math.abs(area(...t))<1e-8)fail("Degenerate serialized deck");const center=[0,1].map(k=>t.map(world).reduce((a,v)=>a+v[k],0)/3);if(edges.every(e=>e(center)>1e-5))fail("Retained triangle inside cutout")}
 let offset=0;const chunks=[];for(let i=0;i<j.bufferViews.length;i++){const v=j.bufferViews[i],raw=a.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),bytes=replacement.get(i)||raw;v.byteOffset=offset;v.byteLength=bytes.length;chunks.push({offset,bytes,raw});offset=(offset+bytes.length+3)&~3}
 const bin=new Uint8Array(offset);for(const c of chunks)bin.set(c.bytes,c.offset);j.buffers[0].byteLength=bin.length;
 const meta=JSON.stringify(j),n=(meta.length+3)&~3,out=new Uint8Array(28+n+bin.length),d=new DataView(out.buffer);if([...meta].some(c=>c.charCodeAt(0)>127))fail("Non ASCII metadata");
 for(const [i,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,bin.length],[24+n,0x004e4942]])d.setUint32(i,v,true);out.fill(32,20,20+n);for(let i=0;i<meta.length;i++)out[20+i]=meta.charCodeAt(i);out.set(bin,28+n);
 let unchangedViews=0;for(let i=0;i<chunks.length;i++)if(!replacement.has(i)){const {raw,offset}=chunks[i];if(!raw.every((v,k)=>out[28+n+offset+k]===v))fail("Unrelated geometry changed");unchangedViews++}
 return {out,beforeArea,afterArea,cutArea,coverageSamples,unchangedViews,originalTriangles:32,retainedTriangles:indices.length/3,retainedVertices:verts.length,inset};
}
export {trimCoveredDeck};
