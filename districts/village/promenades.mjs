// University Village pedestrian realm. OSM centerlines remain authoritative.
// The zone is a review window, NOT the legal retail parcel boundary.
const CENTER=[-122.29892,47.66309], RADIUS=230;
const pedestrian=new Set(['footway','pedestrian','path']);
const paved=new Set(['paved','paving_stones','sett','concrete','concrete:plates','brick','bricks']);
// Direct material extraction from Village #35, 9a6fb943; original procedural
// pattern referenced Another Believer's CC BY-SA 4.0 photo (2024-04-06).
// No photo pixels or surveyed course orientation are implied.
const unitPavers=new Set(['paving_stones','sett','brick','bricks']);
export const isVillageUnitPaver=road=>unitPavers.has(road.tags?.surface);
// Reuse the periodic joint-distance rule of UW Quad #228's brick-relief.mjs
// (blob a57d00fda1a6cdf609ae4b7d215b529892b17e29), adapted to the existing
// Village two-course 64px tile. Color and linear relief share one mortar mask.
function paverJointDistance(x,y,size){
 const course=size/2, sx=(x+(y<course?0:course))%size, sy=y%course;
 return Math.min(sx,size-sx,sy,course-sy);
}
export function paverPixels(size=64){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const d=paverJointDistance(x,y,size);
  const grain=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)%13;
  const v=d===0?125:d===1?174:204+grain;
  data.set([v,v,v,255],4*(y*size+x));
 }
 return data;
}

// Separate linear height texture: mortar is recessed, never a raised ridge.
// The same UV repeat covers 0.24 m by 0.24 m (two staggered courses).
export function paverReliefPixels(size=64){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const d=paverJointDistance(x,y,size);
  const v=d===0?0:d===1?128:255;
  data.set([v,v,v,255],4*(y*size+x));
 }
 return data;
}


