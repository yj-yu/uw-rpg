// University Village pedestrian realm. OSM centerlines remain authoritative.
// The zone is a review window, NOT the legal retail parcel boundary.
import {terrainClip as clipToTerrain,walkLine,treeSectorLOD,validParcelRing,colorParcelVertices,drapeTriangles} from '../../systems/landcover.js';
import {roadGrain,sidewalkSigns,streetVisualWidth,appendPedestrianArea} from '../../systems/streets.js';
import {triangleHeight,flowlineSides} from '../../systems/terrain.js';
import {selectTreeLocations} from '../../systems/tree-placement.js';
import {leafMaterial} from '../../systems/tree-geometry.js';
const CENTER=[-122.29892,47.66309], RADIUS=230;
const pedestrian=new Set(['footway','pedestrian','path']);
const paved=new Set(['paved','paving_stones','sett','concrete','concrete:plates','bricks','asphalt']);
// OSM layer is relative ordering, not surveyed height. For replacement
// meshes require ground-level tags; explicit no/zero tags are not elevation.
// Share the existing SNU furniture adapter's access exclusions across the
// Village replacement renderers. Restricted OSM features stay in the
// original renderer; this is not a gameplay access or collision change.
function villagePublicFootAccess(t){
 return t.access!=='private'&&t.access!=='no'&&t.foot!=='no'&&t.foot!=='private';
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
 if(Math.abs(lon+122.308)>.1||Math.abs(lat-47.655)>.1)return null;
 return [(CENTER[0]-lon)*111320*Math.cos(lat*Math.PI/180),(lat-CENTER[1])*110574];
}
// SNU streetscape inside() scopes decorative sites. For CC0 furniture,
// extend that existing district guard to the full donor clearance disk,
// so a center inside the review circle cannot reserve space outside it.
// This is a worker boundary, not a surveyed parcel or gameplay barrier.
export function inVillage(world,x,z,radius=0){
 const c=villageCenter(world);
 return !!c&&Number.isFinite(radius)&&radius>=0&&Math.hypot(x-c[0],z-c[1])+radius<=RADIUS;
}
// OSM pedestrian area ways are closed rings, not looped centerlines.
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
 // Keep the shared KAIST-derived default width and explicit OSM precedence.
 const tags=road.tags||{};
 return streetVisualWidth({...tags,highway:pedestrian.has(tags.highway)?tags.highway:'footway'});
}
// Original procedural material, not a copied photograph. The grey staggered
// rectangular units are a visual reference from Another Believer's CC BY-SA
// 4.0 photo (2024-04-06); the OSM surface tag decides where they are used.
const unitPavers=new Set(['paving_stones','sett','bricks']);
// Visual depth bias only: area surface tags describe the whole plaza, while
// centerline tags describe navigation routes. Keep explicit plaza paving above
// 65 mm Village strips and 62 mm shared ground-level path strips, below curbs.
const PLAZA_LIFT=.078;
export function paverPixels(size=64){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const row=y<size/2?0:1, sx=(x+row*size/2)%size, sy=y%(size/2);
  const joint=sx<1||sy<1, bevel=sx<3||sy<3||sx>=size-1||sy>=size/2-1;
  const grain=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)%13;
  const v=joint?125:bevel?174:204+grain;
  data.set([v,v,v,255],4*(y*size+x));
 }
 return data;
}

// Separate linear height texture: mortar is recessed, never a raised ridge.
// The same UV repeat covers 0.24 m by 0.24 m (two staggered courses).
export function paverReliefPixels(size=64){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const row=y<size/2?0:1,sx=(x+row*size/2)%size,sy=y%(size/2);
  const d=Math.min(sx,size-sx,sy,size/2-sy);
  const v=d===0?0:d===1?128:255;
  data.set([v,v,v,255],4*(y*size+x));
 }
 return data;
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
 const height=(x,z)=>triangleHeight(grid,values,x,z);
 const contains=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=x0&&x<=x1&&z>=z0&&z<=z1;
 return {height,ground:geometry,contains,split(points,emit){
  // Reject nonfinite coordinates too; retain UV payloads after x/z.
  if(!Array.isArray(points)||points.length<3||typeof emit!=='function')return false;
  for(const q of points)if(!Array.isArray(q)||q.length<2||!contains(q[0],q[1]))return false;
  subdivide(points,emit);return true;
 }};
}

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

