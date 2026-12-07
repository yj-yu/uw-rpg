// University Village pedestrian realm. OSM centerlines remain authoritative.
// The zone is a review window, NOT the legal retail parcel boundary.
import {selectTreeLocations} from '../../systems/tree-placement.js';
import {walkLine,validParcelRing} from '../../systems/landcover.js';
const CENTER=[-122.29892,47.66309], RADIUS=230;
const pedestrian=new Set(['footway','pedestrian','path']);
const paved=new Set(['paved','paving_stones','sett','concrete','concrete:plates','bricks']);
const width={footway:2.1,pedestrian:4,path:1.4};
export function villageCenter(world){
 if(!Array.isArray(world?.origin)||world.origin.length!==2)return null;
 const [lon,lat]=world.origin;
 if(Math.abs(lon+122.308)>.1||Math.abs(lat-47.655)>.1)return null;
 return [(CENTER[0]-lon)*111320*Math.cos(lat*Math.PI/180),(lat-CENTER[1])*110574];
}
export function inVillage(world,x,z){
 const c=villageCenter(world);return !!c&&Math.hypot(x-c[0],z-c[1])<=RADIUS;
}
export function partitionVillageRoads(world){
 const remaining=[],promenades=[];
 for(const road of world.roads||[]){
  const t=road.tags||{},p=road.points||[];
  // Explicit paved materials only: unknown surfaces keep the existing street.
  // No bridges, stairs, crossings, tunnels, elevated ways or private access.
  const eligible=pedestrian.has(t.highway)&&paved.has(t.surface)&&!t.bridge&&!t.tunnel&&!t.layer&&!t.crossing&&t.footway!=='crossing'&&t.footway!=='sidewalk'&&t.access!=='private'&&t.foot!=='no'&&t.area!=='yes'&&p.length>=2&&p.every(q=>inVillage(world,...q))&&p.some((q,i)=>i&&Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.05);
  (eligible?promenades:remaining).push(road);
 }
 return {remaining,promenades};
}
export function promenadeWidth(road){
 const v=Number(road.tags?.width);return Number.isFinite(v)&&v>0&&v<50?v:width[road.tags.highway]||2.1;
}
export function pavingGeometry(T,roads,height){
 const pos=[],colors=[],color=new T.Color();
 function tri(a,b,c,tint){
  color.set(tint);
  for(const [x,z] of [a,b,c]){pos.push(x,height(x,z)+.065,z);colors.push(color.r,color.g,color.b)}
 }
 for(const road of roads){
  const w=promenadeWidth(road),edge=Math.min(.16,w*.12),p=road.points;
  const tint=road.tags.surface==='sett'||road.tags.surface==='bricks'?0xada095:0xbab5aa;
  // Sample at <= 2m to follow the same DEM as the player and street meshes.
  const rows=[];
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue;
   const n=Math.ceil(len/2);
   for(let j=0;j<n;j++){
    if(!rows.length||Math.hypot(rows.at(-1)[0]-a[0]-dx*j/n,rows.at(-1)[1]-a[1]-dz*j/n)>.001)rows.push([a[0]+dx*j/n,a[1]+dz*j/n]);
   }
   if(i===p.length-1)rows.push(b);
  }
  if(rows.length<2)continue;
  // Continuous joined cross sections, with bounded mitre at bends.
  const sections=rows.map((a,i)=>{
   const prev=rows[Math.max(0,i-1)],next=rows[Math.min(rows.length-1,i+1)];
   const dx=next[0]-prev[0],dz=next[1]-prev[1],l=Math.hypot(dx,dz)||1;
   return [-w/2,-w/2+edge,w/2-edge,w/2].map(off=>[a[0]-dz/l*off,a[1]+dx/l*off]);
  });
  for(let i=1;i<sections.length;i++)for(let j=0;j<3;j++){
   const a=sections[i-1][j],b=sections[i-1][j+1],c=sections[i][j],d=sections[i][j+1],t=j===1?tint:0x858179;
   tri(a,c,b,t);tri(b,c,d,t);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();if(pos.length)g.computeBoundingSphere();return g;
}
export function addVillagePaving(T,scene,promenades,height=()=>0){
 if(!promenades.length)return null;
 const g=pavingGeometry(T,promenades,height);if(!g.attributes.position.count){g.dispose();return null}
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide}));mesh.name='University Village mapped paved promenades';scene.add(mesh);return mesh;
}
// Extracted from Village PR #35; SNU streetscape.js flatOK (blob 80517567255ec4601968c7afa8a3262a38ec5b4f).
// Same 45 cm support tolerance and existing Seattle height callback; no grading.
export function villageFurnitureFlatOK(gnd,x,z,r){
 const h=gnd(x,z);
 if(!Number.isFinite(h)||!Number.isFinite(r)||r<0)return false;
 r=Math.max(.5,r);
 // Cardinal checks from SNU flatOK; diagonal checks cover DEM saddle cells.
 const d=r*Math.SQRT1_2;
 return [[r,0],[-r,0],[0,r],[0,-r],[d,d],[d,-d],[-d,d],[-d,-d]]
  .every(([dx,dz])=>Math.abs(gnd(x+dx,z+dz)-h)<.45);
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

const validVillagePoint=q=>Array.isArray(q)&&q.length===2&&Number.isFinite(q[0])&&Number.isFinite(q[1]);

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
function isGroundTagged(t){
 return t.location!=='underground'&&t.parking!=='underground'&&
  (!t.indoor||t.indoor==='no')&&(!t.bridge||t.bridge==='no')&&
  (!t.tunnel||t.tunnel==='no')&&(!t.layer||String(t.layer)==='0')&&
  (!t.level||String(t.level)==='0');
}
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
// mixed-use parks and ordinary garden paths remain eligible. No new geometry.
const villagePlayingSurfaces=new Set(['pitch','playground','golf_course']);
export function villageDedicatedAreaClearance(world){
 const rings=[...(world.areas||[]),...(world.roads||[])]
  .filter(a=>{
   const t=a?.tags||{};
   return isGroundTagged(t)&&(villagePlayingSurfaces.has(t.leisure||t.landuse||t.natural)||
    t.leisure==='outdoor_seating'||t.landuse==='construction');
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
export function villagePlantingClearance(world){
 const rings=[...(world.areas||[]),...(world.roads||[])]
  .filter(a=>{
   const t=a?.tags||{};
   return isGroundTagged(t)&&(t.leisure==='garden'||t.natural==='scrub'||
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
  if(!t.highway||!isGroundTagged(t)||t.area==='yes'||!Array.isArray(p))return false;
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
const furnitureRoadWidths={primary:11,secondary:9,tertiary:7,residential:6,service:4.2,unclassified:6,footway:2.1,pedestrian:4,path:1.4,cycleway:2.8};
export function villageFurnitureRoadWidth(road){
 const t=road.tags||{},w=Number(t.width);
 return Math.min(20,Number.isFinite(w)&&w>0?w:(furnitureRoadWidths[t.highway]||3));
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
  if(t.footway!=='crossing'&&t.cycleway!=='crossing')continue;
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
  const p=road.points, w=Number(road.tags.width);
  const half=(Number.isFinite(w)&&w>0&&w<=20?w:1.8)/2+.6;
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
 const widths={footway:2.1,pedestrian:4,path:1.4};
 return villageFurnitureRoads(world).map(road=>{
  const t=road.tags;
  if(!pedestrian.has(t.highway))return road;
  const denied=['no','private'].includes(t.foot)||
   (!t.foot||!['yes','designated','permissive','official'].includes(t.foot))&&['no','private'].includes(t.access);
  if(!denied)return road;
  // The shared loader indexes every line, but only known pedestrian types
  // seed slots. Remove the type only from this private adapter view.
  return {...road,tags:{...t,highway:undefined,width:Number(t.width)||widths[t.highway]}};
 });
}

// Reuse the existing SNU CC0 loader and placement algorithm without copying assets or code.
export async function addVillageFurniture(T,scene,world,blocked,height=()=>0){
 const center=villageCenter(world);if(!center)return 0;
 const nearby={...world,roads:villageFurnitureInputRoads(world)};
 const {addCampusFurniture}=await import('../../systems/campus-furniture.js');
 const nearTree=villageTreeClearance(world,blocked),nearParking=villageParkingClearance(world),nearDedicated=villageDedicatedAreaClearance(world),nearPlanting=villagePlantingClearance(world),nearCrossing=villageCrossingClearance(world),nearStair=villageStairClearance(world),nearRoad=villageRoadFootprintClearance(world);
 return addCampusFurniture(T,scene,nearby,(x,z,r)=>!villageFurnitureFootprintFree(world,blocked,x,z,r)||nearTree(x,z,r)||nearParking(x,z,r)||nearDedicated(x,z,r)||nearPlanting(x,z,r)||nearCrossing(x,z,r)||nearStair(x,z,r)||nearRoad(x,z,r)||!villageFurnitureFlatOK(height,x,z,r),center,height);
}
