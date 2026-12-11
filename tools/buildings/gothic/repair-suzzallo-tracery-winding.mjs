// Correct opposite face winding in the existing photo-guided UW tracery mesh.
// Geometry, materials, placement, OSM outline and collision remain unchanged.
// Existing UW model reused; no photograph pixels or new measurements.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
export function repairTracery(input) {
 const ok=(x,m)=>{if(!x)throw Error(m)};
 ok(input instanceof Uint8Array&&input.length===3090608,'Unexpected candidate length');
 const out=new Uint8Array(input),v=new DataView(out.buffer),n=v.getUint32(12,true),start=n+28;
 ok(v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===out.length&&v.getUint32(16,true)===0x4e4f534a&&n%4===0&&start<=out.length&&v.getUint32(n+20,true)===out.length-start&&v.getUint32(n+24,true)===0x004e4942,'Invalid GLB chunks');
 let s='';for(let i=20;i<20+n;i+=8192)s+=String.fromCharCode(...out.subarray(i,Math.min(i+8192,20+n)));
 const j=JSON.parse(s),p=j.meshes[0].primitives[2];
 ok(j.materials[p.material].name==='Light architectural tracery'&&p.attributes.POSITION===6&&p.attributes.NORMAL===7&&p.indices===8&&j.buffers.length===1&&j.buffers[0].byteLength===out.length-start,'Unexpected tracery layout');
 function accessor(i,component,type,count,stride,width,normalized=false){
  const a=j.accessors[i],w=j.bufferViews[a.bufferView];
  ok(a.componentType===component&&a.type===type&&a.count===count&&!!a.normalized===normalized&&!a.sparse&&!a.byteOffset&&w.buffer===0&&(w.byteStride||width)===stride&&w.byteLength===count*stride&&Number.isInteger(w.byteOffset)&&w.byteOffset>=0&&w.byteOffset+w.byteLength<=out.length-start,'Unexpected accessor '+i);
  return start+w.byteOffset;
 }
 const po=accessor(6,5126,'VEC3',56680,12,12),no=accessor(7,5120,'VEC3',56680,4,3,true),io=accessor(8,5123,'SCALAR',107076,2,2);
 const pos=id=>[0,1,2].map(k=>v.getFloat32(po+id*12+k*4,true));
 const norm=id=>[0,1,2].map(k=>v.getInt8(no+id*4+k)/127);
 function inspect(i){
  const ids=[0,1,2].map(k=>v.getUint16(io+2*(i+k),true));
  ok(ids.every(x=>x<56680)&&new Set(ids).size===3,'Bad tracery index');
  const pts=ids.map(pos),ns=ids.map(norm),u=pts[1].map((x,k)=>x-pts[0][k]),w=pts[2].map((x,k)=>x-pts[0][k]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],av=ns[0].map((x,k)=>x+ns[1][k]+ns[2][k]);
  const area=Math.hypot(...c),nl=Math.hypot(...av),dot=c.reduce((a,x,k)=>a+x*av[k],0)/(area*nl);
  ok(area>1e-10&&nl>0&&Number.isFinite(dot),'Invalid tracery triangle or normal');
  return {ids,dot,key:pts.map(p=>p.map(x=>x.toFixed(6)).join(',')).sort().join(';')};
 }
 const seen=new Map(),flips=[];
 for(let i=0;i<107076;i+=3){const f=inspect(i);seen.set(f.key,(seen.get(f.key)||0)+1);if(f.dot<0){ok(f.dot<-.99,'Ambiguous winding mismatch');flips.push({i,...f});}}
 ok(flips.length===64&&flips.every(f=>seen.get(f.key)===1),'Unexpected or coincident reversed faces');
 for(const {i,ids} of flips){v.setUint16(io+2*(i+1),ids[2],true);v.setUint16(io+2*(i+2),ids[1],true);}
 for(let i=0;i<107076;i+=3)ok(inspect(i).dot>0,'Repaired face still opposes normals');
 const slots=new Set(flips.flatMap(({i})=>[io+2*(i+1),io+2*(i+1)+1,io+2*(i+2),io+2*(i+2)+1]));
 let changed=0;for(let i=0;i<out.length;i++)if(out[i]!==input[i]){ok(slots.has(i),'Unrelated byte changed');changed++}
 const triangles=j.meshes.reduce((a,m)=>a+m.primitives.reduce((b,p)=>b+j.accessors[p.indices].count/3,0),0),primitives=j.meshes.reduce((a,m)=>a+m.primitives.length,0);
 ok(triangles===84559&&primitives===20,'Unexpected whole model geometry');
 return {out,report:{bytes:out.length,triangles,primitives,traceryTriangles:35692,repairedFaces:flips.length,opposingAfter:0,coincidentReversed:0,changedBytes:changed}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const input=readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-flashing-batched-review.glb',import.meta.url));
 assert.equal(createHash('sha1').update('blob '+input.length+'\0').update(input).digest('hex'),'948a22cade9eeacc8eb396dc87da068fa403586e');
 const a=repairTracery(input),b=repairTracery(input);
 assert.deepEqual(a.out,b.out);assert.throws(()=>repairTracery(input.subarray(0,-1)));assert.throws(()=>repairTracery(a.out));
 if(process.argv.includes('--write'))writeFileSync(new URL('../../../assets/buildings/gothic/suzzallo-tracery-winding-review.glb',import.meta.url),a.out,{flag:'wx'});
 console.log(JSON.stringify({...a.report,sha256:createHash('sha256').update(a.out).digest('hex')}));
}