// Use the actual Float32 position precision for both donor plaza triangles
// and clipped path strips. Double-precision slivers can collapse at the
// buffer boundary even after the KAIST clipper removes duplicate nodes.
function pavingBufferWinding(a,b,c){
 const ax=Math.fround(a[0]),az=Math.fround(a[1]);
 return (Math.fround(b[0])-ax)*(Math.fround(c[1])-az)-(Math.fround(b[1])-az)*(Math.fround(c[0])-ax);
}
// The shared KAIST parcel clipper also writes Float32 positions. Keep its
// indexed geometry and vertex colors, removing only collapsed faces and
// correcting reversed uploaded winding before expanding the Village mesh.
export function orientVillageParcelFaces(geometry){
 const p=geometry.attributes.position,index=geometry.index;
 if(!p||!index)return false;
 const faces=[];let changed=false;
 const point=i=>[p.getX(i),p.getZ(i)];
 for(let i=0;i+2<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
  const winding=pavingBufferWinding(point(a),point(b),point(c));
  if(!winding){changed=true;continue;}
  if(winding>0){faces.push(a,c,b);changed=true;}
  else faces.push(a,b,c);
 }
 if(changed)geometry.setIndex(faces);
 return changed;
}
export function pavingGeometry(T,roads,height,groundGeometry){
 const drape=promenadeDrape(groundGeometry);
 const bins=Array.from({length:4},()=>({pos:[],colors:[],uv:[]})),color=new T.Color(),plazaIds=[],asphaltIds=[];
 function tri(a,b,c,tint,kind,lift=.065){
  const bin=bins[kind];color.set(tint);
  const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const det=cross(a,b,c);if(Math.abs(det)<1e-8)return;
  function emit(p,q,r,sample){
   if(Math.abs(cross(p,q,r))<1e-8)return;
   const winding=pavingBufferWinding(p,q,r);if(!winding)return;
   // Preserve upward winding even if the clipper returns reversed vertices.
   for(const point of winding<0?[p,q,r]:[p,r,q]){
    const [x,z]=point,wb=cross(a,point,c)/det,wc=cross(a,b,point)/det,wa=1-wb-wc;
    bin.pos.push(x,sample(x,z)+lift,z);bin.colors.push(color.r,color.g,color.b);
    bin.uv.push(wa*a[2]+wb*b[2]+wc*c[2],wa*a[3]+wb*b[3]+wc*c[3]);
   }
  }
  if(drape?.split([a,b,c],cell=>{
   for(let i=1;i+1<cell.length;i++)emit(cell[0],cell[i],cell[i+1],drape.height);
  }))return;
  emit(a,b,c,height);
 }
 for(const road of roads){
  if(!validVillageCenterline(road.points)||(road.tags.area==='yes'&&!isVillagePlaza(road)))continue;
  const w=promenadeWidth(road);
  const units=unitPavers.has(road.tags.surface),asphalt=road.tags.surface==='asphalt';
  // Match the shared KAIST-derived path renderer: explicit concrete is a
  // continuous full-width surface, not a decorative dark border.
  const concrete=['concrete','concrete:plates'].includes(road.tags.surface);
  const kind=asphalt?2:units?1:concrete?3:0,before=bins[kind].pos.length;
  // Asphalt uses the shared street material's base color; white vertices
  // preserve the exact SNU wetness multiplication at district seams.
  const tint=asphalt||concrete?0xffffff:road.tags.surface==='bricks'?0xb8a293:units?0xa7a6a3:0xbab5aa;
  // Remove duplicate nodes before densification; preserve actual endpoints.
  const p=promenadePoints(road);
  if(p.length<2)continue;
  if(road.tags.area==='yes'){
   // Use the shared KAIST highway-area mesh on the validated rendered DEM.
   // Convert only the donor index/UV representation to our material bins.
   // Retain the existing fallback for path areas or out-of-grid polygons.
   if(drape&&p.every(q=>drape.contains(...q))){
    const shared={position:[],uv:[],index:[]};
    if(appendPedestrianArea(T,shared,p,road.tags,drape.height,PLAZA_LIFT,(ring,emit)=>drape.split(ring,emit))){
     color.set(tint);
     const bin=bins[kind],scale=(asphalt||concrete) ? .5 : 1/.24;
     for(let j=0;j<shared.index.length;j+=3){
      const ids=shared.index.slice(j,j+3).map(i=>i*3);
      // Clip fans can contain sub-millimetre slivers that collapse in
      // Float32 BufferGeometry. Reject those before computing normals.
      const [a,b,c]=ids.map(i=>[shared.position[i],shared.position[i+2]]);
      const winding=pavingBufferWinding(a,b,c);
      if(!winding)continue;
      if(winding>0)[ids[1],ids[2]]=[ids[2],ids[1]];
      for(const k of ids){
       const x=shared.position[k],z=shared.position[k+2];
       bin.pos.push(x,shared.position[k+1],z);
       bin.colors.push(color.r,color.g,color.b);bin.uv.push(x*scale,z*scale);
      }
     }
     if(bin.pos.length>before){plazaIds.push(road.id);if(asphalt)asphaltIds.push(road.id);continue;}
    }
   }
   // Reuse Three.js polygon triangulation and the existing KAIST DEM clipper.
   // Remove the closing duplicate; preserve the concave surveyed OSM outline.
   // World-metre UVs keep the same 0.24 m paver repeat across the entire plaza.
   const ring=p.slice(0,-1).map(([x,z])=>new T.Vector2(x,z));
   const vertices=ring.map(({x,y:z})=>[x,z,asphalt||concrete?x*.5:x/.24,asphalt||concrete?z*.5:z/.24]);
   // The more specific mapped area finish wins over coincident route strips.
   // The 13 mm difference is a rendering bias, not a surveyed elevation.
   for(const [a,b,c] of T.ShapeUtils.triangulateShape(ring,[]))
    tri(vertices[a],vertices[b],vertices[c],tint,kind,PLAZA_LIFT);
   if(bins[kind].pos.length>before){plazaIds.push(road.id);if(asphalt)asphaltIds.push(road.id);}
   continue;
  }
  const rows=promenadeRows(p);
  // Unit segment normals prevent unequal-length segments from narrowing
  // a corner. Reuse KAIST's 1.85 half-width miter cap at acute turns.
  // Use a common world-metre grid for unit pavers and plazas, matching
  // the shared KAIST-derived street renderer's world-coordinate UV approach.
  // This is an illustrative course orientation, not a surveyed bearing.
  // Plain pavement retains its local metre coordinates.
  // Closed OSM walk loops (including Village Green) need a cyclic mitre at
  // their duplicated endpoint. Keep cumulative distance for plain paths, but use identical
  // incoming/outgoing tangents at both sides of the closure.
  const sections=promenadeSides(rows,w).map((pair,i)=>[pair[1],pair[0]].map(([x,z],j)=>{
   const off=j===0?-w/2:w/2;
   return [x,z,asphalt||concrete?x*.5:units?x/.24:off/.24,asphalt||concrete?z*.5:units?z/.24:rows[i][2]/.24];
  }));
  for(let i=1;i<sections.length;i++)for(let j=0;j<sections[i].length-1;j++){
   const a=sections[i-1][j],b=sections[i-1][j+1],c=sections[i][j],d=sections[i][j+1];
   // +Z points south: use upward-facing winding.
   tri(a,b,c,tint,kind);tri(b,d,c,tint,kind);
  }
  if(asphalt&&bins[kind].pos.length>before)asphaltIds.push(road.id);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(bins.flatMap(b=>b.pos),3));
 g.setAttribute('color',new T.Float32BufferAttribute(bins.flatMap(b=>b.colors),3));
 g.setAttribute('uv',new T.Float32BufferAttribute(bins.flatMap(b=>b.uv),2));
 let offset=0;bins.forEach((b,i)=>{const n=b.pos.length/3;if(n)g.addGroup(offset,n,i);offset+=n});
 g.computeVertexNormals();if(offset)g.computeBoundingSphere();g.userData.osmPlazaIds=plazaIds;g.userData.osmAsphaltIds=asphaltIds;return g;
}
// KAIST campus-roads.js (blob 9f3e6d386c000bc8283ef6a1266e20759e704d7d):
// reuse its world-space aggregate sample and concrete grit coefficient.
// UW's shared roadGrain is baked grayscale, so use only its red channel.
// No joints or surveyed finish inferred for generic paved or concrete ways.
export function applyVillagePavementGrain(material,grain){
 material.userData.uwVillageGrain=true;
 material.onBeforeCompile=s=>{
  s.uniforms.villageRoadGrain={value:grain};
  s.vertexShader='varying vec2 villageGroundXZ;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvillageGroundXZ=position.xz;');
  s.fragmentShader='uniform sampler2D villageRoadGrain; varying vec2 villageGroundXZ;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\nfloat villageGrit=texture2D(villageRoadGrain,villageGroundXZ/2.15).r-.50;\ndiffuseColor.rgb*=1.+villageGrit*.37;');
 };
}
// KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
// Reuse the 59 m aggregate mottling and .12 concrete coefficient.
// UW roadGrain is grayscale: use red, retaining the existing fine-grain map.
// Illustrative shading, not surveyed color or physical displacement.
// KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
// combines fine grit and 59 m mottling for concrete. Outdoor seating has no
// surveyed finish: keep its neutral tint and reuse this broad variation only.
// Share the existing grain uniform and world coordinate varying; no new map.
export function applyVillageSeatingGrain(material,grain){
 applyVillagePavementGrain(material,grain);
 const base=material.onBeforeCompile;
 const baseKey=material.customProgramCacheKey();
 material.userData.uwVillageSeatingMottling=true;
 material.onBeforeCompile=function(shader,renderer){
  base.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace(
   'diffuseColor.rgb*=1.+villageGrit*.37;',
   'float villageMottling=texture2D(villageRoadGrain,villageGroundXZ/59.).r-.5;\ndiffuseColor.rgb*=1.+villageGrit*.37+villageMottling*.12;');
 };
 // The seating variant must not reuse the fine-grain-only pavement program.
 material.customProgramCacheKey=()=>baseKey+':village-seating-mottling-v1';
}
// KAIST campus-roads.js regular asphalt uses 59 m mottling with coefficient .14;
// concrete retains .12. Adapt its green channel to the shared grayscale UW
// aggregate. Keep the existing asphalt map, tint, roughness and wetness.
function applyVillageSurfaceMottling(material,grain,kind,coefficient){
 const name='village'+kind;
 material.userData['uwVillage'+kind+'Mottling']=true;
 material.onBeforeCompile=s=>{
  s.uniforms[name+'Grain']={value:grain};
  s.vertexShader='varying vec2 '+name+'XZ;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n'+name+'XZ=position.xz;');
  s.fragmentShader='uniform sampler2D '+name+'Grain; varying vec2 '+name+'XZ;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\nfloat villageMottling=texture2D('+name+'Grain,'+name+'XZ/59.).r-.5;\ndiffuseColor.rgb*=1.+villageMottling*'+coefficient+';');
 };
 // The two closures have the same source but different GLSL. Key explicitly.
 material.customProgramCacheKey=()=>`village-${kind.toLowerCase()}-mottling-v1`;
}
export function applyVillageConcreteMottling(material,grain){
 applyVillageSurfaceMottling(material,grain,'Concrete','.12');
}
export function applyVillageAsphaltMottling(material,grain){
 applyVillageSurfaceMottling(material,grain,'Asphalt','.14');
}
// KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0):
// directly reuse its staggered tile-cell shade and derivative-based distance fade.
// The existing Village map encodes mortar and bevel; do not darken them twice.
// World coordinates follow the original 0.24 m tile / 0.12 m course, not a survey.
export function applyVillagePaverShade(material,grain){
 material.userData.uwVillagePaverShade=true;
 material.onBeforeCompile=s=>{
  s.uniforms.villagePaverGrain={value:grain};
  s.vertexShader='varying vec2 villagePaverTile;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvillagePaverTile=position.xz/vec2(.24,.12);');
  s.fragmentShader='uniform sampler2D villagePaverGrain; varying vec2 villagePaverTile;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\nvec2 tile=villagePaverTile;\nvec2 fw=max(fwidth(tile),vec2(.0001));\ntile.x+=.5*mod(floor(tile.y),2.);\nvec2 c=floor(tile);\nfloat fade=1.-smoothstep(.20,.98,max(fw.x,fw.y));\nfloat shade=texture2D(villagePaverGrain,(mod(c,251.)+.5)/256.).r-.5;\ndiffuseColor.rgb*=1.+fade*shade*.26;');
 };
}
// Share the existing KAIST grain allocation across Village surfaces in a
// single scene; old scenes are not held alive by the cache.
const villageGrainByScene=new WeakMap(),villageConcreteByScene=new WeakMap(),villagePaversByScene=new WeakMap();
// Follow the existing KAIST-derived scene grain cache: reuse the original
// color/relief pair for separate plaza and path meshes in the same scene.
function villagePaverTextures(T,scene){
 let textures=villagePaversByScene.get(scene);
 if(!textures){
  const map=new T.DataTexture(paverPixels(),64,64);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  const bumpMap=new T.DataTexture(paverReliefPixels(),64,64);
  bumpMap.wrapS=bumpMap.wrapT=T.RepeatWrapping;bumpMap.magFilter=T.LinearFilter;
  bumpMap.minFilter=T.LinearMipmapLinearFilter;bumpMap.generateMipmaps=true;bumpMap.needsUpdate=true;
  textures={map,bumpMap};villagePaversByScene.set(scene,textures);
 }
 return textures;
}
function villageGrain(T,scene){
 let grain=villageGrainByScene.get(scene);
 if(!grain){
  const {size,bytes}=roadGrain();grain=new T.DataTexture(bytes,size,size);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
  villageGrainByScene.set(scene,grain);
 }
 return grain;
}
// Reuse the shared UW buildStreets concrete aggregate conversion, derived
// from KAIST (systems/streets.js blob eeaf3b116a2690c8b91159eedd1b6bee18377d0d).
function villageConcreteGrain(T,scene,grain){
 let texture=villageConcreteByScene.get(scene);
 if(!texture){
  const {data,width,height}=grain.image;
  const bytes=data.map((value,index)=>index%4===3?255:Math.round(195+value*.32));
  texture=new T.DataTexture(bytes,width,height);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
  villageConcreteByScene.set(scene,texture);
 }
 return texture;
}
// SNU roads.js (10b3e55eac56fd62236f246efd866e08157995a1) and KAIST
// campus-roads.js (5cb227c85e1e7312c2d4a200917fa165273721f0) cap
// road texture anisotropy at eight and respect the renderer capability.
// Resolve it at draw time so the integration entrypoint stays unchanged.
export function setVillageAnisotropy(renderer,textures){
 const limit=renderer?.capabilities?.getMaxAnisotropy?.()||1;
 const anisotropy=Math.max(1,Math.min(8,limit));
 for(const texture of textures){
  if(texture.anisotropy!==anisotropy){
   texture.anisotropy=anisotropy;texture.needsUpdate=true;
  }
 }
}
export function addVillagePaving(T,scene,promenades,height=()=>0,groundGeometry,wetness=null){
 if(!promenades.length)return null;
 const g=pavingGeometry(T,promenades,height,groundGeometry);if(!g.attributes.position.count){g.dispose();return null}
 const plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide});
 const hasPlain=g.groups.some(group=>group.materialIndex===0),hasUnits=g.groups.some(group=>group.materialIndex===1),hasConcrete=g.groups.some(group=>group.materialIndex===3);
 // Keep the material slot even if unused, but do not allocate its textures.
 const units=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide});
 const materials=[plain,units],textures=[];
 if(hasUnits){
  const {map,bumpMap}=villagePaverTextures(T,scene);
  units.map=map;units.bumpMap=bumpMap;units.bumpScale=.004;
  textures.push(map,bumpMap);
 }
 // Reuse the existing KAIST aggregate texture for explicit asphalt/concrete.
 if(hasPlain||hasUnits||hasConcrete||g.userData.osmAsphaltIds.length){
  const grain=villageGrain(T,scene);textures.push(grain);
  if(hasPlain)applyVillagePavementGrain(plain,grain);
  if(hasUnits)applyVillagePaverShade(units,grain);
  if(g.userData.osmAsphaltIds.length||hasConcrete){
   // Match the KAIST-derived UW buildStreets asphalt palette and dry roughness.
   const asphalt=new T.MeshStandardMaterial({color:0x81848a,vertexColors:true,roughness:.95,side:T.DoubleSide,map:grain});
   if(g.userData.osmAsphaltIds.length)applyVillageAsphaltMottling(asphalt,grain);
   materials.push(asphalt);
  }
  if(hasConcrete){
   const concrete=villageConcreteGrain(T,scene,grain);textures.push(concrete);
   // Reuse the same scene aggregate and subtle seating relief on mapped
   // concrete promenades. This is illustrative microrelief, not displacement.
   const material=new T.MeshStandardMaterial({color:0xb6b3aa,vertexColors:true,roughness:.95,side:T.DoubleSide,map:concrete,bumpMap:concrete,bumpScale:.002});
   applyVillageConcreteMottling(material,grain);materials.push(material);
  }
 }
 // Match the existing KAIST-derived shared street depth bias (UW streets.js
 // blob 64cbd8fe46c59fc575a252917d5b963be915f861). Village strips are only 3 mm above the
 // shared path strips: using the same raster bias avoids mismatched depth
 // treatment at intersections while keeping the mapped plaza lift, UVs,
 // geometry and all collision/elevation data unchanged.
 for(const material of materials){
  material.polygonOffset=true;material.polygonOffsetFactor=-1;material.polygonOffsetUnits=-2;
 }
 // Use the SNU-derived shared street wetness controller; register only
 // material groups actually rendered. No separate rain timer or weather state.
 for(const group of g.groups)wetness?.register(group.materialIndex===2?'asphalt':group.materialIndex===3?'concrete':'walk',materials[group.materialIndex]);
 const mesh=new T.Mesh(g,materials);mesh.name='University Village mapped paved promenades';
 // KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
 // and SNU roads.js (blob 7526551774102645486b61549741f383cd01a39e):
 // ground surfaces receive scene shadows without casting extra shadows.
 mesh.receiveShadow=true;
 mesh.onBeforeRender=renderer=>setVillageAnisotropy(renderer,textures);
 scene.add(mesh);return mesh;
}
// Shared by the garden and furniture adapters: use the actual closed OSM ring,
// not its bounding rectangle. Distance allows for the prop's existing radius.
 const segmentDistance=(x,z,a,b)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
  const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
  return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
 };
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
const validClosedRing=ring=>validParcelRing(ring)&&
 Math.abs(ring.slice(1).reduce((sum,b,i)=>sum+(ring[i][0]-ring[0][0])*(b[1]-ring[0][1])-(b[0]-ring[0][0])*(ring[i][1]-ring[0][1]),0))>1e-6;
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
// Match the shared landcover kind precedence for both rendering and clearance.
function villageLandcoverKind(area){
 const t=area.tags||{};return t.leisure||t.landuse||t.natural;
}
function isVillageTurf(area){
 return area.tags?.surface==='artificial_turf'&&villageLandcoverKind(area)==='grass';
}
const villageReservedCover=new Set(['scrub','wood','forest','heath','wetland','orchard']);
// SNU sports.js cullForeign (blob 7f877a5d7071338268df3e6f72ded83605e116da)
// keeps unrelated scenery out of mapped playing surfaces. Reserve their
// Seattle OSM polygons before decoration instead of hiding meshes afterward.
// Mixed-use parks and recreation grounds remain available.
const villagePlayingSurfaces=new Set(['pitch','playground','golf_course']);
function isGroundExclusion(area){
 const t=area.tags||{};
 if(!isGroundTagged(t))return false;
 // Preserve existing KAIST-derived woodland and SNU vegetation occupancy.
 // These mapped landcover types are not free space for decorative CC0 props
 // or overlapping garden proxies. Park and meadow remain mixed-use surfaces.
 return villageReservedCover.has(villageLandcoverKind(area))||villagePlayingSurfaces.has(villageLandcoverKind(area))||isVillageTurf(area)||t.leisure==='outdoor_seating'||t.amenity==='parking'||t.landuse==='construction'||
  (t.area==='yes'&&pedestrian.has(t.highway))||
  t.natural==='water'||t.waterway==='riverbank'||t.landuse==='reservoir';
}

