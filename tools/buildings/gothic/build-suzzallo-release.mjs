// Assemble the reviewed UW Gothic release from two already committed assets.
// OSM contributors, ODbL 1.0. Authored dimensions are estimates, not surveyed.
import {packWestSlate} from './pack-suzzallo-west-slate.mjs';
import {weldSuzzallo} from './weld-suzzallo-vertices.mjs';
import {verifySuzzalloRuntimeFootprint} from './verify-suzzallo-runtime-footprint.mjs';
import {verifyRoofCollisionFit} from './verify-suzzallo-live-roof.mjs';
import {verifyWestSlateFit} from './verify-suzzallo-west-slate-fit.mjs';
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function metadata(b){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 assert(b.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===b.length&&d.getUint32(16,true)===0x4e4f534a,'Invalid GLB');
 const n=20+d.getUint32(12,true);
 assert(n%4===0&&n+8<=b.length&&d.getUint32(n+4,true)===0x004e4942&&n+8+d.getUint32(n,true)===b.length,'Invalid BIN');
 return JSON.parse(new TextDecoder().decode(b.subarray(20,n)));
}
export function buildGothicRelease({native,welded,slate,world,sites,manifest,assemble}){
 const runtime=verifySuzzalloRuntimeFootprint(world,sites,manifest,assemble);
 assert(manifest.models.filter(x=>x.file==='suzzallo-library.glb').length===1,'Duplicate campus model file');
 const {out,report}=packWestSlate(welded,slate);
 const checked=weldSuzzallo(out);
 assert(eq(out,checked.out)&&checked.report.checkedCorners===241353&&checked.report.afterVertices===140812,'Unexpected final indexed geometry');
 assert(report.bytes===3318420&&report.triangles===80451&&report.slateTriangles===4104&&report.maxNormalAngleDeg<.027,'Unexpected release geometry');
 const old=metadata(native),next=metadata(out);
 assert(same(old.nodes[0],next.nodes[0])&&same(next.scenes[next.scene].nodes,[0,1]),'Native root transform changed');
 const center=manifest.models.find(x=>x.osm_id==='relation/2955450').center;
 const live=assemble(world,sites).buildings.find(x=>String(x.id)==='relation/2955450');
 const south=verifyRoofCollisionFit(out,live,center),west=verifyWestSlateFit(out,live,center);
 assert(south.liveRoofTriangles===4719&&west.westSlateTriangles===4104&&west.westSlateSamples===52008,'Unexpected fitted roof counts');
 return {out,report:{...report,...runtime,...south,...west,checkedCorners:checked.report.checkedCorners,storedVertices:checked.report.afterVertices}};
}
