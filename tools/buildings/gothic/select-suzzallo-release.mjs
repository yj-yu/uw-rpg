// Select the committed full-resolution compact GLB, never the distance LOD.
// Retain the existing OSM relation, placement and collision; no new surveyed dimensions.
import {buildGothicRelease} from './build-suzzallo-release.mjs';
import {stripNeutralVertexColors} from './strip-suzzallo-neutral-colors.mjs';
import {verifyRoofCollisionFit} from './verify-suzzallo-live-roof.mjs';
import {verifyWestSlateFit} from './verify-suzzallo-west-slate-fit.mjs';
export function selectSuzzalloRelease(inputs){
 const {compact,...rest}=inputs;
 if(!(compact instanceof Uint8Array))throw Error('Missing compact Suzzallo candidate');
 const full=buildGothicRelease(rest);
 const {out,report}=stripNeutralVertexColors(full.out);
 if(report.triangles!==80451||report.removed.length!==12||out.length!==2901804)throw Error('Unexpected compact release geometry');
 if(compact.length!==out.length||!out.every((v,i)=>v===compact[i]))throw Error('Compact Suzzallo candidate differs from deterministic source');
 const center=rest.manifest.models.find(x=>x.osm_id==='relation/2955450').center;
 const live=rest.assemble(rest.world,rest.sites).buildings.find(x=>String(x.id)==='relation/2955450');
 const south=verifyRoofCollisionFit(compact,live,center),west=verifyWestSlateFit(compact,live,center);
 if(south.liveRoofTriangles!==4719||west.westSlateTriangles!==4104||west.westSlateSamples!==52008)throw Error('Compact roof fit changed');
 return {out:compact,report:{...full.report,...south,...west,bytes:compact.length,unoptimizedBytes:full.out.length,removedNeutralStreams:report.removed.length,retainedAccessorBytes:report.verifiedBytes}};
}
