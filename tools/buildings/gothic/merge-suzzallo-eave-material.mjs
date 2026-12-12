// Reuse original UW model and existing patinated bronze material. OSM contributors, ODbL 1.0.
// Optional review-only output; never register the eave separately. No new measurements.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export function mergeRearEave(base,overlay){
 const ok=(v,m)=>{if(!v)throw Error(m)},eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),dv=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
 function parse(b){
  const v=dv(b);ok(b.length>=28&&v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===b.length&&v.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
  const n=v.getUint32(12,true);ok(n%4===0&&n+28<=b.length&&v.getUint32(n+24,true)===0x004e4942&&v.getUint32(n+20,true)===b.length-n-28,'Invalid chunks');
  let s='';for(let i=20;i<20+n;i+=8192)s+=String.fromCharCode(...b.subarray(i,Math.min(i+8192,20+n)));const j=JSON.parse(s),bin=b.subarray(n+28);
  ok(j.buffers.length===1&&!j.buffers[0].uri&&j.buffers[0].byteLength===bin.length,'Invalid buffer');
  return {j,bin};
 }
 const {j,bin}=parse(base),o=parse(overlay),old=JSON.parse(JSON.stringify(j)),oj=o.j;
 ok(base.length===3089676&&overlay.length===2504&&j.nodes[0].name==='Suzzallo Library'&&j.bufferViews.length===64&&j.accessors.length===64&&oj.asset.extras?.reviewOnly===true,'Unexpected input');
 const p=j.meshes[0].primitives.filter(x=>x.material===4),q=oj.meshes[0].primitives;
 ok(p.length===1&&q.length===1&&eq(p[0],{attributes:{POSITION:12,NORMAL:13},indices:14,material:4})&&eq(q[0],{attributes:{POSITION:0,NORMAL:1},indices:2,material:0})&&eq(j.materials[4],oj.materials[0]),'Unexpected material or primitive');
 const {name,...tr}=j.nodes[0],{name:other,...otr}=oj.nodes[0];ok(eq(tr,otr),'Overlay transform mismatch');
 function bytes(meta,data,i,count,type,component,stride,normalized=false){
  const a=meta.accessors[i],v=meta.bufferViews[i];ok(a.bufferView===i&&a.count===count&&a.type===type&&a.componentType===component&&!!a.normalized===normalized&&!a.sparse&&!a.byteOffset&&!v.byteStride===!stride&&(!stride||v.byteStride===stride)&&v.buffer===0&&Number.isInteger(v.byteOffset)&&v.byteOffset>=0&&v.byteOffset+v.byteLength<=data.length,'Unexpected accessor '+i);
  const width=component===5126?4:component===5123?2:1;ok(v.byteLength===count*(stride||width*(type==='VEC3'?3:1)),'Unexpected view length');return data.subarray(v.byteOffset,v.byteOffset+v.byteLength);
 }
 const bp=bytes(j,bin,12,1560,'VEC3',5126,0),bn=bytes(j,bin,13,1560,'VEC3',5120,4,true),bi=bytes(j,bin,14,2340,'SCALAR',5123,0),op=bytes(oj,o.bin,0,48,'VEC3',5126,0),on=bytes(oj,o.bin,1,48,'VEC3',5126,0),oi=bytes(oj,o.bin,2,72,'SCALAR',5123,0);
 function cat(a,b){const out=new Uint8Array(a.length+b.length);out.set(a);out.set(b,a.length);return out}
 const normals=new Uint8Array(48*4),nv=dv(normals),onv=dv(on);let maxAngle=0;
 for(let i=0;i<48;i++){const n=[0,1,2].map(k=>onv.getFloat32(i*12+k*4,true)),len=Math.hypot(...n);ok(Math.abs(len-1)<1e-5,'Invalid overlay normal');const quant=n.map(x=>Math.round(x*127));quant.forEach((x,k)=>nv.setInt8(i*4+k,x));const angle=Math.acos(Math.max(-1,Math.min(1,n.reduce((s,x,k)=>s+x*quant[k],0)/(len*Math.hypot(...quant)))))*180/Math.PI;maxAngle=Math.max(maxAngle,angle)}
 ok(maxAngle<0.5,'Normal quantization exceeds 0.5 degree');
 const rebased=new Uint8Array(oi.length),riv=dv(rebased),oiv=dv(oi);for(let i=0;i<72;i++){const x=oiv.getUint16(2*i,true);ok(x<48,'Overlay index out of bounds');riv.setUint16(i*2,x+1560,true)}
 const replacements={12:cat(bp,op),13:cat(bn,normals),14:cat(bi,rebased)};
 const sourceViews=j.bufferViews.map((v,i)=>{ok(v.buffer===0&&Number.isInteger(v.byteOffset)&&v.byteOffset>=0&&v.byteOffset+v.byteLength<=bin.length,'Invalid source view '+i);return bin.subarray(v.byteOffset,v.byteOffset+v.byteLength)});
 let total=0;const chunks=sourceViews.map((b,i)=>{const c=replacements[i]||b;const v=j.bufferViews[i];v.byteOffset=total;v.byteLength=c.length;total=(total+c.length+3)&~3;return c});
 const outBin=new Uint8Array(total);chunks.forEach((c,i)=>outBin.set(c,j.bufferViews[i].byteOffset));j.buffers[0].byteLength=total;
 j.accessors[12].count=1608;j.accessors[13].count=1608;j.accessors[14].count=2412;
 const pv=dv(replacements[12]),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<1608;i++)for(let k=0;k<3;k++){const x=pv.getFloat32(i*12+k*4,true);ok(Number.isFinite(x),'Invalid position');min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x)}
 j.accessors[12].min=min;j.accessors[12].max=max;
 const ix=dv(replacements[14]);let imax=0,imin=Infinity;for(let i=0;i<2412;i++){const x=ix.getUint16(i*2,true);ok(x<1608,'Invalid combined index');imax=Math.max(imax,x);imin=Math.min(imin,x)}j.accessors[14].min=[imin];j.accessors[14].max=[imax];
 let s=JSON.stringify(j);ok([...s].every(c=>c.charCodeAt(0)<128),'Unexpected unicode metadata');const n=(s.length+3)&~3,out=new Uint8Array(n+28+total),v=dv(out);for(const [k,x] of [[0,0x46546c67],[4,2],[8,out.length],[12,n],[16,0x4e4f534a],[20+n,total],[24+n,0x004e4942]])v.setUint32(k,x,true);out.fill(32,20,20+n);for(let i=0;i<s.length;i++)out[20+i]=s.charCodeAt(i);out.set(outBin,28+n);
 const fresh=parse(out);let retained=0;for(let i=0;i<sourceViews.length;i++){const a=sourceViews[i],b=fresh.bin.subarray(j.bufferViews[i].byteOffset,j.bufferViews[i].byteOffset+a.length);ok(a.every((x,k)=>x===b[k]),'Changed original view '+i);retained+=a.length;if(!replacements[i])ok(eq(j.accessors[i],old.accessors[i]),'Changed unrelated accessor')}
 for(const k of ['nodes','meshes','materials','scenes'])ok(eq(j[k],old[k]),'Changed '+k);
 // Verify all appended positions and triangle indices against the source component.
 ok(op.every((x,k)=>x===replacements[12][bp.length+k]),'Changed overlay position bytes');
 for(let i=0;i<72;i++)ok(ix.getUint16(bi.length+i*2,true)-1560===oiv.getUint16(i*2,true),'Changed overlay topology');
 const primitives=j.meshes.reduce((a,m)=>a+m.primitives.length,0),triangles=j.meshes.reduce((a,m)=>a+m.primitives.reduce((b,p)=>b+j.accessors[p.indices].count/3,0),0);
 ok(primitives===20&&triangles===84559,'Unexpected output counts');
 return {out,report:{bytes:out.length,primitives,triangles,bronzeVertices:1608,bronzeTriangles:804,retainedViewBytes:retained,originalViews:64,maxNormalAngleDeg:maxAngle,addedTriangles:24}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const read=name=>readFileSync(new URL('../../../assets/buildings/gothic/'+name,import.meta.url));
 const a=read('suzzallo-double-slope-review.glb'),b=read('suzzallo-rear-eave-flashing-review.glb');
 // Pin the checked-in source bytes, not merely filenames.
 assert.equal(createHash('sha1').update('blob '+a.length+String.fromCharCode(0)).update(a).digest('hex'),'c3f4bd5a43be198b1ca5a066549598a3d1ba431e');
 assert.equal(createHash('sha1').update('blob '+b.length+String.fromCharCode(0)).update(b).digest('hex'),'42d64908c46dc491b6f02ea8ea505d05a9c7958d');
 const x=mergeRearEave(a,b),y=mergeRearEave(a,b);assert.deepEqual(x.out,y.out);
 for(const [c,d] of [[a.subarray(0,-4),b],[a,b.subarray(0,-4)],[b,a]])assert.throws(()=>mergeRearEave(c,d));
 assert.equal(x.report.primitives,20);assert.equal(x.report.triangles,84559);
 if(process.argv.includes('--write'))writeFileSync(new URL('../../../assets/buildings/gothic/suzzallo-flashing-batched-review.glb',import.meta.url),x.out,{flag:'wx'});
 console.log(x.report);
}
