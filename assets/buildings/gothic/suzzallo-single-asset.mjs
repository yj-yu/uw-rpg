// Original UW models; OSM contributors, ODbL 1.0. No photo pixels embedded.
function parse(b){const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getUint32(12,true),p=20+n;if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.length||d.getUint32(16,true)!==0x4e4f534a||d.getUint32(p+4,true)!==0x004e4942||p+8+d.getUint32(p,true)!==b.length)throw Error("Invalid GLB");const j=JSON.parse(String.fromCharCode(...b.subarray(20,p)));if(j.buffers.length!==1||j.buffers[0].byteLength!==b.length-p-8)throw Error("Unexpected buffer");return {j,bin:b.subarray(p+8)}}

function pack(j,bin){const s=JSON.stringify(j);if([...s].some(c=>c.charCodeAt(0)>127))throw Error("Non ASCII metadata");const n=(s.length+3)&~3,b=new Uint8Array(28+n+bin.length),d=new DataView(b.buffer);for(const [i,v] of [[0,0x46546c67],[4,2],[8,b.length],[12,n],[16,0x4e4f534a],[20+n,bin.length],[24+n,0x004e4942]])d.setUint32(i,v,true);b.fill(32,20,20+n);for(let i=0;i<s.length;i++)b[20+i]=s.charCodeAt(i);b.set(bin,28+n);return b}

function combine(native,roof,site,entry){
 const a=parse(native),b=parse(roof),j=a.j,k=b.j;
 if(site?.id!=="relation/2955450"||site.tags?.name!=="Suzzallo Library"||site.rings?.length!==2||site.rings[0].length!==36||site.rings[1].length!==12||entry?.osm_id!==site.id||entry.name!==site.tags.name||entry.file!=="suzzallo-library.glb"||JSON.stringify(entry.center)!=="[-52.057917,-95.2208]"||JSON.stringify(entry.groundAnchor)!=="[-56.489688,-96.001444]"||entry.height!==34.4)throw Error("Changed registration");
 if(j.nodes.length!==1||j.nodes[0].name!=="Suzzallo Library"||!j.nodes[0].rotation||!j.nodes[0].scale||j.meshes[0].primitives.length!==14||k.nodes[0].name!=="Suzzallo campus Grant Lane roof refinement"||k.nodes.length!==6||k.meshes.length!==5||k.nodes.some(n=>n.rotation||n.scale||n.translation||n.matrix))throw Error("Unexpected scene");
 if([j,k].some(x=>x.images||x.textures||x.skins||x.animations||x.cameras||x.accessors.some(a=>a.sparse)||x.meshes.some(m=>m.primitives.some(p=>p.extensions||p.targets))))throw Error("Unsupported references");
 if((a.bin.length%4)||(b.bin.length%4))throw Error("Unaligned input");
 const offsets={node:j.nodes.length,mesh:j.meshes.length,material:j.materials.length,accessor:j.accessors.length,view:j.bufferViews.length};
 for(const v of k.bufferViews)j.bufferViews.push({...v,byteOffset:(v.byteOffset||0)+a.bin.length});
 for(const ac of k.accessors)j.accessors.push({...ac,bufferView:ac.bufferView+offsets.view});
 j.materials.push(...k.materials);
 for(const m of k.meshes)j.meshes.push({...m,primitives:m.primitives.map(p=>({...p,material:p.material+offsets.material,indices:p.indices+offsets.accessor,attributes:Object.fromEntries(Object.entries(p.attributes).map(([key,v])=>[key,v+offsets.accessor]))}))});
 for(const n of k.nodes)j.nodes.push({...n,...(n.mesh===undefined?{}:{mesh:n.mesh+offsets.mesh}),...(n.children?{children:n.children.map(i=>i+offsets.node)}:{})});
 // Sibling roots are essential: the native model has rotation and nonuniform scale; roof already uses game-local east/south coordinates.
 j.scenes[j.scene].nodes.push(...k.scenes[k.scene].nodes.map(i=>i+offsets.node));
 for(const key of ["extensionsUsed","extensionsRequired"])if(k[key])j[key]=[...new Set([...(j[key]||[]),...k[key]])];
 const bin=new Uint8Array(a.bin.length+b.bin.length);bin.set(a.bin);bin.set(b.bin,a.bin.length);j.buffers[0].byteLength=bin.length;return pack(j,bin);
}

function verify(native,roof,combined,site,entry){
 const a=parse(native),b=parse(roof),c=parse(combined);let checks=0,triangles=0,vertices=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 check(eq(c.j.nodes[0],a.j.nodes[0]),"Native transform changed");check(eq(c.j.scenes[0].nodes,[0,1]),"Expected sibling roots");check(c.j.nodes[1].children.length===5,"Roof hierarchy");check(eq(c.j.meshes[0],a.j.meshes[0]),"Native primitives changed");check(eq(c.j.materials.slice(0,14),a.j.materials),"Native material changed");check(a.bin.every((v,i)=>c.bin[i]===v),"Native bytes changed");check(b.bin.every((v,i)=>c.bin[a.bin.length+i]===v),"Roof bytes changed");check(eq(c.j.extensionsRequired,b.j.extensionsRequired),"Lost quantization requirement");
 const project=([lon,lat])=>[(lon+122.308)*111320*Math.cos(47.655*Math.PI/180)-entry.center[0],-(lat-47.655)*111320-entry.center[1]];
 const rings=site.rings.map(r=>r.map(project));
 const inside=(x,z,r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,d]=r[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit}return hit};
 const j=c.j;
 for(const m of j.meshes.slice(1))for(const p of m.primitives){
  const pos=j.accessors[p.attributes.POSITION],pv=j.bufferViews[pos.bufferView],ix=j.accessors[p.indices],iv=j.bufferViews[ix.bufferView];check(pos.componentType===5126&&pos.type==="VEC3"&&ix.type==="SCALAR","Unexpected vertex format");check(pv.byteOffset+pv.byteLength<=c.bin.length&&iv.byteOffset+iv.byteLength<=c.bin.length,"Invalid view");
  const pd=new DataView(c.bin.buffer,c.bin.byteOffset+pv.byteOffset+(pos.byteOffset||0)),id=new DataView(c.bin.buffer,c.bin.byteOffset+iv.byteOffset+(ix.byteOffset||0));const points=[];
  for(let i=0;i<pos.count;i++){const v=[0,1,2].map(k=>pd.getFloat32(i*(pv.byteStride||12)+k*4,true));check(v.every(Number.isFinite)&&v[1]>=20.37&&v[1]<=24.78,"Roof height invalid");check(inside(v[0],v[2],rings[0])&&!inside(v[0],v[2],rings[1]),"Roof outside mapped footprint or courtyard");points.push(v);vertices++}
  const index=i=>ix.componentType===5123?id.getUint16(i*2,true):ix.componentType===5125?id.getUint32(i*4,true):id.getUint8(i);
  check(ix.count%3===0,"Invalid triangle count");for(let i=0;i<ix.count;i+=3){const ids=[index(i),index(i+1),index(i+2)];check(ids.every(n=>n<pos.count)&&new Set(ids).size===3,"Invalid index");const [a,b,d]=ids.map(n=>points[n]),u=b.map((v,k)=>v-a[k]),w=d.map((v,k)=>v-a[k]);check(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>1e-9,"Degenerate roof triangle");triangles++}
 }
 return {checks,triangles,vertices,bytes:combined.length,nativeBytes:native.length};
}
export {combine,verify};
