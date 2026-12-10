import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validateTerrainDataset,verifyDemRasterProvenance,verifyNhdProvenance} from '../systems/terrain.js';

// Use the same KAIST-derived Seattle terrain adapter as the browser.
// Publication adds the existing high-resolution policy and checks provenance
// emitted by tools/dem_raster.py and tools/nhd_query.py; no new survey claims.
export function verifyPublishData(world,terrain,{fresh=false}={}){
 validateTerrainDataset(terrain,{fresh});
 for(const field of ['origin','bounds']){
  if(JSON.stringify(world?.[field])!==JSON.stringify(terrain[field]))
   throw Error('Seattle world/terrain '+field+' mismatch');
 }
 const g=terrain.grid;
 if(g.nx<500||g.nz<500||g.dx>4.01||g.dz>4.01)
  throw Error('Expected approximately 4 m Seattle output grid');
 verifyDemRasterProvenance(terrain,{fresh});
 verifyNhdProvenance(terrain,{fresh});
 let min=Infinity,max=-Infinity;
 for(const h of g.heights){min=Math.min(min,h);max=Math.max(max,h);}
 return {nx:g.nx,nz:g.nz,dx:g.dx,dz:g.dz,min,max,water:terrain.water.length,flowlines:terrain.waterways.length};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const load=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url),'utf8'));
 const s=verifyPublishData(load('world'),load('terrain'),{fresh:process.argv.includes('--fresh')});
 console.log('Verified Seattle DEM:',s.nx+'x'+s.nz,s.dx+'m x '+s.dz+'m',s.min,s.max,'NAVD88');
 console.log('Verified NHD geometry:',s.water,'waterbodies,',s.flowlines,'flowlines');
}