// Adapt KAIST campus-roads.js pavementMaterial (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
// sample one stable grain texel per staggered stone, fading subpixel variation.
// Village's existing 0.24 m world UV repeat contains two half-height courses.
// Shared roadGrain supplies the linear lookup; no photograph or extra geometry.
export function applyVillageStoneTone(material,grain){
 material.onBeforeCompile=shader=>{
  shader.uniforms.villageStoneGrain={value:grain};
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
   '#include <common>\nuniform sampler2D villageStoneGrain;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 tile=vMapUv*vec2(1.,2.);
   vec2 fw=max(fwidth(tile),vec2(.0001));
   tile.x+=.5*mod(floor(tile.y),2.);
   vec2 c=floor(tile);
   float fade=1.-smoothstep(.20,.98,max(fw.x,fw.y));
   float shade=texture2D(villageStoneGrain,(mod(c,251.)+.5)/256.).b-.5;
   diffuseColor.rgb*=1.+fade*shade*.26;`);
 };
 material.customProgramCacheKey=()=> 'village-stone-tone-v1';
}

// SNU textures.js ground() (blob 92d0a248717248a8267ed92c13c4f032dbdd2d0a)
// caps ground-detail anisotropy at 8. Three r160 WebGLTextures clamps the
// requested value to the GPU capability, so no shared renderer dependency.
// Keep indexed grain lookups nearest-filtered; only physical surface tiles use this.
function villageSurfaceSampling(T,texture){
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.anisotropy=8;
 return texture;
}

// Reuse the SNU ground sampler on the already imported KAIST foliage
// texture as well. Keep its shader, palette, world phase and geometry.
// The uniform texture is private to this donor material; no shared
// renderer changes or new texture allocation.
export function villageLeafMaterial(T,canvas){
 const material=leafMaterial(T,0xffffff,canvas),compile=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  const texture=shader.uniforms.leafDetail.value;
  if(texture.anisotropy!==8){
   villageSurfaceSampling(T,texture);
   texture.needsUpdate=true;
  }
 };
 return material;
}

const villagePaversByScene=new WeakMap();
function villagePaverTextures(T,scene){
 let textures=villagePaversByScene.get(scene);
 if(!textures){
  const map=new T.DataTexture(paverPixels(),64,64);
  villageSurfaceSampling(T,map);
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  const bumpMap=new T.DataTexture(paverReliefPixels(),64,64);
  villageSurfaceSampling(T,bumpMap);bumpMap.needsUpdate=true;
  const {size,bytes}=roadGrain(),grain=new T.DataTexture(bytes,size,size);
  grain.minFilter=grain.magFilter=T.NearestFilter;grain.generateMipmaps=false;
  grain.needsUpdate=true;
  textures={map,bumpMap,grain};villagePaversByScene.set(scene,textures);
 }
 return textures;
}

import {flowlineSides,triangleHeight} from '../../systems/terrain.js';
import {bindTerrainCloudShadow} from '../../systems/seattle-sky.js';
import {streetVisualWidth,appendPedestrianArea,roadGrain} from '../../systems/streets.js';
import {selectTreeLocations} from '../../systems/tree-placement.js';
import {leafMaterial} from '../../systems/tree-geometry.js';
import {walkLine,validParcelRing,drapeTriangles,colorParcelVertices,terrainClip as clipToTerrain} from '../../systems/landcover.js';
// Extracted from PR #35 (blob ef6e7ec53c14d7c15034941c15ba6106c5b79c6a).
// KAIST crossing classification; Seattle traffic islands stay in shared streets.
function villagePublicFootAccess(t){
 // Mode-specific OSM foot access overrides the general access tag.
 if(['no','private'].includes(t.foot))return false;
 if(['yes','designated','permissive','official'].includes(t.foot))return true;
 return !['private','no'].includes(t.access);
}
// Reuse KAIST campus-roads.js makeWay's footway/cycleway crossing predicate
// (blob 5cb227c85e1e7312c2d4a200917fa165273721f0) and SNU notRoad clearance.
// Seattle's mapped traffic-island footways are crossing approaches, not plazas.
// Reserve their existing way geometry for shared streets; do not infer paint.
function villageCrossing(t){
 return t.highway==='crossing'||t.footway==='crossing'||t.cycleway==='crossing'||
  t.footway==='traffic_island'||!!(t.crossing&&t.crossing!=='no');
}
// Match the shared KAIST-derived validParcelRing coordinate checks: Array.every
// skips missing slots. A broken centerline must not bridge a missing point.
const validVillagePoint=q=>Array.isArray(q)&&q.length===2&&Number.isFinite(q[0])&&Number.isFinite(q[1]);
function validVillageCenterline(points){
 if(!Array.isArray(points)||points.length<2)return false;
 for(const point of points)if(!validVillagePoint(point))return false;
 return true;
}
function isGroundTagged(t){
 return t.location!=='underground'&&t.parking!=='underground'&&
  (!t.indoor||t.indoor==='no')&&(!t.bridge||t.bridge==='no')&&
  (!t.tunnel||t.tunnel==='no')&&(!t.layer||String(t.layer)==='0')&&
  (!t.level||String(t.level)==='0');
}
export function villageCenter(world){
 if(!Array.isArray(world?.origin)||world.origin.length!==2)return null;
 const [lon,lat]=world.origin;
 if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon+122.308)>.1||Math.abs(lat-47.655)>.1)return null;
 return [(CENTER[0]-lon)*111320*Math.cos(lat*Math.PI/180),(lat-CENTER[1])*110574];
}
// The existing circular review window also bounds the complete decorative footprint.
export function inVillage(world,x,z,radius=0){
 const c=villageCenter(world);return !!c&&Number.isFinite(radius)&&radius>=0&&
  Math.hypot(x-c[0],z-c[1])+radius<=RADIUS;
}
// Reuse the existing Village #35 OSM plaza classification (9a6fb943).
export function isVillagePlaza(road){
 const t=road.tags||{},p=road.points||[];
 return t.area==='yes'&&pedestrian.has(t.highway)&&paved.has(t.surface)&&
  isGroundTagged(t)&&validClosedRing(p);
}
export function partitionVillageRoads(world){
 const remaining=[],promenades=[];
 for(const road of world.roads||[]){
  const t=road.tags||{},p=road.points||[];
  // Explicit paved materials only: unknown surfaces keep the existing street.
  // No bridges, stairs, crossings, tunnels, elevated ways or private access.
  const eligible=pedestrian.has(t.highway)&&paved.has(t.surface)&&isGroundTagged(t)&&!villageCrossing(t)&&t.footway!=='sidewalk'&&villagePublicFootAccess(t)&&(t.area!=='yes'||isVillagePlaza(road))&&validVillageCenterline(p)&&p.every(q=>inVillage(world,...q))&&p.some((q,i)=>i&&Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.05);
  (eligible?promenades:remaining).push(road);
 }
 return {remaining,promenades};
}
export function promenadeWidth(road){
 // Reuse the KAIST-derived shared Seattle width adapter, as in Village #35.
 const tags=road.tags||{};
 return streetVisualWidth({...tags,highway:pedestrian.has(tags.highway)?tags.highway:'footway'});
}
// Extracted from Village PR #35 (9a6fb943); donor flowlineSides is the
// current KAIST-derived UW implementation in systems/terrain.js (52f9ab97).
// Keep the existing height callback; reconcile full-width concrete with #198.
// Reuse the KAIST bounded join in the shared UW terrain module (#103).
// A closed OSM loop supplies its actual neighboring stations at both ends;
// padding is only for the tangent calculation, never new rendered segments.
export function promenadeSides(rows,width){
 const last=rows.length-1;
 const closed=last>2&&Math.hypot(rows[0][0]-rows[last][0],rows[0][1]-rows[last][1])<.001;
 const points=rows.map(([x,z])=>[x,z]);
 const sides=flowlineSides(closed?[points[last-1],...points,points[1]]:points,width);
 return closed?sides.slice(1,-1):sides;
}

// Share the existing KAIST-derived ribbon stations with scenery clearance.
// Keep the original 2 m subdivision and OSM endpoint coordinates.
function promenadePoints(road){
  // Shared KAIST appendPedestrianArea requires the exact closed OSM ring.
  // Do not run a centreline simplifier over a mapped area outline.
  if(road.tags?.area==='yes')return road.points;
  const p=[];
  for(const q of road.points)if(!p.length||Math.hypot(q[0]-p.at(-1)[0],q[1]-p.at(-1)[1])>.001)p.push(q);
  // The KAIST bounded-mitre adapter must receive both mapped endpoints.
  // A submillimetre trailing station can otherwise replace the true end,
  // leaving a closed walkway with mismatched start/end cross sections.
  const end=road.points.at(-1);
  if(end&&p.length){
   // Remove any trailing stations now within the existing 1 mm tolerance.
   // Keep the start; otherwise flowlineSides may discard a newly tiny leg
   // while the cumulative UV stations still include it.
   while(p.length>1&&Math.hypot(end[0]-p.at(-1)[0],end[1]-p.at(-1)[1])<=.001)p.pop();
   if(end[0]!==p.at(-1)[0]||end[1]!==p.at(-1)[1])p.push(end);
  }
  return p;
}
function promenadeRows(p){
  const rows=[[...p[0],0]];let distance=0;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),n=Math.ceil(len/2);
   for(let j=1;j<=n;j++)rows.push([a[0]+dx*j/n,a[1]+dz*j/n,distance+len*j/n]);
   distance+=len;
  }
 return rows;
}

// Adapt the existing KAIST-derived UW appendFlowlineSurface orientation guard
// (systems/terrain.js, main blob 3db1efb7c98eb3994209f9fa1f555a4cc8604192).
// At a near-reversal the outgoing miter normal flips relative to the incoming
// segment. Reorient each pair for that segment, keeping Village's existing
// diagonal, then reuse exactly the same triangles for rendering and clearance.
export function* villageRibbonFaces(sides){
 for(let i=1;i<sides.length;i++){
  let [a,b]=sides[i-1],[c,d]=sides[i];
  const dx=(c[0]+d[0]-a[0]-b[0])*.5,dz=(c[1]+d[1]-a[1]-b[1])*.5;
  const side=(p,q)=>dx*(p[1]-q[1])-dz*(p[0]-q[0]);
  if(side(a,b)<0)[a,b]=[b,a];
  if(side(c,d)<0)[c,d]=[d,c];
  yield [b,d,a];
  yield [a,d,c];
 }
}

// Use the actual Float32 position precision for both donor plaza triangles
// and clipped path strips. Double-precision slivers can collapse at the
// buffer boundary even after the KAIST clipper removes duplicate nodes.
function pavingBufferWinding(a,b,c){
 const ax=Math.fround(a[0]),az=Math.fround(a[1]);
 return (Math.fround(b[0])-ax)*(Math.fround(c[1])-az)-(Math.fround(b[1])-az)*(Math.fround(c[0])-ax);
}
// Reuse the identical KAIST clipping core already exported by UW landcover.js.
// Source blob: 4c60c67544ac3da492a296d1144c86561896028e.

// Sample the actual rendered grid (not a bilinear approximation). Three.js
// PlaneGeometry has the same NW/SW/NE diagonal used by KAIST's clipper.
export function promenadeDrape(geometry){
 const pos=geometry?.attributes?.position;
 const nx=geometry?.parameters?.widthSegments,nz=geometry?.parameters?.heightSegments;
 if(!pos||!Number.isInteger(nx)||!Number.isInteger(nz)||nx<1||nz<1||pos.count!==(nx+1)*(nz+1))return null;
 const x0=pos.getX(0),z0=pos.getZ(0),x1=pos.getX(nx),z1=pos.getZ(nz*(nx+1));
 if(![x0,z0,x1,z1].every(Number.isFinite)||!(x1>x0&&z1>z0))return null;
 // The shared KAIST clipper and triangleHeight assume the exact NE–SW
 // diagonal in every indexed Three.js PlaneGeometry cell. Coordinates alone
 // cannot detect a flipped diagonal, missing face or alternate draw topology.
 const index=geometry.index;
 if(!index||index.itemSize!==1||index.count!==nx*nz*6)return null;
 const indices=index.array,stride=nx+1;
 if(!indices||indices.length!==index.count)return null;
 for(let row=0,k=0;row<nz;row++)for(let col=0;col<nx;col++,k+=6){
  const a=row*stride+col,b=a+stride,c=b+1,d=a+1;
  if(indices[k]!==a||indices[k+1]!==b||indices[k+2]!==d||
     indices[k+3]!==b||indices[k+4]!==c||indices[k+5]!==d)return null;
 }
 const gx=(x1-x0)/nx,gz=(z1-z0)/nz;
 // The shared KAIST diagonal sampler assumes a rectangular, ordered grid.
 // Three.js constructs/translates Float32 vertices in two steps; allow
 // their rounding error, not shifted or non-finite interior coordinates.
 const tolX=Math.max(1e-6,Math.max(Math.abs(x0),Math.abs(x1),x1-x0)*2**-22);
 const tolZ=Math.max(1e-6,Math.max(Math.abs(z0),Math.abs(z1),z1-z0)*2**-22);
 // Use UW's existing KAIST-diagonal terrain sampler rather than a second
 // interpolation implementation. Snapshot only the rendered Y component:
 // the source DEM may differ from the rendered grid at water edges.
 const grid={nx:nx+1,nz:nz+1,x:x0,z:z0,dx:gx,dz:gz};
 const values=new Float64Array(pos.count);
 for(let k=0;k<pos.count;k++){
  const x=pos.getX(k),y=pos.getY(k),z=pos.getZ(k);
  if(![x,y,z].every(Number.isFinite)||
   Math.abs(x-(x0+(k%(nx+1))*gx))>tolX||
   Math.abs(z-(z0+Math.floor(k/(nx+1))*gz))>tolZ)return null;
  values[k]=y;
 }
 const subdivide=clipToTerrain([x0,z0,x1,z1],geometry);
 const contains=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=x0&&x<=x1&&z>=z0&&z<=z1;
 // The shared KAIST sampler clamps at the grid boundary for player queries.
 // Optional pavement and planting geometry must never use that extrapolation.
 // Apply the same rendered-coordinate guard as the compact ground cover.
 const height=(x,z)=>contains(x,z)?triangleHeight(grid,values,x,z):NaN;
 // Directly adapt Quad #253 (18cd7f2e, blob d2cbb6bbd2ab06dc14f46b934f920fafcf9c08f5)
 // to the already validated KAIST-diagonal grid. Do not clamp off-grid vertices.
 const n=geometry.attributes.normal;
 const normal=n?.itemSize===3&&n.count===pos.count?(x,z)=>{
  if(!contains(x,z))return null;
  const u=Math.max(0,Math.min(nx,(x-x0)/gx)),v=Math.max(0,Math.min(nz,(z-z0)/gz));
  const col=Math.min(nx-1,Math.floor(u)),row=Math.min(nz-1,Math.floor(v));
  const a=u-col,b=v-row,nw=row*stride+col,ne=nw+1,sw=nw+stride,se=sw+1;
  const sample=read=>a+b<=1
   ?read(nw)*(1-a-b)+read(ne)*a+read(sw)*b
   :read(se)*(a+b-1)+read(sw)*(1-a)+read(ne)*(1-b);
  const sx=sample(k=>n.getX(k)),sy=sample(k=>n.getY(k)),sz=sample(k=>n.getZ(k));
  const length=Math.hypot(sx,sy,sz);
  return length>0&&Number.isFinite(length)&&sy>0?[sx/length,sy/length,sz/length]:null;
 }:null;
 return {height,ground:geometry,contains,normal,split(points,emit){
  // Reject nonfinite coordinates too; retain UV payloads after x/z.
  if(!Array.isArray(points)||points.length<3||typeof emit!=='function')return false;
  for(const q of points)if(!Array.isArray(q)||q.length<2||!contains(q[0],q[1]))return false;
  subdivide(points,emit);return true;
 }};
}

// Port the terrain split from Village #35 (9a6fb943) without changing
// the integrated material strips, OSM partition or collision data.
// Reuse the Village turf rendered-coordinate DEM resampling for ribbons and plazas.
// Reject an entire face before appending any attributes when height is invalid.
export function villagePavingFace(a,b,c,sample,lift){
 const winding=pavingBufferWinding(a,b,c);if(!Number.isFinite(winding)||!winding)return null;
 const face=[];
 for(const q of winding<0?[a,b,c]:[a,c,b]){
  const x=Math.fround(q[0]),z=Math.fround(q[1]),h=sample(x,z);
  const y=Math.fround(h+lift);
  if(!Number.isFinite(h)||![x,y,z].every(Number.isFinite))return null;
  face.push([x,y,z]);
 }
 return face;
}

// Same exact rendered-XZ duplicate-face rule as villageTurfFaceIndices.
// A repeated clipped face can conceal a missing equal-area face in the
// coverage sum. Ignore only identical triangles, not merely nearby ones.
function villagePavingFaceKey(face){
 return face.map(([x,y,z])=>[Math.fround(x),Math.fround(z)].join(',')).sort().join(';');
}

export function pavingGeometry(T,roads,height,groundGeometry){
 const drape=promenadeDrape(groundGeometry);
 const bins=Array.from({length:2},()=>({pos:[],colors:[],uv:[]})),color=new T.Color();
 let bin=bins[0];
 function emitFace(a,b,c,sample,lift,seen){
  const face=villagePavingFace(a,b,c,sample,lift);if(!face)return;
  if(seen){
   const key=villagePavingFaceKey(face);
   if(seen.has(key))return;
   seen.add(key);
  }
  for(const [x,y,z] of face){
   bin.pos.push(x,y,z);bin.colors.push(color.r,color.g,color.b);
   // Derive world UVs from the same rendered coordinates as the DEM sample.
   bin.uv.push(x/.24,z/.24);
  }
 }
 function tri(a,b,c,tint,lift=.065,seen){
  if(!pavingBufferWinding(a,b,c))return;
  color.set(tint);
  const emit=(p,q,r,sample)=>emitFace(p,q,r,sample,lift,seen);
  if(drape?.split([a,b,c],cell=>{
   for(let i=1;i+1<cell.length;i++)emit(cell[0],cell[i],cell[i+1],drape.height);
  }))return;
  emit(a,b,c,height);
 }
 for(const road of roads){
  if(!validVillageCenterline(road.points)||(road.tags.area==='yes'&&!isVillagePlaza(road)))continue;
  bin=bins[isVillageUnitPaver(road)?1:0];
  const w=promenadeWidth(road),p=promenadePoints(road);
   // Extract full-width concrete from Village PR #35 (9a6fb943).
  // Match the shared KAIST-derived UW street renderer's concrete base tint.
  // OSM describes the whole surface; no mapped contrasting border is implied.
  const concrete=['concrete','concrete:plates'].includes(road.tags.surface);
  // Reuse the existing two-edge concrete/unit-paver rule for generic paved
  // ways as well. surface=paved supplies no evidence of a contrasting curb
  // or dark border. Keep the neutral aggregate material and mapped width.
  const tint=concrete?0xb6b3aa:['sett','brick','bricks'].includes(road.tags.surface)?0xada095:0xbab5aa;
  if(p.length<2)continue;
  // Port Village #35's polygon fill using the shared KAIST area renderer.
  // A 13 mm render-only bias above ribbons preserves the tagged plaza finish.
  if(road.tags.area==='yes'){
   const lift=.078,before=bin.pos.length,seen=new Set();
   // Reuse the Village turf coverage guard for the shared KAIST area fill.
   // A truthy appendPedestrianArea does not guarantee all faces survived.
   const ring=p.slice(0,-1).map(([x,z])=>new T.Vector2(x,z));
   const triangles=T.ShapeUtils.triangulateShape(ring,[]);
   const flat=new T.Float32BufferAttribute(p.flatMap(([x,z])=>[x,0,z]),3);
   const expected=villageTurfProjectedArea(flat,triangles.flat());
   if(drape&&p.every(q=>drape.contains(...q))){
    const shared={position:[],uv:[],index:[]};
    // The same source triangle may produce different fan diagonals if
    // its vertex order is reversed. Reject identical source triangles
    // before clipping as well as identical rendered faces after clipping.
    // Reuse the existing exact-face rule at the source boundary. Equal
    // area alone cannot detect two distinct overlapping source triangles.
    // KAIST's shared area renderer uses the same Three.js triangulation;
    // if its face set differs, retain the original mapped-ring fallback.
    const sourceKey=ring=>ring.map(([x,z])=>[x,z].join(',')).sort().join(';');
    const expectedSources=new Set(triangles.map(face=>sourceKey(face.map(i=>p[i]))));
    const sourceSeen=new Set();
    let unexpectedSource=false;
    const splitUnique=(ring,emit)=>{
     const key=sourceKey(ring);
     if(!expectedSources.has(key)){unexpectedSource=true;return true;}
     if(sourceSeen.has(key))return true;
     sourceSeen.add(key);return drape.split(ring,emit);
    };
    if(appendPedestrianArea(T,shared,p,road.tags,drape.height,lift,splitUnique)){
     color.set(tint);
     for(let j=0;j<shared.index.length;j+=3){
      const ids=shared.index.slice(j,j+3).map(i=>i*3);
      const [a,b,c]=ids.map(i=>[shared.position[i],shared.position[i+2]]);
      emitFace(a,b,c,drape.height,lift,seen);
     }
     const emitted=new T.Float32BufferAttribute(bin.pos.slice(before),3);
     if(!unexpectedSource&&sourceSeen.size===expectedSources.size&&
        villageTurfCoverageOK(expected,villageTurfProjectedArea(emitted)))continue;
     // Discard all partial attributes before retrying the existing per-face
     // DEM clipper. Never leave duplicated or mismatched vertex attributes.
     bin.pos.length=before;bin.colors.length=before;bin.uv.length=before/3*2;seen.clear();
    }
   }
   // Same donor triangulation fallback for path areas, incomplete shared
   // area emission or unavailable DEM. Keep mapped coordinates and materials.
   for(const [a,b,c] of triangles)tri(p[a],p[b],p[c],tint,lift,seen);
   continue;
  }
  const rows=promenadeRows(p);
  // Village #35 / KAIST flowlineSides: keep the exact two outer edges
  // and existing DEM clipping, with one finish over the full ribbon.
  const sections=promenadeSides(rows,w);
  for(const [a,b,c] of villageRibbonFaces(sections))tri(a,b,c,tint);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(bins.flatMap(b=>b.pos),3));
 g.setAttribute('color',new T.Float32BufferAttribute(bins.flatMap(b=>b.colors),3));
 g.setAttribute('uv',new T.Float32BufferAttribute(bins.flatMap(b=>b.uv),2));
 let offset=0;bins.forEach((b,i)=>{const n=b.pos.length/3;if(n)g.addGroup(offset,n,i);offset+=n;});
 g.computeVertexNormals();
 // Keep the clipped pavement lighting continuous with the terrain. Invalid
 // or off-grid faces retain all three original geometric normals.
 if(drape?.normal){
  const p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i+=3){
   const samples=[0,1,2].map(j=>drape.normal(p.getX(i+j),p.getZ(i+j)));
   if(samples.every(Boolean))for(let j=0;j<3;j++)n.setXYZ(i+j,...samples[j]);
  }
 }
 if(offset)g.computeBoundingSphere();return g;
}
// Reuse the shared KAIST-derived Seattle roadGrain and concrete tint bake
// (systems/streets.js blob 7a4d78618451df307f318694fca2464da8f60d36).
// The shared renderer repeats at 2 m; Village UVs are in 0.24 m units.
// Preserve the donor grayscale aggregate's full tonal range in 195..255.
// The former .32 scale flattened bright donor grains.
// KAIST pavementMaterial uses roadGrain.r for grayscale aggregate; G/B are
// independent shader noise, not colour. Replicate R into RGB for neutral
// albedo and the matching bump signal (upstream blob e8381281cdd71a9f1189dc2b58cec18b389bdc2e).
const villageConcreteByScene=new WeakMap();
function villageConcreteTexture(T,scene){
 let map=villageConcreteByScene.get(scene);
 if(!map){
  const {size,bytes}=roadGrain();
  const pixels=bytes.map((_value,index)=>index%4===3?255:Math.round(195+bytes[index-index%4]*(60/255)));
  map=new T.DataTexture(pixels,size,size);
  villageSurfaceSampling(T,map);
  map.repeat.set(.24/2,.24/2);map.needsUpdate=true;
  villageConcreteByScene.set(scene,map);
 }
 return map;
}

// Adapt KAIST campus-roads.js pavementMaterial (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
// reuse its 59 m world-space mottling and .12 concrete modulation, using
// the existing linear aggregate map instead of a second texture or donor photo.
// vMapUv already includes the 2 m map repeat; undo the pale aggregate bake.
// The pattern is illustrative, not a measured Seattle concrete finish.
function applyVillageAggregateTone(material){
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   #ifdef USE_MAP
    float villageMottle=clamp((texture2D(map,vMapUv*(2.0/59.0)).r-195.0/255.0)/(60.0/255.0)-.5,-.5,.5);
    diffuseColor.rgb*=1.+villageMottle*.12;
   #endif`);
 };
 material.customProgramCacheKey=()=> 'village-aggregate-tone-v2';
}

