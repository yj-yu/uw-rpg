// Validate actual indexed geometry, GLB accessors, and reproducible binary exports.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makePinnacle,encodePinnacleGLB,PINNACLE_SITE,DOCUMENTED_PINNACLE_COUNT} from '../../../assets/buildings/gothic/suzzallo-south-pinnacle.mjs';
assert.equal(PINNACLE_SITE,'relation/2955450');assert.equal(DOCUMENTED_PINNACLE_COUNT,7);
const summary={};
for(const detail of ['high','low']){
  const {positions:p,normals:n,indices:i}=makePinnacle(detail);
  const edges=new Map();let volume=0;
  assert(p.every(Number.isFinite)&&n.every(Number.isFinite));assert.equal(p.length,n.length);
  for(let k=0;k<n.length;k+=3)assert(Math.abs(Math.hypot(...n.slice(k,k+3))-1)<1e-6);
  for(let k=0;k<i.length;k+=3){
    const ids=Array.from(i.slice(k,k+3));assert(ids.every(v=>v<p.length/3));
    const [a,b,c]=ids.map(v=>Array.from(p.slice(v*3,v*3+3)));
    const u=b.map((v,j)=>v-a[j]),v=c.map((x,j)=>x-a[j]);
    const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const area=Math.hypot(...cross);assert(area>1e-8);
    for(const id of ids)assert(cross.reduce((s,x,j)=>s+x*n[3*id+j],0)/area>.99999);
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    const keys=[a,b,c].map(x=>x.join(','));
    for(let j=0;j<3;j++){
      const x=keys[j],y=keys[(j+1)%3],forward=x<y,key=forward?x+'|'+y:y+'|'+x;
      const e=edges.get(key)||[0,0];e[0]++;e[1]+=forward?1:-1;edges.set(key,e);
    }
  }
  for(const [count,balance] of edges.values()){assert.equal(count,2);assert.equal(balance,0);}
  assert(volume>.4&&volume<1.2);
  const ext=[0,1,2].map(a=>[Math.min(...p.filter((_,k)=>k%3===a)),Math.max(...p.filter((_,k)=>k%3===a))]);
  assert(Math.abs(ext[0][0]+.42)<1e-6&&Math.abs(ext[0][1]-.42)<1e-6);
  assert(ext[1][0]===0&&Math.abs(ext[1][1]-1.9)<1e-6);
  assert(Math.abs(ext[2][0]+.42)<1e-6&&Math.abs(ext[2][1]-.42)<1e-6);
  const bytes=encodePinnacleGLB(detail),h=new DataView(bytes.buffer);
  assert.equal(h.getUint32(0,true),0x46546c67);assert.equal(h.getUint32(4,true),2);assert.equal(h.getUint32(8,true),bytes.length);
  const jl=h.getUint32(12,true);assert.equal(h.getUint32(16,true),0x4e4f534a);
  const j=JSON.parse(String.fromCharCode(...bytes.subarray(20,20+jl)));
  assert.equal(j.accessors[0].count,p.length/3);assert.equal(j.accessors[2].count,i.length);
  assert.equal(h.getUint32(24+jl,true),0x004e4942);
  assert.equal(h.getUint32(20+jl,true),j.buffers[0].byteLength);
  assert.equal(j.extras.placementVerified,false);
  const bin=new DataView(bytes.buffer,28+jl);
  for(let k=0;k<p.length;k++){assert.equal(bin.getFloat32(k*4,true),p[k]);assert.equal(bin.getFloat32(p.byteLength+k*4,true),n[k]);}
  for(let k=0;k<i.length;k++)assert.equal(bin.getUint16(p.byteLength+n.byteLength+k*2,true),i[k]);
  const stored=readFileSync(new URL('../../../assets/buildings/gothic/suzzallo-south-pinnacle-'+detail+'.glb',import.meta.url));
  assert.equal(stored.length,bytes.length);assert(bytes.every((b,k)=>stored[k]===b));
  summary[detail]={triangles:i.length/3,vertices:p.length/3,bytes:bytes.length,volume};
}
assert(summary.low.triangles<summary.high.triangles);
console.log(summary);

// The high-detail cap is separated by a recessed annular masonry joint.
const hasRing=(p,y,r)=>{let count=0;for(let k=0;k<p.length;k+=3)if(Math.abs(p[k+1]-y)<1e-6&&Math.abs(Math.max(Math.abs(p[k]),Math.abs(p[k+2]))-r)<1e-6)count++;return count>=8;};
for(const [y,r] of [[1.323,.226],[1.333,.222],[1.337,.233625]]){
  assert(hasRing(makePinnacle('high').positions,y,r));
  assert(!hasRing(makePinnacle('low').positions,y,r));
}
assert.equal(summary.high.triangles,224);assert.equal(summary.low.triangles,144);


// The seam tint is encoded as normalized RGBA bytes only on high LOD.
for(const detail of ['high','low']){
  const bytes=encodePinnacleGLB(detail),h=new DataView(bytes.buffer);
  const jl=h.getUint32(12,true),j=JSON.parse(String.fromCharCode(...bytes.subarray(20,20+jl)));
  const attributes=j.meshes[0].primitives[0].attributes;
  if(detail==='low'){assert.equal(attributes.COLOR_0,undefined);continue;}
  const a=j.accessors[attributes.COLOR_0],v=j.bufferViews[a.bufferView],p=makePinnacle(detail).positions;
  assert.equal(a.componentType,5121);assert.equal(a.normalized,true);assert.equal(a.type,'VEC4');
  assert.equal(a.count,p.length/3);assert.equal(v.byteLength,a.count*4);assert.equal(v.byteOffset%4,0);
  assert(v.byteOffset>=j.bufferViews[2].byteOffset+j.bufferViews[2].byteLength);
  assert(v.byteOffset+v.byteLength<=j.buffers[0].byteLength);
  let dark=0,mid=0;
  for(let k=0;k<a.count;k++){
    const y=p[k*3+1],shade=Math.abs(y-1.333)<1e-6?196:Math.abs(y-1.323)<1e-6?224:255;
    const offset=28+jl+v.byteOffset+k*4;
    for(let c=0;c<3;c++)assert.equal(bytes[offset+c],shade);
    assert.equal(bytes[offset+3],255);
    if(shade===196)dark++;if(shade===224)mid++;
  }
  assert(dark>=8&&mid>=8);
}

/* Keep the shoulder and lower collar visible at distance without adding a draw call.
   Compare actual mesh ring radii, rather than hand-copied profile constants. */
function radialProfile(detail) {
  const p=makePinnacle(detail).positions, rings=new Map();
  for(let i=0;i<p.length;i+=3){const y=p[i+1],r=Math.max(Math.abs(p[i]),Math.abs(p[i+2]));rings.set(y,Math.max(r,rings.get(y)||0));}
  return [...rings].sort((a,b)=>a[0]-b[0]);
}
const hr=radialProfile('high'),lr=radialProfile('low');
const radiusAt=(rings,y)=>{const k=rings.findIndex(a=>a[0]>=y);if(k===0)return rings[0][1];const [ay,ar]=rings[k-1],[by,br]=rings[k];return ar+(br-ar)*(y-ay)/(by-ay);};
let maxError=0;
for(const [y] of [...hr,...lr])maxError=Math.max(maxError,Math.abs(radiusAt(hr,y)-radiusAt(lr,y)));
assert(maxError<.0132);
assert(hasRing(makePinnacle('low').positions,.196,.36));
assert(hasRing(makePinnacle('low').positions,1.19,.32));
assert.equal(summary.low.triangles,144);
console.log({maxRadialErrorM:maxError});
