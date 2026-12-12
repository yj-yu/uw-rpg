import {terrainClip} from './landcover.js';
import {bindTerrainCloudShadow} from './seattle-sky.js';
import {appendStreetTriangles,mappedRoadWidth} from './streets.js';
// Shared USGS DEM sampler and Washington Ecology NHD hydrography renderer.
// The NW/NE/SW and NE/SW/SE split follows Three.js PlaneGeometry and
// the diagonal used by KAIST campus-surface-mesh.js (yj-yu/kaist-rpg).
// Use the exact rendered triangle for walking, road and building placement.
export function triangleHeight(g, values, px, pz){
 const {nx,nz,x,z,dx,dz}=g;
 const u=Math.max(0,Math.min(nx-1,(px-x)/dx)),v=Math.max(0,Math.min(nz-1,(pz-z)/dz));
 const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),a=u-i,b=v-j,k=j*nx+i;
 const nw=values[k],ne=values[k+1],sw=values[k+nx],se=values[k+nx+1];
 return a+b<=1?nw+(ne-nw)*a+(sw-nw)*b:se+(sw-se)*(1-a)+(ne-se)*(1-b);
}
// Array.every skips missing slots. Check all indices before sampling.
function denseEvery(values,check){
 if(!Array.isArray(values))return false;
 for(let i=0;i<values.length;i++)if(!Object.hasOwn(values,i)||!check(values[i]))return false;
 return true;
}
function validFlowlinePoints(points){
 return Array.isArray(points)&&points.length>=2&&denseEvery(points,p=>Array.isArray(p)&&p.length===2&&denseEvery(p,Number.isFinite));
}
export function validateGrid(g){
 if(!g||!Number.isInteger(g.nx)||!Number.isInteger(g.nz)||g.nx<2||g.nz<2||
    ![g.x,g.z,g.dx,g.dz].every(Number.isFinite)||g.dx<=0||g.dz<=0||
    !Array.isArray(g.heights)||g.heights.length!==g.nx*g.nz||
    !denseEvery(g.heights,h=>Number.isFinite(h)&&h>=-100&&h<=300))throw Error('Invalid Seattle DEM');
}
// Shared publication/runtime contract for the real Seattle world. Keep the
// low-level KAIST-derived mesh usable with small synthetic test grids.
export function verifyWorldTerrainCompatibility(world,terrain){
 // Compare actual finite coordinates rather than JSON serialization, which
 // collapses NaN, Infinity and sparse array slots to null. Both snapshots
 // must contain an explicit georeference before sharing the terrain mesh.
 for(const [field,length] of [['origin',2],['bounds',4]]){
  const a=world?.[field],b=terrain?.[field];
  if(a?.length!==length||b?.length!==length||
     !denseEvery(a,Number.isFinite)||!denseEvery(b,Number.isFinite)||
     a.some((value,i)=>value!==b[i]))
   throw Error('Seattle world/terrain '+field+' mismatch');
 }
 const [lon,lat]=world.origin,[south,west,north,east]=world.bounds;
 if(!(south<lat&&lat<north&&west<lon&&lon<east&&south>=-90&&north<=90&&west>=-180&&east<=180))
  throw Error('Invalid Seattle terrain bounds');
 const g=terrain?.grid;
 if(!g||!Number.isInteger(g.nx)||!Number.isInteger(g.nz)||g.nx<500||g.nz<500||
    !Number.isFinite(g.dx)||!Number.isFinite(g.dz)||g.dx<=0||g.dz<=0||g.dx>4.01||g.dz>4.01)
  throw Error('Expected approximately 4 m Seattle output grid');
}

// Reuse the existing UW publication extent guard at runtime as well. It
// validates the independent NHD inventory, not optional OSM overlays.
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