// Shared KAIST-derived street envelope: match the current UW road widths
// and one-sided sidewalks for both decorative shrubs and SNU furniture.
const CROSSING_RESERVE=2.5,STAIR_RESERVE=.60;
function surfaceClearanceSegments(roads,crossingReserve=0,stairsReserve=0,promenades=[]){
 const segments=[];
 // The KAIST-derived Village replacements already reserve their exact
 // projected plaza or bounded-miter ribbon triangles. A second shared-road
 // capsule invents wider strips and round endcaps that are not rendered.
 const replaced=new Set(promenades);
 for(const road of roads||[]){
  if(replaced.has(road))continue;
  const t=road.tags||{};
  // Match the non-rendered highway categories in the current shared
  // KAIST-derived streets.js. Retain passages and relative layer-only ways:
  // a negative OSM layer can still be a ground path under a bridge.
  if((t.area==='yes'&&!validClosedRing(road.points))||!t.highway||['proposed','construction','raceway','corridor','elevator'].includes(t.highway)||
   t.tunnel==='yes'||(t.bridge&&t.bridge!=='no')||t.location==='underground'||
   (t.indoor&&t.indoor!=='no')||(t.level&&String(t.level)!=='0'))continue;
  // Reuse the shared SNU-derived sidewalk side/precedence helper (UW main
  // systems/streets.js blob eeaf3b116a2690c8b91159eedd1b6bee18377d0d).
  // Match buildStreets: explicit sidewalk tags apply to every motor road;
  // only untagged primary/secondary/tertiary/residential ways get the fallback.
  // Decorative meshes must not occupy rendered sidewalks.
  // Use the current shared KAIST-derived width, including service subtypes.
  const half=streetVisualWidth(t)/2;
  const motor=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/.test(t.highway);
  const sidewalkFallback=/primary|secondary|tertiary|residential/.test(t.highway);
  for(let i=1;i<(road.points||[]).length;i++){
   const a=road.points[i-1],b=road.points[i];
   // Shared woodland input validation: never bridge gaps in malformed ways.
   if(!validVillagePoint(a)||!validVillagePoint(b))continue;
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   if(len<.05)continue;
   // SNU streetscape nearCW reserves 2.5 m around crossing approaches.
   // Use the mapped Seattle segment rather than a donor campus crossing circle;
   // the existing prop radius is added by the lookup. No new road geometry.
   // SNU streetscape lampOK reserves .60 m around stair footprints. Use
   // the actual Seattle OSM step way width, then the same decorative buffer.
   const reserve=t.highway==='steps'?half+stairsReserve:half;
   segments.push([a,b,villageCrossing(t)?Math.max(reserve,crossingReserve):reserve]);
   if(motor)for(const sign of sidewalkSigns(t,sidewalkFallback)){
    const off=sign*(half+.85),ox=-dz/len*off,oz=dx/len*off;
    segments.push([[a[0]+ox,a[1]+oz],[b[0]+ox,b[1]+oz],.85]);
   }
  }
 }
 return segments;
}

