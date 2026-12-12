// Original UW roof geometry; OpenStreetMap contributors, ODbL 1.0.
// Estimated rear eave metal flashing, derived from retained slate tile edges.
// No new registered object, no measured dimensions or copied image pixels.
export function buildRearEaveFlashing(input,building,center){
 const check=(ok,m)=>{if(!ok)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
 function parse(b){
  const d=view(b);check(b.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
  const n=d.getUint32(12,true),o=28+n;check(n%4===0&&o<=b.length&&d.getUint32(24+n,true)===0x004e4942&&o+d.getUint32(20+n,true)===b.length,'Invalid chunks');
  let s='';for(let i=20;i<20+n;i+=8192)s+=String.fromCharCode(...b.subarray(i,Math.min(i+8192,20+n)));
  const j=JSON.parse(s),bin=b.subarray(o);check(j.buffers.length===1&&j.buffers[0].byteLength===bin.length&&!j.buffers[0].uri,'Unexpected buffers');return {j,bin};
 }
 const {j,bin}=parse(input),before=JSON.parse(JSON.stringify(j));
 check(input.length===3089676&&j.accessors.length===64&&j.bufferViews.length===64&&j.nodes[0].name==='Suzzallo Library'&&same(j.scenes[j.scene].nodes,[0,1])&&j.materials[4].name==='Patinated bronze and iron','Unexpected source');
 const slate=j.meshes[0].primitives.filter(p=>p.material===9);
 check(slate.length===1&&same(slate[0].attributes,{POSITION:60,NORMAL:61,COLOR_0:62})&&slate[0].indices===63,'Unexpected slate primitive');
 const pos=j.accessors[60],ix=j.accessors[63],pv=j.bufferViews[60],iv=j.bufferViews[63],d=view(bin);
 check(pos.count===16376&&pos.componentType===5126&&pos.type==='VEC3'&&pv.byteLength===pos.count*12&&ix.count===24564&&ix.componentType===5123&&iv.byteLength===ix.count*2&&pv.byteOffset+pv.byteLength<=bin.length&&iv.byteOffset+iv.byteLength<=bin.length,'Unexpected slate accessors');
 check(building?.id==='relation/2955450'&&building.points?.length===36&&building.holes?.length===1&&building.holes[0].length===12&&center?.length===2&&center.every(Number.isFinite),'Unexpected footprint');
 const rings=[building.points,...building.holes].map(r=>r.map(([x,z])=>[x-center[0],z-center[1]]));
 check(rings.every(r=>r.every(p=>p.every(Number.isFinite))&&same(r[0],r.at(-1))),'Invalid footprint rings');
 const {rotation:q,scale}=j.nodes[0];check(q?.length===4&&q[0]===0&&q[2]===0&&Math.abs(Math.hypot(...q)-1)<1e-6&&scale?.length===3&&scale.every(x=>x>0)&&!j.nodes[0].translation&&!j.nodes[0].matrix,'Unexpected transform');
 const project=(x,z)=>[(1-2*q[1]*q[1])*x*scale[0]+2*q[1]*q[3]*z*scale[2],-2*q[1]*q[3]*x*scale[0]+(1-2*q[1]*q[1])*z*scale[2]];
 const edges=r=>r.slice(1).map((p,i)=>[r[i],p]),all=rings.flatMap(edges);
 const inside=(p,r)=>{let hit=false;for(const [[a,b],[c,e]] of edges(r))if((b>p[1])!==(e>p[1])&&p[0]<(c-a)*(p[1]-b)/(e-b)+a)hit=!hit;return hit};
 const distance=(p,r)=>Math.min(...edges(r).map(([a,b])=>{const x=b[0]-a[0],z=b[1]-a[1],den=x*x+z*z,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/den)):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z)}));
 const cross2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const intersects=(a,b,c,e)=>cross2(a,b,c)*cross2(a,b,e)<0&&cross2(c,e,a)*cross2(c,e,b)<0;
 let samples=0;
 const safe=(a,b)=>{
  const r=[[a,-18.16],[b,-18.16],[b,-18.05],[a,-18.05]].map(p=>project(...p));r.push(r[0]);
  if(edges(r).some(([u,v])=>all.some(([p,q])=>intersects(u,v,p,q)))||rings[1].some(p=>inside(p,r)))return false;
  const points=[];for(const [u,v] of edges(r)){const steps=Math.max(1,Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/.1));for(let i=0;i<=steps;i++)points.push([u[0]+(v[0]-u[0])*i/steps,u[1]+(v[1]-u[1])*i/steps])}
  points.push([(r[0][0]+r[2][0])/2,(r[0][1]+r[2][1])/2]);samples+=points.length;
  return points.every(p=>inside(p,rings[0])&&!inside(p,rings[1])&&distance(p,rings[0])>.02&&distance(p,rings[1])>.02);
 };
 const point=i=>[0,1,2].map(k=>d.getFloat32(pv.byteOffset+i*12+k*4,true)),spans=[];
 for(let i=12312;i<ix.count;i+=6){
  const ids=Array.from({length:6},(_,k)=>d.getUint16(iv.byteOffset+2*(i+k),true));
  check(ids.every(x=>x>=8208&&x<pos.count)&&new Set(ids).size===4,'Unexpected rear tile topology');
  const e=[...new Set(ids)].map(point).filter(p=>Math.abs(p[2]+18.159979)<.0001&&Math.abs(p[1]-26.12)<.0001);
  if(e.length===2){const a=Math.min(e[0][0],e[1][0]),b=Math.max(e[0][0],e[1][0]);check(b>a&&b-a<2,'Unexpected eave span');spans.push([a,b]);}
 }
 spans.sort((a,b)=>a[0]-b[0]);check(spans.length>0&&spans.every((s,i)=>i===0||s[0]>spans[i-1][1]),'Overlapping source spans');
 const kept=spans.filter(s=>safe(...s)),runs=[];
 for(const [a,b] of kept){const last=runs.at(-1);if(last&&a-last[1]<.03&&safe(last[0],b))last[1]=b;else runs.push([a,b])}
 check(runs.length>0,'No safe eave flashing');
 // A closed, narrow folded strip; shape and patina are model estimates.
 const positions=[],normals=[],indices=[];
 const sub=(a,b)=>a.map((x,k)=>x-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0);
 for(const [a,b] of runs){
  check(safe(a,b),'Unsafe final run');
  const profile=[[26.17,-18.16],[26.26,-18.05],[26.13,-18.05],[26.04,-18.16]],p=[...profile.map(([y,z])=>[a,y,z]),...profile.map(([y,z])=>[b,y,z])],mid=[(a+b)/2,26.15,-18.105];
  for(let ids of [[0,1,2,3],[4,5,6,7],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]){
   let n=cross(sub(p[ids[1]],p[ids[0]]),sub(p[ids[2]],p[ids[0]]));
   if(dot(n,sub(p[ids[0]],mid))<0){ids=[...ids].reverse();n=n.map(x=>-x)}
   const len=Math.hypot(...n);check(len>1e-8,'Degenerate flashing face');n=n.map(x=>x/len);
   const k=positions.length/3;for(const id of ids){positions.push(...p[id]);normals.push(...n)}indices.push(k,k+1,k+2,k,k+2,k+3);
  }
 }
 const f32=a=>{const b=new Uint8Array(a.length*4),v=view(b);a.forEach((x,i)=>v.setFloat32(i*4,x,true));return b};
 const u16=a=>{const b=new Uint8Array(a.length*2),v=view(b);a.forEach((x,i)=>v.setUint16(i*2,x,true));return b};
 const chunks=[f32(positions),f32(normals),u16(indices)],base=bin.length,offsets=[];let size=base;for(const c of chunks){offsets.push(size);size=(size+c.length+3)&~3}
 const outBin=new Uint8Array(size);outBin.set(bin);chunks.forEach((c,i)=>outBin.set(c,offsets[i]));
 const bounds=[0,1,2].map(k=>positions.filter((_,i)=>i%3===k)),min=bounds.map(a=>Math.min(...a)),max=bounds.map(a=>Math.max(...a)),count=positions.length/3;
 chunks.forEach((c,i)=>j.bufferViews.push({buffer:0,byteOffset:offsets[i],byteLength:c.length,target:i===2?34963:34962}));
 j.accessors.push({bufferView:64,componentType:5126,count,type:'VEC3',min,max},{bufferView:65,componentType:5126,count,type:'VEC3'},{bufferView:66,componentType:5123,count:indices.length,type:'SCALAR',min:[0],max:[count-1]});
 j.meshes[0].primitives.push({attributes:{POSITION:64,NORMAL:65},indices:66,material:4});j.buffers[0].byteLength=size;
 function pack(meta,data){const s=JSON.stringify(meta),n=(s.length+3)&~3,o=new Uint8Array(28+n+data.length),v=view(o);check([...s].every(c=>c.charCodeAt(0)<128),'Unsupported metadata');for(const [k,x] of [[0,0x46546c67],[4,2],[8,o.length],[12,n],[16,0x4e4f534a],[20+n,data.length],[24+n,0x004e4942]])v.setUint32(k,x,true);o.fill(32,20,20+n);for(let i=0;i<s.length;i++)o[20+i]=s.charCodeAt(i);o.set(data,28+n);return o}
 const out=pack(j,outBin),fresh=parse(out);
 check(same(fresh.j.nodes,before.nodes)&&same(fresh.j.scenes,before.scenes)&&same(fresh.j.materials,before.materials)&&same(fresh.j.accessors.slice(0,64),before.accessors)&&same(fresh.j.bufferViews.slice(0,64),before.bufferViews)&&same(fresh.j.meshes[0].primitives.slice(0,-1),before.meshes[0].primitives)&&same(fresh.j.meshes.slice(1),before.meshes.slice(1))&&bin.every((x,i)=>x===fresh.bin[i]),'Existing model changed');
 // Export a small standalone component for reproducibility, never for separate registration.
 const componentJ={asset:{version:'2.0',generator:'UW estimated rear eave flashing',extras:{estimated:true,reviewOnly:true}},scene:0,scenes:[{nodes:[0]}],nodes:[{...j.nodes[0],name:'Suzzallo rear eave flashing review only'}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material:0}]}],materials:[j.materials[4]],accessors:j.accessors.slice(64).map((a,i)=>({...a,bufferView:i})),bufferViews:j.bufferViews.slice(64).map(v=>({...v,byteOffset:v.byteOffset-base})),buffers:[{byteLength:size-base}]};
 const component=pack(componentJ,outBin.slice(base));
 return {out,component,report:{sourceSpans:spans.length,keptSpans:kept.length,runs:runs.length,addedTriangles:indices.length/3,vertices:count,triangles:84535+indices.length/3,bytes:out.length,componentBytes:component.length,footprintSamples:samples,retainedBytes:bin.length,primitives:21}};
}