export function addVillagePaving(T,scene,promenades,height=()=>0,groundGeometry,skyUniforms=null){
 if(!promenades.length)return null;
 const g=pavingGeometry(T,promenades,height,groundGeometry);if(!g.attributes.position.count){g.dispose();return null}
 // Direct KAIST campus-roads.js pavementMaterial depth bias: keep mapped
 // paving visible against overlapping shared ground without raising the DEM.
 const surfaceOptions={vertexColors:true,roughness:.96,side:T.DoubleSide,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2};
 const plain=new T.MeshStandardMaterial(surfaceOptions);
 const units=new T.MeshStandardMaterial(surfaceOptions);
 if(g.groups.some(group=>group.materialIndex===0)){
  plain.map=villageConcreteTexture(T,scene);applyVillageAggregateTone(plain);
  // Reuse the linear KAIST aggregate as a shallow relief map, like the
  // existing unit-paver bump path. No new texture, draw batch or DEM change.
  plain.bumpMap=plain.map;plain.bumpScale=.004;
 }
 if(g.groups.some(group=>group.materialIndex===1)){
  const {map,bumpMap,grain}=villagePaverTextures(T,scene);
  units.map=map;units.bumpMap=bumpMap;units.bumpScale=.004;
  applyVillageStoneTone(units,grain);
 }
 // Reuse the shared SNU cloud shade adapter AFTER both existing texture hooks.
 // Only populated material groups need the directional-light shader patch.
 if(g.groups.some(group=>group.materialIndex===0))bindTerrainCloudShadow(T,plain,skyUniforms);
 if(g.groups.some(group=>group.materialIndex===1))bindTerrainCloudShadow(T,units,skyUniforms);
 // At most two batches, regardless of the number of mapped road ways.
 const mesh=new T.Mesh(g,[plain,units]);mesh.name='University Village mapped paved promenades';
 // KAIST campus-roads.js sets receiveShadow on the pavement mesh.
 // Receive existing scene shadows without adding a shadow-caster pass.
 mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
// Extracted from Village PR #35; SNU streetscape.js flatOK (blob 80517567255ec4601968c7afa8a3262a38ec5b4f).
// Same 45 cm support tolerance and existing Seattle height callback; no grading.
// Shared SNU flatOK support probes. Return the accepted cardinal samples
// to the KAIST-derived blade grade adapter; never read the same DEM twice.
function villageFurnitureGradeSamples(gnd,x,z,r,rigid=false){
 if(typeof gnd!=='function'||![x,z,r].every(Number.isFinite)||r<0)return null;
 const h=gnd(x,z);
 if(!Number.isFinite(h))return null;
 r=Math.max(.5,r);
 const d=r*Math.SQRT1_2;
 let min=h,max=h;
 const samples=[];
 for(const [dx,dz] of [[r,0],[-r,0],[0,r],[0,-r],[d,d],[d,-d],[-d,d],[-d,-d]]){
  const y=gnd(x+dx,z+dz);
  if(!Number.isFinite(y)||Math.abs(y-h)>=.45)return null;
  min=Math.min(min,y);max=Math.max(max,y);
  samples.push(y);
 }
 // Keep the SNU 45 cm full-span tolerance for rigid support.
 if(rigid&&max-min>=.45)return null;
 return {r,east:samples[0],west:samples[1],south:samples[2],north:samples[3]};
}

export function villageFurnitureFlatOK(gnd,x,z,r,rigid=false){
 return villageFurnitureGradeSamples(gnd,x,z,r,rigid)!==null;
}

// Reuse the exact spatial clearance helpers from Village PR #35
// (9a6fb943e860329f31437dc0686110dd70c2e3c5). The shared SNU CC0 loader
// supplies its existing 1.4 m furniture footprint; SNU streetscape.js
// (blob 80517567255ec4601968c7afa8a3262a38ec5b4f) reserves 1.2 m around
// treeSpots. This is a procedural scenery buffer, not a surveyed root zone.
 const segmentDistance=(x,z,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
  const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
 };

function makeVillageBoundsLookup(items,bounds,hit){
 const cell=20,grid=new Map(),overflow=[];
 const key=(x,z)=>x+','+z;
 for(const s of items){
  const [minX,minZ,maxX,maxZ]=bounds(s);
  const x0=Math.floor(minX/cell),x1=Math.floor(maxX/cell);
  const z0=Math.floor(minZ/cell),z1=Math.floor(maxZ/cell);
  if(![x0,x1,z0,z1].every(Number.isSafeInteger)||(x1-x0+1)*(z1-z0+1)>4096){overflow.push(s);continue;}
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const k=key(x,z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s);
  }
 }
 return (x,z,margin=0)=>{
  const match=s=>hit(s,x,z,margin);
  const x0=Math.floor((x-margin)/cell),x1=Math.floor((x+margin)/cell);
  const z0=Math.floor((z-margin)/cell),z1=Math.floor((z+margin)/cell);
  if(![x0,x1,z0,z1].every(Number.isSafeInteger)||margin<0||(x1-x0+1)*(z1-z0+1)>4096)return items.some(match);
  if(overflow.some(match))return true;
  for(let gx=x0;gx<=x1;gx++)for(let gz=z0;gz<=z1;gz++)if((grid.get(key(gx,gz))||[]).some(match))return true;
  return false;
 };
}

export function makeVillageSegmentLookup(segments){
 return makeVillageBoundsLookup(segments,([a,b,h])=>[
  Math.min(a[0],b[0])-h,Math.min(a[1],b[1])-h,
  Math.max(a[0],b[0])+h,Math.max(a[1],b[1])+h
 ],([a,b,h],x,z,margin)=>segmentDistance(x,z,a,b)<h+margin);
}



export function makeVillageRootClearance(locations,rootRadius=.8){
 return makeVillageSegmentLookup(locations
  .map(t=>t?.point)
  .filter(validVillagePoint)
  .map(p=>[p,p,rootRadius]));
}

export function villageTreeClearance(world,blocked){
 const locations=selectTreeLocations(world.trees,world.treeRows,blocked,walkLine);
 return makeVillageRootClearance(locations,1.2);
}

// Extract the mapped parking reservation from Village #35 (9a6fb943e860329f31437dc0686110dd70c2e3c5).
// The SNU streetscape busy/mark pattern reserves occupied space before decoration.
// Keep exact Seattle OSM rings; no new collision, geometry, or parking boundaries.
 const ringClearance=(x,z,ring)=>{
    let inside=false,edge=Infinity;
    for(let i=1;i<ring.length;i++){
     const a=ring[i-1],b=ring[i];
     if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
     edge=Math.min(edge,segmentDistance(x,z,a,b));
    }
    return {inside,edge};
 };

// Reuse the shared woodland/landcover guard (UW main #95). Require a
// nonzero signed area as in the existing plaza check: degenerate polygons
// must not become terrain overlays or decorative clearance obstacles.
const villageRingTwiceArea=ring=>Math.abs(ring.slice(1).reduce((sum,b,i)=>sum+(ring[i][0]-ring[0][0])*(b[1]-ring[0][1])-(b[0]-ring[0][0])*(ring[i][1]-ring[0][1]),0));
const validClosedRing=ring=>validParcelRing(ring)&&villageRingTwiceArea(ring)>1e-6;
// Direct scalar bounds scan from authorized KAIST world.js (blob 2b63a75dbffd15c2d2af0101f857a861bf1af4d7).
// Keep the exact OSM ring for the narrow phase; large NHD/OSM rings must
// not exceed the JS argument limit or be rescanned for every furniture site.
function ringBounds(p){
 let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity; for (const q of p) { minx = Math.min(minx, q[0]); maxx = Math.max(maxx, q[0]); minz = Math.min(minz, q[1]); maxz = Math.max(maxz, q[1]); }
 return {ring:p,minX:minx,maxX:maxx,minZ:minz,maxZ:maxz};
}
function outsideRingBounds(x,z,b,margin){
 return x<b.minX-margin||x>b.maxX+margin||z<b.minZ-margin||z>b.maxZ+margin;
}

export function makeVillageRingLookup(rings,inclusive=true){
 return makeVillageBoundsLookup(rings,b=>[b.minX,b.minZ,b.maxX,b.maxZ],(b,x,z,margin)=>{
  if(outsideRingBounds(x,z,b,margin))return false;
  const c=ringClearance(x,z,b.ring);
  return c.inside||(inclusive?c.edge<=margin:c.edge<margin);
 });
}


export function villageParkingClearance(world){
 const rings=[...(world.areas||[]),...(world.roads||[])]
  .filter(a=>a?.tags?.amenity==='parking'&&isGroundTagged(a.tags)&&
    (!a.tags.parking||['surface','street_side','lane'].includes(a.tags.parking)))
  .map(a=>a.points).filter(validClosedRing).map(ringBounds);
 return makeVillageRingLookup(rings);
}

// Extract the ground-use reservation from Village #35 (promenades.mjs blob
// ef6e7ec53c14d7c15034941c15ba6106c5b79c6a). SNU sports.js cullForeign
// (blob 7f877a5d7071338268df3e6f72ded83605e116da) protects mapped playing
// surfaces. Keep dedicated seating and construction free of generic props;
// mixed-use parks and ordinary garden paths remain eligible. Adapt SNU
// streetscape.js WATER/inWater (blob 02175f35784402704a5ab03b97f4edd552cc7161)
// for mapped OSM water parcels that are absent from the NHD wet callback.
// This only reserves the decorative footprint; NHD still owns water rendering,
// boundaries, levels and collision. No new geometry or inferred water level.
const villagePlayingSurfaces=new Set(['pitch','playground','golf_course']);
export function villageDedicatedAreaClearance(world){
 const rings=[...(world.areas||[]),...(world.roads||[])]
  .filter(a=>{
   const t=a?.tags||{};
   return isGroundTagged(t)&&(villagePlayingSurfaces.has(t.leisure||t.landuse||t.natural)||
    t.leisure==='outdoor_seating'||t.landuse==='construction'||
    t.natural==='water'||t.landuse==='reservoir');
  })
  .map(a=>a.points).filter(validClosedRing).map(ringBounds);
 return makeVillageRingLookup(rings);
}