// Adapt the 20 m broad-phase grid from the existing SNU CC0 furniture
// adapter (systems/campus-furniture.js, blob 0a04ac4c2fda64c851515866a45b6cc2c171464c).
// Index the true half-width; expand the query by the caller's radius.
// Keep the exact distance predicate, including strict boundary semantics.
// Share the existing SNU-derived broad phase between exact segments and parcel rings.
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

// Keep the exact KAIST ribbon triangles and OSM rings as the narrow phase.
// Large parcels fall back to the overflow list, not to bounding rectangles.
export function makeVillageRingLookup(rings,inclusive=true){
 return makeVillageBoundsLookup(rings,b=>[b.minX,b.minZ,b.maxX,b.maxZ],(b,x,z,margin)=>{
  if(outsideRingBounds(x,z,b,margin))return false;
  const c=ringClearance(x,z,b.ring);
  return c.inside||(inclusive?c.edge<=margin:c.edge<margin);
 });
}

// Reuse the SNU-derived segment grid for the shared KAIST tree inventory.
// A zero-length segment is exactly a root-collar circle. Keep the original
// strict distance threshold; no mapped tree position or radius changes.
export function makeVillageRootClearance(locations,rootRadius=.8){
 return makeVillageSegmentLookup(locations
  .map(t=>t?.point)
  .filter(validVillagePoint)
  .map(p=>[p,p,rootRadius]));
}

// The SNU CC0 loader's circular centerline clearance misses the outer
// tips of the KAIST bounded-miter ribbons. Reserve the exact same projected
// triangles as pavingGeometry, including the cyclic join of mapped loops.
// This is only a scenery guard, not a new road or collision polygon.
function villageRibbonBounds(roads){
 const bounds=[];
 for(const road of roads){
  if(road.tags.area==='yes')continue; // Existing mapped plaza ring guard.
  const p=promenadePoints(road);if(p.length<2)continue;
  const sides=promenadeSides(promenadeRows(p),promenadeWidth(road));
  for(let i=1;i<sides.length;i++){
   const [b,a]=sides[i-1],[d,c]=sides[i];
   for(const ring of [[a,b,c,a],[b,d,c,b]])
    if(validClosedRing(ring))bounds.push(ringBounds(ring));
  }
 }
 return bounds;
}

export function villageFurnitureClearance(world,blocked=()=>false){
 // SNU streetscape.js busy/mark vegetation reservation (blob 80517567255ec4601968c7afa8a3262a38ec5b4f):
 // reserve existing planted surfaces before placing CC0 props. Unlike the
 // replacement renderer, clearance must also see parcels crossing the review circle.
 const beds=(world.areas||[]).filter(a=>isGroundTagged(a.tags||{})&&
  ['garden','grass'].includes(villageLandcoverKind(a)));
 // Reuse the existing garden exclusion contract for the SNU furniture loader.
 // Unspecified pedestrian surfaces still define a mapped walking area.
 const exclusions=[...(world.areas||[]),...(world.roads||[])].filter(a=>
  isGroundExclusion(a)&&(a.tags?.leisure!=='outdoor_seating'||!villagePublicFootAccess(a.tags||{})));
 const rings=[...beds,...exclusions].map(a=>a.points).filter(validClosedRing).map(ringBounds);
 const {promenades}=partitionVillageRoads(world);
 rings.push(...villageRibbonBounds(promenades));
 // Same mapped nodes and row samples as the shared KAIST-derived landcover
 // renderer. Preserve its global deduplication and original collision filter;
 // do not add fictional tree positions or feed furniture clearance back into it.
 const trees=selectTreeLocations(world.trees,world.treeRows,blocked,walkLine);
 // The generic SNU loader checks road centerlines but not the extra sidewalks
 // drawn by the shared renderer. Use its existing footprint radius here.
 const nearStreet=makeVillageSegmentLookup(surfaceClearanceSegments(world.roads,CROSSING_RESERVE,STAIR_RESERVE,promenades));
 // SNU streetscape.js marks mapped tree spots with a 1.2 m vegetation reserve.
 // Keep the existing .8 m garden crown collar; only CC0 furniture needs this donor margin.
 const nearRoot=makeVillageRootClearance(trees,1.2),nearParcel=makeVillageRingLookup(rings);
 return (x,z,radius=0)=>{
  const margin=Math.max(0,radius);
  return nearStreet(x,z,margin)||nearRoot(x,z,margin)||nearParcel(x,z,margin);
 };
}

// Feed the existing SNU CC0 loader only usable ground-level road runs.
// Split at malformed nodes instead of inventing a connection across a gap.
// The full original world still supplies the separate mapped clearance guard.
export function villageFurnitureRoads(world){
 const center=villageCenter(world);if(!center)return [];
 const roads=[];
 for(const road of world.roads||[]){
  const t=road.tags||{};
  // Like SNU street placement, seed from ground-level routes, not indoor
  // paths, elevated links, closed plaza outlines or restricted paths.
  // SNU streetscape.js notRoad rejects crosswalks (blob 80517567255ec4601968c7afa8a3262a38ec5b4f).
  // Crossings are clearance obstacles in the full-world guard, never seeds
  // for benches/planters along the crossing itself.
  if(!t.highway||!isGroundTagged(t)||t.area==='yes'||!villagePublicFootAccess(t)||
   ['proposed','construction','raceway','corridor','elevator','crossing'].includes(t.highway)||
   villageCrossing(t))continue;
  let run=[];
  const flush=()=>{
   if(run.length>1&&run.some((b,i)=>i>0&&Math.hypot(b[0]-run[i-1][0],b[1]-run[i-1][1])>=.1&&
    segmentDistance(center[0],center[1],run[i-1],b)<RADIUS+60))
    {
     // The SNU CC0 loader uses Number(tags.width) for both its road guard
     // and candidate offsets. Supply the shared KAIST-derived render width,
     // including untagged service subtypes and separately mapped sidewalks.
     // This is a transient adapter value, never an edit to source OSM tags.
     const tags={...t,width:String(streetVisualWidth(t))};
     roads.push({...road,tags,points:run});
    }
   run=[];
  };
  for(const point of Array.isArray(road.points)?road.points:[]){
   if(!validVillagePoint(point)){flush();continue;}
   run.push(point);
  }
  flush();
 }
 return roads;
}

