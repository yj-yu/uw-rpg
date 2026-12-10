// Near-light envelope: full south roof and masonry relief; omit only west slate overlay.
// Original UW asset, OSM contributors (ODbL 1.0); no new survey or copied imagery.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareGutterReplacement,variants} from './prepare-suzzallo-gutter-replacement.mjs';
import {reduceFarEnvelope} from './reduce-suzzallo-far-envelope.mjs';
const root=new URL('../../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
const dir='assets/buildings/gothic/',target='assets/buildings/campus/suzzallo-library.glb';
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const native=read(target), high=read(dir+'suzzallo-single-asset-roof-compact.glb'),roof=read(dir+variants.near.file);
assert.equal(blob(native),'08c9a1a1e7bb5275657f40b7fdb53ddb5483a543');
assert.equal(blob(high),'5385aa8daaff5c8b1433fba3be98f5080d7bd0ee');
assert.equal(blob(roof),variants.near.sha);
const sites=read('data/landmark-sites.json'),manifest=read('assets/buildings/campus/landmarks.json');
const candidate=prepareGutterReplacement(native,high,roof,JSON.parse(sites),JSON.parse(manifest),'near');
const {out,report}=reduceFarEnvelope(candidate.out,'medium');
assert.deepEqual(out,reduceFarEnvelope(candidate.out,'medium').out);
assert.equal(candidate.report.triangles,4719);
assert.equal(candidate.report.checks,21754);
assert.equal(candidate.report.coverageSamples,8383);
assert.equal(report.removedTriangles,15922);
assert.equal(report.afterTriangles,76347);
assert.equal(report.afterBytes,3138784);
assert.equal(blob(out),'5f75724b1154ef7f2a4325aff731c93063345767');
assert.deepEqual(Buffer.from(out),read(dir+'suzzallo-near-light-envelope.glb'));
const parse=b=>{const d=new DataView(b.buffer,b.byteOffset,b.byteLength),p=20+d.getUint32(12,true);return {j:JSON.parse(new TextDecoder().decode(b.subarray(20,p))),bin:b.subarray(p+8)}};
const a=parse(candidate.out),b=parse(out);
for(const k of ['nodes','scenes','scene','materials','extensionsRequired','extensionsUsed'])assert.deepEqual(a.j[k],b.j[k]);
const attrs=(g,pr)=>[pr.indices,...Object.values(pr.attributes)].map(id=>{const ac=g.j.accessors[id],v=g.j.bufferViews[ac.bufferView],{bufferView,...meta}=ac,{byteOffset=0,...view}=v;return {meta,view,bytes:g.bin.subarray(byteOffset,byteOffset+v.byteLength)}});
let retained=0;
for(let m=0;m<a.j.meshes.length;m++){
 const old=a.j.meshes[m].primitives.filter((_,i)=>m!==0||i!==9),now=b.j.meshes[m].primitives;
 assert.equal(old.length,now.length);
 for(let i=0;i<old.length;i++){
  assert.equal(old[i].material,now[i].material);assert.equal(old[i].mode,now[i].mode);
  assert.deepEqual(Object.keys(old[i].attributes),Object.keys(now[i].attributes));
  assert.deepEqual(attrs(a,old[i]),attrs(b,now[i]));retained++;
 }
}
assert.equal(retained,19);
const names=b.j.meshes[0].primitives.map(pr=>b.j.materials[pr.material].name);
assert(names.includes('Reading-room brick courses'));assert(!names.includes('West roof slate courses'));
assert.throws(()=>reduceFarEnvelope(candidate.out,'unknown'),/Unknown envelope LOD/);
assert.deepEqual(read(target),native);assert.deepEqual(read('data/landmark-sites.json'),sites);assert.deepEqual(read('assets/buildings/campus/landmarks.json'),manifest);
console.log(JSON.stringify({...report,retainedPrimitives:retained,geometryChecks:candidate.report.checks,sha256:createHash('sha256').update(out).digest('hex')}));
