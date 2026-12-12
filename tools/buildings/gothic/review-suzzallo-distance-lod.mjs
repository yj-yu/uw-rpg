import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {packWestSlate} from './pack-suzzallo-west-slate.mjs';
import {buildSuzzalloDistanceLod} from './build-suzzallo-distance-lod.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const read=p=>readFileSync(resolve(root,'assets/buildings/gothic',p));
const args=process.argv.slice(2);
if(args.length>1||args.some(a=>a!=='--write'))throw Error('Usage: review-suzzallo-distance-lod.mjs [--write]');
const near=packWestSlate(read('suzzallo-near-light-welded.glb'),read('suzzallo-west-slate-review.glb')).out;
const {out,report}=buildSuzzalloDistanceLod(near);
const again=buildSuzzalloDistanceLod(near).out;
if(!Buffer.from(out).equals(Buffer.from(again)))throw Error('Non-deterministic LOD');
for(const bad of [near.subarray(0,24),out]){
 let rejected=false;try{buildSuzzalloDistanceLod(bad)}catch{rejected=true}
 if(!rejected)throw Error('Invalid LOD input accepted');
}
const target=resolve(root,'assets/buildings/gothic/suzzallo-distance-review.glb');
const committed=existsSync(target);
if(committed&&!readFileSync(target).equals(Buffer.from(out)))throw Error('Committed LOD differs from reproducible geometry');
if(!committed&&args[0]==='--write')writeFileSync(target,out,{flag:'wx'});
console.log(JSON.stringify({...report,deterministic:true,rejected:2,committedVerified:committed,written:!committed&&args[0]==='--write'}));
