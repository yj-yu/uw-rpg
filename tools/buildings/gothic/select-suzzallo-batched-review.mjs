// Rebuild the optional full-detail candidate against the actual runtime map.
// OpenStreetMap contributors, ODbL 1.0. Rear roof and flashing are estimates.
import {verifySuzzalloRuntimeFootprint} from './verify-suzzallo-runtime-footprint.mjs';
import {buildRearSlate} from './build-suzzallo-rear-slate-review.mjs';
import {buildDoubleSlope} from './build-suzzallo-double-slope.mjs';
import {buildRearEaveFlashing} from './build-suzzallo-rear-eave-flashing.mjs';
import {mergeRearEave} from './merge-suzzallo-eave-material.mjs';
export function selectBatchedReview({near,slate,batched,world,sites,manifest,assemble}){
 const runtime=verifySuzzalloRuntimeFootprint(world,sites,manifest,assemble);
 if(manifest.models.filter(m=>m.file==='suzzallo-library.glb').length!==1)
   throw Error('Duplicate Suzzallo model file');
 const center=manifest.models.find(m=>m.osm_id==='relation/2955450').center;
 const live=assemble(world,sites).buildings.find(b=>String(b.id)==='relation/2955450');
 const rear=buildRearSlate(slate,live,center);
 const double=buildDoubleSlope(near,rear.out);
 const eave=buildRearEaveFlashing(double.out,live,center);
 const full=mergeRearEave(double.out,eave.component);
 if(rear.triangles!==4084||double.report.slateTriangles!==8188||
    eave.report.addedTriangles!==24||full.report.triangles!==84559||
    full.report.primitives!==20||full.out.length!==3090608)
   throw Error('Unexpected batched review geometry');
 if(!(batched instanceof Uint8Array)||batched.length!==full.out.length||
    !full.out.every((v,i)=>v===batched[i]))
   throw Error('Batched candidate differs from rebuilt geometry');
 return {out:batched,report:{...runtime,...full.report,rearSlateTriangles:rear.triangles,
   slateTriangles:double.report.slateTriangles,discardedTiles:rear.discardedTiles,
   eaveFootprintSamples:eave.report.footprintSamples,estimatedRear:true}};
}
