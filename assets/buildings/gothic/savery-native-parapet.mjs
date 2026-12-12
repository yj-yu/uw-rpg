// Original metric geometry; OSM contributors, ODbL 1.0. No photo pixels embedded.
const expectedRing=[[15.87,-267.41],[-16.05,-236.18],[-27.28,-225.21],[-29.61,-227.55],[-35.6,-221.7],[-33.19,-219.28],[-34.63,-217.86],[-36.54,-216.01],[-19.67,-198.99],[-24.51,-194.26],[-31.97,-186.95],[-54.2,-209.36],[-57.77,-205.87],[-60.47,-208.6],[-62.84,-210.98],[-59.28,-214.46],[-68.49,-223.75],[-55.71,-236.26],[-50.17,-230.67],[-49.53,-231.3],[-47.58,-233.21],[-47.05,-232.68],[-40.99,-238.61],[-42.5,-240.14],[-12.6,-269.38],[-14.52,-271.33],[-12.65,-273.16],[-10.33,-275.43],[-8.84,-273.92],[0.42,-282.99],[7.94,-275.41],[15.87,-267.41]];
const expectedCenter=[-32.914,-233.836];
function parseGlb(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength), n=d.getUint32(12,true),off=20+n;
 if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==bytes.length||d.getUint32(16,true)!==0x4e4f534a||off+8>bytes.length||d.getUint32(off+4,true)!==0x004e4942||off+8+d.getUint32(off,true)!==bytes.length)throw Error("Unsupported GLB");
 const j=JSON.parse(String.fromCharCode(...bytes.subarray(20,off)));
 if(j.buffers.length!==1||j.buffers[0].byteLength!==bytes.length-off-8)throw Error("Unexpected buffer");
 return {j,bin:bytes.subarray(off+8)};
}
function packGlb(j,bin){
 const s=JSON.stringify(j);if([...s].some(c=>c.charCodeAt(0)>127))throw Error("Non-ASCII JSON");
 const n=(s.length+3)&~3,out=new Uint8Array(28+n+bin.length),d=new DataView(out.buffer);
 for(const [off,v] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,bin.length],[24+n,0x004e4942]])d.setUint32(off,v,true);
 out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(bin,28+n);return out;
}
export function refineSavery(glb,building,entry){
 if(building?.id!==26447622||building.tags?.name!=="Savery Hall"||JSON.stringify(building.points)!==JSON.stringify(expectedRing)||entry?.osm_id!==26447622||entry.name!=="Savery Hall"||entry.file!=="savery-hall.glb"||JSON.stringify(entry.center)!==JSON.stringify(expectedCenter)||entry.height!==21.4)throw Error("Footprint/registration changed");
 const {j,bin}=parseGlb(glb);
 if(j.nodes.length!==1||j.nodes[0].name!=="Savery Hall"||j.nodes[0].mesh!==0||["matrix","rotation","translation","scale"].some(k=>j.nodes[0][k])||j.meshes.length!==1||j.meshes[0].primitives.length!==6||j.materials.length!==6||j.materials[0].name!=="Red brick"||j.materials[1].name!=="Buff cast stone"||bin.length!==1115800)throw Error("Native GLB changed");
 // Existing builder's longest Quad-facing edge, local X east/Z south.
 const a=building.points[1].map((v,i)=>v-entry.center[i]),b=building.points[0].map((v,i)=>v-entry.center[i]),l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l],o=[-u[1],u[0]];
 const mats=[{p:[],n:[]},{p:[],n:[]}],sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function prism(mat,t,poly,back,front,omitEdge=-1){
  const point=([s,y],d)=>[a[0]+u[0]*(t*l+s)+o[0]*d,y,a[1]+u[1]*(t*l+s)+o[1]*d];
  const v=[...poly.map(p=>point(p,back)),...poly.map(p=>point(p,front))],k=poly.length,center=[0,1,2].map(i=>v.reduce((s,p)=>s+p[i],0)/v.length);
  const faces=[Array.from({length:k},(_,i)=>i),Array.from({length:k},(_,i)=>i+k),...Array.from({length:k},(_,i)=>[i,(i+1)%k,(i+1)%k+k,i+k])];
  for(let faceIndex=0;faceIndex<faces.length;faceIndex++){if(faceIndex===omitEdge+2&&omitEdge>=0)continue;let f=faces[faceIndex];let n=cross(sub(v[f[1]],v[f[0]]),sub(v[f[2]],v[f[0]])),len=Math.hypot(...n);if(len<1e-9)throw Error("Degenerate face");n=n.map(x=>x/len);if(dot(n,sub(v[f[0]],center))<0){f=f.slice().reverse();n=n.map(x=>-x);}for(let i=1;i<f.length-1;i++)for(let q of [f[0],f[i],f[i+1]]){mats[mat].p.push(...v[q]);mats[mat].n.push(...n);}}
 }
 // Two estimated secondary gables away from the existing central entrance gable.
 for(const t of [.22,.78]){
  // Extend infill behind the stone inner edge to close the open seam.
  prism(0,t,[[-1.50,14.46],[1.50,14.46],[0,16.34]],-.38,.13);
  // The two coping solids share the exact ridge plane; omit both buried faces.
  prism(1,t,[[-1.60,14.58],[-1.36,14.58],[0,16.30],[0,16.47]],-.42,.24,2);
  prism(1,t,[[0,16.47],[0,16.30],[1.36,14.58],[1.60,14.58]],-.42,.24,0);
  // Estimated 110 mm chamfer on the projecting cast-stone sill ends; retain its full bearing base.
  prism(1,t,[[-1.73,14.35],[1.73,14.35],[1.73,14.49],[1.62,14.60],[-1.62,14.60],[-1.73,14.49]],-.43,.30);
 }
 let offset=bin.length,chunks=[bin];
 for(let material=0;material<2;material++){
  // Weld only identical position AND normal tuples; preserve hard stone edges.
  const raw=mats[material],p=[],n=[],indices=[],seen=new Map(),attributes={};
  for(let i=0;i<raw.p.length;i+=3){
   const pos=raw.p.slice(i,i+3).map(Math.fround),normal=raw.n.slice(i,i+3).map(Math.fround);
   const key=[...pos,...normal].join(",");let id=seen.get(key);
   if(id===undefined){id=p.length/3;seen.set(key,id);p.push(...pos);n.push(...normal);}
   indices.push(id);
  }
  // Set the estimated gable sill into the native wall/roof rather than cantilever it.
  for(let i=0;i<p.length;i+=3){p[i]=Math.fround(p[i]-o[0]*.30);p[i+2]=Math.fround(p[i+2]-o[1]*.30);}
  for(const [name,arr] of [["POSITION",p],["NORMAL",n]]){
   const bytes=new Uint8Array(arr.length*4),dv=new DataView(bytes.buffer);arr.forEach((v,i)=>dv.setFloat32(i*4,v,true));
   const view=j.bufferViews.length;j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length,target:34962});
   const ac={bufferView:view,componentType:5126,count:arr.length/3,type:"VEC3"};
   if(name==="POSITION"){ac.min=[0,1,2].map(k=>Math.min(...arr.filter((_,i)=>i%3===k).map(Math.fround)));ac.max=[0,1,2].map(k=>Math.max(...arr.filter((_,i)=>i%3===k).map(Math.fround)));}
   attributes[name]=j.accessors.length;j.accessors.push(ac);chunks.push(bytes);offset+=bytes.length;
  }
  if(p.length/3>65535)throw Error("Index overflow");
  // Align the next float accessor on a four-byte boundary.
  const indexBytes=new Uint8Array((indices.length*2+3)&~3),iv=new DataView(indexBytes.buffer);
  indices.forEach((id,i)=>iv.setUint16(i*2,id,true));
  const view=j.bufferViews.length;j.bufferViews.push({buffer:0,byteOffset:offset,byteLength:indices.length*2,target:34963});
  const indexAccessor=j.accessors.length;j.accessors.push({bufferView:view,componentType:5123,count:indices.length,type:"SCALAR",min:[0],max:[p.length/3-1]});
  chunks.push(indexBytes);offset+=indexBytes.length;
  j.meshes[0].primitives.push({attributes,indices:indexAccessor,material,mode:4});
 }
 j.buffers[0].byteLength=offset;const out=new Uint8Array(offset);let cursor=0;for(const c of chunks){out.set(c,cursor);cursor+=c.length;}return packGlb(j,out);
}
export function verifySavery(original,changed){
 const a=parseGlb(original),b=parseGlb(changed);let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 check(b.j.nodes.length===1&&JSON.stringify(a.j.nodes)===JSON.stringify(b.j.nodes),"native node changed");
 check(JSON.stringify(a.j.scenes)===JSON.stringify(b.j.scenes),"scene changed");check(JSON.stringify(a.j.materials)===JSON.stringify(b.j.materials),"materials changed");
 check(a.bin.every((v,i)=>v===b.bin[i]),"original vertex bytes changed");check(JSON.stringify(a.j.meshes[0].primitives)===JSON.stringify(b.j.meshes[0].primitives.slice(0,6)),"original primitives changed");check(b.j.meshes[0].primitives.length===8,"unexpected primitive count");
 let triangles=0;
 for(const p of b.j.meshes[0].primitives.slice(6)){
  const read=k=>{const ac=b.j.accessors[p.attributes[k]],v=b.j.bufferViews[ac.bufferView],d=new DataView(b.bin.buffer,b.bin.byteOffset+v.byteOffset,v.byteLength);return Array.from({length:ac.count*3},(_,i)=>d.getFloat32(i*4,true));};
  const uniquePos=read("POSITION"),uniqueN=read("NORMAL");
  const ia=b.j.accessors[p.indices],iv=b.j.bufferViews[ia.bufferView],idv=new DataView(b.bin.buffer,b.bin.byteOffset+iv.byteOffset,iv.byteLength);
  check(ia.componentType===5123&&ia.type==="SCALAR"&&ia.count%3===0&&iv.byteOffset%4===0&&iv.byteLength===ia.count*2,"bad index layout");
  check(uniquePos.length===uniqueN.length&&uniquePos.length%3===0,"bad attribute count");
  const pos=[],n=[],used=new Set();
  for(let i=0;i<ia.count;i++){const id=idv.getUint16(i*2,true);check(id<uniquePos.length/3,"index out of bounds");used.add(id);pos.push(...uniquePos.slice(id*3,id*3+3));n.push(...uniqueN.slice(id*3,id*3+3));}
  check(used.size===uniquePos.length/3&&used.size<ia.count,"unused vertices or no welding");
  check(new Set(Array.from({length:used.size},(_,i)=>[...uniquePos.slice(i*3,i*3+3),...uniqueN.slice(i*3,i*3+3)].join(","))).size===used.size,"duplicate vertex tuple");
  triangles+=pos.length/9;
  for(let i=0;i<pos.length;i+=9){const [x,y,z]=pos.slice(i,i+3),[a,b,c]=pos.slice(i+3,i+6).map((v,k)=>v-[x,y,z][k]),[d,e,f]=pos.slice(i+6,i+9).map((v,k)=>v-[x,y,z][k]),cross=[b*f-c*e,c*d-a*f,a*e-b*d],len=Math.hypot(...cross);check(len>1e-5,"degenerate triangle");check(cross.reduce((s,v,k)=>s+v*n[i+k],0)/len>.999,"winding");for(let k=0;k<9;k+=3){check(Math.abs(Math.hypot(...n.slice(i+k,i+k+3))-1)<1e-6,"normal");check(Number.isFinite(pos[i+k])&&pos[i+k+1]>=14.3&&pos[i+k+1]<21.4&&Number.isFinite(pos[i+k+2]),"position");}}
 }
 check(triangles===96,"unexpected geometry");return {checks,triangles,bytes:changed.length,originalBytes:original.length};
}

