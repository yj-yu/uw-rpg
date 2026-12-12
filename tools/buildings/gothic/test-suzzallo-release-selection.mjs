// Regression for the integration-only compact replacement. Run from a checkout.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectSuzzalloRelease} from './select-suzzallo-release.mjs';
import {addLandmarkSites} from '../../../systems/landmark-sites.js';
const root=new URL('../../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const inputs={
 native:read('assets/buildings/campus/suzzallo-library.glb'),
 welded:read('assets/buildings/gothic/suzzallo-near-light-welded.glb'),
 slate:read('assets/buildings/gothic/suzzallo-west-slate-review.glb'),
 compact:read('assets/buildings/gothic/suzzallo-near-neutral-review.glb'),
 world:JSON.parse(read('data/world.json')),
 sites:JSON.parse(read('data/landmark-sites.json')),
 manifest:JSON.parse(read('assets/buildings/campus/landmarks.json')),
 assemble:addLandmarkSites
};
const result=selectSuzzalloRelease(inputs);
assert.equal(result.out,inputs.compact);
assert.equal(selectSuzzalloRelease(inputs).out,inputs.compact);
assert.equal(result.report.bytes,2901804);
assert.equal(result.report.triangles,80451);
assert.equal(result.report.runtimeSuzzalloCount,1);
assert.equal(result.report.runtimeAllenCount,1);
assert.deepEqual(result.report.runtimeRingSizes,[36,12]);
assert.throws(()=>selectSuzzalloRelease({...inputs,compact:null}),/Missing compact/);
assert.throws(()=>selectSuzzalloRelease({...inputs,compact:inputs.compact.subarray(0,-1)}),/differs/);
const changed=Buffer.from(inputs.compact);changed[changed.length-1]^=1;
assert.throws(()=>selectSuzzalloRelease({...inputs,compact:changed}),/differs/);
console.log(JSON.stringify(result.report));