// Reserve mapped planting beds and artificial turf before procedural decoration.
// Reuse SNU streetscape.js busy/mark (blob 80517567255ec4601968c7afa8a3262a38ec5b4f)
// and the KAIST campus-planting.js hedgeSections footprint guard (blob
// 5d69dc1e42a431b5d8ba34b53b29396334097ca5) through the existing Village ring index.
// Only explicit OSM ground polygons are reserved; general lawns, parks and
// pedestrian collision remain unchanged. No surveyed furniture is inferred.
export function villagePlantingClearance(world,includeGardens=true){
 const rings=[...(world.areas||[]),...(world.roads||[])]
  .filter(a=>{
   const t=a?.tags||{};
   return isGroundTagged(t)&&((includeGardens&&t.leisure==='garden')||t.natural==='scrub'||
    t.landuse==='flowerbed'||(t.landuse==='grass'&&t.surface==='artificial_turf'));
  })
  .map(a=>a.points).filter(validClosedRing).map(ringBounds);
 return makeVillageRingLookup(rings);
}

// Direct KAIST riverPlants four-cardinal footprint probe, also used by the
// SNU streetscape notRoad guard. The shared Seattle blocked callback can
// report wetness at the query center only. Sample existing data at each edge.
export function villageFootprintEdgesFree(blocked,x,z,radius){
 return [[radius,0],[-radius,0],[0,radius],[0,-radius]].every(([dx,dz])=>!blocked(x+dx,z+dz,0));
}

// KAIST campus-planting.js:hedgeSections (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5)
// samples a 3-by-3 footprint. Adapt its diagonal samples to the existing
// circular crown envelope; keep the cardinal probes and center clearance.
export function villageGardenFootprintFree(blocked,x,z,radius){
 if(!villageFootprintEdgesFree(blocked,x,z,radius))return false;
 const span=Math.SQRT2*radius;
 return [-.5,.5].every(a=>[-.5,.5].every(b=>!blocked(x+a*span,z+b*span,0)));
}

// Keep the entire procedural CC0 footprint within the existing review window.
// The game blocked callback checks water at its center only; use the donor's
// edge probes against the same NHD/USGS and building collision callback.
export function villageFurnitureFootprintFree(world,blocked,x,z,r){
 const c=villageCenter(world);
 return !!c&&Number.isFinite(x)&&Number.isFinite(z)&&Number.isFinite(r)&&r>=0&&
  Math.hypot(x-c[0],z-c[1])+r<=RADIUS&&!blocked(x,z,r)&&
  villageGardenFootprintFree(blocked,x,z,r);
}

// SNU streetscape.js (blob 80517567255ec4601968c7afa8a3262a38ec5b4f)
// only uses ground, non-area road lines for placement. Reuse the Village
// ground-tag guard and segment distance, including long segments whose
// endpoints are outside the review window. Do not change the source roads.
export function villageFurnitureRoads(world){
 const c=villageCenter(world);if(!c)return [];
 return (world.roads||[]).filter(road=>{
  const t=road?.tags||{},p=road?.points;
  if(!t.highway||!isGroundTagged(t)||t.area==='yes'||!validVillageCenterline(p))return false;
  return p.some((q,i)=>i>0&&validVillagePoint(q)&&validVillagePoint(p[i-1])&&
   segmentDistance(c[0],c[1],p[i-1],q)<RADIUS+60);
 });
}

// SNU streetscape.js prepareStatic/stamp (80517567255ec4601968c7afa8a3262a38ec5b4f)
// protects the entire surveyed walkway, including the radius of the object.
// The pinned UW CC0 loader (systems/campus-furniture.js, blob
// 0a04ac4c2fda64c851515866a45b6cc2c171464c) uses a 1.1 m center setback,
// but its blocked callback requests a 1.4 m footprint. Enforce that full
// footprint against the same ground road widths without changing collision.
// Width fallbacks are procedural, not measured sidewalk boundaries.
// Use the actual shared KAIST-derived Seattle visual width, including its
// OSM unit parsing, service subtypes and lane-based estimates. Do not cap
// clearance at the CC0 loader's 20 m slot-generation limit.
export function villageFurnitureRoadWidth(road){
 return streetVisualWidth(road.tags||{});
}
export function villageRoadFootprintClearance(world){
 const segments=[];
 for(const road of villageFurnitureRoads(world)){
  const half=villageFurnitureRoadWidth(road)/2,p=road.points;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i];
   if(validVillagePoint(a)&&validVillagePoint(b)&&Math.hypot(b[0]-a[0],b[1]-a[1])>=.1)
    segments.push([a,b,half]);
  }
 }
 return makeVillageSegmentLookup(segments);
}

// SNU streetscape.js nearCW/lampOK (blob 80517567255ec4601968c7afa8a3262a38ec5b4f)
// keeps street furniture 2.5 m from crossing endpoints. Reuse that procedural
// center clearance for the shared 1.4 m CC0 footprint (1.1 m extra), measured
// against actual Seattle crossing segments, including unmarked crossings.
// KAIST campus-roads.js makeWay also recognizes cycleway=crossing.
// These are decorative setbacks, not surveyed curb ramps or collision changes.
export function villageCrossingClearance(world){
 const segments=[];
 for(const road of villageFurnitureRoads(world)){
  const t=road.tags;
  if(!villageCrossing(t))continue;
  const p=road.points;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i];
   if(validVillagePoint(a)&&validVillagePoint(b)&&Math.hypot(b[0]-a[0],b[1]-a[1])>.05)
    segments.push([a,b,1.1]);
  }
 }
 return makeVillageSegmentLookup(segments);
}

// Reuse SNU streetscape.js (blob 80517567255ec4601968c7afa8a3262a38ec5b4f)
// stair avoidance and entrance mark radius (2.6 m) for mapped stair landings.
// KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
// uses a 1.8 m default stair width. Reserve the mapped run plus 0.6 m
// (SNU animalStair clearance) and both landings, not invented stair geometry.
// The radii are procedural scenery setbacks, not surveyed landing dimensions.
export function villageStairClearance(world){
 const segments=[];
 for(const road of villageFurnitureRoads(world)){
  if(road.tags.highway!=='steps')continue;
  const p=road.points;
  // Match the shared KAIST-derived renderer, including OSM imperial units.
  // SNU's stair setback remains in addition to the rendered full width.
  const half=villageFurnitureRoadWidth(road)/2+.6;
  let first=null,last=null;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i];
   if(!validVillagePoint(a)||!validVillagePoint(b)||Math.hypot(b[0]-a[0],b[1]-a[1])<=.05)continue;
   segments.push([a,b,half]);first??=a;last=b;
  }
  if(first){segments.push([first,first,2.6],[last,last,2.6]);}
 }
 return makeVillageSegmentLookup(segments);
}

// Keep denied pedestrian ways in the SNU CC0 loader's obstacle grid but
// do not let them seed decorative slots. OSM foot access overrides general
// access; retail customers/destination are not blanket pedestrian denials.
// The adapter preserves the shared loader's width fallback and exact points;
// no source OSM tags or collision data are changed.
export function villageFurnitureInputRoads(world){
 return villageFurnitureRoads(world).map(road=>{
  const t=road.tags;
  // The SNU CC0 loader selects any pedestrian segment at least 12 m long.
  // Crossings and traffic-island approaches are not promenade scenery seeds.
  // Reuse the existing KAIST crossing predicate and keep their full width
  // in the obstacle grid, just as for access-restricted pedestrian ways.
  const excluded=pedestrian.has(t.highway)&&(!villagePublicFootAccess(t)||villageCrossing(t));
  // Normalize only the loader's private input view; preserve the OSM points.
  return {...road,tags:{...t,highway:excluded?undefined:t.highway,width:villageFurnitureRoadWidth(road)}};
 });
}

// Directly reuse Village #35's bounded ribbon triangles (9a6fb943).
// This is the same KAIST-derived projected mesh envelope, including miter
// tips that extend beyond the CC0 loader's circular centerline guard.
function villageRibbonBounds(roads){
 const bounds=[];
 for(const road of roads){
  if(road.tags.area==='yes')continue; // Existing mapped plaza ring guard.
  const p=promenadePoints(road);if(p.length<2)continue;
  const sides=promenadeSides(promenadeRows(p),promenadeWidth(road));
  for(const [a,b,c] of villageRibbonFaces(sides)){
   const ring=[a,b,c,a];
   if(validClosedRing(ring))bounds.push(ringBounds(ring));
  }
 }
 return bounds;
}

// Mapped pedestrian areas remain in the shared KAIST plaza renderer.
// Reserve the entire ground polygon, not just its perimeter. This is
// scenery placement only; no surveyed furniture or collision is inferred.
export function villagePavedFootprintClearance(world){
 const rings=[...(world.areas||[]),...(world.roads||[])]
  .filter(a=>{
   const t=a?.tags||{};
   return t.area==='yes'&&pedestrian.has(t.highway)&&isGroundTagged(t);
  })
  .map(a=>a.points).filter(validClosedRing).map(ringBounds);
 rings.push(...villageRibbonBounds(partitionVillageRoads(world).promenades));
 return makeVillageRingLookup(rings);
}