// Direct SNU streetscape.js flatOK (blob 80517567255ec4601968c7afa8a3262a38ec5b4f).
// Use the existing Seattle rendered DEM sampler with the CC0 loader's
// footprint radius; no new grading, elevations, or collision changes.
export function villageFurnitureFlatOK(gnd,x,z,r,maxDelta=.45){
 const h=gnd(x,z);
 if(!Number.isFinite(h)||!Number.isFinite(r)||r<0||!Number.isFinite(maxDelta)||maxDelta<=0)return false;
 // Retain the SNU strict 45 cm threshold, but reuse the existing KAIST
 // circular eight-edge probe to catch diagonal slopes and DEM saddle cells.
 return villageGardenFootprintFree((a,b)=>!(Math.abs(gnd(a,b)-h)<maxDelta),x,z,r);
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

// Apply the already ported KAIST hedgeSections eight-edge footprint guard
// (campus-planting.js blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5)
// to the SNU CC0 furniture candidates as well as the garden proxies. The
// donor loader's 1.4 m clearance circle and SNU slope threshold are unchanged.
export function villageFurnitureSiteBlocked(world,blocked,mappedClearance,exactHeight,x,z,r){
 return !inVillage(world,x,z,r)||blocked(x,z,r)||!villageGardenFootprintFree(blocked,x,z,r)||mappedClearance(x,z,r)||!villageFurnitureFlatOK(exactHeight,x,z,Math.max(.5,r));
}

// SNU streetscape.js:mountLayer (blob 80517567255ec4601968c7afa8a3262a38ec5b4f).
// Publish only this loader's furniture group, receiving existing shadows.
// Keep casters, instance matrices, geometry and materials unchanged.
export function publishVillageFurniture(scene,staging){
 for(const group of [...staging.children]){
  group.traverse(mesh=>{if(mesh.isInstancedMesh)mesh.receiveShadow=true;});
  scene.add(group);
 }
}

// Reuse the KAIST-derived rendered terrain extent check in promenadeDrape.
// triangleHeight clamps out-of-grid queries; do not mix that edge value (or
// a different fallback elevation) with real DEM support samples. If no
// validated grid is available, retain the original shared height callback.
export function villageFurnitureHeight(height,drape){
 return drape?(x,z)=>drape.contains(x,z)?drape.height(x,z):NaN:height;
}

// Reuse KAIST campus-planting.js hedgeSections' equal-span subdivision
// (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5) and SNU streetscape.js
// pedestrian furniture cadence (26 m, blob 80517567255ec4601968c7afa8a3262a38ec5b4f).
// The existing CC0 loader offers one candidate per segment of at least 12 m.
// Long OSM segments should not limit a whole promenade to one midpoint.
// Subdivide only the ephemeral seed runs, never the map or collision network.
export function villageFurnitureSeedRuns(world,roads){
 const center=villageCenter(world);if(!center)return roads;
 return roads.map(road=>{
  if(!pedestrian.has(road.tags?.highway))return road;
  // SNU streetscape.js atC samples cumulative route stations rather than
  // treating every surveyed node as a new street. The CC0 loader needs a
  // straight segment of at least 12 m, so join two short, forward-moving
  // segments only when their intermediate node lies within 1 cm of the
  // chord (the Seattle coordinate rounding scale). The full original
  // network still supplies the exact mapped clearance and collision.
  const source=road.points,p=[source[0]];let changed=false;
  for(let i=1;i<source.length-1;i++){
   const a=p.at(-1),b=source[i],c=source[i+1];
   const dx=c[0]-a[0],dz=c[1]-a[1],length=Math.hypot(dx,dz);
   const along=(b[0]-a[0])*dx+(b[1]-a[1])*dz;
   if(length>=12&&length<24&&along>0&&along<length*length&&
    Math.hypot(b[0]-a[0],b[1]-a[1])<12&&Math.hypot(c[0]-b[0],c[1]-b[1])<12&&
    segmentDistance(b[0],b[1],a,c)<=.01&&
    segmentDistance(center[0],center[1],a,c)<RADIUS+60){
    changed=true;continue;
   }
   p.push(b);
  }
  p.push(source.at(-1));
  const points=[p[0]];
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
   if(length>36&&segmentDistance(center[0],center[1],a,b)<RADIUS+60){
    const count=Math.ceil(length/26);
    for(let j=1;j<count;j++)points.push([a[0]+dx*j/count,a[1]+dz*j/count]);
    changed=true;
   }
   points.push(b);
  }
  return changed?{...road,points}:road;
 });
}

// Reuse the existing SNU CC0 loader and placement algorithm without copying assets or code.
export async function addVillageFurniture(T,scene,world,blocked,height=()=>0,groundGeometry){
 const center=villageCenter(world);if(!center)return 0;
 const nearby={...world,roads:villageFurnitureSeedRuns(world,villageFurnitureRoads(world))};
 const {addCampusFurniture}=await import('../../systems/campus-furniture.js');
 const drape=promenadeDrape(groundGeometry);
 const exactHeight=villageFurnitureHeight(height,drape);
 const mappedClearance=villageFurnitureClearance(world,blocked);
 // The global furniture loader may also run concurrently. Stage only the
 // Village call, then publish its existing root without a new hierarchy.
 const staging=new T.Group();
 const count=await addCampusFurniture(T,staging,nearby,(x,z,r)=>villageFurnitureSiteBlocked(world,blocked,mappedClearance,exactHeight,x,z,r),center,exactHeight);
 publishVillageFurniture(scene,staging);
 return count;
}


// Preserve the shared landcover renderer's palette, triangulation, tree
// inventory and materials. Only replace selected existing area meshes with
// triangles clipped to the same rendered Seattle DEM grid as the promenades.
const plantedKinds=new Set(['grass','meadow','forest','wood','scrub','heath','wetland','park','garden','pitch','recreation_ground','playground','orchard','allotments','cemetery']);
export function partitionVillageAreas(world){
 const remaining=[],landscaped=[];
 for(const area of world.areas||[]){
  const t=area.tags||{},p=area.points||[],kind=villageLandcoverKind(area);
  const eligible=plantedKinds.has(kind)&&isGroundTagged(t)&&validClosedRing(p)&&p.every(q=>inVillage(world,...q));
  (eligible?landscaped:remaining).push(area);
 }
 return {remaining,landscaped};
}

export function drapeVillageAreaGeometry(T,source,drape){
 const p=source.attributes.position,c=source.attributes.color;
 if(!drape||!p||!c||c.count!==p.count)return null;
 const positions=[],colors=[],index=source.index;
 const n=index?index.count:p.count;
 const cross=(a,b,d)=>(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);
 for(let i=0;i+2<n;i+=3){
  const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
  const [a,b,d]=ids.map(k=>[p.getX(k),p.getZ(k)]);
  const det=cross(a,b,d);if(Math.abs(det)<1e-8)continue;
  const emit=(u,v,w)=>{
   if(Math.abs(cross(u,v,w))<1e-8)return;
   const winding=pavingBufferWinding(u,v,w);if(!winding)return;
   for(const q of winding<0?[u,v,w]:[u,w,v]){
    const wb=cross(a,q,d)/det,wc=cross(a,b,q)/det,wa=1-wb-wc;
    positions.push(q[0],drape.height(...q)+.045,q[1]);
    for(const get of ['getX','getY','getZ'])colors.push(wa*c[get](ids[0])+wb*c[get](ids[1])+wc*c[get](ids[2]));
   }
  };
  // Never silently truncate an OSM polygon outside the verified DEM.
  if(!drape.split([a,b,d],cell=>{
   for(let j=1;j+1<cell.length;j++)emit(cell[0],cell[j],cell[j+1]);
  }))return null;
 }
 if(!positions.length)return null;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();g.computeBoundingSphere();return g;
}

// Original tileable fine-grain texture for explicitly mapped synthetic lawn.
// Design reference: Land Morphology, "A Stroll Around the Green" (2020-11-19).
// No source photo pixels, surveyed pile lengths or untagged lawn inference.
export function turfPixels(size=64){
 const data=new Uint8Array(size*size*4);
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const hash=(Math.imul(x+1,73856093)^Math.imul(z+1,19349663))>>>0;
  const value=198+hash%48;
  data.set([value,value,value,255],(z*size+x)*4);
 }
 return data;
}
// Follow the existing KAIST-derived scene-local pavement texture cache.
// Share the tile only; each landscape pass retains its own material clone.
const villageTurfByScene=new WeakMap();
function villageTurfTexture(T,scene){
 let map=villageTurfByScene.get(scene);
 if(!map){
  map=new T.DataTexture(turfPixels(),64,64);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  villageTurfByScene.set(scene,map);
 }
 return map;
}
function applyVillageTurf(T,mesh,map,material=null){
 const g=mesh.geometry,p=g.attributes.position,c=g.attributes.color;
 // Retain the shared KAIST/SNU parcel vertex-color modulation instead of
 // flattening all tagged turf vertices to one color. Convert the donor's
 // grass palette (UW landcover.js blob bd77c218eaeaa34959ee5270b298bdc52224d12a) to the
 // existing Village turf palette in linear color space; leave the DEM alone.
 const uv=new Float32Array(p.count*2),green=new T.Color(0x638b49),grass=new T.Color(0x719568);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  uv[i*2]=x/.5;uv[i*2+1]=z/.5;
  c.setXYZ(i,c.getX(i)*green.r/grass.r,c.getY(i)*green.g/grass.g,c.getZ(i)*green.b/grass.b);
 }
 g.setAttribute('uv',new T.BufferAttribute(uv,2));c.needsUpdate=true;
 // The shared KAIST area renderer can reuse one material across all landcover.
 // Clone its grass material once for the explicitly tagged turf polygons;
 // never attach synthetic turf to the shared natural-landcover material.
 if(!material){
  material=mesh.material.clone();material.map=map;
   // Reuse the existing Village paver bump-map approach and the same linear
   // procedural turf tile, with a subtle illustrative relief (not measured pile).
   // No additional texture allocation, displacement, or collision change.
   material.bumpMap=map;material.bumpScale=.001;
   material.roughness=.98;material.needsUpdate=true;
 }
 mesh.material=material;
 // Use the same authorized SNU/KAIST capability cap as Village paving.
 mesh.onBeforeRender=renderer=>setVillageAnisotropy(renderer,[map]);
 mesh.name='OSM grass area (artificial turf)';
 return material;
}

 // Outdoor seating polygons are actual OSM features, not inferred plazas.
 // Their surface is unspecified: neutral rendering is illustrative, not a
 // surveyed material. No furniture, water, or collision coordinates added.
