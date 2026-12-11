// Integration-only CLI. Default is a read-only deterministic check.
// --write emits a review asset; --apply=<reviewed SHA-256> is integration-owner only.
import {readFileSync,writeFileSync,renameSync,unlinkSync,statSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {parseReleaseAction,assertReviewedCandidate} from './suzzallo-release-action.mjs';
import {selectSuzzalloRelease} from './select-suzzallo-release.mjs';
import {selectBatchedReview} from './select-suzzallo-batched-review.mjs';
import {repairTracery} from './repair-suzzallo-tracery-winding.mjs';
import {addLandmarkSites} from '../../../systems/landmark-sites.js';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const paths={native:'assets/buildings/campus/suzzallo-library.glb',welded:'assets/buildings/gothic/suzzallo-near-light-welded.glb',slate:'assets/buildings/gothic/suzzallo-west-slate-review.glb',compact:'assets/buildings/gothic/suzzallo-near-neutral-review.glb',world:'data/world.json',sites:'data/landmark-sites.json',manifest:'assets/buildings/campus/landmarks.json'};
const pins={native:'08c9a1a1e7bb5275657f40b7fdb53ddb5483a543',welded:'f4a94fbd1c67c5594055e74b40cf4d114320990a',slate:'de5d682e305a556e78a32f9d9b4c4798655448ea',compact:'748a47cabfe985376c1a8dd315447d08aa2863bf'};
const read=p=>readFileSync(resolve(root,p));
const flags=process.argv.slice(2),tracery=flags[0]==='--tracery',batched=tracery||flags[0]==='--batched';
const action=parseReleaseAction(batched?flags.slice(1):flags);
if(batched){
 paths.batched='assets/buildings/gothic/suzzallo-flashing-batched-review.glb';
 pins.batched='948a22cade9eeacc8eb396dc87da068fa403586e';
}
if(tracery){
 paths.repaired='assets/buildings/gothic/suzzallo-tracery-winding-review.glb';
 pins.repaired='7a2dc193cba245fc64d514577617637eb8804fd6';
}
const raw=Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,read(p)]));
for(const [k,pin] of Object.entries(pins)){
 const b=raw[k],actual=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 if(actual!==pin)throw Error('Pinned source changed: '+k);
}
const inputs={...raw,world:JSON.parse(raw.world),sites:JSON.parse(raw.sites),manifest:JSON.parse(raw.manifest),assemble:addLandmarkSites};
const select=()=>{
 const near=selectSuzzalloRelease(inputs);
 if(!batched)return near;
 const full=selectBatchedReview({...inputs,near:near.out});
 if(!tracery)return full;
 const repaired=repairTracery(full.out);
 if(!Buffer.from(repaired.out).equals(raw.repaired))throw Error('Tracery candidate differs from rebuilt geometry');
 return {out:raw.repaired,report:{...full.report,...repaired.report}};
};
const {out,report}=select(),again=select();
if(!Buffer.from(out).equals(Buffer.from(again.out)))throw Error('Non-deterministic build');
const unchanged=()=>{for(const [k,p] of Object.entries(paths))if(!read(p).equals(raw[k]))throw Error('Source changed during staging: '+k)};
unchanged();
const digest=createHash('sha256').update(out).digest('hex');
assertReviewedCandidate(action,digest);
const candidate=tracery?'assets/buildings/gothic/suzzallo-tracery-release-staged.glb':batched?'assets/buildings/gothic/suzzallo-batched-release-staged.glb':'assets/buildings/gothic/suzzallo-release-staged.glb';
if(action.mode==='write')writeFileSync(resolve(root,candidate),out,{flag:'wx'});
if(action.mode==='apply'){
 const target=resolve(root,paths.native),temp=target+'.gothic-'+randomUUID()+'.tmp';
 try{
  writeFileSync(temp,out,{flag:'wx',mode:statSync(target).mode&0o777});
  unchanged();renameSync(temp,target);
 }finally{try{unlinkSync(temp)}catch(e){if(e.code!=='ENOENT')throw e}}
}
console.log(JSON.stringify({...report,profile:tracery?'tracery':batched?'batched':'near',sha256:digest,candidate,applied:action.mode==='apply',written:action.mode==='write'}));
