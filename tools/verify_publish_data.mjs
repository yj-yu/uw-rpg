import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validateTerrainDataset,verifyDemRasterProvenance} from '../systems/terrain.js';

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
 const nhd=terrain.nhdQuery;
 for(const [layer,parts] of [['49',terrain.water],['48',terrain.waterways]]){
  const row=nhd?.[layer];
  if(fresh||nhd!==undefined){
   if(!row||!Number.isSafeInteger(row.matchedFeatures)||row.matchedFeatures<0||
      row.matchedFeatures!==row.retrievedFeatures)
    throw Error('Incomplete NHD layer '+layer+' provenance');
  }
  // Older verified snapshots predate per-part source IDs. Once any of the
  // new fields are present, require the complete contract for that layer.
  // Multiple clipped parts can legitimately share one original object ID.
  if(fresh||row?.renderedParts!==undefined||parts.some(p=>p.source!==undefined)){
   if(!row||typeof row.objectIdField!=='string'||!row.objectIdField.trim()||
      row.renderedParts!==parts.length)
    throw Error('Invalid NHD layer '+layer+' rendered part provenance');
   const ids=new Set();
   for(const part of parts){
    const source=part.source;
    if(!source||source.layer!==Number(layer)||source.objectIdField!==row.objectIdField||
       !Number.isSafeInteger(source.objectId))
     throw Error('Invalid NHD layer '+layer+' source identity');
    ids.add(source.objectId);
   }
   if(ids.size>row.retrievedFeatures)
    throw Error('NHD layer '+layer+' source identities exceed retrieved features');
  }
 }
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
