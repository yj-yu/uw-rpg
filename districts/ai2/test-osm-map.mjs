import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveMappedNorthlake,poiId,joinMemberRings} from './resolve-osm-map.mjs';
const world={origin:[-122.308,47.655],bounds:[47.647,-122.33,47.669,-122.291],buildings:[]};
const tags={name:'Northlake Commons',building:'commercial','addr:housenumber':'3800','addr:street':'Latona Avenue Northeast'};
const fixture=()=>({elements:[{type:'node',id:poiId,lon:-122.32505,lat:47.65456,tags:{name:'Allen Institute for Artificial Intelligence','addr:housenumber':'3800','addr:street':'Latona Avenue Northeast'}},...[[-122.3254,47.6548],[-122.3247,47.6548],[-122.3247,47.6543],[-122.3254,47.6543]].map(([lon,lat],i)=>({type:'node',id:i+1,lon,lat})),{type:'way',id:12345,tags:{...tags},nodes:[1,2,3,4,1]}]});
test('missing exact footprint is a candidate, not a mutated world',()=>{const a=resolveMappedNorthlake(world,fixture());assert.equal(a.stagedMissing,true);assert.equal(a.candidate.id,12345);assert.equal(a.candidate.points.length,5);assert.equal(world.buildings.length,0)});
test('identical existing way preserves original collision',()=>{const a=resolveMappedNorthlake(world,fixture()),local={...a.candidate};const b=resolveMappedNorthlake({...world,buildings:[local]},fixture());assert.equal(b.stagedMissing,false);assert.equal(b.building,local);assert.equal(b.score,1)});
test('wrong tenant address rejected',()=>{const f=fixture();f.elements[0].tags['addr:housenumber']='3801';assert.throws(()=>resolveMappedNorthlake(world,f),/tenant node/)});
test('wrong building address/name rejected',()=>{const f=fixture();f.elements.at(-1).tags={name:'Dunn Lumber',building:'retail','addr:housenumber':'3801','addr:street':'Latona Avenue Northeast'};assert.throws(()=>resolveMappedNorthlake(world,f),/one exact/)});
test('multiple exact buildings or relation require review',()=>{const f=fixture();f.elements.push({...f.elements.at(-1),id:12346});assert.throws(()=>resolveMappedNorthlake(world,f),/one exact/);const g=fixture();g.elements.push({type:'relation',id:1,tags});assert.throws(()=>resolveMappedNorthlake(world,g),/multipolygon/)});
test('open or missing-node footprint rejected',()=>{const f=fixture();f.elements.at(-1).nodes.pop();assert.throws(()=>resolveMappedNorthlake(world,f),/closed/);const g=fixture();g.elements.at(-1).nodes[1]=99;assert.throws(()=>resolveMappedNorthlake(world,g),/missing node/)});
test('clashing existing different way cannot be silently replaced',()=>{const a=resolveMappedNorthlake(world,fixture());assert.throws(()=>resolveMappedNorthlake({...world,buildings:[{...a.candidate,id:77}]},fixture()),/overlaps existing/)});
test('stale matching ID with different polygon rejected',()=>{const a=resolveMappedNorthlake(world,fixture());const local={...a.candidate,points:a.candidate.points.map(([x,z])=>[x+50,z])};assert.throws(()=>resolveMappedNorthlake({...world,buildings:[local]},fixture()),/differs/)});

const relationFixture=()=>{
 const f=fixture();f.elements.pop();
 f.elements.push({type:'way',id:81,nodes:[1,2,3]},{type:'way',id:82,nodes:[1,4,3]},{type:'relation',id:1001,tags:{...tags,type:'multipolygon'},members:[{type:'way',ref:82,role:'outer'},{type:'way',ref:81,role:'outer'}]});
 return f;
};
test('exact relation joins reversed split ways and namespaces preview ID',()=>{
 const f=relationFixture(),before=structuredClone(f);let evidence;
 const r=resolveMappedNorthlake(world,f,e=>evidence=e);
 assert.equal(r.candidate.id,-1001);assert.equal(r.candidate.osmRelationId,1001);assert.equal(r.candidate.points.length,5);
 assert.equal(evidence.containsTenant,true);assert.equal(evidence.inner.length,0);assert.deepEqual(f,before);assert.equal(world.buildings.length,0);
});
test('relation courtyard preserved in evidence but not staged into ring-only collision',()=>{
 const f=relationFixture();f.elements.push(...[[-122.32537,47.65475],[-122.32530,47.65475],[-122.32530,47.65468],[-122.32537,47.65468]].map(([lon,lat],i)=>({type:'node',id:20+i,lon,lat})));
 const relation=f.elements.find(e=>e.type==='relation');relation.members.push({type:'way',ref:83,role:'inner'});f.elements.push({type:'way',id:83,nodes:[20,21,22,23,20]});
 let evidence;assert.throws(()=>resolveMappedNorthlake(world,f,e=>evidence=e),/collision support/);assert.equal(evidence.inner[0].length,5);assert.equal(evidence.containsTenant,true);
});
test('open member chains cannot invent closing edges',()=>{assert.throws(()=>joinMemberRings([{type:'way',ref:1}],new Map([[1,{nodes:[10,11,12]}]])),/Open or branching/);});
test('relation preview cannot hide overlapping way',()=>{const r=resolveMappedNorthlake(world,relationFixture());assert.throws(()=>resolveMappedNorthlake({...world,buildings:[{...r.candidate,id:81}]},relationFixture()),/overlaps existing/);});

test('explicit CI courtyard review preserves rings without mutating map or bypassing gate',()=>{
 const f=relationFixture();f.elements.push(...[[-122.32537,47.65475],[-122.32530,47.65475],[-122.32530,47.65468],[-122.32537,47.65468]].map(([lon,lat],i)=>({type:'node',id:20+i,lon,lat})));
 f.elements.find(e=>e.type==='relation').members.push({type:'way',ref:83,role:'inner'});
 f.elements.push({type:'way',id:83,nodes:[20,21,22,23,20]});
 const r=resolveMappedNorthlake(world,f,()=>{},{courtyardReview:true});
 assert.equal(r.stagedMissing,true);assert.equal(r.candidate.id,-1001);
 assert.deepEqual(r.candidate.holes,r.relation.inner);assert.equal(world.buildings.length,0);
 assert.throws(()=>resolveMappedNorthlake({...world,buildings:[r.candidate]},f,()=>{},{courtyardReview:true}),/shared collision support/);
 assert.throws(()=>resolveMappedNorthlake({...world,buildings:[{...r.candidate,id:81}]},f,()=>{},{courtyardReview:true}),/overlaps existing/);
});