// Adapt KAIST riverPlants bounded jittered parcel sampling and reuse its
// existing authorized UW leafMaterial. Individual shrubs
// are visual proxies, not surveyed plants.
// Share the existing ground-cover eligibility with procedural shrub/tuft placement.
// Explicit paving, artificial turf, and other non-grass surfaces are not
// evidence for a planted bed. Untagged OSM gardens retain their old proxies.
function villageGardenSurface(t){return t?.leisure==='garden'&&(!t.surface||t.surface==='grass');}
// Reuse the existing mapped occupancy and KAIST bed reservation for both
// site selection and the final transformed shrub/blade mesh contact probes.
export function villageGardenClearance(world,occupied){
 const planting=villagePlantingClearance(world,false);
 return (x,z,r=0)=>occupied(x,z,r)||planting(x,z,r);
}
export function villageGardenSites(world,blocked,height,gardenBlocked=villageGardenClearance(world,blocked)){
 const center=villageCenter(world);if(!center)return [];
 const sites=[],step=3.2,limit=96,empty=[],narrow=[],sparse=[];
 // Reuse the mapped planting reservation, excluding the garden parent itself.
 // More specific OSM beds, scrub and artificial turf retain their own landcover.
 // Use the same KAIST parcel and SNU occupancy guards in both passes.
 const free=(px,pz,radius)=>inVillage(world,px,pz,radius)&&villageFurnitureFootprintFree(world,gardenBlocked,px,pz,radius)&&
  villageFurnitureFlatOK(height,px,pz,radius)&&!sites.some(s=>Math.hypot(px-s.x,pz-s.z)<2.5);
 let seed=346911;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const areas=(world.areas||[]).filter(a=>villageGardenSurface(a?.tags)&&isGroundTagged(a.tags)&&validClosedRing(a.points));
 for(const area of areas){
  const b=ringBounds(area.points),x0=Math.max(b.minX,center[0]-RADIUS),x1=Math.min(b.maxX,center[0]+RADIUS);
  const z0=Math.max(b.minZ,center[1]-RADIUS),z1=Math.min(b.maxZ,center[1]+RADIUS);
  if(x0>=x1||z0>=z1)continue;
  const before=sites.length;
  for(let z=z0;z<z1;z+=step)for(let x=x0;x<x1;x+=step){
   if(sites.length>=limit)return sites;
   const px=x+random()*step,pz=z+random()*step,radius=.48+random()*.27,h=.48+random()*.34,turn=random(),tone=random();
   if(px>x1||pz>z1)continue;
   const hit=ringClearance(px,pz,b.ring);
   if(!hit.inside||hit.edge<radius+.15||!free(px,pz,radius))continue;
   sites.push({id:area.id,x:px,z:pz,y:height(px,pz),radius,h,turn,tone});
  }
  if(sites.length===before)empty.push({area,b,x0,x1,z0,z1});
  // The axis-aligned bounds alone miss diagonal or concave narrow beds.
  // Reuse the same local shoelace area used by the OSM ring validity guard.
  // Area/longest extent is a conservative average-width proxy, not a survey.
  // The KAIST-derived infill below still tests the exact mapped ring, DEM
  // support, existing occupancy and minimum plant spacing at each candidate.
  const effectiveWidth=villageRingTwiceArea(b.ring)/(2*Math.max(b.maxX-b.minX,b.maxZ-b.minZ));
  if(Math.min(x1-x0,z1-z0,effectiveWidth)<step&&Math.max(x1-x0,z1-z0)>=2*step)narrow.push({area,b,x0,x1,z0,z1,maxAdded:Infinity});
  // A broad, irregular garden can have too few accepted jitter samples as
  // well. Reuse the KAIST interior probes only for sparse larger parcels.
  // Defer these new proxies until after every existing narrow-bed pass.
  else if(sites.length-before<=2&&villageRingTwiceArea(b.ring)/2>=2*step*step)sparse.push({area,b,x0,x1,z0,z1,maxAdded:2});
 }
 // The donor's coarse jittered grid can miss a small mapped garden entirely.
 // Only after the original pass, probe bounded cell centres in empty parcels.
 // Odd counts include the bounding-box centre; cap work at 33*33 per parcel.
 // Keep the previous minimum proxy size, edge buffer and all occupancy guards.
 // This is a procedural planting estimate, never an observed plant position.
 for(const {area,b,x0,x1,z0,z1} of empty){
  if(sites.length>=limit)break;
  const radius=.48,h=.48;
  const nx=Math.min(33,2*Math.ceil((x1-x0)/1.6)+1),nz=Math.min(33,2*Math.ceil((z1-z0)/1.6)+1);
  let best=null,bestEdge=radius+.15;
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
   const x=x0+(ix+.5)*(x1-x0)/nx,z=z0+(iz+.5)*(z1-z0)/nz;
   const hit=ringClearance(x,z,b.ring);
   if(!hit.inside||hit.edge<bestEdge||(best&&hit.edge===bestEdge)||!free(x,z,radius))continue;
   best={x,z};bestEdge=hit.edge;
  }
  if(best)sites.push({id:area.id,...best,y:height(best.x,best.z),radius,h,turn:random(),tone:random()});
 }
 // KAIST campus-planting.js hedge-area interior sampling (blob
 // 5d69dc1e42a431b5d8ba34b53b29396334097ca5): use a regular interior
 // probe for long, narrow mapped gardens where the coarse jittered pass
 // can miss most of the strip. Keep all earlier sites and their random
 // sequence. Prefer wider interior points, retain the existing minimum
 // radius, boundary buffer, 2.5 m spacing and all Seattle clearances.
 // These are illustrative plant proxies, not surveyed individual plants.
 for(const {area,b,x0,x1,z0,z1,maxAdded} of [...narrow,...sparse]){
  if(sites.length>=limit)break;
  const radius=.48,h=.48;
  const nx=Math.min(33,2*Math.ceil((x1-x0)/1.6)+1),nz=Math.min(33,2*Math.ceil((z1-z0)/1.6)+1);
  const candidates=[];
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
   const x=x0+(ix+.5)*(x1-x0)/nx,z=z0+(iz+.5)*(z1-z0)/nz;
   const hit=ringClearance(x,z,b.ring);
   if(hit.inside&&hit.edge>=radius+.15)candidates.push({x,z,edge:hit.edge});
  }
  candidates.sort((a,b)=>b.edge-a.edge);
  let added=0;
  for(const {x,z} of candidates){
   if(sites.length>=limit||added>=maxAdded)break;
   if(free(x,z,radius)){sites.push({id:area.id,x,z,y:height(x,z),radius,h,turn:random(),tone:random()});added++;}
  }
 }
 const broadInfill=[];
 // KAIST campus-garden-flowers.js (blob 8e2d9a1fe3323e0308bf02567743370986da318c)
 // uses a 2.2 m garden grid with centred jitter. Reuse that sampling for
 // small ornamental grass clumps in gaps of the broader mapped gardens.
 // Keep every existing plant and its random sequence; retain the 2.5 m
 // spacing, exact parcel/occupancy checks and existing global instance cap.
 for(const area of areas){
  if(sites.length>=limit)break;
  const b=ringBounds(area.points),radius=.48,h=.48,grid=2.2;
  if(villageRingTwiceArea(b.ring)/2<4*step*step)continue;
  const x0=Math.max(b.minX,center[0]-RADIUS),x1=Math.min(b.maxX,center[0]+RADIUS);
  const z0=Math.max(b.minZ,center[1]-RADIUS),z1=Math.min(b.maxZ,center[1]+RADIUS);
  if(x0>=x1||z0>=z1)continue;
  // Cap the lattice to the same 33-by-33 work budget as the earlier infill.
  const dx=Math.max(grid,(x1-x0)/33),dz=Math.max(grid,(z1-z0)/33),candidates=[];
  for(let iz=0;iz<33;iz++)for(let ix=0;ix<33;ix++){
   const x=x0+(ix+.5)*dx,z=z0+(iz+.5)*dz;
   if(x>=x1||z>=z1)continue;
   const px=x+(random()-.5)*dx*.5,pz=z+(random()-.5)*dz*.5;
   const hit=ringClearance(px,pz,b.ring);
   if(hit.inside&&hit.edge>=radius+.15)candidates.push({x:px,z:pz,edge:hit.edge});
  }
  candidates.sort((a,b)=>b.edge-a.edge);
  // Retain the same sampled donor lattice for a deferred second pass in
  // larger gardens. Do not consume RNG or change the original site prefix.
  if(villageRingTwiceArea(b.ring)/2>=64)broadInfill.push({area,radius,h,candidates});
  let added=0;
  for(const {x,z} of candidates){
   if(sites.length>=limit||added>=2)break;
   if(!free(x,z,radius))continue;
   // Reuse the existing KAIST blade batch (tone >= .68), not a new asset.
   sites.push({id:area.id,x,z,y:height(x,z),radius,h,turn:random(),tone:.68+random()*.32,infill:true});
   added++;
  }
 }
 // Finish the original passes first. Fill at most two more gaps in each
 // broad garden using the already sampled KAIST lattice, same SNU occupancy
 // and grade guard, and same global instance budget. No new mapped plants.
 for(const {area,radius,h,candidates} of broadInfill){
  if(sites.length>=limit)break;
  let added=0;
  for(const {x,z} of candidates){
   if(sites.length>=limit||added>=2)break;
   if(!free(x,z,radius))continue;
   sites.push({id:area.id,x,z,y:height(x,z),radius,h,turn:random(),tone:.68+random()*.32,infill:true,extraInfill:true});
   added++;
  }
 }
 // A final bounded pass reuses the same KAIST garden lattice for the largest
 // mapped beds. Preserve every earlier site's position and RNG sequence.
 // No new mesh/material batch, inferred parcel or surveyed plant claim.
 for(const {area,radius,h,candidates} of broadInfill){
  if(sites.length>=limit)break;
  if(villageRingTwiceArea(area.points)/2<120)continue;
  let added=0;
  for(const {x,z} of candidates){
   if(sites.length>=limit||added>=2)break;
   if(!free(x,z,radius))continue;
   sites.push({id:area.id,x,z,y:height(x,z),radius,h,turn:random(),tone:.68+random()*.32,infill:true,denseInfill:true});
   added++;
  }
 }
 return sites;
}
// Direct shrub-only extraction of KAIST campus-planting.js foliage(false),
// blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5. Retain donor lobe dimensions,
// procedural vertex shading and normal transforms; no campus positions.
// Smooth the actual displaced KAIST donor triangles, per lobe. Keep the
// non-indexed mesh, original vertex colors and exact rendered positions.
// As with the donor's shared-vertex displacement, seam copies use the same
// source vertex key; only their normals are joined, never separate lobes.
export function villageShrubNormals(positions,keys,fallback){
 const sums=new Map();
 for(let i=0;i<positions.length;i+=9){
  const ax=positions[i],ay=positions[i+1],az=positions[i+2];
  const ux=positions[i+3]-ax,uy=positions[i+4]-ay,uz=positions[i+5]-az;
  const vx=positions[i+6]-ax,vy=positions[i+7]-ay,vz=positions[i+8]-az;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  for(let j=i/3;j<i/3+3;j++){
   const key=keys[j],n=sums.get(key)||[0,0,0];
   n[0]+=nx;n[1]+=ny;n[2]+=nz;sums.set(key,n);
  }
 }
 const normals=[];
 for(let i=0;i<keys.length;i++){
  const n=sums.get(keys[i]),len=Math.hypot(...n);
  if(len>0&&Number.isFinite(len))normals.push(n[0]/len,n[1]/len,n[2]/len);
  else normals.push(...fallback.slice(i*3,i*3+3));
 }
 return normals;
}

export function villageShrubGeometry(T) {
      const v=new T.Vector3(),m=new T.Matrix4();
      const positions = [],
        normals = [],
        colors = [];
      // Keep shared vertices displaced identically, as in the KAIST donor.
      function add(geo, tr, tint, leaves) {
        const matrix = new T.Matrix3().getNormalMatrix(tr),
          color = new T.Color(tint);
        const start=positions.length,keys=[];
        const pos = geo.attributes.position,
          normal = geo.attributes.normal,
          attribute = geo.index,
          count = attribute?.count || pos.count;
        for (let j = 0; j < count; j++) {
          const i = attribute ? attribute.getX(j) : j;
          v.fromBufferAttribute(pos, i);
          keys.push([v.x,v.y,v.z].map(a=>Math.round(a*1e6)).join(','));
          // KAIST crownGeometry's lobe-dependent phase prevents repeated
          // identical bumps across adjacent canopy volumes. Preserve its
          // radial amplitude and the existing seam-normal reconstruction.
          const cx=tr.elements[12],cz=tr.elements[14];
          const rough = Math.sin(v.x * 12 + v.y * 7 + cx * 21) * Math.cos(v.z * 8 - v.y * 6 + cz * 13);
          if (leaves) v.multiplyScalar(1 + 0.085 * rough);
          v.applyMatrix4(tr);
          positions.push(v.x, v.y, v.z);
          const tintFactor = leaves
            ? 0.82 + 0.18 * Math.max(-0.6, Math.min(1, (v.y - 0.38) * 0.65)) + 0.13 * rough
            : 1;
          colors.push(color.r * tintFactor, color.g * tintFactor, color.b * tintFactor);
          v.fromBufferAttribute(normal, i).applyMatrix3(matrix).normalize();
          normals.push(v.x, v.y, v.z);
        }
        if(leaves){
          const smooth=villageShrubNormals(positions.slice(start),keys,normals.slice(start));
          normals.splice(start,smooth.length,...smooth);
        }
        geo.dispose();
      }
      function lobe(x, y, z, rx, ry, rz, col, detail=1) {
        m.compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(rx, ry, rz));
        add(new T.IcosahedronGeometry(1, detail), m, col, true);
      }
      lobe(0, 0.44, 0, 1.05, 0.57, 0.88, "#637743");
      lobe(-0.47, 0.35, 0.02, 0.67, 0.4, 0.71, "#566e40");
      // Reuse the third, off-axis KAIST crownGeometry lobe (campus-planting.js
      // blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5), rescaled to the
      // roadside shrub's central lobe. The existing instance normalization
      // retains the mapped site's full horizontal radius and height.
      lobe(0.378, 0.3488, 0.2464, 0.6825, 0.3819, 0.6072, "#637743");
      // KAIST crownGeometry's non-low fourth lobe fills the rear canopy.
      // Keep the donor's detail-zero tessellation for this secondary volume.
      lobe(0.0945, 0.3431, -0.352, 0.6825, 0.3477, 0.5632, "#566e40", 0);
      const geo = new T.BufferGeometry();
      for (const [name, list] of [
        ["position", positions],
        ["normal", normals],
        ["color", colors]
      ])
        geo.setAttribute(name, new T.Float32BufferAttribute(list, 3));
      return geo;
    }
// Same KAIST garden donor and SNU local-surface support envelope used below.
// A partial DEM hole is not evidence for the remaining portion of the plant.
// Only an explicitly omitted sampler permits the precomputed site-height fixture.
export function villagePlantSupport(position,matrix,contact,height,siteY,blocked){
 if(typeof height!=='function')return Number.isFinite(siteY)?siteY:null;
 // Same SNU streetscape.js full-footprint support rule as before, with
 // exact per-call XZ memoization already used by villageBenchSupport.
 const cx=matrix.elements[12],cz=matrix.elements[14];
 if(!Number.isFinite(cx)||!Number.isFinite(cz))return null;
 const centre=height(cx,cz);
 if(!Number.isFinite(centre))return null;
 let support=-Infinity,minGround=centre,maxGround=centre;
 const groundAt=new Map();
 for(let j=0;j<position.count;j++){
  contact.fromBufferAttribute(position,j).applyMatrix4(matrix);
  if(![contact.x,contact.y,contact.z].every(Number.isFinite))return null;
  const key=`${contact.x},${contact.z}`;
  let ground;
  if(groundAt.has(key))ground=groundAt.get(key);
  else{
   if(blocked?.(contact.x,contact.z,0))return null;
   ground=height(contact.x,contact.z);
   if(!Number.isFinite(ground)||Math.abs(ground-centre)>=.45)return null;
   groundAt.set(key,ground);
  }
  minGround=Math.min(minGround,ground);maxGround=Math.max(maxGround,ground);
  if(maxGround-minGround>=.45)return null;
  // Each local Y still participates, even if its projected XZ is shared.
  support=Math.max(support,ground-contact.y);
 }
 return Number.isFinite(support)?support:null;
}

