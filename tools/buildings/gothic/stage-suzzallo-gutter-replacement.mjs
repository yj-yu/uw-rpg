// Integration owner only: default is a read-only verification, --write stages a scoped GLB,
// --apply replaces the one existing native GLB in an isolated integration worktree.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {atomicReplace} from './stage-suzzallo-replacement.mjs';
import {prepareGutterReplacement,variants} from './prepare-suzzallo-gutter-replacement.mjs';
import {restoreWestSlate,extractWestSlateReview} from './restore-suzzallo-west-slate.mjs';
import {packWestSlate} from './pack-suzzallo-west-slate.mjs';
import {reduceFarEnvelope} from './reduce-suzzallo-far-envelope.mjs';
import {verifySuzzalloRuntimeFootprint} from './verify-suzzallo-runtime-footprint.mjs';
import {verifyRoofCollisionFit} from './verify-suzzallo-live-roof.mjs';
import {addLandmarkSites} from '../../../systems/landmark-sites.js';
const root=new URL('../../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const args=process.argv.slice(2), lod=args.filter(a=>a.startsWith('--roof-lod=')), packedSlate=args.includes('--packed-west-slate'), westSlate=args.includes('--west-slate')||packedSlate, nearLight=args.includes('--near-light')||westSlate;
if(lod.length>1||(nearLight&&lod.length)||(westSlate&&args.includes('--near-light'))||(packedSlate&&args.includes('--west-slate'))||args.some(a=>!a.startsWith('--roof-lod=')&&a!=='--near-light'&&a!=='--west-slate'&&a!=='--packed-west-slate'&&a!=='--write'&&a!=='--apply')||new Set(args).size!==args.length||(args.includes('--apply')&&args.includes('--write')))throw Error('Usage: stage-suzzallo-gutter-replacement.mjs [--roof-lod=near|medium|far|--near-light|--west-slate|--packed-west-slate] [--write|--apply]');
const level=lod.length ? lod[0].slice(11) : 'near';
if(!Object.hasOwn(variants,level))throw Error('Unknown roof LOD');
const dir='assets/buildings/gothic/',target='assets/buildings/campus/suzzallo-library.glb',manifest='assets/buildings/campus/landmarks.json',sites='data/landmark-sites.json';
const native=read(target),high=read(dir+'suzzallo-single-asset-roof-compact.glb'),roof=read(dir+variants[level].file),entries=read(manifest),footprint=read(sites);
if(blob(native)!=='08c9a1a1e7bb5275657f40b7fdb53ddb5483a543'||blob(high)!=='5385aa8daaff5c8b1433fba3be98f5080d7bd0ee'||blob(roof)!==variants[level].sha)throw Error('Pinned input changed');
const worldPath='data/world.json',world=read(worldPath);
const runtimeFootprint=verifySuzzalloRuntimeFootprint(JSON.parse(world),JSON.parse(footprint),JSON.parse(entries),addLandmarkSites);
const full=prepareGutterReplacement(native,high,roof,JSON.parse(footprint),JSON.parse(entries),level);
// Near-light keeps the complete south roof; compare every byte with the committed
// single-building envelope before applying it to the authoritative registration.
function selectNearLight(full, committed, reduce) {
  const {out,report}=reduce(full,'medium');
  if(report.afterTriangles!==76347||report.removedTriangles!==15922||out.length!==3138784)throw Error('Unexpected near-light geometry');
  if(committed.length!==out.length||!out.every((v,i)=>v===committed[i]))throw Error('Committed near-light asset differs from regenerated geometry');
  return {out:committed,report};
}
let {out,report}=full;
const prebuiltPath=dir+'suzzallo-near-light-envelope.glb';
let prebuilt,slateReview;
const slatePath=dir+'suzzallo-west-slate-review.glb';
if(nearLight){
  prebuilt=read(prebuiltPath);
  if(blob(prebuilt)!=='5f75724b1154ef7f2a4325aff731c93063345767')throw Error('Pinned near-light asset changed');
  const selected=selectNearLight(full.out,prebuilt,reduceFarEnvelope);
  out=selected.out;
  report={...full.report,...selected.report,bytes:out.length,level:'near-light'};
}
// Rebuild the optional full west slate variant from the already verified near-light envelope.
// Compare its extracted review-only geometry byte-for-byte with the pinned committed asset.
if(westSlate){
  slateReview=read(slatePath);
  if(blob(slateReview)!=='de5d682e305a556e78a32f9d9b4c4798655448ea')throw Error('Pinned west slate review changed');
  if(packedSlate){
    const packed=packWestSlate(out,slateReview),p=packed.report;
    if(p.triangles!==80451||p.slateTriangles!==4104||p.slateVertices!==8208||p.bytes!==3328456||p.retainedBaseBytes!==3119264||p.maxNormalAngleDeg>=0.027||p.maxColorError>0.5/255+1e-8)throw Error('Packed west slate candidate differs from reviewed geometry');
    out=packed.out;
    report={...report,...p,triangles:full.report.triangles,totalTriangles:p.triangles,level:'packed-west-slate'};
  }else{
    const restored=restoreWestSlate(native,out),reextracted=extractWestSlateReview(restored.out);
    if(restored.report.totalTriangles!==80451||restored.report.coarseTriangles!==4104||restored.out.length!==3459660||reextracted.length!==slateReview.length||!reextracted.every((v,i)=>v===slateReview[i]))throw Error('West slate candidate differs from reviewed geometry');
    out=restored.out;
    report={...report,...restored.report,bytes:out.length,level:'west-slate'};
  }
}
// Check the final candidate against the actual assembled metric rings, including
// proper triangle-edge crossings and enclosed courtyard boundaries, before writing.
const liveBuilding=addLandmarkSites(JSON.parse(world),JSON.parse(footprint)).buildings.find(b=>String(b.id)==='relation/2955450');
const placement=JSON.parse(entries).models.find(b=>String(b.osm_id)==='relation/2955450');
const liveRoofFit=verifyRoofCollisionFit(out,liveBuilding,placement.center);
const candidate=dir+'suzzallo-gutter-replacement-'+report.level+'.glb';
if(!read(worldPath).equals(world)||!read(manifest).equals(entries)||!read(sites).equals(footprint)||!read(target).equals(native)||(nearLight&&!read(prebuiltPath).equals(prebuilt))||(westSlate&&!read(slatePath).equals(slateReview)))throw Error('Source changed during generation');
if(args.includes('--write'))writeFileSync(new URL(candidate,root),out);
if(args.includes('--apply'))atomicReplace(fileURLToPath(new URL(target,root)),native,Buffer.from(out));
console.log(JSON.stringify({...report,...runtimeFootprint,...liveRoofFit,sha256:createHash('sha256').update(out).digest('hex'),applied:args.includes('--apply'),written:args.includes('--write'),candidate,target}));