// Promote the existing Seattle CI extent checks into the runtime adapter.
// Pixel centers are half a cell inside the geographic bounds. Never accept
// another datum or a shifted/reversed grid merely because its array is valid.
export function validateTerrainDataset(data,{fresh=false}={}){
 const g=data?.grid;validateGrid(g);
 const origin=data.origin,bounds=data.bounds;
 if(!Array.isArray(origin)||origin.length!==2||!denseEvery(origin,Number.isFinite)||
    !Array.isArray(bounds)||bounds.length!==4||!denseEvery(bounds,Number.isFinite))throw Error('Invalid Seattle terrain georeference');
 const [lon,lat]=origin,[south,west,north,east]=bounds;
 if(!(south<lat&&lat<north&&west<lon&&lon<east&&south>=-90&&north<=90&&west>=-180&&east<=180))throw Error('Invalid Seattle terrain bounds');
 const scale=111320*Math.cos(lat*Math.PI/180);
 const pairs=[[g.x-g.dx/2,(west-lon)*scale],[g.x+(g.nx-.5)*g.dx,(east-lon)*scale],
  [g.z-g.dz/2,(lat-north)*110574],[g.z+(g.nz-.5)*g.dz,(lat-south)*110574]];
 if(pairs.some(([a,b])=>Math.abs(a-b)>=.3))throw Error('Seattle DEM grid extent mismatch');
 if(g.verticalDatum!=='NAVD88'||data.waterLevelDatum!=='NAVD88')throw Error('Seattle terrain and water levels must use NAVD88');
 const point=p=>Array.isArray(p)&&p.length===2&&denseEvery(p,Number.isFinite);
 // Reuse the translated triangle-fan area check from KAIST
 // campus-surface-mesh.js (blob 3586ccb62d9d28436bc0ba0078d309ef1946ca07).
 // This rejects collapsed rings; it is not a full polygon topology audit.
 const ring=r=>{
  if(!Array.isArray(r)||r.length<4||!denseEvery(r,point)||
     r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1])return false;
  const a=r[0];let twiceArea=0;
  for(let i=1;i+1<r.length;i++)
   twiceArea+=(r[i][0]-a[0])*(r[i+1][1]-a[1])-(r[i][1]-a[1])*(r[i+1][0]-a[0]);
  return Number.isFinite(twiceArea)&&Math.abs(twiceArea)>1e-10;
 };
 if(!denseEvery(data.water,p=>p&&Number.isFinite(p.level)&&ring(p.outer)&&denseEvery(p.holes,ring)))throw Error('Invalid Seattle NHD water polygon or level');
 if(!['Lake Washington','Lake Union'].every(name=>data.water.some(p=>p.name===name)))throw Error('Missing Seattle lake polygons');
 if(!denseEvery(data.waterways,w=>w&&validFlowlinePoints(w.points)&&(w.width==null||(Number.isFinite(w.width)&&w.width>0))))throw Error('Invalid Seattle waterway centerline');
 verifyHydrographyExtent(data);
 verifyWaterLevelPolicy(data,fresh);
}
// Reuse the KAIST-derived terrain triangle clipper and road fan for NHD/OSM
// centerline ribbons. Widths remain visual estimates, not surveyed banks.
// Bounded miter joins directly adapted from KAIST campus-roads.js
// (blob 5cb227c85e1e7312c2d4a200917fa165273721f0), using the donor's
// unit segment normals and 1.85 cap instead of a length-weighted tangent.
// Deduplicate against the last retained station. Width remains cartographic.
// KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
// excludes r.tu from surface geometry. Apply that same rule to the Seattle
// OSM waterway overlay: a tunnel/culvert is not an exposed surface. NHD
// remains an independent inventory; this does not infer underground NHD segments.
// Reuse the existing UW street width parser for explicit metric/imperial tags.
export function osmWaterwayLines(ways){
 // The OSM overlay is optional; a malformed way must not discard a valid
 // USGS DEM and independent NHD inventory. Reuse the dense coordinate guard
 // from this adapter rather than synthesizing missing vertices.
 return (Array.isArray(ways)?ways:[]).filter(w=>{
  if(!w||!validFlowlinePoints(w.points)||!w.points.some(p=>p[0]!==w.points[0][0]||p[1]!==w.points[0][1]))return false;
  const t=w.tags||{};
  // Both upstream road engines skip their r.tu segments. Extend the same
  // surface-only rule to explicit buried/pressurised Seattle OSM courses.
  // Negative layer alone does not mean buried; partial covers do not give
  // enough geometry to determine which portion is hidden.
  // https://wiki.openstreetmap.org/wiki/Key:waterway
  // https://wiki.openstreetmap.org/wiki/Key:covered
  return (!t.tunnel||t.tunnel==='no')&&
   !['underground','underwater'].includes(t.location)&&
   t.waterway!=='pressurised'&&t.man_made!=='pipeline'&&t.covered!=='yes';
 }).map(w=>{
  const t=w.tags||{},width=mappedRoadWidth(t.width);
  return {name:t.name||t.waterway||'OSM waterway',ftype:['canal','ditch'].includes(t.waterway)?336:460,order:1,width:width?Math.max(.5,Math.min(12,width)):undefined,intermittent:t.intermittent==='yes'||(!!t.seasonal&&t.seasonal!=='no'),points:w.points};
 });
}
export function flowlineSides(points,width){
 // Keep the KAIST ribbon's unit axes and bounded miter joins, but compute
 // each retained segment length once (also used for duplicate rejection).
 const pts=[],axes=[];
 for(const p of points){
  const last=pts.at(-1);
  if(!last){pts.push(p);continue;}
  const dx=p[0]-last[0],dz=p[1]-last[1],len=Math.hypot(dx,dz);
  if(!(len>1e-5))continue;
  axes.push([dx/len,dz/len]);pts.push(p);
 }
 if(pts.length<2)return [];
 const joins=pts.map((v,i)=>{
  const a=axes[Math.max(0,i-1)],b=axes[Math.min(axes.length-1,i)],sum=[-a[1]-b[1],a[0]+b[0]],n=Math.hypot(...sum);
  if(n<0.02)return [-b[1],b[0]];
  const unit=[sum[0]/n,sum[1]/n],scale=Math.min(1.85,1/Math.max(0.01,-unit[0]*b[1]+unit[1]*b[0]));
  return [unit[0]*scale,unit[1]*scale];
 });
 const edge=(i,offset)=>[pts[i][0]+joins[i][0]*offset,pts[i][1]+joins[i][1]*offset];
 return pts.map((v,i)=>[edge(i,width/2),edge(i,-width/2)]);
}
export function appendFlowlineSurface(dest,points,width,surfaceHeight,drape){
 const sides=flowlineSides(points,width);
 for(let i=1;i<sides.length;i++){
  let [a,b]=sides[i-1],[c,d]=sides[i];
  // The KAIST miter fallback chooses the outgoing normal at an almost
  // reversed station. Viewed from the incoming segment that pair is flipped.
  // Orient each end against its own segment before emitting the two convex
  // triangles; otherwise they cross and leave a triangular gap in the ribbon.
  // Keep the donor join positions and the original mapped centerline.
  const dx=(c[0]+d[0]-a[0]-b[0])*.5,dz=(c[1]+d[1]-a[1]-b[1])*.5;
  const side=(p,q)=>dx*(p[1]-q[1])-dz*(p[0]-q[0]);
  if(side(a,b)<0)[a,b]=[b,a];
  if(side(c,d)<0)[c,d]=[d,c];
  appendStreetTriangles(dest,[a,b,c],surfaceHeight,0,drape);
  appendStreetTriangles(dest,[b,d,c],surfaceHeight,0,drape);
 }
}
// Directly adapt the SNU index.html buildingAt bounding-box grid and gkey
// (blob afb560a86fe8133c54b4bc217871c47309a678e9). UW uses 128 m cells for
// larger NHD polygons. Preserve source order, exact ring/hole tests and
// original NAVD88 levels; the grid is only a broad-phase filter.
export function makeWaterLookup(polygons){
 // SNU's original ray crossing expression, shared by single-point and
 // raster-row queries. Retain its strict boundary comparison and parity.
 const crossing=(a,b,z)=>(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0];
 const ring=(px,pz,p)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>pz)!=(b[1]>pz)&&px<crossing(a,b,pz))yes=!yes}return yes};
 // Reuse the KAIST scalar footprint bounds scan already used by waterBounds.
 const holes=new Map(polygons.map(p=>[p,p.holes.map(h=>ringBounds(h))]));
 const inBounds=(b,x,z)=>x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ;
 const contains=(p,px,pz,test=ring)=>inBounds(p,px,pz)&&test(px,pz,p.outer)&&!p.holes.some((h,i)=>inBounds(holes.get(p)[i],px,pz)&&test(px,pz,h));
 const GRID=128,bgrid=new Map();const gkey=(x,z)=>Math.floor(x/GRID)+","+Math.floor(z/GRID);
 let fallback=false;
 for(const p of polygons){
  const x0=Math.floor(p.minX/GRID),x1=Math.floor(p.maxX/GRID),z0=Math.floor(p.minZ/GRID),z1=Math.floor(p.maxZ/GRID);
  // Linear fallback retains source order and exact first-match semantics.
  if(![x0,x1,z0,z1].every(Number.isSafeInteger)||x1<x0||z1<z0||(x1-x0+1)*(z1-z0+1)>4096){
   fallback=true;bgrid.clear();break;
  }
  for(let gx=x0;gx<=x1;gx++)for(let gz=z0;gz<=z1;gz++){const k=gx+","+gz;if(!bgrid.has(k))bgrid.set(k,[]);bgrid.get(k).push(p);}
 }
 const candidates=(x,z)=>fallback?polygons:bgrid.get(gkey(x,z));
 const lookup=(x,z)=>candidates(x,z)?.find(p=>contains(p,x,z));
 // Seattle's 4 m mesh samples hundreds of x positions at each fixed z.
 // Cache the SAME SNU ray crossings per ring for just this row, then count
 // crossings strictly to the right using an upper-bound binary search.
 // This is an adapter optimization, not a new shoreline or depth model.
 lookup.forRow=z=>{
  const cache=new Map();
  const rowRing=(x,_,p)=>{
   let xs=cache.get(p);
   if(!xs){
    xs=[];
    for(let i=0,j=p.length-1;i<p.length;j=i++){
     const a=p[i],b=p[j];
     if((a[1]>z)!=(b[1]>z))xs.push(crossing(a,b,z));
    }
    xs.sort((a,b)=>a-b);cache.set(p,xs);
   }
   let lo=0,hi=xs.length;
   while(lo<hi){const mid=Math.floor((lo+hi)/2);if(xs[mid]<=x)lo=mid+1;else hi=mid;}
   return (xs.length-lo)%2===1;
  };
  return x=>candidates(x,z)?.find(p=>contains(p,x,z,rowRing));
 };
 return lookup;
}

