import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {quadTreeSites}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(new URL('./index.js',import.meta.url))).toString('base64'));
function fixture(){const hall=(name,x,z)=>({tags:{name},points:[[x-12,z-25],[x+12,z-25],[x+12,z+25],[x-12,z+25],[x-12,z-25]]});return {buildings:[hall("Savery Hall",-38,30),hall("Raitt Hall",-38,-30),hall("Smith Hall",38,30),hall("Miller Hall",38,-30)],roads:[{tags:{highway:"footway"},points:[[0,-90],[0,90]]},{tags:{highway:"footway"},points:[[-75,0],[75,0]]}]}}
const w=fixture(),sites=quadTreeSites(w);
assert.equal(sites.length,29);
assert.deepEqual(sites,quadTreeSites(w));
assert(sites.every(([x,z])=>Math.abs(x)>=1.95&&Math.abs(z)>=1.95));
assert(sites.every((p,i)=>sites.slice(0,i).every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>=4.2)));
assert.equal(quadTreeSites({...w,buildings:w.buildings.slice(0,3)}).length,0);
assert.equal(quadTreeSites(w,{blocked:()=>true}).length,0);
console.log('Quad deterministic placement: 29 trees, paths and building clearance, missing-data and blocked checks passed');
