// Optional offline far-distance GLB, not a second registered building.
// Reuses the existing verified gutter-inclusive replacement and OSM footprint.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {prepareGutterReplacement,variants} from './prepare-suzzallo-gutter-replacement.mjs';
import {reduceFarEnvelope} from './reduce-suzzallo-far-envelope.mjs';
const root=new URL('../../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
const dir='assets/buildings/gothic/',target='assets/buildings/campus/suzzallo-library.glb';
const args=process.argv.slice(2);
if(args.length>1||args.some(a=>a!=='--write'))throw Error('Usage: node tools/buildings/gothic/check-suzzallo-far-envelope.mjs [--write]');
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const source=read(target),high=read(dir+'suzzallo-single-asset-roof-compact.glb'),roof=read(dir+variants.far.file);
assert.equal(hash(source),'08c9a1a1e7bb5275657f40b7fdb53ddb5483a543');
assert.equal(hash(high),'5385aa8daaff5c8b1433fba3be98f5080d7bd0ee');
assert.equal(hash(roof),variants.far.sha);
const entries=read('assets/buildings/campus/landmarks.json'),footprint=read('data/landmark-sites.json');
const candidate=prepareGutterReplacement(source,high,roof,JSON.parse(footprint),JSON.parse(entries),'far');
const {out,report}=reduceFarEnvelope(candidate.out);
const repeat=reduceFarEnvelope(candidate.out);
assert.deepEqual(out,repeat.out);
assert.equal(report.removedTriangles,27342);
assert.equal(report.beforeTriangles,87672);
assert.equal(report.afterTriangles,60330);
assert.equal(report.beforeBytes,3726772);
assert.equal(report.afterBytes,2467400);
assert.throws(()=>reduceFarEnvelope(out),/Unexpected native overlay slots/);
const parse=b=>{const d=new DataView(b.buffer,b.byteOffset,b.byteLength),p=20+d.getUint32(12,true);return {j:JSON.parse(new TextDecoder().decode(b.subarray(20,p))),bin:b.subarray(p+8)}};
const a=parse(candidate.out),b=parse(out);
for(const field of ['nodes','scenes','scene','materials','extensionsRequired','extensionsUsed'])assert.deepEqual(b.j[field],a.j[field]);
const attrs=(g,pr)=>[pr.indices,...Object.values(pr.attributes)].map(id=>{const ac=g.j.accessors[id],v=g.j.bufferViews[ac.bufferView],{bufferView,...meta}=ac,{byteOffset,...view}=v;return {meta,view,bytes:g.bin.subarray(byteOffset||0,(byteOffset||0)+v.byteLength)}});
let retained=0;
for(let m=0;m<a.j.meshes.length;m++){
 const old=a.j.meshes[m].primitives.filter((_,i)=>m!==0||(i!==8&&i!==9));
 const now=b.j.meshes[m].primitives;
 assert.equal(old.length,now.length);
 for(let i=0;i<old.length;i++){
  assert.equal(old[i].material,now[i].material);
  assert.equal(old[i].mode,now[i].mode);
  assert.deepEqual(Object.keys(old[i].attributes),Object.keys(now[i].attributes));
  assert.deepEqual(attrs(a,old[i]),attrs(b,now[i]));retained++;
 }
}
assert.deepEqual(read(target),source);
assert.deepEqual(read('assets/buildings/campus/landmarks.json'),entries);
assert.deepEqual(read('data/landmark-sites.json'),footprint);
const output=dir+'suzzallo-far-envelope.glb';
if(args.includes('--write'))writeFileSync(new URL(output,root),out);
console.log(JSON.stringify({...report,retainedPrimitives:retained,sha256:createHash('sha256').update(out).digest('hex'),output,written:args.includes('--write')}));
