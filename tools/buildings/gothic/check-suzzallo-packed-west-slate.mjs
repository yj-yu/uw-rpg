// Reproduce the packed single-building review model using actual pinned UW assets.
// Default is read-only; --write writes only under assets/buildings/gothic.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {packWestSlate} from './pack-suzzallo-west-slate.mjs';
const args=process.argv.slice(2);
assert.ok(args.length===0||(args.length===1&&args[0]==='--write'),'Usage: check-suzzallo-packed-west-slate.mjs [--write]');
const dir=new URL('../../../assets/buildings/gothic/',import.meta.url);
const read=(name,sha)=>{
 const b=readFileSync(new URL(name,dir));
 assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,'Pinned input changed');
 return b;
};
const base=read('suzzallo-near-light-envelope.glb','5f75724b1154ef7f2a4325aff731c93063345767');
const review=read('suzzallo-west-slate-review.glb','de5d682e305a556e78a32f9d9b4c4798655448ea');
const {out,report}=packWestSlate(base,review);
assert.equal(report.bytes,3328456);assert.equal(report.triangles,80451);
assert.equal(report.slateTriangles,4104);assert.equal(report.slateVertices,8208);
assert.equal(report.retainedBaseBytes,3119264);
assert.ok(report.maxNormalAngleDeg<0.027&&report.maxColorError<=0.5/255+1e-8);
assert.deepEqual(out,packWestSlate(base,review).out);
const bad=Buffer.from(review);bad[0]=0;
assert.throws(()=>packWestSlate(base,bad),/Invalid GLB/);
const corrupt=Buffer.from(review),n=corrupt.readUInt32LE(12),j=JSON.parse(corrupt.subarray(20,20+n));
const a=j.accessors[j.meshes[0].primitives[0].indices],v=j.bufferViews[a.bufferView];
corrupt.writeUInt16LE(65535,28+n+(v.byteOffset??0)+(a.byteOffset??0));
assert.throws(()=>packWestSlate(base,corrupt),/Out of range slate index/);
assert.throws(()=>packWestSlate(out,review),/Unexpected slate or base layout/);
assert.throws(()=>packWestSlate(review,base),/Placement mismatch/);
read('suzzallo-near-light-envelope.glb','5f75724b1154ef7f2a4325aff731c93063345767');
read('suzzallo-west-slate-review.glb','de5d682e305a556e78a32f9d9b4c4798655448ea');
if(args.length)writeFileSync(new URL('suzzallo-west-slate-packed-envelope.glb',dir),out);
console.log(JSON.stringify({...report,sha256:createHash('sha256').update(out).digest('hex'),written:args.length===1}));