export function addVillageGardenShrubs(T,scene,sites,material,height,blocked,skyUniforms=null){
 if(!sites.length)return null;
 const geometry=villageShrubGeometry(T),p=geometry.attributes.position;
 let radius=0;
 for(let i=0;i<p.count;i++){
  radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
 }
 geometry.computeBoundingBox();
 const {min,max}=geometry.boundingBox,span=max.y-min.y;
 geometry.translate(0,-min.y,0);geometry.scale(1/radius,1/span,1/radius);
 // Reuse the CC0 seating / KAIST blade triangle probes after normalization.
 // Keep the support attribute CPU-only, outside the rendered canopy geometry.
 const samples=villagePlantContactAttribute(T,geometry);
 if(!samples){geometry.dispose();return null;}
 const foliage=material??villageLeafMaterial(T);
 // SNU render.js cloud projection, via the existing instance-aware UW adapter.
 // Do not mutate a caller-owned material shared by another district.
 if(!material&&skyUniforms)bindTerrainCloudShadow(T,foliage,skyUniforms);
 const mesh=new T.InstancedMesh(geometry,foliage,sites.length);
 const object=new T.Object3D(),color=new T.Color(),contact=new T.Vector3(),placed=[];
 sites.forEach(s=>{
  object.position.set(s.x,0,s.z);object.rotation.y=s.turn*2*Math.PI;
  // KAIST riverPlants uses a varying local crown depth for wooded plants too.
  // Retain the conservative circular site reservation and full proxy height.
  object.scale.set(s.radius,s.h,s.radius*(.69+.26*s.turn));object.updateMatrix();
  // SNU local-surface grounding: use the support envelope of the rotated
  // donor mesh, so its uphill lobe does not sink into the Seattle DEM.
  const support=villagePlantSupport(samples,object.matrix,contact,height,s.y,blocked);
  if(support===null)return;
  const i=placed.length;placed.push(s);
  object.position.y=support-.035;
  object.updateMatrix();mesh.setMatrixAt(i,object.matrix);
  // Donor vertex colors already contain foliage pigment; use its near-neutral instance tint.
  mesh.setColorAt(i,color.setRGB(.9+s.tone*.12,.93+s.tone*.07,1-s.tone*.14));
 });
 mesh.count=placed.length;
 if(!mesh.count){mesh.dispose();geometry.dispose();if(!material)mesh.material.dispose();return null;}
 mesh.name='University Village mapped garden shrub proxies';mesh.userData.sites=placed;
 // Restore the authorized KAIST campus-planting.js batch(points, tree)
 // roadside-shrub shadow flag (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5).
 // The shared renderer still owns shadow-map quality/enablement. One existing
 // shrub batch casts onto adjacent paving; grass blades remain receiver-only.
 mesh.castShadow=mesh.receiveShadow=true;
 mesh.computeBoundingSphere();scene.add(mesh);return mesh;
}

// Reuse the KAIST campus-planting.js riverPlants two-segment blade mesh
// (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5). Adapt only scale
// and tint for ornamental garden proxies; no species or surveyed plant claim.
export function villageGardenTuftGeometry(T){
 let seed=346911;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const positions=[],colors=[];
 for(let i=0;i<15;i++){
  const angle=random()*Math.PI*2,reach=.38+random()*.60;
  const dx=Math.cos(angle),dz=Math.sin(angle),width=.034+.030*random();
  const x=dx*reach*.55,z=dz*reach*.55,h=.56+random()*.44;
  positions.push(x-dz*width,0,z+dx*width,x+dz*width,0,z-dx*width,
   x+dx*.17+dz*width,h*.65,z+dz*.17-dx*width,
   x-dz*width,0,z+dx*width,x+dx*.17+dz*width,h*.65,z+dz*.17-dx*width,
   x+dx*.17-dz*width,h*.65,z+dz*.17+dx*width,
   x+dx*.17-dz*width,h*.65,z+dz*.17+dx*width,
   x+dx*.17+dz*width,h*.65,z+dz*.17-dx*width,dx*reach,h,dz*reach);
  for(const tone of [.54,.57,.88,.54,.88,.85,.85,.88,1.0])colors.push(tone,tone,tone*.92);
 }
 // The donor blade tips have a bounded radius. Normalize using the actual
 // vertex envelope so every transformed blade stays inside the reserved site.
 let radius=0,maxY=0;
 for(let i=0;i<positions.length;i+=3){
  radius=Math.max(radius,Math.hypot(positions[i],positions[i+2]));
  maxY=Math.max(maxY,positions[i+1]);
 }
 for(let i=0;i<positions.length;i+=3){
  positions[i]/=radius;positions[i+1]/=maxY;positions[i+2]/=radius;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 // Non-indexed donor blade triangles: face normals keep each fold distinct.
 g.computeVertexNormals();
 return g;
}

// Retain the existing mapped garden candidate footprint, including all
// clearances. A deterministic subset uses the alternate donor silhouette.
export function splitVillageGardenSites(sites){
 const shrubs=[],tufts=[];
 for(const s of sites)(s.tone>=.68?tufts:shrubs).push(s);
 return {shrubs,tufts};
}

// Adapt SNU streetscape.js flatOK's cardinal ground probes (blob
// 02175f35784402704a5ab03b97f4edd552cc7161) to the KAIST blade instance.
// Shear only world Y, preserving the horizontal OSM site envelope and
// the donor's vertical blade height. Invalid or steep samples reject the
// optional instance without mutating its transform.
export function villageTuftGrade(matrix,height,x,z,radius){
 if(!Number.isFinite(radius)||radius<=0)return false;
 const e=matrix?.elements;
 if(!e||e.length!==16||!Array.from(e).every(Number.isFinite))return false;
 // Use the very same accepted DEM samples for both the SNU support
 // envelope and the KAIST blade shear. Missing or steep cells still fail.
 const grade=villageFurnitureGradeSamples(height,x,z,radius,true);
 if(!grade)return false;
 const {r:d,east,west,south,north}=grade;
 const dx=(east-west)/(2*d),dz=(south-north)/(2*d);
 const yx=e[1]+dx*e[0]+dz*e[2],yz=e[9]+dx*e[8]+dz*e[10];
 if(!Number.isFinite(yx)||!Number.isFinite(yz))return false;
 e[1]=yx;e[9]=yz;
 return true;
}

// Three r160 defaultnormal_vertex explicitly excludes sheared instance matrices.
 // Keep the SNU Lambert material and patch only its instanced normal transform.
 // The Village grade shear has determinant one and site scales are positive,
 // so the cofactor matrix is inverse-transpose times a positive scalar.
export function villageTuftNormalChunk(chunk){
 const stock=/transformedNormal\s*\/=\s*vec3\(\s*dot\(\s*im\[\s*0\s*\],\s*im\[\s*0\s*\]\s*\),\s*dot\(\s*im\[\s*1\s*\],\s*im\[\s*1\s*\]\s*\),\s*dot\(\s*im\[\s*2\s*\],\s*im\[\s*2\s*\]\s*\)\s*\);\s*transformedNormal\s*=\s*im\s*\*\s*transformedNormal\s*;/;
 return chunk.replace(stock,'transformedNormal = mat3( cross( im[1], im[2] ), cross( im[2], im[0] ), cross( im[0], im[1] ) ) * transformedNormal;');
}

// Reuse the existing CC0 seating triangle-contact adapter (SNU indexed
// mesh iteration and KAIST blade geometry); optional foliage stays in place.
export function villagePlantContactAttribute(T,geometry){
 const p=geometry.attributes.position;
 const vertices=Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)]);
 const samples=villageBenchContacts(vertices,geometry.index?.array);
 if(!samples)return null;
 // Exact duplicate vertices/edge samples share the same support query.
 // Float64 is CPU-only: preserve midpoint precision, never upload this attribute.
 const unique=new Map();
 for(const sample of samples)unique.set(sample.join(','),sample);
 return new T.BufferAttribute(new Float64Array(Array.from(unique.values()).flat()),3);
}

export function addVillageGardenTufts(T,scene,sites,height,blocked,skyUniforms=null){
 if(!sites.length)return null;
 const geometry=villageGardenTuftGeometry(T),p=villagePlantContactAttribute(T,geometry);
 if(!p){geometry.dispose();return null;}
 // Reuse SNU streetscape.js's lit vertex-color Lambert material; the
 // two-sided KAIST blade silhouette remains unchanged. Unlike the donor's
 // unlit grass, this responds to the Seattle day/night scene lighting.
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <defaultnormal_vertex>',villageTuftNormalChunk(T.ShaderChunk.defaultnormal_vertex));
 };
 material.customProgramCacheKey=()=> 'village-tuft-cofactor-normal-r160';
 // Reuse the shared SNU cloud projection on the existing Lambert blade
 // material. Chain after the grade-normal hook; keep the exact donor mesh.
 if(skyUniforms)bindTerrainCloudShadow(T,material,skyUniforms);
 const mesh=new T.InstancedMesh(geometry,material,sites.length);
 const object=new T.Object3D(),color=new T.Color(),contact=new T.Vector3(),placed=[];
 sites.forEach(s=>{
  object.position.set(s.x,0,s.z);object.rotation.y=s.turn*2*Math.PI;
  // Restore the authorized KAIST riverPlants grass height (not the wooded
  // crown's shortened vertical scale). Restore the donor's varying local
  // depth (69–95% of radius) inside the same conservative OSM reservation.
  object.scale.set(s.radius,s.h,s.radius*(.69+.26*s.turn));object.updateMatrix();
  // The SNU flatOK cardinal samples must succeed before using the grade
  // shear. A failed probe must not silently render an unsheared blade over
  // a missing or steep DEM cell; retain the explicit no-sampler fixture path.
  if(typeof height==='function'&&!villageTuftGrade(object.matrix,height,s.x,s.z,s.radius))return;
  // Residual support on nonplanar cells, using the actual Seattle DEM.
  const support=villagePlantSupport(p,object.matrix,contact,height,s.y,blocked);
  if(support===null)return;
  const i=placed.length;placed.push(s);
  // Preserve the shear: updateMatrix() would discard it.
  object.matrix.elements[13]=support-.035;
  mesh.setMatrixAt(i,object.matrix);
  // Restore the donor's olive/straw split, without importing its geography.
  color.set(s.tone>.72?'#9c9c67':'#78874d');
  mesh.setColorAt(i,color.multiplyScalar(.90+.19*s.tone));
 });
 mesh.count=placed.length;
 if(!mesh.count){mesh.dispose();geometry.dispose();material.dispose();return null;}
 mesh.name='University Village mapped garden tuft proxies';mesh.userData.sites=placed;
 // SNU render.js GR.mesh receives scene shadows without casting them.
 mesh.receiveShadow=true;
 // Three's maximum-axis-scale sphere transform can underestimate a shear.
 // Use the transformed instance AABB for conservative view culling.
 mesh.computeBoundingBox();mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere());
 scene.add(mesh);return mesh;
}

