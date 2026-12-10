import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {addLandmarkSites} from '../../../systems/landmark-sites.js';
import {verifySuzzalloRuntimeFootprint as verify} from './verify-suzzallo-runtime-footprint.mjs';
const root=new URL('../../../',import.meta.url),read=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const world=read('data/world.json'),sites=read('data/landmark-sites.json'),manifest=read('assets/buildings/campus/landmarks.json');
const id='relation/2955450',actual=addLandmarkSites(world,sites).buildings.find(b=>b.id===id);
const check=(w=world,s=sites,m=manifest)=>verify(w,s,m,addLandmarkSites);
const report=check();
assert.equal(report.runtimeSuzzalloCount,1);assert.equal(report.runtimeAllenCount,1);assert.deepEqual(report.runtimeRingSizes,[36,12]);
// A correctly imported relation can replace the supplement, but a stale or
// duplicated relation must never shadow its actual collision geometry.
const base=world.buildings.filter(b=>String(b.id)!==id);
assert.deepEqual(check({...world,buildings:[...base,actual]}),report);
assert.throws(()=>check({...world,origin:[-122.309,47.655]}),/origin changed/);
assert.throws(()=>check({...world,buildings:[...base,actual,actual]}),/duplicate live/);
assert.throws(()=>check({...world,buildings:[...base,{...actual,holes:[]}]}),/collision footprint differs/);
assert.throws(()=>check(world,{...sites,buildings:sites.buildings.filter(b=>b.id!==id)}),/supplemental/);
assert.throws(()=>check(world,sites,{...manifest,models:manifest.models.map(b=>b.osm_id===id?{...b,center:[0,0]}:b)}),/placement changed/);
assert.throws(()=>check({...world,buildings:world.buildings.filter(b=>String(b.id)!=='222831554')}),/Allen Library identity/);
console.log('Suzzallo live footprint checks passed',report);