export function partitionVillageSeating(world){
 const seating=[],remaining=[];
 for(const area of world.areas||[]){
  const t=area.tags||{},p=area.points||[];
  const match=t.leisure==='outdoor_seating'&&villagePublicFootAccess(t)&&isGroundTagged(t)&&
   validClosedRing(p)&&p.every(q=>inVillage(world,...q));
  (match?seating:remaining).push(area);
 }
 return {seating,remaining};
}
export function addVillageSeating(T,scene,areas,drape,wetness=null){
 if(!drape)return 0;
 let count=0,material=null,grain=null,relief=null;
 for(const area of areas){
  if(!validClosedRing(area.points)||!area.points.every(q=>drape.contains(...q)))continue;
  // Same ShapeGeometry orientation as shared landcover; reuse the existing
  // KAIST terrain-clipped triangle adapter, including its vertical offset.
  const shape=new T.Shape();
  area.points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));
  shape.closePath();
  const source=new T.ShapeGeometry(shape);source.rotateX(-Math.PI/2);
  const neutral=new T.Color(0x9d9b91);
  let geometry;
  if(drape.ground){
   // Reuse the shared KAIST-derived DEM adapter; expand indices once for
   // the Village triangle-list review contract. No sparse color interpolation.
   const indexed=drapeTriangles(T,source,drape.ground,drape.height);
   orientVillageParcelFaces(indexed);
   if(indexed.index?.count)geometry=indexed.toNonIndexed();
   indexed.dispose();
   if(geometry)geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3));
  }else{
   // Preserve compatibility for callers supplying an independent drape.
   const p=source.attributes.position,c=new Float32Array(p.count*3);
   for(let i=0;i<p.count;i++)c.set([neutral.r,neutral.g,neutral.b],i*3);
   source.setAttribute('color',new T.BufferAttribute(c,3));
   geometry=drapeVillageAreaGeometry(T,source,drape);
  }
  source.dispose();
  if(!geometry)continue;
  // Reuse the shared SNU/KAIST parcel vertex-color pass on the final DEM
  // triangles, not the sparse outline vertices. This gives broad, subtle
  // variation beneath the existing grain shader without another texture.
  // The neutral color is illustrative: no surveyed seating material inferred.
  const pos=geometry.attributes.position,colors=geometry.attributes.color;
  colorParcelVertices(pos,colors.array,neutral,drape.height);
  pos.needsUpdate=colors.needsUpdate=true;
  // Match the KAIST-derived shared street world UV convention (2 m tile).
  // The seating surface is not surveyed; the subtle aggregate relief is illustrative.
  const uv=new Float32Array(pos.count*2);
  for(let i=0;i<pos.count;i++){
   uv[i*2]=pos.getX(i)*.5;uv[i*2+1]=pos.getZ(i)*.5;
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  // Neutral illustrative finish, not a surveyed surface. Reuse the existing
  // pavement shader, one scene texture and one rain-responsive material.
  if(!material){
   // Match KAIST-derived paved surface raster bias at the shared 45 mm
   // landcover lift. No change to mapped geometry or elevation.
   material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
   grain=villageGrain(T,scene);
   // Reuse the shared KAIST concrete aggregate conversion, not a new image.
   // Like Village pavers, use shader-only bump relief; no physical displacement.
   relief=villageConcreteGrain(T,scene,grain);
   material.bumpMap=relief;material.bumpScale=.002;
   applyVillageSeatingGrain(material,grain);
   wetness?.register('walk',material);
  }
  const mesh=new T.Mesh(geometry,material);
  mesh.name='OSM outdoor seating area';mesh.userData.osmAreaId=area.id;
  mesh.receiveShadow=true;
  mesh.userData.surfaceEvidence=area.tags?.surface||'unspecified';
  mesh.onBeforeRender=renderer=>setVillageAnisotropy(renderer,[grain,relief]);
  scene.add(mesh);count++;
 }
 return count;
}


