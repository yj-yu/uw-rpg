import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {validateTerrainDataset} from '../systems/terrain.js';

// Verify the existing Seattle producer's modeled levels without treating them
// as gauge readings or introducing a second seasonal interpolation algorithm.
function verifyWaterLevelPolicy(terrain,fresh){
 const p=terrain.waterLevelPolicy;
 if(p===undefined&&!fresh)return;
 if(!p||p.version!==1||p.kind!=='seasonal-model'||p.otherWaterbodies!=='lake-washington-model'||
    typeof p.asOf!=='string'||!/(?:Z|\+00:00)$/.test(p.asOf)||
    !Number.isFinite(Date.parse(p.asOf))||typeof terrain.generatedAt!=='string'||
    !Number.isFinite(Date.parse(terrain.generatedAt))||Date.parse(p.asOf)>Date.parse(terrain.generatedAt)||
    !Number.isFinite(p.lakeWashingtonM)||p.lakeWashingtonM<5.105||p.lakeWashingtonM>5.715||
    p.lakeUnionM!==5.669)
  throw Error('Invalid Seattle water level policy provenance');
 for(const w of terrain.water){
  if(typeof w.name!=='string')throw Error('Invalid Seattle water level policy name');
  const name=w.name.toLowerCase();
  const expected=name.includes('lake union')||name.includes('portage')?p.lakeUnionM:p.lakeWashingtonM;
  if(w.level!==expected)throw Error('Seattle water polygon disagrees with level policy');
 }
}

function verifyHydrographyExtent(terrain){
 const [lon,lat]=terrain.origin,[south,west,north,east]=terrain.bounds;
 const sx=111320*Math.cos(lat*Math.PI/180),sz=110574;
 const x0=(west-lon)*sx,x1=(east-lon)*sx,z0=(lat-north)*sz,z1=(lat-south)*sz;
 // import_terrain.py clips NHD before converting to local meters and rounds
 // to millimeters. Allow rounding only, not displaced/off-map geometry.
 const epsilon=.001;
 const within=([x,z])=>x>=x0-epsilon&&x<=x1+epsilon&&z>=z0-epsilon&&z<=z1+epsilon;
 for(const p of terrain.water){
  if(!p.outer.every(within)||!p.holes.every(h=>h.every(within)))
   throw Error('NHD water polygon outside Seattle bounds');
 }
 for(const w of terrain.waterways){
  if(!w.points.every(within))throw Error('NHD flowline outside Seattle bounds');
  const first=w.points[0];
  if(!w.points.some(p=>p[0]!==first[0]||p[1]!==first[1]))
   throw Error('Collapsed NHD flowline');
 }
}

// Use the same KAIST-derived Seattle terrain adapter as the browser.
// Publication adds the existing high-resolution policy and checks provenance
// emitted by tools/dem_raster.py and tools/nhd_query.py; no new survey claims.
export function verifyPublishData(world,terrain,{fresh=false}={}){
 validateTerrainDataset(terrain);
 verifyWaterLevelPolicy(terrain,fresh);
 verifyHydrographyExtent(terrain);
 for(const field of ['origin','bounds']){
  if(JSON.stringify(world?.[field])!==JSON.stringify(terrain[field]))
   throw Error('Seattle world/terrain '+field+' mismatch');
 }
 const g=terrain.grid;
 if(g.nx<500||g.nz<500||g.dx>4.01||g.dz>4.01)
  throw Error('Expected approximately 4 m Seattle output grid');
 const raster=terrain.demRaster;
 if(fresh||raster!==undefined){
  if(!raster||raster.horizontalCRS!=='EPSG:4326'||raster.rowOrder!=='north-to-south, west-to-east')
   throw Error('Invalid DEM raster provenance');
  for(const field of ['requestedSize','actualSize']){
   // Older verified imports predate the explicit dimensions. Fresh imports
   // must contain both; never accept contradictory metadata.
   if(!fresh&&raster[field]===undefined)continue;
   if(!Array.isArray(raster[field])||raster[field].length!==2||
      raster[field][0]!==g.nx||raster[field][1]!==g.nz)
    throw Error('DEM raster '+field+' disagrees with grid');
  }
  // Recheck the producer's raw GeoTIFF provenance after serialization and
  // before Pages. The upstream campus builders likewise use a fixed
  // north-to-south grid; UW keeps its own USGS affine and coverage policy.
  if(fresh||raster.affine!==undefined||raster.bounds!==undefined){
   const tr=raster.affine, extent=raster.bounds;
   const vector=(a,n)=>Array.isArray(a)&&a.length===n&&Array.from(a).every(Number.isFinite);
   if(!vector(tr,6)||!vector(extent,4)||tr[0]<=0||tr[4]>=0||tr[1]!==0||tr[3]!==0)
    throw Error('Invalid DEM raster affine provenance');
   const [lon,lat]=terrain.origin,[south,west,north,east]=terrain.bounds;
   const sx=111320*Math.cos(lat*Math.PI/180),sz=110574;
   const expected=[west,south,east,north];
   const actual=[tr[2],tr[5]+tr[4]*g.nz,tr[2]+tr[0]*g.nx,tr[5]];
   for(let i=0;i<4;i++){
    const scale=i%2===0?sx:sz;
    if(Math.abs(actual[i]-expected[i])*scale>=.20||
       Math.abs(extent[i]-actual[i])*scale>=.001)
     throw Error('DEM raster affine extent mismatch');
   }
   // The importer rounds pixel centers to millimeters and spacing to 0.1 mm.
   // Checking both extents independently allows a sub-cell translation or
   // scale mismatch even when each fits the geographic tolerance. Recompute
   // the rendered grid from the raw affine with the producer's precision.
   const derived=[(tr[2]+tr[0]*.5-lon)*sx,(lat-(tr[5]+tr[4]*.5))*sz,tr[0]*sx,-tr[4]*sz];
   const serialized=[g.x,g.z,g.dx,g.dz];
   if(serialized.some((v,i)=>Math.abs(v-derived[i])>(i<2?.000501:.0000501)))
    throw Error('DEM raster affine disagrees with serialized grid');
  }
  if(fresh||raster.originalValidFraction!==undefined||raster.interpolatedCells!==undefined||
     raster.interpolationSearchPixels!==undefined){
   const fraction=raster.originalValidFraction,count=raster.interpolatedCells,total=g.nx*g.nz;
   if(!Number.isFinite(fraction)||fraction<.90||fraction>1||
      !Number.isSafeInteger(count)||count<0||count>total||
      Math.abs(fraction-(total-count)/total)>1e-9||
      raster.interpolationSearchPixels!==32)
    throw Error('Invalid DEM raster coverage provenance');
  }
 }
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
