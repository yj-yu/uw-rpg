// OSM contributors, ODbL 1.0. Validate the authored west slate in game-local metres.
// The 0.75 m allowance preserves the existing estimated eaves; it is not a survey.
export function verifyWestSlateFit(bytes, building, center) {
 const fail=(ok,m)=>{if(!ok)throw Error(m)};
 fail(building?.id==='relation/2955450'&&building.holes?.length===1&&center?.length===2&&center.every(Number.isFinite),'Missing west slate collision');
 const rings=[building.points,...building.holes].map(r=>r.map(([x,z])=>[x-center[0],z-center[1]]));
 fail(rings.every(r=>r.length>=4&&r.every(p=>p.every(Number.isFinite))&&r[0].every((v,i)=>v===r.at(-1)[i])),'Invalid west slate rings');
 const edges=r=>r.slice(1).map((p,i)=>[r[i],p]);
 const inside=(p,r)=>{let hit=false;for(const [[a,b],[c,d]] of edges(r)){if((b>p[1])!==(d>p[1])&&p[0]<(c-a)*(p[1]-b)/(d-b)+a)hit=!hit}return hit};
 const distance=(p,r)=>Math.min(...edges(r).map(([a,b])=>{const x=b[0]-a[0],z=b[1]-a[1],den=x*x+z*z,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/den)):0;return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z)}));
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 fail(bytes.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===bytes.length,'Invalid slate GLB');
 const n=d.getUint32(12,true),bin=28+n;
 fail(n%4===0&&bin<=bytes.length&&d.getUint32(16,true)===0x4e4f534a&&d.getUint32(24+n,true)===0x004e4942&&bin+d.getUint32(20+n,true)===bytes.length,'Invalid slate chunks');
 let s='';for(let i=20;i<20+n;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,Math.min(20+n,i+8192)));
 const j=JSON.parse(s),roots=j.scenes[j.scene].nodes.map(i=>j.nodes[i]),nodes=roots.filter(x=>['Suzzallo Library','Suzzallo west slate review only'].includes(x.name));
 fail(nodes.length===1,'Missing or duplicate west slate root');
 const node=nodes[0],q=node.rotation,scale=node.scale;
 fail(!node.matrix&&!node.translation&&q?.length===4&&q.every(Number.isFinite)&&q[0]===0&&q[2]===0&&Math.abs(Math.hypot(...q)-1)<1e-6&&scale?.length===3&&scale.every(v=>Number.isFinite(v)&&v>0),'Unexpected native slate transform');
 const primitives=j.meshes[node.mesh].primitives.filter(p=>j.materials[p.material]?.name==='West roof slate courses');
 fail(primitives.length===1,'Missing or duplicate west slate primitive');
 const p=primitives[0];fail((p.mode??4)===4,'West slate must use triangles');
 function read(id,type,components,allowed){
  const a=j.accessors[id],v=j.bufferViews[a.bufferView],size={5123:2,5125:4,5126:4}[a.componentType],stride=v.byteStride??size*components,offset=(v.byteOffset??0)+(a.byteOffset??0);
  fail(a.type===type&&allowed.includes(a.componentType)&&!a.sparse&&!a.normalized&&v.buffer===0&&Number.isInteger(a.count)&&a.count>0&&stride>=size*components&&offset>=(v.byteOffset??0)&&offset+(a.count-1)*stride+size*components<=(v.byteOffset??0)+v.byteLength&&bin+offset+(a.count-1)*stride+size*components<=bytes.length,'Invalid slate accessor');
  return {count:a.count,at:(i,k=0)=>{const pos=bin+offset+i*stride+k*size;return a.componentType===5126?d.getFloat32(pos,true):size===2?d.getUint16(pos,true):d.getUint32(pos,true)}};
 }
 const pos=read(p.attributes.POSITION,'VEC3',3,[5126]),ix=read(p.indices,'SCALAR',1,[5123,5125]);
 fail(pos.count===8208&&ix.count===12312,'Unexpected west slate size');
 const points=[];let outside=0,max=0,samples=0;
 const check=pt=>{fail(pt.every(Number.isFinite)&&!inside(pt,rings[1])&&distance(pt,rings[1])>1e-6,'West slate intersects courtyard');const over=inside(pt,rings[0])?0:distance(pt,rings[0]);fail(over<=.75,'West slate exceeds authored eave allowance');max=Math.max(max,over);samples++;return over};
 for(let i=0;i<pos.count;i++){const x=pos.at(i)*scale[0],y=pos.at(i,1)*scale[1],z=pos.at(i,2)*scale[2];fail(Number.isFinite(y)&&y>=25&&y<=35,'West slate height out of range');const pt=[(1-2*q[1]*q[1])*x+2*q[1]*q[3]*z,-2*q[1]*q[3]*x+(1-2*q[1]*q[1])*z];points.push(pt);if(check(pt)>0)outside++}
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
 const inTri=(p,a,b,c)=>{const x=cross(a,b,p),y=cross(b,c,p),z=cross(c,a,p);return (x>0&&y>0&&z>0)||(x<0&&y<0&&z<0)};
 const holeEdges=edges(rings[1]);
 for(let i=0;i<ix.count;i+=3){
  const ids=[ix.at(i),ix.at(i+1),ix.at(i+2)];fail(ids.every(k=>k<points.length)&&new Set(ids).size===3,'Invalid slate triangle');
  const [a,b,c]=ids.map(k=>points[k]);check([(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]);
  for(const [u,v] of [[a,b],[b,c],[c,a]]){fail(!holeEdges.some(([p,q])=>intersects(u,v,p,q)),'West slate crosses courtyard');const steps=Math.max(1,Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/.25));for(let k=1;k<steps;k++)check([u[0]+(v[0]-u[0])*k/steps,u[1]+(v[1]-u[1])*k/steps])}
  fail(!rings[1].some(p=>inTri(p,a,b,c)),'West slate encloses courtyard boundary');
 }
 return {westSlateVertices:pos.count,westSlateTriangles:ix.count/3,westSlateOutsideVertices:outside,westSlateMaxOverhangM:max,westSlateSamples:samples};
}
