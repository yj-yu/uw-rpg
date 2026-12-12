// OSM contributors, ODbL 1.0. No shared geometry or collision mutations.
export function verifyRoofCollisionFit(bytes, building, center) {
  // Roof nodes are in metric game-local X/Z; use the actual assembled collision,
  // not the separate roof author's latitude-to-metres approximation.
  const fail=(ok,m)=>{if(!ok)throw Error(m)};
  fail(building?.id==='relation/2955450'&&building.holes?.length===1&&center?.length===2,'Missing live Suzzallo collision');
  const rings=[building.points,...building.holes].map(r=>r.map(([x,z])=>[x-center[0],z-center[1]]));
  fail(rings.every(r=>r.length>=4&&r.every(p=>p.every(Number.isFinite))),'Invalid collision ring');
  const inside=(p,r)=>{let hit=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[c,d]=r[j];if((b>p[1])!==(d>p[1])&&p[0]<(c-a)*(p[1]-b)/(d-b)+a)hit=!hit}return hit};
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const crosses=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
  const inTri=(p,a,b,c)=>{const x=cross(a,b,p),y=cross(b,c,p),z=cross(c,a,p);return (x>0&&y>0&&z>0)||(x<0&&y<0&&z<0)};
  const edges=rings.flatMap(r=>r.slice(1).map((p,i)=>[r[i],p]));
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  fail(bytes.length>=28&&dv.getUint32(0,true)===0x46546c67&&dv.getUint32(4,true)===2&&dv.getUint32(8,true)===bytes.length,'Invalid GLB');
  const n=dv.getUint32(12,true),bin=28+n;
  fail(n%4===0&&bin<=bytes.length&&dv.getUint32(16,true)===0x4e4f534a&&dv.getUint32(24+n,true)===0x004e4942&&bin+dv.getUint32(20+n,true)===bytes.length,'Invalid GLB chunks');
  let s='';for(let i=20;i<20+n;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,Math.min(i+8192,20+n)));
  const j=JSON.parse(s),roots=j.scenes[j.scene].nodes,roof=roots.filter(i=>j.nodes[i].name==='Suzzallo campus Grant Lane roof refinement');
  fail(roof.length===1,'Expected exactly one metric roof root');
  const accessor=(id,type,components)=>{
    const a=j.accessors[id],v=j.bufferViews[a.bufferView],sizes={5121:1,5123:2,5125:4,5126:4},size=sizes[a.componentType],stride=v.byteStride??size*components,offset=(v.byteOffset??0)+(a.byteOffset??0);
    fail(a.type===type&&Number.isInteger(a.count)&&a.count>0&&size&&v.buffer===0&&stride>=size*components&&offset>=0&&offset+(a.count-1)*stride+size*components<=(v.byteOffset??0)+v.byteLength&&bin+offset+(a.count-1)*stride+size*components<=bytes.length,'Invalid roof accessor');
    return {a,at:(i,k=0)=>{const p=bin+offset+i*stride+k*size;return a.componentType===5126?dv.getFloat32(p,true):size===4?dv.getUint32(p,true):size===2?dv.getUint16(p,true):dv.getUint8(p)}};
  };
  let vertices=0,triangles=0;const seen=new Set();
  function visit(id){
    const node=j.nodes[id];fail(node&&!seen.has(id)&&!node.matrix&&!node.translation&&!node.rotation&&!node.scale,'Roof node transform or hierarchy changed');seen.add(id);
    for(const p of node.mesh===undefined?[]:j.meshes[node.mesh].primitives){
      fail((p.mode??4)===4,'Roof must use triangles');
      const pos=accessor(p.attributes.POSITION,'VEC3',3),ix=accessor(p.indices,'SCALAR',1);
      fail(pos.a.componentType===5126&&ix.a.componentType!==5126&&ix.a.count%3===0,'Unexpected roof vertex/index type');
      const points=Array.from({length:pos.a.count},(_,i)=>[pos.at(i),pos.at(i,2)]);
      for(const pt of points)fail(pt.every(Number.isFinite)&&inside(pt,rings[0])&&!inside(pt,rings[1]),'Roof vertex outside live collision or inside courtyard');
      vertices+=points.length;
      for(let i=0;i<ix.a.count;i+=3){
        const ids=[ix.at(i),ix.at(i+1),ix.at(i+2)];fail(ids.every(k=>k<points.length)&&new Set(ids).size===3,'Invalid roof index');
        const [a,b,c]=ids.map(k=>points[k]),mid=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3];
        fail(inside(mid,rings[0])&&!inside(mid,rings[1]),'Roof triangle outside live collision');
        fail(![[a,b],[b,c],[c,a]].some(([p,q])=>edges.some(([u,v])=>crosses(p,q,u,v))),'Roof edge crosses live collision boundary');
        fail(!rings.some(r=>r.some(p=>inTri(p,a,b,c))),'Roof triangle encloses collision boundary');
        triangles++;
      }
    }
    for(const child of node.children??[])visit(child);
  }
  visit(roof[0]);fail(triangles>0,'Missing roof triangles');
  return {liveRoofVertices:vertices,liveRoofTriangles:triangles};
}
