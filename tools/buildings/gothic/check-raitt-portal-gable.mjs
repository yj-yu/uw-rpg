import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {refineRaitt} from './build-raitt-portal-gable.mjs';
function inspect(bytes){const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),n=d.getUint32(12,true),bin=28+n;let s='';for(let i=20;i<20+n;i+=4096)s+=String.fromCharCode(...bytes.slice(i,Math.min(20+n,i+4096)));return {j:JSON.parse(s),bin:bytes.slice(bin),d,offset:bin}}
function verifyRaittAsset(original,candidate,expectedTriangles=240){
 const fail=(v,m)=>{if(!v)throw Error(m)},a=inspect(original),b=inspect(candidate),p0=a.j.meshes[0].primitives,p1=b.j.meshes[0].primitives;
 fail(b.j.scenes[b.j.scene].nodes.length===1&&b.j.nodes.length===1&&b.j.nodes[0].mesh===0,'Duplicate registration root');
 fail(JSON.stringify(p0)===JSON.stringify(p1.slice(0,p0.length)),'Original primitive descriptors changed');
 fail(a.bin.every((x,i)=>x===b.bin[i]),'Original geometry bytes changed');
 fail(JSON.stringify(a.j.materials)===JSON.stringify(b.j.materials),'Material palette changed');
 let triangles=0,maxNormalError=0,maxBoundsError=0;
 const view=(id)=>{let a=b.j.accessors[id],v=b.j.bufferViews[a.bufferView];fail(a.componentType===5126&&a.type==='VEC3'&&v.buffer===0&&v.byteLength===a.count*12,'Unexpected appended accessor');let start=b.offset+(v.byteOffset??0)+(a.byteOffset??0);fail(start>=b.offset+a0&&start+v.byteLength<=candidate.length,'Appended buffer range invalid');return {a,get:i=>[0,1,2].map(k=>b.d.getFloat32(start+12*i+4*k,true))}};
 const a0=a.bin.length;
 for(const p of p1.slice(p0.length)){
  fail(p.mode===4,'Expected triangle list');const pos=view(p.attributes.POSITION),nor=view(p.attributes.NORMAL);fail(pos.a.count===nor.a.count,'Attribute count mismatch');
  let count=pos.a.count,index=i=>i;
  if(p.indices!==undefined){const ac=b.j.accessors[p.indices],bv=b.j.bufferViews[ac.bufferView],start=b.offset+(bv.byteOffset??0)+(ac.byteOffset??0);fail(ac.componentType===5123&&ac.type==='SCALAR'&&bv.target===34963&&bv.byteLength===ac.count*2&&start>=b.offset+a0&&start+ac.count*2<=candidate.length&&start%4===0,'Invalid index accessor');count=ac.count;index=i=>{const v=b.d.getUint16(start+i*2,true);fail(v<pos.a.count,'Index out of range');return v;};}
  fail(count%3===0,'Triangle count invalid');
  let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<count;i+=3){
   const [x,y,z]=[pos.get(index(i)),pos.get(index(i+1)),pos.get(index(i+2))],u=y.map((v,k)=>v-x[k]),v=z.map((v,k)=>v-x[k]),c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],len=Math.hypot(...c);fail(len>1e-7,'Degenerate triangle');for(let k=0;k<3;k++){const q=nor.get(index(i+k)),error=Math.hypot(...q.map((x,j)=>x-c[j]/len));fail(error<1e-4,'Normal/winding mismatch');maxNormalError=Math.max(maxNormalError,error);const point=pos.get(index(i+k));point.forEach((x,j)=>{lo[j]=Math.min(lo[j],x);hi[j]=Math.max(hi[j],x)})}triangles++;
  }
  maxBoundsError=Math.max(maxBoundsError,...lo.map((x,i)=>Math.abs(x-pos.a.min[i])),...hi.map((x,i)=>Math.abs(x-pos.a.max[i])));fail(maxBoundsError<1e-5,'Bounding box mismatch');
 }
 fail(triangles===expectedTriangles,'Unexpected gable triangle count');return {triangles,retainedBytes:a0,maxNormalError,maxBoundsError};
}
const root=new URL('../../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
const original=read('assets/buildings/campus/raitt-hall.glb'),candidate=read('assets/buildings/gothic/raitt-portal-gable-review.glb');
const world=JSON.parse(read('data/world.json')),manifest=JSON.parse(read('assets/buildings/campus/landmarks.json'));
const building=world.buildings.find(b=>b.id===26447626),placement=manifest.models.find(b=>b.osm_id===26447626);
const a=refineRaitt(original,building,placement,'portal'),b=refineRaitt(original,building,placement,'portal');
assert.deepEqual(a.out,b.out);assert.deepEqual(Buffer.from(a.out),candidate);
assert.throws(()=>refineRaitt(original,{...building,id:0},placement),/identity/);
assert.throws(()=>refineRaitt(original,building,{...placement,center:[0,0]}),/anchor/);
console.log(JSON.stringify(verifyRaittAsset(original,candidate)));

// Alternative roof candidate, not combined with the earlier portal gable.
const dormers=read('assets/buildings/gothic/raitt-roof-dormers-review.glb');
const d1=refineRaitt(original,building,placement,'dormers'),d2=refineRaitt(original,building,placement,'dormers');
assert.equal(d1.report.totalTriangles,17753);assert.equal(d1.report.retainedBinBytes,887648);
assert.deepEqual(d1.out,d2.out);assert.deepEqual(refineRaitt(original,building,placement).out,d1.out);assert.deepEqual(Buffer.from(d1.out),dormers);
assert.throws(()=>refineRaitt(original,building,placement,'both'),/Unknown Raitt variant/);
console.log(JSON.stringify(verifyRaittAsset(original,dormers,1296)));

// All preferred overlay primitives are indexed; the archival variant is unchanged.
const optimized=inspect(dormers),added=optimized.j.meshes[0].primitives.slice(6);
assert.ok(added.every(p=>p.indices!==undefined));
assert.equal(added.reduce((sum,p)=>sum+optimized.j.accessors[p.indices].count,0),3888);
assert.equal(added.reduce((sum,p)=>sum+optimized.j.accessors[p.attributes.POSITION].count,0),2467);
assert.equal(dormers.length,962028);
