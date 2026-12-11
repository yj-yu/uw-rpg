// Integration handoff for the existing metric Suzzallo relation. OSM contributors, ODbL 1.0.
// Restore the reviewed west slate geometry on the already committed welded near-light asset.
// No new survey, photo pixels, registration or collision edits. Only the integration owner may --apply.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {packWestSlate} from './pack-suzzallo-west-slate.mjs';
import {weldSuzzallo,verifyWeld} from './weld-suzzallo-vertices.mjs';
import {verifySuzzalloRuntimeFootprint} from './verify-suzzallo-runtime-footprint.mjs';
import {verifyWestSlateFit} from './verify-suzzallo-west-slate-fit.mjs';
import {verifyRoofCollisionFit} from './verify-suzzallo-live-roof.mjs';
import {atomicReplace} from './stage-suzzallo-replacement.mjs';
import {addLandmarkSites} from '../../../systems/landmark-sites.js';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const dir='assets/buildings/gothic/';
const target='assets/buildings/campus/suzzallo-library.glb';
const paths={
 native:target,
 base:dir+'suzzallo-near-light-envelope.glb',
 welded:dir+'suzzallo-near-light-welded.glb',
 slate:dir+'suzzallo-west-slate-review.glb',
 world:'data/world.json',sites:'data/landmark-sites.json',
 manifest:'assets/buildings/campus/landmarks.json'
};
const pins={native:'08c9a1a1e7bb5275657f40b7fdb53ddb5483a543',base:'5f75724b1154ef7f2a4325aff731c93063345767',welded:'f4a94fbd1c67c5594055e74b40cf4d114320990a',slate:'de5d682e305a556e78a32f9d9b4c4798655448ea'};
export const candidatePath=dir+'suzzallo-welded-west-slate.glb';

function jsonChunk(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 fail(bytes.length>=28&&d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===bytes.length,'Invalid GLB header');
 const n=d.getUint32(12,true),end=20+n;
 fail(n%4===0&&end+8<=bytes.length&&d.getUint32(16,true)===0x4e4f534a&&d.getUint32(end+4,true)===0x004e4942&&end+8+d.getUint32(end,true)===bytes.length,'Invalid GLB chunks');
 return JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)));
}
export function buildPrebuiltSlate({native,base,welded,slate,world,sites,manifest}){
 for(const [k,bytes] of Object.entries({native,base,welded,slate}))fail(blob(bytes)===pins[k],'Pinned '+k+' GLB changed');
 const placement=manifest.models.find(b=>String(b.osm_id)==='relation/2955450');
 const runtime=verifySuzzalloRuntimeFootprint(world,sites,manifest,addLandmarkSites);
 fail(manifest.models.filter(b=>b.file==='suzzallo-library.glb').length===1,'Duplicate campus model file');
 const regenerated=weldSuzzallo(base);
 fail(equal(regenerated.out,welded)&&verifyWeld(base,welded)===229041,'Welded envelope differs from committed geometry');
 const packed=packWestSlate(welded,slate);
 const p=packed.report;
 fail(p.bytes===3318420&&p.triangles===80451&&p.slateTriangles===4104&&p.slateVertices===8208&&p.retainedBaseBytes===3109228&&p.maxNormalAngleDeg<.027&&p.maxColorError<=.5/255+1e-8,'Unexpected restored slate');
 // The new combined candidate is already welded. Verify every corner and the full serialized output.
 const checked=weldSuzzallo(packed.out);
 fail(equal(checked.out,packed.out)&&checked.report.checkedCorners===241353&&checked.report.afterVertices===140812,'Unexpected final geometry');
 const original=jsonChunk(native),j=jsonChunk(packed.out);
 fail(same(j.nodes[0],original.nodes[0])&&same(j.scenes[j.scene].nodes,[0,1]),'Existing native root transform changed');
 const live=addLandmarkSites(world,sites).buildings.find(b=>String(b.id)==='relation/2955450');
 const fit=verifyRoofCollisionFit(packed.out,live,placement.center);
 fail(fit.liveRoofVertices===6145&&fit.liveRoofTriangles===4719,'Unexpected south roof geometry');
 const west=verifyWestSlateFit(packed.out,live,placement.center);
 return {out:packed.out,report:{...p,...fit,...west,...runtime,checkedCorners:checked.report.checkedCorners,storedVertices:checked.report.afterVertices}};
}
export function readPrebuiltInputs(read){
 const raw=Object.fromEntries(Object.entries(paths).map(([key,path])=>[key,read(path)]));
 const inputs={...raw,world:JSON.parse(raw.world),sites:JSON.parse(raw.sites),manifest:JSON.parse(raw.manifest)};
 return {raw,inputs};
}
function main(){
 const args=process.argv.slice(2);
 fail(args.length<=1&&args.every(x=>x==='--write'||x==='--apply'),'Usage: stage-suzzallo-prebuilt-slate.mjs [--write|--apply]');
 const root=fileURLToPath(new URL('../../../',import.meta.url)),read=p=>readFileSync(resolve(root,p));
 const {raw,inputs}=readPrebuiltInputs(read);
 const {out,report}=buildPrebuiltSlate(inputs);
 for(const [key,path] of Object.entries(paths))fail(equal(read(path),raw[key]),'Source changed during generation: '+key);
 if(args[0]==='--write')writeFileSync(resolve(root,candidatePath),out);
 if(args[0]==='--apply')atomicReplace(resolve(root,target),raw.native,Buffer.from(out));
 console.log(JSON.stringify({...report,sha256:createHash('sha256').update(out).digest('hex'),candidate:candidatePath,target,applied:args[0]==='--apply',written:args[0]==='--write'}));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main();