// The pinned Kenney bench has its backrest on local -Z (GLB positions above
// .75 m); its open front is +Z. Reuse the SNU CC0 road-segment projection
// from systems/campus-furniture.js to choose which side of the mapped parcel
// edge faces a nearby public path. Only a half-turn is allowed: retain the
// original footprint, edge alignment and all placement clearances.
export function villageBenchYaw(roads,x,z,yaw){
 const fx=Math.sin(yaw),fz=Math.cos(yaw);
 // Keep the closest distance on each side. A streaming tie against the
 // previous best was order-dependent for nearly equidistant OSM segments.
 const nearest=[Infinity,Infinity,Infinity];
 for(const road of roads){
  const t=road?.tags||{},p=road?.points;
  if(!pedestrian.has(t.highway)||t.area==='yes'||!isGroundTagged(t)||
     !villagePublicFootAccess(t)||villageCrossing(t)||!validVillageCenterline(p))continue;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
   if(l2<.01||!Number.isFinite(l2))continue;
   const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l2));
   const px=a[0]+u*dx-x,pz=a[1]+u*dz-z,d=Math.hypot(px,pz);
   if(d>20)continue;
   const dot=fx*px+fz*pz,sign=Math.abs(dot)<1e-6?0:Math.sign(dot);
   nearest[sign+1]=Math.min(nearest[sign+1],d);
  }
 }
 // Flip only if a rear approach is unambiguously nearest. Keep the
 // donor parcel axis and original facing when the approaches tie.
 return nearest[0]+1e-6<Math.min(nearest[1],nearest[2])?yaw+Math.PI:yaw;
}

// Mapped outdoor seating is reserved from the generic SNU furniture pass.
// Reuse the bounded garden sampler's interior search and SNU's rigid grade
// rule for one CC0 bench proxy per parcel. This is not a surveyed layout.
// Share the SNU/KAIST placement reservations with the loaded CC0 mesh.
// Cache the other-parcel guard once per seating area. Only the parent
// seating parcel is exempt; mapped water, beds and approaches stay reserved.
export function villageSeatingClearance(world,blocked){
 const guards=[villageTreeClearance(world,blocked),villageParkingClearance(world),
  villagePlantingClearance(world),villageCrossingClearance(world),villageStairClearance(world),
  villageRoadFootprintClearance(world),villagePavedFootprintClearance(world)];
 const parents=new Map(),dedicated=new Map();
 for(const area of world.areas||[]){
  if(area?.tags?.leisure!=='outdoor_seating'||!isGroundTagged(area.tags)||
     !villagePublicFootAccess(area.tags)||!validClosedRing(area.points))continue;
  // Ambiguous IDs cannot safely exempt a particular polygon.
  parents.set(area.id,parents.has(area.id)?null:area);
 }
 return (id,x,z,r=0)=>{
  const area=parents.get(id);if(!area)return true;
  if(!dedicated.has(id))dedicated.set(id,villageDedicatedAreaClearance({...world,areas:world.areas.filter(a=>a!==area)}));
  return blocked(x,z,r)||guards.some(fn=>fn(x,z,r))||dedicated.get(id)(x,z,r);
 };
}
export function villageSeatingSites(world,blocked,height,clearance=villageSeatingClearance(world,blocked)){
 const sites=[],radius=1.0,approaches=villageFurnitureRoads(world);
 const center=villageCenter(world);if(!center)return sites;
 for(const area of world.areas||[]){
  if(area?.tags?.leisure!=='outdoor_seating'||!isGroundTagged(area.tags)||
     !villagePublicFootAccess(area.tags)||!validClosedRing(area.points))continue;
  const b=ringBounds(area.points);
  const x0=Math.max(b.minX,center[0]-RADIUS),x1=Math.min(b.maxX,center[0]+RADIUS);
  const z0=Math.max(b.minZ,center[1]-RADIUS),z1=Math.min(b.maxZ,center[1]+RADIUS);
  if(x0>=x1||z0>=z1)continue;
  let best=null,bestEdge=radius+.15,yaw=0,longest=0;
  for(let i=1;i<area.points.length;i++){
   const a=area.points[i-1],q=area.points[i],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
   if(len>longest){longest=len;yaw=Math.atan2(-dz,dx);}
  }
  const nx=Math.min(33,2*Math.ceil((x1-x0)/1.6)+1),nz=Math.min(33,2*Math.ceil((z1-z0)/1.6)+1);
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
   const x=x0+(ix+.5)*(x1-x0)/nx,z=z0+(iz+.5)*(z1-z0)/nz;
   const hit=ringClearance(x,z,b.ring);
   if(!hit.inside||hit.edge<=bestEdge||!inVillage(world,x,z,radius)||
      !villageFurnitureFootprintFree(world,blocked,x,z,radius)||
      clearance(area.id,x,z,radius)||
      !villageFurnitureFlatOK(height,x,z,radius,true)||
      sites.some(s=>Math.hypot(x-s.x,z-s.z)<2.5))continue;
   best={id:area.id,x,z,y:height(x,z),yaw,radius};bestEdge=hit.edge;
  }
  if(best){best.yaw=villageBenchYaw(approaches,best.x,best.z,best.yaw);sites.push(best);}
 }
 return sites;
}

// Reuse the Village shrub/tuft support envelope (SNU local-surface placement).
// Rigid CC0 seating remains upright; only its rendered Y translation changes.
// Reuse the exact transformed-point clearance from villagePlantSupport:
// the radial candidate probes can miss a narrow wet/building pocket.
export function villageBenchSupport(vertices,site,height,blocked){
 const {x,y,z,yaw}=site;
 if(!vertices.length||![x,y,z,yaw].every(Number.isFinite)||typeof height!=='function')return null;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 let support=-Infinity,minGround=y,maxGround=y;
 // The existing exact triangle contacts often share XZ (vertical legs,
 // backs and duplicated GLTF vertices). Reuse the same immutable Seattle
 // height/clearance result per projected point, but retain every Y contact.
 const groundAt=new Map();
 for(const [vx,vy,vz] of vertices){
  if(![vx,vy,vz].every(Number.isFinite))return null;
  const px=x+c*vx+s*vz,pz=z-s*vx+c*vz;
  if(!Number.isFinite(px)||!Number.isFinite(pz))return null;
  const key=`${px},${pz}`;
  let g;
  if(groundAt.has(key))g=groundAt.get(key);
  else{
   if(blocked?.(px,pz,0))return null;
   g=height(px,pz);
   if(!Number.isFinite(g))return null;
   groundAt.set(key,g);
  }
  support=Math.max(support,g-vy);
  minGround=Math.min(minGround,g);maxGround=Math.max(maxGround,g);
 }
 // Apply the same rigid full-span check to the exact loaded footprint.
 // Interior DEM discontinuities may escape the original radial probes.
 if(maxGround-minGround>=.45)return null;
 // Same rigid 45 cm grade budget as villageFurnitureFlatOK.
 // Never guess a height when the rendered footprint has missing data.
 return Number.isFinite(support)&&Math.abs(support-y)<.45?support+.005:null;
}

// Reuse the indexed triangle iteration in SNU streetscape.js part/merge
// and KAIST campus-planting.js stemGeometry. Check triangle interiors as
// well as vertices of the transformed CC0 model; no collision mesh is added.
export function villageBenchContacts(vertices,index){
 if(!vertices.length||vertices.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)))return null;
 const n=index==null?vertices.length:index.length;
 if(!n||n%3)return null;
 const contacts=vertices.slice();
 const average=(a,b,c)=>a.map((v,i)=>c===undefined?(v+b[i])*.5:(v+b[i]+c[i])/3);
 for(let i=0;i<n;i+=3){
  const ids=[i,i+1,i+2].map(j=>index==null?j:index[j]);
  if(ids.some(j=>!Number.isInteger(j)||j<0||j>=vertices.length))return null;
  const [a,b,c]=ids.map(j=>vertices[j]);
  contacts.push(average(a,b),average(b,c),average(c,a),average(a,b,c));
 }
 return contacts;
}

// Same pinned GLTFLoader + InstancedMesh transform as the shared SNU CC0
// campus-furniture.js loader. Check the existing CC0 manifest before loading.
// SNU streetscape.js receivers and the shared SNU cloud adapter. These
// materials belong to the locally loaded CC0 bench, not the shared loader.
export function configureVillageSeatLighting(T,mesh,skyUniforms=null){
 mesh.receiveShadow=true;
 const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
 for(const material of materials){
  if(material?.isMeshStandardMaterial)bindTerrainCloudShadow(T,material,skyUniforms);
 }
 return mesh;
}

export async function addVillageSeating(T,scene,sites,height,blocked,clearance,skyUniforms=null){
 if(!sites.length)return 0;
 try{
  const response=await fetch('./assets/cc0/library.json');if(!response.ok)return 0;
  const entry=(await response.json()).items?.bench_wood;
  if(entry?.license!=='CC0-1.0'||entry.file!=='lib/bench_wood.glb')return 0;
  const {GLTFLoader}=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/loaders/GLTFLoader.js');
  // UW's shared manifest lists the donor bench but the shared GLB path is absent.
  // Use the exact pinned CC0 binary in this district, without changing shared assets.
  const gl=await new GLTFLoader().loadAsync(new URL('./assets/bench_wood.glb',import.meta.url).href);
  gl.scene.updateMatrixWorld(true);
  // Manifest bench: 1.6 x .902 m. Reject an unexpectedly oversized asset.
  const bounds=new T.Box3().setFromObject(gl.scene);
  if(bounds.isEmpty()||![bounds.min.x,bounds.min.y,bounds.min.z,bounds.max.x,bounds.max.y,bounds.max.z].every(Number.isFinite)||Math.max(...[bounds.min,bounds.max].flatMap(v=>[Math.abs(v.x),Math.abs(v.z)]))>1||
     Math.max(...[bounds.min.x,bounds.max.x].flatMap(x=>[bounds.min.z,bounds.max.z].map(z=>Math.hypot(x,z))))>1)return 0;
  // Evaluate the exact loaded donor positions, including node transforms.
  const contacts=[],contact=new T.Vector3();
  let validContacts=true;
  gl.scene.traverse(src=>{
   const p=src.isMesh&&src.geometry?.attributes?.position;
   if(!p)return;
   const vertices=[];
   for(let i=0;i<p.count;i++){
    contact.fromBufferAttribute(p,i).applyMatrix4(src.matrixWorld);
    vertices.push([contact.x,contact.y,contact.z]);
   }
   const samples=villageBenchContacts(vertices,src.geometry.index?.array);
   if(!samples){validContacts=false;return;}
   for(const sample of samples)contacts.push(sample);
  });
  if(!validContacts)return 0;
  sites=sites.map(p=>({...p,renderY:villageBenchSupport(contacts,p,height,clearance?(x,z,r)=>clearance(p.id,x,z,r):blocked)})).filter(p=>p.renderY!==null);
  if(!sites.length)return 0;
  const group=new T.Group();group.name='University Village mapped outdoor seating proxies';group.userData.sites=sites;
  const object=new T.Object3D(),matrix=new T.Matrix4();
  gl.scene.traverse(src=>{
   if(!src.isMesh||!src.geometry?.attributes?.position?.count)return;
   const inst=new T.InstancedMesh(src.geometry,src.material,sites.length);
   sites.forEach((p,i)=>{
    object.position.set(p.x,p.renderY,p.z);object.rotation.y=p.yaw;object.updateMatrix();
    matrix.multiplyMatrices(object.matrix,src.matrixWorld);inst.setMatrixAt(i,matrix);
   });
   inst.computeBoundingSphere();configureVillageSeatLighting(T,inst,skyUniforms);group.add(inst);
  });
  if(!group.children.length)return 0;
  scene.add(group);return sites.length;
 }catch(e){console.warn('Optional Village seating unavailable:',e);return 0;}
}

// Reuse the existing SNU CC0 loader and placement algorithm without copying assets or code.
export async function addVillageFurniture(T,scene,world,blocked,height=()=>0,skyUniforms=null){
 const center=villageCenter(world);if(!center)return 0;
 const nearby={...world,roads:villageFurnitureInputRoads(world)};
 const {addCampusFurniture}=await import('../../systems/campus-furniture.js');
 const nearTree=villageTreeClearance(world,blocked),nearParking=villageParkingClearance(world),nearDedicated=villageDedicatedAreaClearance(world),nearPlanting=villagePlantingClearance(world),nearCrossing=villageCrossingClearance(world),nearStair=villageStairClearance(world),nearRoad=villageRoadFootprintClearance(world),nearPaving=villagePavedFootprintClearance(world);
 const occupied=(x,z,r)=>blocked(x,z,r)||nearTree(x,z,r)||nearParking(x,z,r)||nearDedicated(x,z,r)||nearCrossing(x,z,r)||nearStair(x,z,r)||nearRoad(x,z,r)||nearPaving(x,z,r);
 const gardenBlocked=villageGardenClearance(world,occupied);
 const {shrubs,tufts}=splitVillageGardenSites(villageGardenSites(world,occupied,height,gardenBlocked));
 addVillageGardenShrubs(T,scene,shrubs,undefined,height,gardenBlocked,skyUniforms);
 addVillageGardenTufts(T,scene,tufts,height,gardenBlocked,skyUniforms);
 const seatingClearance=villageSeatingClearance(world,blocked);
 const seating=addVillageSeating(T,scene,villageSeatingSites(world,blocked,height,seatingClearance),height,blocked,seatingClearance,skyUniforms);
 const furniture=addCampusFurniture(T,scene,nearby,(x,z,r)=>!villageFurnitureFootprintFree(world,blocked,x,z,r)||occupied(x,z,r)||nearPlanting(x,z,r)||!villageFurnitureFlatOK(height,x,z,r,true),center,height,skyUniforms);
 const [count]=await Promise.all([furniture,seating]);return count;
}