// Low ornamental groundcover proxies, not surveyed plants or tree nodes.
// Reuse the KAIST n10-forecourt.js shrub sphere (blob b8903776b4d6a7f112372e0f136d24f28ce9533d),
// with a smaller decorative scale and instancing. Only Seattle OSM garden polygons seed sites.
export function gardenCoverSites(areas,roads,drape,blocked=()=>false,treeLocations=[],mappedAreas=[],promenades=[]){
 if(!drape)return [];
 const sites=[],pools=[],radius=.32,step=1.45;
 // Use the same non-clamping DEM adapter as the SNU furniture placement.
 const exactHeight=villageFurnitureHeight(drape.height,drape);
 const exclusions=[];
 for(const area of [...mappedAreas,...(roads||[])]){
  const ring=area.points;
  // Keep decorative shrubs out of explicitly restricted overlapping garden parcels.
  const restrictedGarden=villageLandcoverKind(area)==='garden'&&isGroundTagged(area.tags||{})&&!villagePublicFootAccess(area.tags||{});
  if((!isGroundExclusion(area)&&!restrictedGarden)||!validClosedRing(ring))continue;
  exclusions.push(ringBounds(ring));
 }
 // Share the existing KAIST ribbon exclusion with SNU CC0 furniture.
 // The centerline envelope misses the outer mitre of a paved bend.
 const nearRibbon=makeVillageRingLookup(villageRibbonBounds(promenades),false);
 const nearParcel=makeVillageRingLookup(exclusions,false);
 // Reuse the SNU crossing/step approach reserves already applied to CC0
 // furniture. Ornamental crowns must not obscure the same walking approaches.
 const nearStreet=makeVillageSegmentLookup(surfaceClearanceSegments(roads,CROSSING_RESERVE,STAIR_RESERVE,promenades));
 // Preserve the existing 15 cm planting border around the actual plaza.
 const nearPlaza=makeVillageRingLookup(promenades.filter(isVillagePlaza).map(road=>ringBounds(road.points)),false);
 const nearRoot=makeVillageRootClearance(treeLocations);
 for(const area of areas){
  // Reuse the Village access guard already used by the SNU furniture adapter.
  // Preserve mapped landcover and trees; only synthetic groundcover is omitted.
  if(villageLandcoverKind(area)!=='garden'||!villagePublicFootAccess(area.tags||{}))continue;
  const ring=area.points;
  if(!validClosedRing(ring)||!ring.every(p=>drape.contains(...p)))continue;
  const pool=[];
  const {minX,maxX,minZ,maxZ}=ringBounds(ring);
  for(let x=Math.ceil(minX/step)*step;x<maxX;x+=step){
   for(let z=Math.ceil(minZ/step)*step;z<maxZ;z+=step){
    const {inside,edge}=ringClearance(x,z,ring);
    if(!inside||edge<radius+.08||blocked(x,z,radius))continue;
    if(nearParcel(x,z,radius+.08))continue;
    if(nearStreet(x,z,radius+.15)||nearPlaza(x,z,radius+.15)||nearRibbon(x,z,radius+.15))continue;
    // Leave a clear root collar around shared mapped tree/row locations.
    if(nearRoot(x,z,radius))continue;
    // KAIST campus-planting.js riverPlants footprint probe (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5).
    // The shared blocked callback tests wetness at its center only; also
    // sample each footprint edge without moving the mapped garden outline.
    if(!villageGardenFootprintFree(blocked,x,z,radius))continue;
    const y=exactHeight(x,z);if(!Number.isFinite(y))continue;
    // Reuse the SNU flatOK footprint probe, but bound the permissible
    // relief by the existing KAIST crown half-height. A 45 cm furniture
    // tolerance can exceed the entire height of these low visual proxies.
    const relief=Math.min(.45,gardenCoverVerticalScale(x,z,radius));
    if(!villageFurnitureFlatOK(exactHeight,x,z,radius,relief))continue;
    pool.push({x,z,y,areaId:area.id,radius});
   }
  }
  if(pool.length)pools.push({pool,used:new Uint8Array(pool.length),nearest:new Float64Array(pool.length).fill(Infinity),cx:(minX+maxX)/2,cz:(minZ+maxZ)/2,placed:0,left:pool.length});
 }
 // Round-robin between beds; within each bed use farthest-point sampling.
 // A capped budget should cover the entire mapped polygon, not its first
 // scan-line columns. This changes illustrative proxies only, not OSM data.
 while(sites.length<256){
  let progressed=false;
  for(const entry of pools){
   while(entry.left){
    let best=-1,score=-Infinity;
    for(let i=0;i<entry.pool.length;i++){
     if(entry.used[i])continue;
     const p=entry.pool[i];
     const value=entry.placed?entry.nearest[i]:-((p.x-entry.cx)**2+(p.z-entry.cz)**2);
     if(best<0||value>score){best=i;score=value;}
    }
    if(best<0)break;
    entry.used[best]=1;entry.left--;
    const s=entry.pool[best];
    if(sites.some(p=>Math.hypot(s.x-p.x,s.z-p.z)<step*.85))continue;
    sites.push(s);progressed=true;entry.placed++;
    for(let i=0;i<entry.pool.length;i++){
     if(entry.used[i])continue;
     const p=entry.pool[i];
     entry.nearest[i]=Math.min(entry.nearest[i],(p.x-s.x)**2+(p.z-s.z)**2);
    }
    break;
   }
   if(sites.length===256)break;
  }
  if(!progressed)break;
 }
 return sites;
}
// Deterministic spatial hash directly reused from authorized SNU streetscape.js
// (blob 80517567255ec4601968c7afa8a3262a38ec5b4f). Rotate the existing
// asymmetric KAIST crown without changing its circular clearance envelope.
export function gardenCoverYaw(x,z){
 let h=(Math.round(x*7)*73856093)^(Math.round(z*7)*19349663);
 h=(h^(h>>>13))*1274126177;
 return ((h^(h>>>16))>>>0)/4294967296*Math.PI*2;
}
// KAIST campus-planting.js coordinate-seeded hue selection (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5), retaining the Village palette.
export function gardenCoverTint(x,z){
 const r=Math.abs(Math.sin(x*18.31+z*71.73)*613.39)%1;
 return [0x3f6b33,0x4d7a3c,0x567a40][Math.floor(r*3)];
}
// KAIST campus-planting.js riverPlants/submit (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5):
// reuse the donor's per-instance linear brightness variation, seeded by the
// existing SNU coordinate hash rather than order-dependent random state.
export function gardenCoverTone(x,z){
 const tone=gardenCoverYaw(x,z)/(Math.PI*2);
 return .90 + .19 * tone;
}
// KAIST campus-planting.js roadside batch (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5).
// Adapt its coordinate-seeded scale to crown height only: keep the original
// horizontal clearance circle and buried base. These are visual proxies.
// SNU streetscape.js surfaceH placement (blob 80517567255ec4601968c7afa8a3262a38ec5b4f).
// Shared KAIST-derived colorParcelVertices lifts the rendered garden by 45 mm.
export const VILLAGE_GARDEN_SURFACE_LIFT=.045;
// KAIST campus-planting.js roadside batch (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5).
// Reuse its linear RGB foliage variation on the existing Seattle palette;
// retain the existing SNU-seeded brightness and identical near/far colors.
// This is illustrative foliage, not measured species or seasonal color.
export function gardenCoverHueFactors(x,z){
 const rand = Math.abs(Math.sin(x * 37.1 + z * 8.2) * 2131.9) % 1;
 return [0.9 + rand * 0.12, 0.93 + rand * 0.07, 1 - rand * 0.14];
}
export function gardenCoverVerticalScale(x,z,radius){
 const rand = Math.abs(Math.sin(x * 37.1 + z * 8.2) * 2131.9) % 1;
 return radius*.48 * (0.91 + 0.16 * rand) * (0.96 + 0.1 * rand);
}
// KAIST campus-planting.js foliage(false), blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5.
// Reuse the two-lobe roadside shrub mesh, not a miniaturized tree crown.
// Seattle's existing instance palette and placement remain authoritative.
export function villageShrubGeometry(T, distant = false) {
  const v = new T.Vector3(), m = new T.Matrix4();
  const positions = [],
    normals = [],
    colors = [];
  // KAIST foliage(false) gives the two lobes different leaf colors. Use
  // the donor's linear RGB ratio so the primary lobe keeps the Seattle
  // instance palette; the secondary lobe retains the donor's contrast.
  const primary = new T.Color('#637743');
  const secondary = new T.Color('#566e40');
  // Identical vertices get identical displacement to avoid cracks.
  function add(geo, tr, tint) {
    const matrix = new T.Matrix3().getNormalMatrix(tr);
    const pos = geo.attributes.position,
      normal = geo.attributes.normal,
      attribute = geo.index,
      count = attribute?.count || pos.count;
    for (let j = 0; j < count; j++) {
      const i = attribute ? attribute.getX(j) : j;
      v.fromBufferAttribute(pos, i);
      const rough = Math.sin(v.x * 12 + v.y * 4) * Math.cos(v.z * 9 - v.y * 8);
      v.multiplyScalar(1 + 0.091 * rough);
      v.applyMatrix4(tr);
      positions.push(v.x, v.y, v.z);
      const tintFactor = 0.82 + 0.18 * Math.max(-0.6, Math.min(1, (v.y - 0.38) * 0.65)) + 0.13 * rough;
      // The existing Seattle instance tint supplies the foliage palette.
      colors.push(tintFactor * tint.r / primary.r, tintFactor * tint.g / primary.g, tintFactor * tint.b / primary.b);
      v.fromBufferAttribute(normal, i).applyMatrix3(matrix).normalize();
      normals.push(v.x, v.y, v.z);
    }
    geo.dispose();
  }
  function lobe(x, y, z, rx, ry, rz, tint) {
    m.compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(rx, ry, rz));
    add(new T.IcosahedronGeometry(1, distant ? 0 : 1), m, tint);
  }
  lobe(0, 0.44, 0, 1.05, 0.57, 0.88, primary);
  lobe(-0.47, 0.35, 0.02, 0.67, 0.4, 0.71, secondary);
  const geo = new T.BufferGeometry();
  for (const [name, list] of [
    ["position", positions],
    ["normal", normals],
    ["color", colors]
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(list, 3));
  return geo;
}

// The KAIST roadside batch applies one instance transform to both LODs.
// Keep the detailed crown's existing clearance normalization for both meshes;
// independent normalization stretches the coarse crown at every LOD switch.
export function villageShrubLODGeometries(T){
 const near=villageShrubGeometry(T,false),far=villageShrubGeometry(T,true);
 const p=near.attributes.position;
 let radius=0,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<p.count;i++){
  radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
  minY=Math.min(minY,p.getY(i));maxY=Math.max(maxY,p.getY(i));
 }
 for(const geometry of [near,far]){
  geometry.translate(0,-(minY+maxY)/2,0);
  geometry.scale(1/radius,2/(maxY-minY),1/radius);
 }
 return [near,far];
}

