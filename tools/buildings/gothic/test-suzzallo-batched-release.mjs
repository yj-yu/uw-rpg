// Regression uses actual registered UW map and committed source geometry.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectBatchedReview} from './select-suzzallo-batched-review.mjs';
import {addLandmarkSites} from '../../../systems/landmark-sites.js';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const json=p=>JSON.parse(read(p));
const mesh=p=>read('assets/buildings/gothic/'+p);
const input={near:mesh('suzzallo-near-neutral-review.glb'),
 slate:mesh('suzzallo-west-slate-review.glb'),
 batched:mesh('suzzallo-flashing-batched-review.glb'),
 world:json('data/world.json'),sites:json('data/landmark-sites.json'),
 manifest:json('assets/buildings/campus/landmarks.json'),assemble:addLandmarkSites};
const result=selectBatchedReview(input);
assert.equal(result.out,input.batched);
assert.deepEqual(result.report,selectBatchedReview(input).report);
assert.equal(result.report.triangles,84559);
assert.equal(result.report.primitives,20);
assert.equal(result.report.rearSlateTriangles,4084);
assert.equal(result.report.slateTriangles,8188);
assert.equal(result.report.eaveFootprintSamples,22232);
assert.deepEqual(result.report.runtimeRingSizes,[36,12]);
assert.equal(result.report.runtimeSuzzalloCount,1);
assert.equal(result.report.runtimeAllenCount,1);
const corrupt=input.batched.slice();corrupt[corrupt.length-8]^=1;
for(const bad of [{...input,batched:corrupt},
 {...input,batched:input.batched.subarray(0,-4)},
 {...input,manifest:{models:[...input.manifest.models,input.manifest.models.find(m=>m.osm_id==='relation/2955450')]}},
 {...input,world:{...input.world,origin:[0,0]}}])assert.throws(()=>selectBatchedReview(bad));
console.log(JSON.stringify(result.report));