export function verifySaverySillSupport(original,changed,building,entry){
 const a=parseGlb(original),b=parseGlb(changed);
 const start=building.points[1].map((v,i)=>v-entry.center[i]),end=building.points[0].map((v,i)=>v-entry.center[i]),len=Math.hypot(end[0]-start[0],end[1]-start[1]),u=end.map((v,i)=>(v-start[i])/len),o=[-u[1],u[0]];
 function read(x,i){const ac=x.j.accessors[i],v=x.j.bufferViews[ac.bufferView],d=new DataView(x.bin.buffer,x.bin.byteOffset+(v.byteOffset||0)+(ac.byteOffset||0)),k=ac.type==="VEC3"?3:1,s=ac.componentType===5126||ac.componentType===5125?4:2;return Array.from({length:ac.count*k},(_,i)=>ac.componentType===5126?d.getFloat32(i*s,true):ac.componentType===5125?d.getUint32(i*s,true):d.getUint16(i*s,true));}
 const tris=[];
 for(const p of a.j.meshes[0].primitives){if(![0,1,5].includes(p.material))continue;const pos=read(a,p.attributes.POSITION),ix=read(a,p.indices);for(let i=0;i<ix.length;i+=3)tris.push(ix.slice(i,i+3).map(j=>pos.slice(j*3,j*3+3)));}
 function top(x,z){let best=-Infinity;for(const [a,b,c] of tris){const ax=b[0]-a[0],az=b[2]-a[2],bx=c[0]-a[0],bz=c[2]-a[2],det=ax*bz-az*bx;if(Math.abs(det)<1e-8)continue;const u=((x-a[0])*bz-(z-a[2])*bx)/det,v=(ax*(z-a[2])-az*(x-a[0]))/det;if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)best=Math.max(best,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));}return best;}
 const p=b.j.meshes[0].primitives[7],v=read(b,p.attributes.POSITION),groups=[[],[]];
 for(let i=0;i<v.length;i+=3){if(Math.abs(v[i+1]-14.35)>.0001)continue;const x=v[i]-start[0],z=v[i+2]-start[1],s=x*u[0]+z*u[1],d=x*o[0]+z*o[1];groups[s<len/2?0:1].push([s,d]);}
 let total=0,supported=0,min=Infinity;for(const g of groups){if(g.length<4)throw Error("Missing sill");const lo=[0,1].map(i=>Math.min(...g.map(v=>v[i]))),hi=[0,1].map(i=>Math.max(...g.map(v=>v[i])));for(const t of [.001,.5,.999])for(const q of [.001,.5,.999]){const s=lo[0]+(hi[0]-lo[0])*t,d=lo[1]+(hi[1]-lo[1])*q,y=top(start[0]+u[0]*s+o[0]*d,start[1]+u[1]*s+o[1]*d);total++;if(y>=14.35-.001)supported++;min=Math.min(min,y);}}
 return {total,supported,minSurface:Number.isFinite(min)?min:null};
}