// The authorized KAIST roadside batch uses K.trees.leaf.material directly
// (campus-planting.js blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5).
// Reuse the current Seattle canopy material from this build only. Reject
// other materials (including cherry blossoms and colored trunk materials).
export function villageCanopyMaterial(root){
 let shared=null;
 root.traverse(object=>{
  const m=object.material;
  if(!shared&&object.isInstancedMesh&&m?.isMeshStandardMaterial&&m.vertexColors&&
   m.userData?.uwLeafDetail===true&&m.color.r===1&&m.color.g===1&&m.color.b===1)shared=m;
 });
 return shared;
}
// SNU streetscape.js configures anisotropic detail sampling on its canvas
// textures; the Village pavement adapter already caps it to renderer support.
// Apply that same adapter to the actual KAIST leafDetail uniform at compile
// time. Do not allocate another texture or change the donor shader/cache key.
const villageFilteredCanopies=new WeakSet();
export function filterVillageCanopyMaterial(material){
 if(!material?.userData?.uwLeafDetail||villageFilteredCanopies.has(material))return material;
 const compile=material.onBeforeCompile;
 const key=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  const texture=shader.uniforms.leafDetail?.value;
  if(texture?.isTexture)setVillageAnisotropy(renderer,[texture]);
 };
 material.customProgramCacheKey=()=>key;
 villageFilteredCanopies.add(material);
 return material;
}
export function addVillageGardenCover(T,scene,areas,roads,drape,blocked,treeLocations=[],mappedAreas=[],promenades=[],canopyMaterial=null){
 const sites=gardenCoverSites(areas,roads,drape,blocked,treeLocations,mappedAreas,promenades);
 if(!sites.length)return 0;
 const [geometry,farGeometry]=villageShrubLODGeometries(T);
 // Use the existing KAIST-derived procedural leaf shader, not a second foliage texture.
 const material=filterVillageCanopyMaterial(canopyMaterial??leafMaterial(T,0xffffff));
 // Reuse the sector grouping from the shared KAIST-derived addTreeSectorMeshes
 // (UW landcover.js blob 9c80d165c5eccfc9a064bdc61aaf4e110dc69c30;
 // KAIST campus-planting.js blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5).
 // Match KAIST campus-planting.js roadside batch's 180 m sectors for low
 // foliage rather than the shared full-tree 240 m sectors.
 // A tight per-sector sphere permits normal Three.js frustum culling. Keep
 // the coordinate-seeded color and share one geometry/material.
 const sectors=new Map();
 for(const site of sites){
  const key=Math.floor(site.x/180)+","+Math.floor(site.z/180);
  if(!sectors.has(key))sectors.set(key,[]);
  sectors.get(key).push({site});
 }
 const o=new T.Object3D(),color=new T.Color();
 for(const [key,sector] of sectors){
  const mesh=new T.InstancedMesh(geometry,material,sector.length);
  sector.forEach(({site:{x,z,y,radius}},slot)=>{
   // Low ornamental cover does not create a new collision obstacle.
   // Retain raw DEM slope tests; bury the crown relative to rendered landcover.
   const vertical=gardenCoverVerticalScale(x,z,radius);
   o.position.set(x,y+VILLAGE_GARDEN_SURFACE_LIFT+vertical-radius*.12,z);
   const yaw=gardenCoverYaw(x,z);
   o.rotation.y=yaw;
   // KAIST riverPlants: vary the minor crown axis using the existing
   // coordinate-seeded turn. The major radius and vertical support stay fixed.
   o.scale.set(radius,vertical,radius*(.69+.26*(yaw/(Math.PI*2))));o.updateMatrix();mesh.setMatrixAt(slot,o.matrix);
   color.set(gardenCoverTint(x,z)).multiplyScalar(gardenCoverTone(x,z));
   const [red,green,blue]=gardenCoverHueFactors(x,z);
   color.setRGB(color.r*red,color.g*green,color.b*blue);mesh.setColorAt(slot,color);
  });
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  // Match KAIST campus-planting.js roadside shrub batch (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5): woody cover casts and receives shadows.
  // The existing renderer shadowMap setting controls actual shadow work;
  // the shared treeSectorLOD copies both flags, including the coarse crown.
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.computeBoundingSphere();mesh.name='Village garden groundcover proxies '+key;
  mesh.userData.osmGardenIds=[...new Set(sector.map(({site})=>site.areaId))];
  // Shared KAIST LOD helper: preserve buffers, world offsets and hysteresis.
  const lod=treeSectorLOD(T,mesh,farGeometry);
  // KAIST campus-planting.js roadside shrub batch (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5):
  // use its standard-tier 85 m margin and 10% hysteresis for these small crowns,
  // rather than the shared full-size tree's 220 m margin. Keep the shared buffers.
  // The KAIST roadside batch uses a common conservative world-space sphere.
  // The coarse donor corners are a subset of the detailed crown; the shared
  // matrices preserve this bound. Clone it so both LODs cull consistently.
  lod.levels[1].object.boundingSphere=mesh.boundingSphere.clone();
  lod.levels[1].distance=mesh.boundingSphere.radius+85;
  lod.levels[1].hysteresis=.1;
  lod.name=mesh.name+' LOD';
  lod.userData.osmGardenIds=mesh.userData.osmGardenIds;
  lod.levels[1].object.userData.osmGardenIds=mesh.userData.osmGardenIds;
  scene.add(lod);
 }
 return sites.length;
}

export function addVillageLandcover(T,scene,world,height,blocked,groundGeometry,addLandcover,wetness=null,guide=[]){
 const drape=promenadeDrape(groundGeometry);
 const {remaining:otherAreas,landscaped}=partitionVillageAreas(world);
 const {remaining,seating}=partitionVillageSeating({...world,areas:otherAreas});
 if(!drape)return {...addLandcover(T,scene,world,height,blocked,groundGeometry,guide),villageDrapedAreas:0,villageSeatingAreas:0};
 if(!landscaped.length){
  const stats=addLandcover(T,scene,{...world,areas:remaining},height,blocked,groundGeometry,guide);
  return {...stats,villageDrapedAreas:0,villageTurfAreas:0,villageSeatingAreas:addVillageSeating(T,scene,seating,drape,wetness)};
 }
 // All mapped tree nodes/rows still go through the original renderer once.
 // Use its usual height callback outside the district.
 const treeHeight=(x,z)=>inVillage(world,x,z)&&drape.contains(x,z)?drape.height(x,z):height(x,z);
 // The shared renderer now derives woodland proxies from forest polygons
 // and deduplicates them against mapped trees globally. Render vegetation
 // exactly once with the full tree inventory, original road clearance and
 // original woodland order. Area-only passes must not emit proxy trees.
 const noTrees=()=>true;
 const general=addLandcover(T,scene,{...world,areas:remaining,trees:[],treeRows:[]},height,noTrees,groundGeometry);
 const woodland=(world.areas||[]).filter(a=>a.tags?.natural==='wood'||a.tags?.landuse==='forest');
 const vegetationScene=new T.Scene();
 // Forward the existing UW Brockman guide to the single vegetation pass.
 // The shared renderer handles guide/OSM/woodland deduplication and species geometry.
 const treeStats=addLandcover(T,vegetationScene,{...world,areas:woodland},treeHeight,blocked,null,guide);
 const canopyMaterial=villageCanopyMaterial(vegetationScene);
 // The shared renderer also emits flat forest surfaces in this pass.
 // Keep its real instanced stem/canopy geometry, discard only those extra
 // surfaces (their original DEM-draped equivalents are rendered separately).
 for(const object of [...vegetationScene.children]){
  // Discard only the extra flat woodland surfaces. The shared renderer now
  // also returns the Brockman Tree Tour Group, in addition to KAIST LODs
  // and cherry instances. Preserve complete vegetation hierarchies.
  if(!object.isMesh||object.isInstancedMesh||!/^OSM (?:forest|wood) area$/.test(object.name)){
   scene.add(object);continue;
  }
  vegetationScene.remove(object);
  object.geometry?.dispose();
  if(Array.isArray(object.material))object.material.forEach(m=>m.dispose());
  else object.material?.dispose();
 }
 const areas={...general.areas};
 let replaced=0,turfCount=0,turfMap=null,turfMaterial=null;
 // Preserve the shared SNU/KAIST vertex-color material batching for ordinary
 // planted parcels. Explicit synthetic turf still needs per-OSM-ID association.
 const isTurf=isVillageTurf;
 const ordinary=landscaped.filter(area=>!isTurf(area));
 // Separate complete DEM parcels from partial/out-of-grid parcels before
 // invoking the shared KAIST-derived renderer. A single outside polygon
 // must not send every ordinary garden through the sparse-color fallback.
 // Keep one shared material batch for all fully covered ordinary parcels.
 const inside=[],outside=[];
 for(const area of ordinary)(area.points.every(q=>drape.contains(...q))?inside:outside).push(area);
 const batches=[...(inside.length?[inside]:[]),...(outside.length?[outside]:[]),...landscaped.filter(isTurf).map(area=>[area])];
 for(const batch of batches){
  const area=batch.length===1?batch[0]:null;
  const start=scene.children.length;
  // The shared KAIST-derived landcover renderer already clips the actual
  // DEM triangles and colors the resulting vertices. For complete in-grid
  // parcels use it directly, rather than interpolating sparse outline colors.
  // Out-of-grid parcels retain the original whole-polygon fallback.
  const direct=batch.every(parcel=>parcel.points.every(q=>drape.contains(...q)));
  const village=addLandcover(T,scene,{...world,areas:batch,trees:[],treeRows:[]},
   direct?drape.height:height,noTrees,direct?groundGeometry:null);
  for(const [kind,count] of Object.entries(village.areas))areas[kind]=(areas[kind]||0)+count;
  for(const mesh of scene.children.slice(start)){
   if(!mesh.isMesh||!mesh.geometry)continue;
   if(direct){
    // Keep the existing Village triangle-list review/UV interface. Reuse
    // the donor's indexed positions, colors and normals without recomputing.
    if(mesh.geometry.index){
     const indexed=mesh.geometry;
     if(orientVillageParcelFaces(indexed))indexed.computeVertexNormals();
     mesh.geometry=indexed.toNonIndexed();indexed.dispose();
    }
    mesh.geometry.computeBoundingSphere();
   }else{
    const g=drapeVillageAreaGeometry(T,mesh.geometry,drape);
    if(!g)continue;
    mesh.geometry.dispose();mesh.geometry=g;
   }
   // KAIST campus-roads.js and SNU roads.js: receive existing scene
   // shadows on mapped ground surfaces without adding shadow casters.
   mesh.receiveShadow=true;
   replaced++;
   if(area&&isTurf(area)&&mesh.name==='OSM grass area'){
    if(!turfMap)turfMap=villageTurfTexture(T,scene);
    turfMaterial=applyVillageTurf(T,mesh,turfMap,turfMaterial);mesh.userData.osmAreaId=area.id;turfCount++;
   }
  }
 }
 return {...general,...treeStats,areas,villageDrapedAreas:replaced,villageTurfAreas:turfCount,villageSeatingAreas:addVillageSeating(T,scene,seating,drape,wetness),villageGardenProxies:addVillageGardenCover(T,scene,landscaped,world.roads,drape,blocked,[...selectTreeLocations(world.trees,world.treeRows,blocked,walkLine),...guide],world.areas||[],partitionVillageRoads(world).promenades,canopyMaterial)};
}