// Reuse the SNU sports.js COL.turf palette (blob 7f877a5d7071338268df3e6f72ded83605e116da)
// and the UW Quad groundTexture seeded blade/noise recipe (blob ec47e10d936104f24f9cb81fb1be7d0b0fc28a60).
// Periodic blade frequencies avoid a visible repeat seam. This is a visual material,
// not a measured fiber sample or a photo texture.
// SNU textures.js gdH/gdN, via the authorized UW Quad JS port (blob 2e15b4adf22aea9a12b7b9f832623a42ba6a23b9).
// Only neutral macro brightness on synthetic turf: no natural dry-grass coloring.
function fract(x){return x-Math.floor(x);}

function mix(a,b,t){return a+(b-a)*t;}

function hash(x,z){
  x=fract(x*123.34);z=fract(z*456.21);
  const d=x*(x+45.32)+z*(z+45.32);
  return fract((x+d)*(z+d));
}

function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z);
  let u=fract(x),v=fract(z);
  u=u*u*(3-2*u);v=v*v*(3-2*v);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}

export function villageTurfBrightness(x,z){
 const broad=noise(x/23,z/23),patch=noise(x/8+7.3,z/8+7.3);
 return .90+.07*broad+.03*patch;
}

// Shared periodic blade field: preserve the existing SNU-palette albedo bytes.
function villageTurfBlade(x,y,size){
 const u=x/size*2*Math.PI,v=y/size*2*Math.PI;
 return Math.sin(13*u+43*v)*Math.sin(3*u+14*v);
}
export function villageTurfPixels(size=128){
 const pixels=new Uint8Array(size*size*4);
 let seed=8402;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const blade=villageTurfBlade(x,y,size);
  const tint=blade*9+(random()-.5)*16;
  pixels.set([79+tint,150+tint,64+tint,255],4*(y*size+x));
 }
 return pixels;
}
// Reuse the Village unit-paver linear relief texture and sampling path.
// Only the smooth blade field drives height, not the random albedo speckle.
// The shallow bump is a visual estimate; it never displaces the Seattle DEM.
export function villageTurfReliefPixels(size=128){
 const pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const v=Math.round(127.5+127.5*villageTurfBlade(x,y,size));
  pixels.set([v,v,v,255],4*(y*size+x));
 }
 return pixels;
}
// Reuse the ribbon's Float32 winding guard after the shared KAIST-derived
// landcover drape. Distinct source vertices can collapse in GPU precision.
// Keep valid faces and their coordinates; orient every retained face upward.
export function villageTurfFaceIndices(position,index){
 const kept=[],seen=new Set(),vertices=new Map(),aliases=new Map();
 if(!position||!index)return kept;
 const point=i=>[position.getX(i),position.getZ(i)];
 // The KAIST drape caches double-precision points at 1e-5 m before
 // Float32 upload. Distinct cache keys can become one rendered XZ point.
 // Turf Y is re-sampled from the same DEM at that XZ below, so weld only
 // exact rendered horizontal matches, never nearby but distinct points.
 const canonical=i=>{
  if(aliases.has(i))return aliases.get(i);
  const key=point(i).map(Math.fround).join(',');
  if(!vertices.has(key))vertices.set(key,i);
  const id=vertices.get(key);aliases.set(i,id);return id;
 };
 for(let i=0;i+2<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
  if(![a,b,c].every(j=>Number.isInteger(j)&&j>=0&&j<position.count&&Number.isFinite(position.getY(j))))continue;
  const winding=pavingBufferWinding(point(a),point(b),point(c));
  if(!Number.isFinite(winding)||winding===0)continue;
  // The KAIST-derived clipper shares vertex IDs across cells. A repeated
  // face (including reversed winding) must not draw or weight normals twice.
  const ids=[a,b,c].map(canonical);
  const key=ids.slice().sort((x,y)=>x-y).join(',');
  if(seen.has(key))continue;
  seen.add(key);
  if(winding<0)kept.push(...ids);else kept.push(ids[0],ids[2],ids[1]);
 }
 return kept;
}
// Compact only the surviving indexed faces before UVs and DEM normals.
// Orphaned vertices from collapsed faces must not expand the mesh bounds.
// Preserve every referenced Float32 position and the donor face order.
export function compactVillageTurf(position,faces){
 const vertices=[],indices=[],remap=new Map();
 for(const old of faces){
  if(!remap.has(old)){
   remap.set(old,vertices.length/3);
   vertices.push(position.getX(old),position.getY(old),position.getZ(old));
  }
  indices.push(remap.get(old));
 }
 return {vertices,indices};
}
// KAIST campus-surface-mesh.js clips each convex face to the terrain grid.
// Compare the actual Float32 projected area before and after clipping; a
// partly emitted parcel must not hide the existing shared landcover.
// The 0.1% / 1 mm² allowance is a rendering tolerance, not a survey claim.
export function villageTurfProjectedArea(position,indices=null){
 const count=indices?indices.length:position.count;
 if(count%3)return NaN;
 let area=0;
 const point=i=>[position.getX(i),position.getZ(i)];
 for(let i=0;i<count;i+=3){
  const ids=[0,1,2].map(j=>indices?indices[i+j]:i+j);
  if(!ids.every(j=>Number.isInteger(j)&&j>=0&&j<position.count))return NaN;
  const twice=pavingBufferWinding(...ids.map(point));
  if(!Number.isFinite(twice))return NaN;
  area+=Math.abs(twice)*.5;
 }
 return area;
}
export function villageTurfCoverageOK(expected,actual){
 return Number.isFinite(expected)&&Number.isFinite(actual)&&expected>0&&actual>0&&
  Math.abs(actual-expected)<=Math.max(.000001,expected*.001);
}
export function isVillageTurf(world,area){
 const t=area?.tags||{};
 return t.landuse==='grass'&&t.surface==='artificial_turf'&&isGroundTagged(t)&&
  validClosedRing(area.points)&&area.points.every(q=>inVillage(world,...q));
}
// Same replacement contract as addQuadLandscape: return a filtered landcover
// input only for parcels that produced a usable replacement mesh. Preserve
// mapped trees, other areas and the original world for collision/minimap.
export function addVillageTurf(T,scene,world,height,ground,skyUniforms=null){
 return addVillageGroundCover(T,scene,world,height,ground,false,undefined,skyUniforms);
}
// Exact mapped garden rings only; explicit non-vegetated surfaces stay shared.
export function isVillageGardenGround(world,area){
 const t=area?.tags||{};
 return villageGardenSurface(t)&&isGroundTagged(t)&&
  validClosedRing(area.points)&&area.points.every(q=>inVillage(world,...q));
}
export function addVillageGardenGround(T,scene,world,height,ground,canvas,skyUniforms=null){
 return addVillageGroundCover(T,scene,world,height,ground,true,canvas,skyUniforms);
}
// Same rendered-coordinate DEM guard as villagePavingFace. The shared
// KAIST landcover clipper can emit a rounded boundary coordinate; do not
// let triangleHeight's edge clamp substitute terrain outside the grid.
// Reject the whole optional replacement and retain the original OSM parcel.
export function villageGroundCoverValid(position,drape){
 if(!position?.count||!drape)return false;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  if(![x,y,z].every(Number.isFinite)||!drape.contains(x,z))return false;
 }
 return true;
}

function addVillageGroundCover(T,scene,world,height,ground,garden,canvas,skyUniforms){
 const candidates=(world.areas||[]).filter(a=>(garden?isVillageGardenGround:isVillageTurf)(world,a));
 const replaced=new Set(),meshes=[];
 if(!candidates.length)return {landcoverData:world,meshes};
 const drape=promenadeDrape(ground);
 if(!drape)return {landcoverData:world,meshes};
 let material;
 for(const area of candidates){
  if(!area.points.every(q=>drape.contains(...q)))continue;
  const shape=new T.Shape();
  area.points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));
  shape.closePath();
  const flat=new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
  const expected=villageTurfProjectedArea(flat.attributes.position,flat.index?.array);
  const g=drapeTriangles(T,flat,ground,drape.height);flat.dispose();
  const faces=villageTurfFaceIndices(g.attributes.position,g.index);
  if(!faces.length||!villageTurfCoverageOK(expected,villageTurfProjectedArea(g.attributes.position,faces))){g.dispose();continue;}
  const compact=compactVillageTurf(g.attributes.position,faces);
  // The shared draper may supply attributes for the pre-weld vertex list.
  // Rebuild normals and material attributes against the compact index buffer.
  for(const name of Object.keys(g.attributes))if(name!=='position')g.deleteAttribute(name);
  g.setAttribute('position',new T.Float32BufferAttribute(compact.vertices,3));
  g.setIndex(compact.indices);
  g.boundingBox=null;g.boundingSphere=null;
  const p=g.attributes.position;
  if(!villageGroundCoverValid(p,drape)){g.dispose();continue;}
  if(garden){
   // Reuse the shared KAIST-derived landcover tint and its 45 mm lift.
   // The existing leaf shader uses world XZ, so no new UV projection.
   const colors=new Float32Array(p.count*3);
   colorParcelVertices(p,colors,new T.Color(0x7b9a66),drape.height);
   g.setAttribute('color',new T.BufferAttribute(colors,3));
  }else{
  const uv=[],colors=[];
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i);
   // Same .075 m render-only offset as the UW Quad lawn, above the
   // general .045 m park surface; no change to DEM or physical walking.
   p.setY(i,drape.height(x,z)+.075);uv.push(x/.64,z/.64);
   const tone=villageTurfBrightness(x,z);colors.push(tone,tone,tone);
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  }
  // Both donor material paths re-sample the rendered Float32 coordinates.
  // Validate the resulting positions before normals, bounds or scene insertion.
  if(!villageGroundCoverValid(p,drape)){g.dispose();continue;}
  g.computeVertexNormals();
  if(drape.normal){
   const n=g.attributes.normal;
   for(let i=0;i<p.count;i++){
    const normal=drape.normal(p.getX(i),p.getZ(i));
    if(normal)n.setXYZ(i,...normal);
   }
  }
  if(!material&&garden){
   // Direct reuse of authorized KAIST foliage grain, not surveyed ground cover.
   material=villageLeafMaterial(T,canvas);
   material.side=T.DoubleSide;material.roughness=1;
    // Reuse the existing turf depth-bias approach for garden detail.
    // Shared OSM parks/grass may overlap a garden at the same 45 mm lift.
    // Bias only raster depth, not DEM heights; keep turf's stronger bias.
    material.polygonOffset=true;material.polygonOffsetFactor=-1;material.polygonOffsetUnits=-2;
  }
  if(!material){
   const texture=new T.DataTexture(villageTurfPixels(),128,128);
   texture.colorSpace=T.SRGBColorSpace;villageSurfaceSampling(T,texture);texture.needsUpdate=true;
   const bumpMap=new T.DataTexture(villageTurfReliefPixels(),128,128);
   villageSurfaceSampling(T,bumpMap);bumpMap.needsUpdate=true;
   material=new T.MeshStandardMaterial({map:texture,bumpMap,bumpScale:.004,vertexColors:true,roughness:.96,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  }
  // Share the live SNU-derived cloud projection with Village pavement.
  // The adapter ignores repeated bindings of the shared parcel material.
  bindTerrainCloudShadow(T,material,skyUniforms);
  const mesh=new T.Mesh(g,material);mesh.name=garden?'University Village mapped garden ground':'University Village mapped artificial turf';
  // Like the KAIST pavement receiver, keep shadows on the replacement surface.
  mesh.receiveShadow=true;
  mesh.userData.osmId=area.id;scene.add(mesh);meshes.push(mesh);replaced.add(area);
 }
 return {landcoverData:replaced.size?{...world,areas:world.areas.filter(a=>!replaced.has(a))}:world,meshes};
}