/** Sample the actual appended triangles at shared depth/height; tolerances are modeled, not surveyed. */
export function verifySaveryCopingContact(changed,building,entry){
 const {j,bin}=parseGlb(changed),a=building.points[1].map((v,i)=>v-entry.center[i]),b=building.points[0].map((v,i)=>v-entry.center[i]),l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=b.map((v,i)=>(v-a[i])/l),o=[-u[1],u[0]];
 const read=(primitive,t)=>{
  const p=j.meshes[0].primitives[primitive],ac=j.accessors[p.attributes.POSITION],v=j.bufferViews[ac.bufferView],d=new DataView(bin.buffer,bin.byteOffset+v.byteOffset,v.byteLength),ia=j.accessors[p.indices],iv=j.bufferViews[ia.bufferView],ix=new DataView(bin.buffer,bin.byteOffset+iv.byteOffset,iv.byteLength);
  const vertices=Array.from({length:ac.count},(_,i)=>{const x=d.getFloat32(i*12,true)-a[0],y=d.getFloat32(i*12+4,true),z=d.getFloat32(i*12+8,true)-a[1];return [x*u[0]+z*u[1]-t*l,y,x*o[0]+z*o[1]];});
  const tris=[];for(let i=0;i<ia.count;i+=3){const tri=[0,1,2].map(k=>vertices[ix.getUint16((i+k)*2,true)]);if(tri.every(p=>Math.abs(p[0])<2))tris.push(tri);}return tris;
 };
 function sections(tris,y,depth){
  const xs=[];for(const tri of tris){const segment=[];for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y)){const f=(y-a[1])/(b[1]-a[1]);segment.push([a[0]+f*(b[0]-a[0]),a[2]+f*(b[2]-a[2])]);}}
   if(segment.length!==2)continue;const [a,b]=segment;if((a[1]<=depth&&b[1]>depth)||(b[1]<=depth&&a[1]>depth))xs.push(a[0]+(depth-a[1])/(b[1]-a[1])*(b[0]-a[0]));}
  return xs.sort((a,b)=>a-b);
 }
 let total=0,supported=0,missing=0,minOverlap=Infinity,minOuterMargin=Infinity;
 for(const t of [.22,.78]){const brick=read(6,t),stone=read(7,t);
  for(const y of [14.65,14.9,15.15,15.4,15.65,15.9,16.15,16.25])for(const depth of [-.6,-.4,-.2]){
   const b=sections(brick,y,depth),s=sections(stone,y,depth);total++;if(b.length===0){missing++;continue;}if(b.length!==2||s.length!==4)throw Error("Unexpected cross section");
   const overlap=Math.min(s[1]-b[0],b[1]-s[2]),margin=Math.min(b[0]-s[0],s[3]-b[1]);if(overlap>=.015&&margin>=.04)supported++;minOverlap=Math.min(minOverlap,overlap);minOuterMargin=Math.min(minOuterMargin,margin);
  }
 }
 return {total,supported,missing,minOverlap,minOuterMargin};
}