// Directly reuse KAIST world.js footprint bounds scan (blob 7439aae59643f36aadf3500bd5414c21cdcf3677).
// NHD shoreline rings can exceed the JavaScript spread argument limit.
function ringBounds(ring){
 let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity; for (const q of ring) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); minz = Math.min(minz, q[1]); maxz = Math.max(maxz, q[1]); }
 return {minX:minx,maxX:maxx,minZ:minz,maxZ:maxz};
}
export function waterBounds(p){
 return {...p,level:Number.isFinite(p.level)?p.level:5.1,...ringBounds(p.outer)};
}
// Scalar bounds scan adapted from KAIST world.js (blob 7439aae59643f36aadf3500bd5414c21cdcf3677).
// The validated DEM can contain hundreds of thousands of vertices.
export function elevationRange(heights){
 let minH=Infinity,maxH=-Infinity;
 for(const h of heights){minH=Math.min(minH,h);maxH=Math.max(maxH,h);}
 return [minH,maxH];
}
// Maintainer-authorized SNU render.js patchWater (blob 7edacae90832876e0f3bc5d11e8c11bf7f62ae1e).
// Reuse its directional sky gradient in the existing Three r160 standard material.
// This is an artistic surface reflection, not bathymetry or a measured optical model.
const waterSkyBindings=new WeakMap();
export function bindWaterSky(material,sky){
 const keys={uwWaterTop:'top',uwWaterHor:'hor',uwWaterHaze:'uSunHaze',uwWaterScat:'uScat',uwWaterSun:'sunDir',uwWaterTwilight:'uTwilightNight'};
 if(!sky||!Object.values(keys).every(key=>sky[key]&&Object.hasOwn(sky[key],'value')))return false;
 // Like SNU's gwWater material marker, bind each material only once.
 // A repeated wrapper would declare the same GLSL symbols twice. The live
 // uniform objects belong to one sky instance; a new sky needs a new material.
 const bound=waterSkyBindings.get(material);
 if(bound)return Object.values(keys).every(key=>bound[key]===sky[key]);
 // Pin the uniform wrappers at binding time, not the caller's mutable map.
 const binding=Object.fromEntries(Object.values(keys).map(key=>[key,sky[key]]));
 const previous=material.onBeforeCompile,previousKey=material.customProgramCacheKey,cacheKey=previousKey.call(material);
 material.onBeforeCompile=function(shader,renderer){
  previous?.call(this,shader,renderer);
  const marker='#include <opaque_fragment>';
  if(!shader.fragmentShader.includes(marker))return;
  for(const [name,key] of Object.entries(keys))shader.uniforms[name]=binding[key];
  shader.fragmentShader='uniform vec3 uwWaterTop,uwWaterHor,uwWaterHaze,uwWaterSun;\nuniform float uwWaterScat,uwWaterTwilight;\n'+shader.fragmentShader.replace(marker,`
    // Match Three r160's standard-material view direction for both camera types.
    vec3 uwView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);
    vec3 uwR = inverseTransformDirection(reflect(-uwView, normal), viewMatrix);
    float uwRy = clamp(uwR.y, 0.0, 1.0);
    // Keep the reflection's base gradient aligned with the SNU Seattle sky.
    // Use solar twilight, not weather- and moon-attenuated star visibility.
    float uwS = clamp(dot(uwR, uwWaterSun), 0.0, 1.0);
    vec3 uwHz = mix(uwWaterHor, uwWaterHaze, uwWaterScat * pow(uwS, 4.5));
    vec3 uwSkyR = mix(uwHz, uwWaterTop, pow(uwRy, 0.46));
    uwSkyR = mix(uwSkyR, uwHz * 1.06 + vec3(0.028), pow(1.0 - uwRy, 8.0) * (1.0 - uwWaterTwilight * 0.75) * 0.55);
    uwSkyR += uwWaterHaze * uwWaterScat * (pow(uwS, 3.0) * 0.22 + pow(uwS, 14.0) * 0.18) * (1.0 - uwRy * 0.85);
    if (uwR.y < 0.0) uwSkyR = mix(uwHz, uwHz * 0.85, clamp(-uwR.y * 4.0, 0.0, 1.0));
    float uwF = pow(1.0 - clamp(dot(uwView, normal), 0.0, 1.0), 5.0);
    outgoingLight = mix(outgoingLight, uwSkyR, 0.08 + 0.52 * uwF);
    #include <opaque_fragment>`);
 };
 // SNU patchWater delegates to the previous cache-key function on every
 // lookup. Preserve that behavior for changing upstream shader variants.
 // Three's default key is onBeforeCompile.toString(); after wrapping it
 // would describe only our common hook, losing the original hook identity.
 material.customProgramCacheKey=function(){
  const liveKey=previousKey.call(this);
  const key=liveKey===this.onBeforeCompile.toString()?cacheKey:JSON.stringify([cacheKey,liveKey]);
  return key+'|uw-snu-water-sky-v3';
 };
 waterSkyBindings.set(material,binding);
 material.needsUpdate=true;
 return true;
}
// Preserve mapped intermittent/seasonal courses but do not present them as
// permanent water. https://wiki.openstreetmap.org/wiki/Key:intermittent
// Reuse the KAIST-derived ribbon and terrain clipper for both materials.
// Channel width and neutral earth colour are schematic; no flow or bed survey.
export function waterwayOverlays(lines,height,waterAt,drape){
 const stream={position:[],uv:[],index:[]},channel={position:[],uv:[],index:[]};
 const surface=offset=>(px,pz)=>{const lake=waterAt(px,pz);return lake?lake.level-.02:height(px,pz)+offset;};
 const streamHeight=surface(.14);
 // Keep the schematic channel on the existing DEM-derived terrain surface,
 // including submerged sections. Raising it to lake level creates an
 // artificial strip above the bed at shore crossings. Never imply bathymetry.
 const channelHeight=(px,pz)=>{
  const ground=height(px,pz)+.025,lake=waterAt(px,pz);
  return lake?Math.min(ground,lake.level-.02):ground;
 };
 for(const line of lines){
  const numericOrder=Number(line.order);
  const order=Number.isFinite(numericOrder)?Math.max(1,Math.min(8,numericOrder)):1;
  const width=Number(line.width)||(line.ftype===336?2.8:Math.min(5,.65*Math.pow(1.65,order-1)));
  const intermittent=line.intermittent===true;
  appendFlowlineSurface(intermittent?channel:stream,line.points,width,intermittent?channelHeight:streamHeight,drape);
 }
 return {stream,channel};
}
// Reuse the existing Pages raster provenance contract before allocating a
// KAIST-derived terrain mesh. Older verified snapshots may omit metadata.
export function verifyDemRasterProvenance(terrain,{fresh=false}={}){
 const g=terrain.grid;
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
  // The Seattle importer decodes the raw band into metres before sampling.
  // SNU/KAIST tools/build_campus.py decode Terrarium samples to physical
  // heights too; keep their invariant, but retain the USGS GeoTIFF metadata.
  // Old published snapshots predate these three fields. New imports and
  // any snapshot declaring one field must supply a consistent complete set.
  const bandFields=['sourceBandScale','sourceBandOffset','sourceBandUnit'];
  if(fresh||bandFields.some(field=>Object.hasOwn(raster,field))){
   const scale=raster.sourceBandScale,offset=raster.sourceBandOffset,unit=raster.sourceBandUnit;
   if(!bandFields.every(field=>Object.hasOwn(raster,field))||
      !Number.isFinite(scale)||scale<=0||!Number.isFinite(offset)||
      !(unit===null||unit===''||(typeof unit==='string'&&
        ['m','meter','meters','metre','metres'].includes(unit.trim().toLowerCase()))))
    throw Error('Invalid DEM raster elevation band provenance');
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
}

// Keep Washington Ecology source identity checks identical in Pages and
// runtime. Run on original NHD parts, never on the appended OSM overlay.
export function verifyNhdProvenance(terrain,{fresh=false}={}){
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
}

export function terrainFlowlines(data,osmWays=[]){
 // Validate the original USGS/NHD payload before optional OSM lines are
 // appended. Missing NHD must not be disguised by a valid OSM inventory.
 // OSM ways can extend beyond the clipped NHD extent; the existing KAIST
 // terrain triangle clipper trims their rendered ribbons later.
 validateTerrainDataset(data);
 return [...data.waterways,...osmWaterwayLines(osmWays)];
}
export function makeTerrain(T,scene,data,skyUniforms,osmWays=[]){
 const lines=terrainFlowlines(data,osmWays);
 verifyDemRasterProvenance(data);
 verifyNhdProvenance(data);
 const g=data.grid,{nx,nz,dx,dz,x,z,heights}=g;
 const polygons=(data.water||[]).map(waterBounds);
 const waterAt=makeWaterLookup(polygons);
 const wet=(px,pz)=>!!waterAt(px,pz);
 // Lower only wet grid vertices for a visible water surface. This is not
 // measured bathymetry. The same vertex buffer drives the collision sampler.
 const surface=new Float32Array(nx*nz),wetNodes=new Uint8Array(nx*nz);
 for(let j=0;j<nz;j++){
  const waterInRow=waterAt.forRow(z+j*dz);
  for(let i=0;i<nx;i++){
   const k=j*nx+i,w=waterInRow(x+i*dx);
   wetNodes[k]=w?1:0;surface[k]=w?Math.min(heights[k],w.level-.7):heights[k];
  }
 }
 const height=(px,pz)=>triangleHeight(g,surface,px,pz);
 // Keep the existing flat preview intact until all DEM and water meshes are
 // ready. Follow SNU render.js's build-before-publish/dispose-old pattern
 // (blob e0679459056295355aa10351d13bae1f41f12089), retaining UW's geometry.
 const meshes=[],resources=new Set();
 const own=resource=>{resources.add(resource);return resource;};
 try{
 const geo=own(new T.PlaneGeometry(dx*(nx-1),dz*(nz-1),nx-1,nz-1));geo.rotateX(-Math.PI/2);geo.translate(x+dx*(nx-1)/2,0,z+dz*(nz-1)/2);
 const pos=geo.attributes.position,colors=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++)pos.setY(i,surface[i]);
 geo.computeVertexNormals();
 // Reuse the SNU index.html scratch-vector pattern (blob afb560a86fe8133c54b4bc217871c47309a678e9).
 const normals=geo.attributes.normal,sun=new T.Vector3(-.42,.82,.38).normalize(),n=new T.Vector3();
 const [minH,maxH]=elevationRange(heights),span=Math.max(1,maxH-minH);
 const low=new T.Color(0x617b58),mid=new T.Color(0x789568),high=new T.Color(0x98a27b),c=new T.Color();
 for(let i=0;i<pos.count;i++){
  const px=pos.getX(i),pz=pos.getZ(i),h=pos.getY(i);n.set(normals.getX(i),normals.getY(i),normals.getZ(i));
  const t=Math.max(0,Math.min(1,(h-minH)/span));c.copy(t<.55?low:mid).lerp(t<.55?mid:high,t<.55?t/.55:(t-.55)/.45);
  const shade=.58+.42*Math.max(0,n.dot(sun)),noise=.975+.025*Math.sin(px*.09+Math.cos(pz*.04))*Math.cos(pz*.07);
  if(wetNodes[i])c.set(0x536b70);
  // Write directly to the existing typed buffer, as in SNU index.html's
  // particle update (blob afb560a86fe8133c54b4bc217871c47309a678e9).
  const k=i*3;colors[k]=c.r*shade*noise;colors[k+1]=c.g*shade*noise;colors[k+2]=c.b*shade*noise;
 }
 geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.computeBoundingSphere();const groundMaterial=own(new T.MeshStandardMaterial({vertexColors:true,roughness:1}));bindTerrainCloudShadow(T,groundMaterial,skyUniforms);const ground=new T.Mesh(geo,groundMaterial);ground.name='USGS 3DEP bare-earth terrain';meshes.push(ground);
 const waterMat=own(new T.MeshStandardMaterial({color:0x396c80,roughness:.32,metalness:.08,side:T.DoubleSide}));
 bindWaterSky(waterMat,skyUniforms);
 const makePath=(points,shape)=>{points.forEach(([a,b],i)=>i?shape.lineTo(a,-b):shape.moveTo(a,-b));shape.closePath();return shape};
 for(const p of polygons){const s=makePath(p.outer,new T.Shape());for(const h of p.holes)s.holes.push(makePath(h,new T.Path()));const g=own(new T.ShapeGeometry(s));g.rotateX(-Math.PI/2);const m=new T.Mesh(g,waterMat);m.position.y=p.level;m.name=p.name||'NHD waterbody';meshes.push(m)}
 // Flowline widths are cartographic approximations; centreline geometry is from WA Ecology NHD.
 const drape=terrainClip([x,z,x+dx*(nx-1),z+dz*(nz-1)],geo);
 const {stream,channel}=waterwayOverlays(lines,height,waterAt,drape);
 const addOverlay=(bin,material,name)=>{
  if(!bin.index.length)return;
  const g=own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(bin.position,3));g.setIndex(bin.index);g.computeVertexNormals();g.computeBoundingSphere();const mesh=new T.Mesh(g,material);mesh.name=name;meshes.push(mesh);
 };
 addOverlay(stream,waterMat,'Washington Ecology NHD and OSM centerline surfaces (estimated widths)');
 if(channel.index.length)addOverlay(channel,own(new T.MeshStandardMaterial({color:0x77745b,roughness:1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})),'OSM intermittent/seasonal channel (schematic, flow unverified)');
 const defaultLevel=polygons.find(p=>/lake washington/i.test(p.name))?.level??5.1;
 for(const mesh of meshes)scene.add(mesh);
 return {height,wet,waterAt,waterLevel:defaultLevel,polygons,ground,grid:{nx,nz,dx,dz},flowlines:lines.length};
 }catch(error){
  // Remove only this attempt's meshes; shared water material is disposed once.
  for(const mesh of meshes)if(mesh.parent===scene)scene.remove(mesh);
  for(const resource of resources)resource.dispose();
  throw error;
 }
}
