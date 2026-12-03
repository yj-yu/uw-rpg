import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appendAi2DiscoveryTargets} from '../districts/ai2/discovery.mjs';
import {createProgress} from '../systems/progression.js';
import {triangleHeight, validateTerrainDataset, makeWaterLookup} from '../systems/terrain.js';
import {insideBuilding} from '../systems/landmark-sites.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('live Seattle discovery call follows existing target reservations and precedes UI mount',()=>{
 const game=read('game.js');
 const hook=game.indexOf('appendAi2DiscoveryTargets(landmarks,worldData,blocked,terrain)');
 assert(hook>game.indexOf('appendSeattleCultureTargets(landmarks,worldData,blocked,spawn)'));
 assert(hook<game.indexOf('campusUI=mountCampusUI('));
 assert(game.includes("from './districts/ai2/discovery.mjs'"));
 assert(game.slice(game.indexOf('if(!previewMode&&terrain){appendCodexTargets'),hook).includes('try{'));
 const ui=read('systems/ui/uw-bridge.js');
 assert(ui.includes('story:p.observation&&p.story?'));
 assert(ui.includes('existing 24 m game radius'));
});
test('actual UW map and terrain generate eligible research discoveries, use existing save/reward, and reject flat fallback',()=>{
 const world=JSON.parse(read('data/world.json')), data=JSON.parse(read('data/terrain.json'));
 validateTerrainDataset(data);
 const g=data.grid, bounds=p=>{
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for(const [x,z] of p){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z)}
  return {minX,minZ,maxX,maxZ};
 };
 const polygons=data.water.map(p=>({...p,...bounds(p.outer)})), waterAt=makeWaterLookup(polygons);
 const surface=Float32Array.from(g.heights);
 for(let j=0;j<g.nz;j++)for(let i=0;i<g.nx;i++){const k=j*g.nx+i,w=waterAt(g.x+i*g.dx,g.z+j*g.dz);if(w)surface[k]=Math.min(surface[k],w.level-.7);}
 const terrain={grid:g,waterAt,wet:(x,z)=>!!waterAt(x,z),height:(x,z)=>triangleHeight(g,surface,x,z),polygons};
 const obstacles=world.buildings.map(b=>({ring:b.points,holes:b.holes,...bounds(b.points)}));
 const blocked=(x,z,r)=>terrain.wet(x,z)||obstacles.some(b=>x+r>=b.minX&&x-r<=b.maxX&&z+r>=b.minZ&&z-r<=b.maxZ&&[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(([a,c])=>insideBuilding(a,c,b.ring,b.holes)));
 const landmarks=[], mem=new Map();
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)}});
 try{
  const progress=createProgress(landmarks);
  assert.deepEqual(appendAi2DiscoveryTargets(landmarks,world,blocked,null),[]);
  const added=appendAi2DiscoveryTargets(landmarks,world,blocked,terrain);
  assert(added.length>0,'No eligible Ai2 discoveries on the actual map');
  for(const p of added){
   assert.equal(p.elevationEvidence.verticalDatum,'NAVD88');
   assert(!blocked(p.x,p.z,1));assert(Number.isFinite(p.observation.groundElevationMetres));
   progress.update(.1,p);progress.update(.1,p);
  }
  assert.equal(progress.state.xp,added.length*100);
  assert.equal(progress.state.cash,added.length*25);
  assert.equal(createProgress(landmarks).state.visited.length,added.length);
  assert.deepEqual(appendAi2DiscoveryTargets(landmarks,world,blocked,terrain),[]);
  console.log('Eligible Ai2 checkpoints against source OSM/DEM (without runtime supplements):',added.map(p=>p.osmId));
 }finally{if(original)Object.defineProperty(globalThis,'localStorage',original);else delete globalThis.localStorage}
});