/** Count buried, centerline-facing coping triangles in the actual GLB. */
export function countSaveryRidgeInternalFaces(changed,building,entry){
 const {j,bin}=parseGlb(changed),p=j.meshes[0].primitives[7],ac=j.accessors[p.attributes.POSITION],v=j.bufferViews[ac.bufferView],dv=new DataView(bin.buffer,bin.byteOffset+v.byteOffset,v.byteLength),ia=j.accessors[p.indices],iv=j.bufferViews[ia.bufferView],ix=new DataView(bin.buffer,bin.byteOffset+iv.byteOffset,iv.byteLength);
 const a=building.points[1].map((v,i)=>v-entry.center[i]),b=building.points[0].map((v,i)=>v-entry.center[i]),l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=b.map((v,i)=>(v-a[i])/l);
 let count=0;
 for(let i=0;i<ia.count;i+=3){
  const tri=[0,1,2].map(k=>{const n=ix.getUint16((i+k)*2,true)*12;return [(dv.getFloat32(n,true)-a[0])*u[0]+(dv.getFloat32(n+8,true)-a[1])*u[1],dv.getFloat32(n+4,true)];});
  if([.22,.78].some(t=>tri.every(([s,y])=>Math.abs(s-t*l)<.0001&&y>=16.2999&&y<=16.4701)))count++;
 }
 return count;
}
