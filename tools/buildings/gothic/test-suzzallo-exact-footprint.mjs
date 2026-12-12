import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifySuzzalloRuntimeFootprint as verify} from './verify-suzzallo-runtime-footprint.mjs';
import {addLandmarkSites as assemble} from '../../../systems/landmark-sites.js';
const read=p=>JSON.parse(readFileSync(new URL('../../../'+p,import.meta.url)));
const world=read('data/world.json'),sites=read('data/landmark-sites.json'),manifest=read('assets/buildings/campus/landmarks.json');
const report=verify(world,sites,manifest,assemble);
assert.deepEqual(report.runtimeRingSizes,[36,12]);
assert.equal(report.runtimeSuzzalloCount,1);assert.equal(report.runtimeAllenCount,1);
for(const ring of [0,1]){const changed=structuredClone(sites);changed.buildings.find(x=>x.id==='relation/2955450').rings[ring][1][0]+=.00001;assert.throws(()=>verify(world,changed,manifest,assemble),/geographic footprint changed/);}
for(const file of ['suzzallo-library.glb','allen-library.glb']){const changed=structuredClone(manifest);changed.models.push({osm_id:'9999999',file});assert.throws(()=>verify(world,sites,changed,assemble),/registration changed|Duplicate Suzzallo/);}
const changed=structuredClone(manifest);changed.models.find(x=>String(x.osm_id)==='222831554').file='wrong.glb';assert.throws(()=>verify(world,sites,changed,assemble),/Allen Library registration changed/);
console.log(JSON.stringify({...report,rejected:5}));
