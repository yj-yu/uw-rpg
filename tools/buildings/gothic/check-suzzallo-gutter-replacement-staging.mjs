// Uses the actual pinned UW GLBs, not synthetic meshes. Does not apply to campus assets.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {prepareGutterReplacement,variants} from './prepare-suzzallo-gutter-replacement.mjs';
const root=new URL('../../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
const dir='assets/buildings/gothic/',target='assets/buildings/campus/suzzallo-library.glb',manifest='assets/buildings/campus/landmarks.json',sites='data/landmark-sites.json';
const native=read(target),entries=read(manifest),footprint=read(sites),high=read(dir+'suzzallo-single-asset-roof-compact.glb');
const e=JSON.parse(entries),s=JSON.parse(footprint),sizes={near:3872008,medium:3729100,far:3726772};
const cli=fileURLToPath(new URL('stage-suzzallo-gutter-replacement.mjs',import.meta.url));
const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8',cwd:fileURLToPath(root)});
for(const [level,v] of Object.entries(variants)){
  const roof=read(dir+v.file),x=prepareGutterReplacement(native,high,roof,s,e,level);
  assert.equal(x.report.triangles,v.triangles);assert.equal(x.out.length,sizes[level]);assert.equal(x.report.coverageSamples,8383);
  const p=dir+'suzzallo-gutter-replacement-'+level+'.glb',existed=existsSync(new URL(p,root)),before=existed?read(p):null;
  const result=run('--roof-lod='+level);assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(result.stdout);assert.equal(report.applied,false);assert.equal(report.written,false);assert.equal(report.bytes,sizes[level]);assert.equal(report.liveRoofTriangles,v.triangles);assert.ok(report.liveRoofVertices>0);
  assert.equal(existsSync(new URL(p,root)),existed);if(existed)assert.deepEqual(read(p),before);
}
// Near-light uses the full south roof, but verifies and selects the committed
// smaller whole-building asset before any write to the authoritative model.
const prebuilt=read(dir+'suzzallo-near-light-envelope.glb');
const staged=dir+'suzzallo-gutter-replacement-near-light.glb';
const existed=existsSync(new URL(staged,root)),before=existed?read(staged):null;
const dry=run('--near-light');
assert.equal(dry.status,0,dry.stderr);
const light=JSON.parse(dry.stdout);
assert.equal(light.level,'near-light');assert.equal(light.triangles,4719);
assert.equal(light.afterTriangles,76347);assert.equal(light.removedTriangles,15922);
assert.equal(light.bytes,3138784);assert.equal(light.liveRoofTriangles,4719);assert.equal(light.liveRoofVertices,6145);assert.equal(light.coverageSamples,8383);
assert.equal(light.applied,false);assert.equal(light.written,false);
assert.equal(existsSync(new URL(staged,root)),existed);
if(existed)assert.deepEqual(read(staged),before);
assert.deepEqual(read(dir+'suzzallo-near-light-envelope.glb'),prebuilt);
// Optional slate remains a single registered model and dry-run cannot write it.
const slatePath=dir+'suzzallo-west-slate-review.glb',slate=read(slatePath);
const slateCandidate=dir+'suzzallo-gutter-replacement-west-slate.glb';
const slateExisted=existsSync(new URL(slateCandidate,root)),slateBefore=slateExisted?read(slateCandidate):null;
const slateDry=run('--west-slate');assert.equal(slateDry.status,0,slateDry.stderr);
const restored=JSON.parse(slateDry.stdout);
assert.equal(restored.level,'west-slate');assert.equal(restored.totalTriangles,80451);assert.equal(restored.liveRoofTriangles,4719);
assert.equal(restored.coarseTriangles,4104);assert.equal(restored.bytes,3459660);
assert.equal(restored.applied,false);assert.equal(restored.written,false);
assert.equal(existsSync(new URL(slateCandidate,root)),slateExisted);
if(slateExisted)assert.deepEqual(read(slateCandidate),slateBefore);
assert.deepEqual(read(slatePath),slate);
for(const args of [['--west-slate','--near-light'],['--west-slate','--roof-lod=far'],['--west-slate','--west-slate'],['--west-slate','--apply','--write']])assert.notEqual(run(...args).status,0);
// Packed variant reuses the reviewed source bytes and cannot write in dry-run mode.
const packedPath=dir+'suzzallo-gutter-replacement-packed-west-slate.glb';
const packedExisted=existsSync(new URL(packedPath,root)),packedBefore=packedExisted?read(packedPath):null;
const packedDry=run('--packed-west-slate');assert.equal(packedDry.status,0,packedDry.stderr);
const packed=JSON.parse(packedDry.stdout);
assert.equal(packed.level,'packed-west-slate');assert.equal(packed.triangles,4719);
assert.equal(packed.totalTriangles,80451);assert.equal(packed.liveRoofTriangles,4719);assert.equal(packed.slateTriangles,4104);
assert.equal(packed.slateVertices,8208);assert.equal(packed.bytes,3328456);
assert.equal(packed.retainedBaseBytes,3119264);
assert.ok(packed.maxNormalAngleDeg<0.027&&packed.maxColorError<=0.5/255+1e-8);
assert.equal(packed.applied,false);assert.equal(packed.written,false);
assert.equal(existsSync(new URL(packedPath,root)),packedExisted);
if(packedExisted)assert.deepEqual(read(packedPath),packedBefore);
assert.deepEqual(read(slatePath),slate);
assert.deepEqual(read(dir+'suzzallo-near-light-envelope.glb'),prebuilt);
for(const args of [['--packed-west-slate','--west-slate'],['--packed-west-slate','--near-light'],['--packed-west-slate','--roof-lod=far'],['--packed-west-slate','--packed-west-slate'],['--packed-west-slate','--apply','--write'],['--packed-west-slate','--unknown']])assert.notEqual(run(...args).status,0);
const near=read(dir+variants.near.file),wrong=read(dir+variants.far.file);
const changed=JSON.parse(footprint);changed.buildings.find(b=>b.id==='relation/2955450').rings[0][1][0]+=.000001;
assert.throws(()=>prepareGutterReplacement(native,high,near,changed,e),/footprint changed/);
const duplicate=JSON.parse(entries);duplicate.models.push(duplicate.models.find(b=>b.osm_id==='relation/2955450'));
assert.throws(()=>prepareGutterReplacement(native,high,near,s,duplicate),/Duplicate/);
assert.throws(()=>prepareGutterReplacement(native,high,wrong,s,e,'near'),/triangle count/);
for(const args of [['--roof-lod='],['--roof-lod=invalid'],['--apply','--write'],['--roof-lod=near','--roof-lod=far'],['--near-light','--roof-lod=near'],['--near-light','--near-light'],['--near-light','--apply','--write']])assert.notEqual(run(...args).status,0);
assert.deepEqual(read(target),native);assert.deepEqual(read(manifest),entries);assert.deepEqual(read(sites),footprint);
console.log('Gutter-inclusive Suzzallo staging regressions passed');
