import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {stripNeutralVertexColors} from './strip-suzzallo-neutral-colors.mjs';
const root=new URL('../../../assets/buildings/gothic/',import.meta.url);
const write=process.argv.slice(2);
assert(write.length===0||write.length===1&&write[0]==='--write','Usage: review-suzzallo-neutral-colors.mjs [--write]');
for(const [profile,triangles,bytes] of [['mid-distance',69031,2375660],['distance',64927,2185988]]){
 const input=readFileSync(new URL('suzzallo-'+profile+'-review.glb',root));
 const {out,report}=stripNeutralVertexColors(input);
 assert.equal(report.triangles,triangles);
 assert.equal(report.removed.length,12);
 assert.equal(out.length,bytes);
 assert(!report.removed.some(x=>/slate|gutters/i.test(x.material)));
 assert.deepEqual(Buffer.from(out),Buffer.from(stripNeutralVertexColors(input).out));
 assert.equal(stripNeutralVertexColors(out).out,out);
 assert.throws(()=>stripNeutralVertexColors(input.subarray(0,24)));
 const dest=new URL('suzzallo-'+profile+'-neutral-review.glb',root);
 if(write.length)writeFileSync(dest,out,{flag:'wx'});
 if(profile==='mid-distance'&&!write.length)assert.deepEqual(Buffer.from(out),readFileSync(dest));
 console.log(JSON.stringify({profile,...report}));
}
