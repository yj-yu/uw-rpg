// Quad-specific mapped tree replacement. No invented tree coordinates.
// See README.md for sources and integration.
const quadSegmentDistance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz,t=d?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/d)):0;return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)};
// Use the live authorized KAIST/SNU-derived UW renderer instead of maintaining
// a second width parser and sidewalk policy. Shared changes (including
// explicit OSM widths) now reach the Quad without copying rules again.
// Keep the Quad's at-grade-only bridge exclusion and its own visual support.
import {streetVisualWidth as quadStreetVisualWidth, sidewalkSigns as quadSidewalkSigns, exteriorStreet, markedCycleCrossing} from '../../systems/streets.js';
import {validParcelRing} from '../../systems/landcover.js';
const quadMotor=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
// Reuse the existing UW street renderer's outer bend fan (systems/streets.js
// blob 64cbd8fe46c59fc575a252917d5b963be915f861). Keep the same angular subdivision, including its
// near-straight and U-turn guards; no new road geometry or map coordinates.
function quadRibbonBend(a,b,c,radius){
 const ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1];
 const first=Math.hypot(ux,uz),second=Math.hypot(vx,vz);
 if(first<.05||second<.05)return;
 const turn=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz);
 if(Math.abs(turn)<.025||Math.abs(turn)>Math.PI-.05)return;
 // The inside edges already overlap. Close only the outside wedge.
 const angle=Math.atan2(uz,ux)-Math.sign(turn)*Math.PI/2;
 const pieces=Math.ceil(Math.abs(turn)/.38);
 const ring=[b];
 for(let i=0;i<=pieces;i++){
  const arc=angle+turn*i/pieces;
  ring.push([b[0]+radius*Math.cos(arc),b[1]+radius*Math.sin(arc)]);
 }
 return ring;
}
// Match the KAIST-derived filled pedestrian surface in UW streets.js
// (3b9e9f94). An area is not a ribbon around its boundary. Reuse the
// existing validated ring and point-in-polygon helpers for the footprint.
function quadPedestrianArea(r,t){
 const ring=r.points;
 return t.area==='yes'&&['pedestrian','footway'].includes(t.highway)&&
  t.footway!=='crossing'&&(!t.indoor||t.indoor==='no')&&
  validParcelRing(ring);
}
function quadRingDistance(p,ring){
 if(insideRing(p,ring))return 0;
 // Large mapped outlines must not allocate a distance array or exceed the
 // JS argument limit. Preserve the exact closed-edge distance calculation.
 let distance=Infinity;
 for(let i=0;i<ring.length;i++)distance=Math.min(distance,quadSegmentDistance(p,ring[i],ring[(i+1)%ring.length]));
 return distance;
}
// Filled areas use zero half-width; the existing bend fans retain their
// conservative strip clearance. Distance is to the filled area, not its centroid.
function quadRoadClearance(p,[a,b,w,h,ring]){
 return ring&&w===0?quadRingDistance(p,ring):quadSegmentDistance(p,a,b)-w;
}
export function quadRoadSegments(world,origin,radius,withSurfaces=false){
 const paths=[];
 for(const r of world.roads||[]){
  const t=r?.tags||{},kind=t.highway;
  if(!kind||!exteriorStreet(t)||(t.bridge&&t.bridge!=='no')||['proposed','construction','raceway','corridor','elevator'].includes(kind))continue;
  // Malformed or partially refreshed OSM ways must not manufacture road geometry.
  if(!Array.isArray(r.points))continue;
  if(quadPedestrianArea(r,t)){
   if(quadRingDistance(origin,r.points)<=radius+1.7)
    paths.push([r.points[0],r.points[0],0,withSurfaces?.062:undefined,r.points]);
   continue;
  }
  const w=quadStreetVisualWidth(t);
  const motor=quadMotor.test(kind);
  // The shared street renderer draws ordinary crossings as paint only.
  // Keep their placement clearance, but never create an invisible raised
  // support ribbon or bend for petals. The underlying mapped street still
  // supplies the floor. Only crossing:markings=surface has its own ribbon.
  const ribbon=!(t.footway==='crossing'||markedCycleCrossing(t))||t['crossing:markings']==='surface';
  const sidewalkFallback=/primary|secondary|tertiary|residential/.test(kind);
  for(let i=1;i<(r.points?.length||0);i++){
   const a=r.points[i-1],b=r.points[i];if(!validPoint(a)||!validPoint(b))continue;
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   // At-grade DEM ribbons now keep segments down to 1 mm (shared streets.js).
   // Keep the separate 5 cm bend-fan guard; only the straight strip changed.
   if(len<.001||quadSegmentDistance(origin,a,b)>radius+w/2+1.7)continue;
   // Main streets.js drapes asphalt at +.055 m and paths at +.062 m.
   // Allow the +.065 m brick replacement from Quad PR #42 too.
   const bias=!motor?.065:/^(service|living_street)/.test(kind)?.047:.055;
   paths.push(withSurfaces?[a,b,w/2,ribbon?bias:undefined]:[a,b,w/2]);
   // The renderer closes the outside bend with a DEM-draped triangle fan.
   // Its support is not part of either rectangular strip. Store the exact
   // ring for petal height; the degenerate centre span preserves the same
   // conservative endpoint clearance and the grove's broad phase.
   // Match the existing UW circular-junction seam fan (main #166).
   // Like buildStreets, only close a mapped motor loop with an exact
   // repeated endpoint; do not invent a cap or fill the traffic island.
   // Only a genuine final repeated endpoint closes the circular seam.
   // A missing interior vertex is a break, not a shortcut to the first leg.
   const first=r.points[0];
   const closed=i===r.points.length-1&&motor&&['roundabout','circular'].includes(t.junction)&&
    t.area!=='yes'&&r.points.length>=4&&validPoint(first)&&b[0]===first[0]&&b[1]===first[1];
   const next=closed?r.points[1]:r.points[i+1];
   if(withSurfaces&&ribbon&&validPoint(next)){
    const ring=quadRibbonBend(a,b,next,w/2);
    if(ring)paths.push([b,b,w/2,bias,ring]);
   }
   // Same directed sidewalk offsets as the actual renderer; include curb within the strip.
   // Match buildStreets: explicit OSM sidewalks apply on every motor way;
   // only the default sidewalk policy is restricted to the four classes.
   if(motor)for(const sign of quadSidewalkSigns(t,sidewalkFallback)){
    const d=sign*(w/2+.85),ox=-dz/len*d,oz=dx/len*d;
    const strip=[[a[0]+ox,a[1]+oz],[b[0]+ox,b[1]+oz],.85];
    paths.push(withSurfaces?[...strip,.085]:strip);
    if(withSurfaces){
     const curb=sign*(w/2+.075),cx=-dz/len*curb,cz=dx/len*curb;
     paths.push([[a[0]+cx,a[1]+cz],[b[0]+cx,b[1]+cz],.075,.11]);
    }
   }
  }
 }
 return paths;
}
// Reuse the existing mapped street-strip calculation once for the entire
// compact grove, rather than scanning every Seattle road for each tree.
// A petal is at most 4.7 m from its tree; roots are within 0.8 m.
// Six metres plus strip half-width conservatively includes either footprint.
export function quadGroveRoadSurfaces(world,sites,reach=6){
 if(!sites.length)return [];
 const [x0,z0,x1,z1]=quadPointBounds(sites);
 const center=[(x0+x1)/2,(z0+z1)/2];
 let radius=0;
 for(const [x,z] of sites)radius=Math.max(radius,Math.hypot(x-center[0],z-center[1]));
 const strips=quadRoadSegments(world,center,radius+16,true);
 return sites.map(site=>strips.filter(strip=>quadRoadClearance(site,strip)<=reach));
}

// Use the mapped Quad park polygon rather than a rectangle inferred from four halls.
// OSM species tags describe map records, not an independently surveyed inventory.
// Same one-pass extent calculation as the existing mapped building broad phase.
// Avoid spreading unbounded OSM coordinate arrays into Math.min/max.
function quadPointBounds(points){
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(const [x,z] of points){
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);
  minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
 }
 return [minX,minZ,maxX,maxZ];
}
const quadParkId=253552729;
const validPoint=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
// Same translated triangle-fan area check as UW landcover's KAIST-derived
// surface draper. Iterate explicitly: Array.every skips sparse array slots.
function validQuadRing(ring){
 if(!Array.isArray(ring)||ring.length<3)return false;
 for(const p of ring)if(!validPoint(p))return false;
 const a=ring[0];let twiceArea=0;
 for(let i=1;i+1<ring.length;i++){
  const b=ring[i],c=ring[i+1];
  twiceArea+=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 }
 return Number.isFinite(twiceArea)&&Math.abs(twiceArea)>1e-10;
}
function insideRing(p,ring){
 let hit=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}
// Broad-phase footprint rejection follows the existing UW blocked() AABB
// check and KAIST world.js building-grid pattern. Keep exact ring/edge tests
// for every potentially intersecting building, including a building outside
// the park whose edge is within trunk clearance.
export function quadBuildingRings(world,bounds,clearance=.8){
 const [x0,z0,x1,z1]=bounds;
 const rings=[];
 for(const building of world.buildings||[]){
  const ring=building?.points;
  if(!validQuadRing(ring))continue;
  const [minX,minZ,maxX,maxZ]=quadPointBounds(ring);
  if(maxX<x0-clearance||minX>x1+clearance||maxZ<z0-clearance||minZ>z1+clearance)continue;
  rings.push(ring);
 }
 return rings;
}
function isMappedCherry(t){
 const tags=t.tags||{},s=[tags.species,tags['species:en'],tags['taxon:species']].filter(Boolean).join(' ').toLowerCase();
 return (tags['species:wikidata']==='Q163078'||/\byedoensis\b|\byoshino\b/.test(s))&&!/laurel|plum|peach|apricot|almond|cerasifera/.test(s);
}
function quadParkRing(world){
 const origin=world?.origin;
 if(!validPoint(origin)||Math.abs(origin[0]+122.308)>1e-5||Math.abs(origin[1]-47.655)>1e-5)return null;
 const ring=world.areas?.find(a=>Number(a?.id)===quadParkId&&a.tags?.leisure==='park')?.points;
 if(!validQuadRing(ring)||ring.length<4||ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1])return null;
 return ring;
}
const quadParkCherry=(node,ring)=>!!node&&validPoint(node.point)&&isMappedCherry(node)&&insideRing(node.point,ring);
export function quadTreeRecords(world,{blocked=()=>false,heightAt}={}){
 const ring=quadParkRing(world);
 if(!ring)return [];
 const bounds=quadPointBounds(ring);
 const center=[(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2];
 const paths=quadRoadSegments(world,center,Math.hypot(bounds[2]-bounds[0],bounds[3]-bounds[1])/2+30);
 const buildings=quadBuildingRings(world,bounds);
 const records=[],ids=new Set();
 for(const t of world.trees||[]){
  if(!quadParkCherry(t,ring))continue;
  const p=t.point;
  // Invalid DEM candidates must not reserve an ID or the shared 5 cm node
  // exclusion radius before a later valid mapped record is considered.
  if(typeof heightAt==='function'&&!Number.isFinite(heightAt(...p)))continue;
  // Use the same string OSM identity convention as UW bridge-decks.js.
  // A refreshed numeric/string ID pair represents one mapped tree, not two.
  const id=t.id==null?null:String(t.id);
  if(id!==null&&ids.has(id))continue;
  if(records.some(q=>Math.hypot(p[0]-q.point[0],p[1]-q.point[1])<.05))continue;
  if(blocked(p[0],p[1],.8)||buildings.some(r=>insideRing(p,r)||r.some((q,i)=>quadSegmentDistance(p,q,r[(i+1)%r.length])<.8))||paths.some(strip=>quadRoadClearance(p,strip)<.5))continue;
  if(id!==null)ids.add(id);
  records.push(t);
 }
 return records;
}
export function quadTreeSites(world,options){return quadTreeRecords(world,options).map(t=>t.point.slice());}

// Ground-relative placement follows SNU streetscape.js and the existing
// KAIST-derived stem geometry. Extend only the buried trunk base on slopes;
// the mapped centre, fork, roots and terrain are unchanged. Sample the widest
// deformed bark footprint, including the downhill side of a DEM triangle.
// A centre on the DEM edge is not enough to support its buried cap.
// Share the existing seeded radius range and 16 cap sample directions.
const quadTrunkMinRadius=.35,quadTrunkRadiusRange=.12;
export function quadTrunkSiteHeight(heightAt,terrainGrade){
 if(typeof terrainGrade!=='function'||typeof heightAt!=='function')return heightAt;
 const radius=(quadTrunkMinRadius+quadTrunkRadiusRange)*1.145;
 return (x,z)=>{
  const center=heightAt(x,z);
  if(!Number.isFinite(center))return NaN;
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8;
   if(!Number.isFinite(heightAt(x+Math.cos(angle)*radius,z+Math.sin(angle)*radius)))return NaN;
  }
  return center;
 };
}

export function quadTrunkBase(x,z,heightAt,radius,center=heightAt(x,z),fork){
 if(!Number.isFinite(center))return NaN;
 if(!Number.isFinite(radius)||radius<=0)return center-.07;
 let low=center;
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8;
  const h=heightAt(x+Math.cos(angle)*radius*1.145,z+Math.sin(angle)*radius*1.145);
  if(Number.isFinite(h))low=Math.min(low,h);
 }
 const base=low-.07;
 // A leaning cylinder's lower cap is tilted, not horizontal. Its uphill
 // rim can rise by radius * sin(tilt) even if the centre is buried.
 // Use the original maximum bark ridge and initial axis as a conservative
 // bound; extending the trunk decreases the final tilt.
 if(!Array.isArray(fork)||fork.length!==3||!fork.every(Number.isFinite))return base;
 const lean=Math.hypot(fork[0]-x,fork[2]-z),rise=fork[1]-base;
 return rise>0?base-radius*1.145*lean/Math.hypot(lean,rise):base;
}

// Exposed for deterministic terrain and clearance regression tests.
export function quadRootSegments(x,z,heightAt,blocked,phase){
 const y=heightAt(x,z),roots=[];
 if(!Number.isFinite(y))return roots;
 for(let i=0;i<5;i++){
  const angle=phase+i*Math.PI*2/5,dx=Math.cos(angle),dz=Math.sin(angle);
  const tipX=x+dx*.67,tipZ=z+dz*.67,tipY=heightAt(tipX,tipZ);
  const midX=x+dx*.37,midZ=z+dz*.37,midY=heightAt(midX,midZ);
  if(!Number.isFinite(tipY)||!Number.isFinite(midY)||Math.abs(tipY-y)>.55||Math.abs(midY-y)>.4||blocked(tipX,tipZ,.12)||blocked(midX,midZ,.19))continue;
  // Bury the small tapered end cap, rather than exposing a cut-looking
  // root tip above the lawn. Reuse the trunk's conservative ground-contact
  // pattern: the cap radius bounds both horizontal and vertical excursions.
  const capRadius=.095*.54*1.145;
  let tipLow=tipY,valid=true;
  for(let j=0;j<16;j++){
   const theta=j*Math.PI/8,h=heightAt(tipX+Math.cos(theta)*capRadius,tipZ+Math.sin(theta)*capRadius);
   if(!Number.isFinite(h)){valid=false;break;}
   tipLow=Math.min(tipLow,h);
  }
  if(!valid)continue;
  const a=[x+dx*.13,y+.37,z+dz*.13],b=[midX,midY+.14,midZ],c=[tipX,tipLow-capRadius-.008,tipZ];
  // Reuse the existing hanging-twig segment clearance pattern for root
  // flares: reject the connected pair if either span crosses an obstacle
  // between its sampled endpoints. The same conservative radii cover the
  // irregular bark and the outer segment's embedded start.
  const clear=(from,to,radius)=>{
   const distance=Math.hypot(to[0]-from[0],to[2]-from[2]);
   const steps=Math.max(1,Math.ceil(distance/.05));
   // Match the existing brick-overlay root check: cover the continuous
   // bark footprint between samples, without moving the root or terrain.
   const clearance=radius+distance/(2*steps);
   for(let j=0;j<=steps;j++){
    const t=j/steps,px=from[0]+(to[0]-from[0])*t,pz=from[2]+(to[2]-from[2])*t;
    if(!Number.isFinite(heightAt(px,pz))||blocked(px,pz,clearance))return false;
   }
   return true;
  };
  if(!clear(a,b,.19)||!clear(quadBranchStart(b,c,.095),c,.12))continue;
  roots.push([a,b,.16,0x51483b],[b,c,.095,0x56513c]);
 }
 return roots;
}

// Pure helpers are exported for terrain and seasonal regression tests.
export function quadSiteSeed(x,z){
 return (Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)^2901962)>>>0;
}

// Existing rendered surface offsets, not measured curb elevations. Use the
// actual finite rectangular strips rather than extending them past endpoints.
export function quadPetalLift(x,z,surfaces=[],minimum=.045){
 let lift=minimum; // shared landcover turf by default
 for(const [a,b,w,h,ring] of surfaces){
  if(ring){
   if(Number.isFinite(h)&&(insideRing([x,z],ring)||ring.some((p,i)=>quadSegmentDistance([x,z],p,ring[(i+1)%ring.length])<=.025)))lift=Math.max(lift,h);
   continue;
  }
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  if(!Number.isFinite(h)||len<.001)continue;
  const along=((x-a[0])*dx+(z-a[1])*dz)/len;
  const across=Math.abs((x-a[0])*dz-(z-a[1])*dx)/len;
  // Include the small petal footprint at the edge of the strip.
  if(along>=-.025&&along<=len+.025&&across<=w+.025)lift=Math.max(lift,h);
 }
 return lift;
}
// Use the same four-metre spatial grid as quadBrickWalkBlocker and the
// SNU streetscape broad phase. Only narrow the candidates: the existing
// quadPetalLift still tests the exact strip, bend fan or pedestrian area.
// A rotated strip's two .025 m tolerances can project onto one world axis;
// .05 m is a conservative bound. Oversized surfaces stay in a fallback list.
export function quadRoadSurfaceIndex(surfaces){
 const cell=4,grid=new Map(),wide=[],key=(x,z)=>x+','+z;
 for(const surface of surfaces){
  const [a,b,w,h,ring]=surface;
  if(!Number.isFinite(h))continue;
  const points=ring||[a,b],pad=ring? .025 : w+.05;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const [x,z] of points){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
  const x0=Math.floor((minX-pad)/cell),x1=Math.floor((maxX+pad)/cell);
  const z0=Math.floor((minZ-pad)/cell),z1=Math.floor((maxZ+pad)/cell);
  if(![x0,x1,z0,z1].every(Number.isFinite)||(x1-x0+1)*(z1-z0+1)>4096){
   wide.push(surface);continue;
  }
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const k=key(x,z);
   if(!grid.has(k))grid.set(k,[]);
   grid.get(k).push(surface);
  }
 }
 return (x,z)=>{
  if(!Number.isFinite(x)||!Number.isFinite(z))return wide;
  const local=grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[];
  return wide.length?local.concat(wide):local;
 };
}
// Match the exact PlaneGeometry triangle split in UW systems/terrain.js
// (KAIST-derived triangleHeight), not an averaged normal across a DEM seam.
// Read only the existing ground vertex buffer; never alter terrain vertices.
export function quadTerrainGrade(ground){
 const geo=ground?.geometry||ground,p=geo?.attributes?.position;
 const nx=geo?.parameters?.widthSegments+1,nz=geo?.parameters?.heightSegments+1;
 if(!p||!Number.isInteger(nx)||!Number.isInteger(nz)||nx<2||nz<2||p.count!==nx*nz)return null;
 const x0=p.getX(0),z0=p.getZ(0),dx=(p.getX(nx-1)-x0)/(nx-1),dz=(p.getZ(p.count-1)-z0)/(nz-1);
 if(![x0,z0,dx,dz].every(Number.isFinite)||dx<=0||dz<=0)return null;
 const sample=(x,z,grade)=>{
  const u=(x-x0)/dx,v=(z-z0)/dz;
  if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||v<0||u>nx-1||v>nz-1)return null;
  const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v)),k=j*nx+i;
  const nw=p.getY(k),ne=p.getY(k+1),sw=p.getY(k+nx),se=p.getY(k+nx+1);
  if(!Number.isFinite(nw)||!Number.isFinite(ne)||!Number.isFinite(sw)||!Number.isFinite(se))return null;
  if(!grade)return true;
  return u-i+v-j<=1?[(ne-nw)/dx,(sw-nw)/dz]:[(se-sw)/dx,(se-ne)/dz];
 };
 // The animation needs only finite support, not a newly allocated slope.
 // Share the exact same cell and four-height checks with the grade reader.
 const grade=(x,z)=>sample(x,z,true);
 grade.supports=(x,z)=>sample(x,z,false)===true;
 return grade;
}
// The shared triangleHeight intentionally clamps outside the grid for player
// navigation. Quad visual geometry must not treat those clamped values as
// real ground. Reuse the existing exact mesh grade guard for all placement
// and particle samples, without changing the shared height or collision API.
export function quadSupportedHeight(heightAt,terrainGrade){
 if(typeof heightAt!=='function'||typeof terrainGrade!=='function')return heightAt;
 const supports=typeof terrainGrade.supports==='function'
  ?(x,z)=>terrainGrade.supports(x,z):(x,z)=>terrainGrade(x,z)!=null;
 return (x,z)=>supports(x,z)?heightAt(x,z):NaN;
}
export function quadPetalFrame(x,z,heightAt,blocked=()=>false,surfaceLift=.045,terrainGrade=null){
 if(blocked(x,z,.04))return null;
 const h=heightAt(x,z);
 if(!Number.isFinite(h))return null;
 // The KAIST-derived exact triangle grade already contains both derivatives.
 // Do not sample across a DEM edge (or do four redundant height lookups).
 // The shared Seattle triangleHeight clamps queries to the DEM extent.
 // If an exact rendered mesh is available, a failed triangle lookup must
 // not fall back to those clamped samples: they can fabricate a grade
 // beyond the mesh boundary or across an invalid vertex.
 let grade;
 if(typeof terrainGrade==='function'){
  grade=terrainGrade(x,z);
  if(grade==null)return null;
 }else{
  const d=.12,a=heightAt(x-d,z),b=heightAt(x+d,z),c=heightAt(x,z-d),e=heightAt(x,z+d);
  if(![a,b,c,e].every(Number.isFinite))return null;
  grade=[(b-a)/(2*d),(e-c)/(2*d)];
 }
 if(!Array.isArray(grade)||grade.length!==2||!grade.every(Number.isFinite))return null;
 const [dx,dz]=grade;
 if(Math.hypot(dx,dz)>1.2)return null;
 const n=Math.hypot(dx,1,dz);
 return {p:[x,h+surfaceLift+.02,z],normal:[-dx/n,1/n,-dz/n]};
}

// Small drooping branchlets at existing branch ends, never new tree sites.
// Mature Quad limbs curve laterally instead of forming a perfectly radial fan.
// Reuse the existing two-segment limb and sampled branchlet clearance pattern.
// The fork and tip (including their attached crown and twigs) stay fixed.
// These modest bends are photo-guided estimates, not surveyed branch positions.
export function quadArchJoint(fork,joint,tip,angle,side,heightAt,blocked=()=>false,innerRadius=.21,outerRadius=.115){
 const offset=Math.min(.32,Math.hypot(tip[0]-fork[0],tip[2]-fork[2])*.075);
 const bent=[joint[0]-Math.sin(angle)*offset*side,joint[1]+.10,joint[2]+Math.cos(angle)*offset*side];
 const clear=(a,b,r)=>{
  const distance=Math.hypot(b[0]-a[0],b[2]-a[2]);
  const n=Math.max(1,Math.ceil(distance/.10));
  // Reuse the terminal/root half-step margin to cover the continuous bark span.
  const clearance=r+distance/(2*n);
  for(let i=0;i<=n;i++){
   const t=i/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t,h=heightAt(x,z);
   if(!Number.isFinite(h)||y-h<1.9||blocked(x,z,clearance))return false;
  }
  return true;
 };
 // Include the actual overlapping cylinder starts and maximum bark ridge.
 // Keep the existing conservative clearance envelope, but test the actual
 // scaled cylinder cap and nominal connection separately. Translating the
 // entire sample grid by the maximum-radius overlap can miss both.
 const span=(a,b,r,clearance)=>clear(quadBranchStart(a,b,r),a,clearance)&&clear(a,b,clearance);
 const supported=p=>span(fork,p,innerRadius,.25)&&span(p,tip,outerRadius,.14);
 // The straight fallback must pass the same clearance checks. Otherwise
 // reject this limb and its attached geometry instead of rendering it
 // through a mapped obstacle or an unsupported DEM cell.
 return supported(bent)?bent:supported(joint)?joint:null;
}

// Keep pendant branchlets proportional to the existing upper-crown scale.
// The default mature-tree silhouette and clearance policy are unchanged.
export function quadHangingTwigs(tip,angle,heightAt,blocked=()=>false,scale=1){
 if(!Number.isFinite(scale)||scale<=0||scale>1)return [];
 const result=[];
 for(let i=0;i<2;i++){
  const a=angle+(i===0?-.63:.63),dx=Math.cos(a),dz=Math.sin(a);
  const joint=[tip[0]+dx*.24*scale,tip[1]-.14*scale,tip[2]+dz*.24*scale];
  const end=[tip[0]+dx*.52*scale,tip[1]-.49*scale-i*.11*scale,tip[2]+dz*.52*scale];
  const safe=(p,clearance)=>{const y=heightAt(p[0],p[2]);return Number.isFinite(y)&&p[1]-y>=2.5&&!blocked(p[0],p[2],clearance)};
  // Keep the same DEM and building-clearance checks along both connected
  // woody segments, not just at their tips. A short branchlet can cross a
  // steep terrain edge or a footprint between otherwise clear endpoints.
  const clearSegment=(a,b)=>{
   const distance=Math.hypot(b[0]-a[0],b[2]-a[2]);
   const steps=Math.max(1,Math.ceil(distance/.10));
   // Reuse the main limb's half-step clearance for the continuous twig span.
   const clearance=.12+distance/(2*steps);
   for(let j=0;j<=steps;j++){
    const t=j/steps;
    if(!safe(a.map((v,k)=>v+(b[k]-v)*t),clearance))return false;
   }
   return true;
  };
  // Rendered branches embed their starts in the parent limb. Check those
  // short overlapping spans too, without changing the original samples.
  if(clearSegment(quadBranchStart(tip,joint,.023*scale),tip)&&
     clearSegment(tip,joint)&&
     clearSegment(quadBranchStart(joint,end,.012*scale),joint)&&
     clearSegment(joint,end))result.push({joint,end,index:i});
 }
 return result;
}

// Soft contact shading for the existing overlapping KAIST-derived lobes.
// Use the same nominal ellipsoid envelopes at both LODs. This is a bounded
// illustrative ambient-occlusion approximation, not measured irradiance.
// No new geometry, textures, shaders, per-instance work or draw calls.
export function quadCrownContactShade(x,y,z,lobes,own){
 let overlap=0;
 for(let i=0;i<lobes.length;i++){
  if(i===own)continue;
  const [cx,cy,cz,rx,ry,rz]=lobes[i];
  const q=Math.hypot((x-cx)/rx,(y-cy)/ry,(z-cz)/rz);
  const t=Math.max(0,Math.min(1,(1.18-q)/.33));
  overlap=Math.max(overlap,t*t*(3-2*t));
 }
 return 1-.16*overlap;
}

// Direct adaptation of the authorized KAIST crown geometry in systems/tree-geometry.js
// (campus-planting.js blob 6236eff7aced5291577c7d4d029bfebc2f53d5b4).
// Share only identical final Float32 vertex tuples. Retain the original
// attribute order for the existing footprint and LOD validation; the indexed
// draw can reuse transformed vertices without smoothing across lobe boundaries.
export function quadCrownIndex(position,normal,color){
  const count=position.length/3;
  const index=count>65535?new Uint32Array(count):new Uint16Array(count);
  const seen=new Map();
  for(let i=0;i<count;i++){
    const j=i*3;
    const key=[position[j],position[j+1],position[j+2],
      normal[j],normal[j+1],normal[j+2],color[j],color[j+1],color[j+2]].join(',');
    const first=seen.get(key);
    if(first===undefined){seen.set(key,i);index[i]=i;}
    else index[i]=first;
  }
  return index;
}

// Compact the existing KAIST-derived indexed crown, retaining its exact
// triangle stream and all normal/color discontinuities. Only referenced
// vertices are uploaded; no coordinate quantization or normal averaging.
export function quadCompactCrown(position,normal,color){
 const original=quadCrownIndex(position,normal,color);
 const remap=new Map(),indices=new Uint32Array(original.length);
 const sources=[position,normal,color],packed=sources.map(()=>[]);
 for(let i=0;i<original.length;i++){
  const src=original[i];
  let dst=remap.get(src);
  if(dst===undefined){
   dst=remap.size;remap.set(src,dst);
   for(let k=0;k<sources.length;k++){
    const a=sources[k],j=src*3;
    packed[k].push(a[j],a[j+1],a[j+2]);
   }
  }
  indices[i]=dst;
 }
 return {attributes:packed.map(a=>new Float32Array(a)),
  index:remap.size<=65536?new Uint16Array(indices):indices};
}

function quadCrownGeometry(T, distant = false) {
    const positions = [],
      normals = [],
      colors = [],
      v = new T.Vector3(),
      n = new T.Vector3(),
      grad = new T.Vector3();
    // The seven existing Quad cluster envelopes; refine the three main lobes
    // and the elevated rear lobe. This removes its flat icosahedral silhouette
    // at pedestrian range while preserving the existing distant geometry.
    const lobes = [
      [0,.02,0,.62,.68,.62],
      [-.52,.06,.04,.52,.55,.49],
      [.47,-.14,.17,.51,.51,.49],
      [.08,.31,-.43,.50,.52,.49],
      [-.16,-.24,.51,.47,.47,.47],
      [.43,.23,-.31,.46,.48,.43],
      [-.36,.26,-.31,.44,.46,.45]
    ];
    for (const [lobeIndex, [cx, cy, cz, rx, ry, rz]] of lobes.entries()) {
      const geo = new T.IcosahedronGeometry(1, !distant && lobeIndex < 4 ? 1 : 0).rotateY(lobeIndex * 1.71);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const a = v.x * 12 + v.y * 7 + cx * 21, b = v.z * 8 - v.y * 6 + cz * 13;
        const ripple = Math.sin(a) * Math.cos(b);
        const radial = 1 + 0.085 * ripple;
        // Keep the KAIST-derived radial displacement and lobe scales. Its
        // original ellipsoid normal ignores the ripple slope, giving highlights
        // that disagree with the surface. Differentiate the same displacement
        // on the unit sphere, then apply the inverse-transpose lobe scale.
        const da = 0.085 * Math.cos(a) * Math.cos(b), db = -0.085 * Math.sin(a) * Math.sin(b);
        grad.set(12 * da, 7 * da - 6 * db, 8 * db);
        n.copy(v).multiplyScalar(radial + grad.dot(v)).sub(grad);
        n.set(n.x / rx, n.y / ry, n.z / rz).normalize();
        v.multiplyScalar(radial);
        const x = v.x * rx + cx, y = v.y * ry + cy, z = v.z * rz + cz,
          shade = (0.91 + 0.07 * y + 0.06 * ripple) * quadCrownContactShade(x,y,z,lobes,lobeIndex);
        positions.push(x,y,z);
        colors.push(shade, shade, shade);
        normals.push(n.x, n.y, n.z);
      }
      geo.dispose();
    }
    const geometry = new T.BufferGeometry();
    const packed=quadCompactCrown(new Float32Array(positions),new Float32Array(normals),new Float32Array(colors));
    for(const [i,name] of ["position","normal","color"].entries())
      geometry.setAttribute(name,new T.BufferAttribute(packed.attributes[i],3));
    geometry.setIndex(new T.BufferAttribute(packed.index,1));
    return geometry;
  }

// Reuse the authorized KAIST leaf-detail shader and CanvasTexture, changing
// only the grayscale pattern from leaves to five-petal Yoshino blossoms.
// No photo pixels, additional geometry or draw calls.
// UW's Brockman tree tour describes 3.5 cm white flowers in groups of
// five or six. Keep the KAIST-derived 0.55 tile/m shader and 256 px tile:
// 3.5 cm is about 5 px. The cluster offsets and tonal range are illustrative.
// Source: https://sites.google.com/uw.edu/schoolofenvironmentalandforest/brockman-memorial-tree-tour/yoshino-cherry
// No source pixels, additional textures, meshes, or draw calls.
export function quadBlossomClusters(size){
 const clusters=[];
 let seed=2901962;
 const rnd=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 const wrap=v=>((v%size)+size)%size;
 const unit=size/256;
 for(let i=0;i<224;i++){
  const x=rnd()*size,y=rnd()*size,spin=rnd()*Math.PI*2;
  const count=5+i%2,flowers=[];
  for(let j=0;j<count;j++){
   const a=spin+j*Math.PI*2/(count-1)+(rnd()-.5)*.25;
   const reach=j===0?0:(3.3+rnd()*1.8)*unit;
   flowers.push({x:wrap(x+Math.cos(a)*reach),y:wrap(y+Math.sin(a)*reach),
    r:(1.6+rnd()*.7)*unit,angle:rnd()*Math.PI*2,light:Math.round(210+rnd()*35)});
  }
  clusters.push(flowers);
 }
 return clusters;
}

export function quadBlossomMaterial(T,leafMaterial,canvas){
 const pen=canvas?.getContext?.('2d');
 if(typeof leafMaterial!=='function'||!pen)return new T.MeshStandardMaterial({color:0xffffff,roughness:.92,vertexColors:true});
 const material=leafMaterial(T,0xffffff,canvas);
 const size=canvas.width;
 pen.fillStyle='#b9b9b9';pen.fillRect(0,0,size,size);
 for(const cluster of quadBlossomClusters(size)){
  for(const {x,y,r,angle,light} of cluster){
   const edge=r*1.65;
   const dx=x<edge?size:x>size-edge?-size:0,dy=y<edge?size:y>size-edge?-size:0;
   for(const u of dx?[0,dx]:[0])for(const v of dy?[0,dy]:[0]){
    pen.fillStyle='rgb('+light+','+light+','+light+')';
    for(let j=0;j<5;j++){
     const a=angle+j*Math.PI*2/5;
     const c=Math.cos(a),s=Math.sin(a);
     pen.beginPath();
     quadTracePetal(pen,(px,py)=>[
      x+u+c*r*(.58+py*1.4)-s*r*px*.85,
      y+v+s*r*(.58+py*1.4)+c*r*px*.85
     ]);
     pen.fill();
    }
    pen.fillStyle='#a6a6a6';pen.beginPath();pen.ellipse(x+u,y+v,r*.26,r*.26,0,0,Math.PI*2);pen.fill();
   }
  }
 }
 material.userData.uwBlossomDetail=true;
 return material;
}

// Adapt the KAIST leafDetail seeded grayscale repeat pattern (see README).
// Yoshino bark has horizontal lenticel-like marks; these are illustrative,
// not measured from a particular trunk. UVs already exist on the cylinders.
export function quadBarkMaterial(T){
 const size=128,data=new Uint8Array(size*size*4);
 let seed=2901962;
 const rnd=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 for(let i=0;i<data.length;i+=4){
  const tone=226+Math.floor(rnd()*22);
  data[i]=data[i+1]=data[i+2]=tone;data[i+3]=255;
 }
 // Repeat across both texture edges; no vertical UV seam in the pattern.
 for(let i=0;i<180;i++){
  const x=Math.floor(rnd()*size),y=Math.floor(rnd()*size);
  const rx=2+Math.floor(rnd()*9),ry=.65+rnd()*.75,tone=126+Math.floor(rnd()*66);
  for(let dy=-Math.ceil(ry);dy<=Math.ceil(ry);dy++)for(let dx=-rx;dx<=rx;dx++){
   const q=(dx/rx)**2+(dy/ry)**2;if(q>1)continue;
   const at=(((y+dy+size)%size)*size+(x+dx+size)%size)*4;
   const value=Math.round(data[at]+(tone-data[at])*(1-.65*q));
   data[at]=data[at+1]=data[at+2]=value;
  }
 }
 const map=new T.DataTexture(data,size,size,T.RGBAFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.92,vertexColors:true,map,bumpMap:map,bumpScale:.008});
 // The authorized KAIST leaf-detail shader uses instanceMatrix to keep
 // detail in world units. Apply that same principle to the existing bark UVs:
 // a long trunk must not stretch the same tile as a small twig. Round the
 // circumference repeat to a whole number to preserve the cylindrical seam.
 // Reuse the same grayscale tile as subtle derivative-based bump detail.
 // No additional texture allocation; both UV channels use identical repeats.
 material.onBeforeCompile=shader=>{
  // KAIST's instanceMatrix-based detail lets the same woody batch distinguish
  // thick moss-bearing wood from fine twigs. Moss favors the lower portion
  // and upward-facing surfaces of mature branches, not every twig's base.
  shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
#if defined( USE_INSTANCING ) && defined( USE_COLOR )
  float mossRadius=length(instanceMatrix[0].xyz);
  float mossThickness=smoothstep(0.035,0.16,mossRadius);
  float mossRadialLength=length(position.xz);
  if (mossRadialLength>0.00001 && mossThickness>0.0) {
    vec2 mossDirection=position.xz/mossRadialLength;
    float mossAngle=atan(mossDirection.y,mossDirection.x);
    float mossPhase=dot(instanceMatrix[3].xz,vec2(0.31,0.47));
    float mossPatch=max(0.0,sin(3.0*mossAngle+0.4+mossPhase));
    float mossUp=normalize(instanceMatrix[0].xyz).y*mossDirection.x+
                 normalize(instanceMatrix[2].xyz).y*mossDirection.y;
    float mossBase=1.0-clamp((position.y+0.5)*2.0,0.0,1.0);
    float mossUpper=0.7*smoothstep(0.15,0.85,mossUp);
    float moss=mossThickness*mossPatch*max(mossBase,mossUpper);
    vColor.xyz*=mix(vec3(1.0),vec3(0.88,1.11,0.77),moss);
  }
#endif`);
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
#if defined( USE_INSTANCING ) && ( defined( USE_MAP ) || defined( USE_BUMPMAP ) )
  float barkRadius=length(instanceMatrix[0].xyz);
  float barkLength=length(instanceMatrix[1].xyz);
  vec2 barkRepeat=vec2(max(1.0,floor(6.2831853*0.77*barkRadius/0.55+0.5)),max(1.0,barkLength/0.55));
  #ifdef USE_MAP
    vMapUv*=barkRepeat;
  #endif
  #ifdef USE_BUMPMAP
    vBumpMapUv*=barkRepeat;
  #endif
#endif`);
 };
 material.userData.uwYoshinoBark=true;
 return material;
}

// Retain the original notched petal silhouette and triangulation. As in the
// KAIST-derived crown geometry, deform the existing vertices and use a
// grayscale vertex shade with the existing per-instance seasonal palette.
// The petal instance scales X/Z only; Y is in metres. Curl upward by at
// most a few millimetres, never below the existing DEM-aligned contact plane.
// Share the existing notched Yoshino silhouette between the 3D petal and
// the KAIST-derived canopy detail tile. The optional affine map translates
// the same control points into canvas coordinates without new texture assets.
export function quadTracePetal(path,map=(x,y)=>[x,y]){
 path.moveTo(...map(0,-.5));
 path.bezierCurveTo(...map(-.52,-.35),...map(-.62,.22),...map(-.32,.46));
 path.quadraticCurveTo(...map(-.12,.60),...map(0,.36));
 path.quadraticCurveTo(...map(.12,.60),...map(.32,.46));
 path.bezierCurveTo(...map(.62,.22),...map(.52,-.35),...map(0,-.5));
}

export function quadPetalGeometry(T,airborne=false){
 const petal=new T.Shape();
 quadTracePetal(petal);
 const geo=new T.ShapeGeometry(petal,4);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,colors=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  const edge=Math.min(1,Math.abs(x)/.6),tip=Math.min(1,Math.max(0,-z)/.6);
  p.setY(i,(.003*edge*edge+.0015*tip*tip)*(airborne?40:1));
  // Darker base transitioning to pale tips, without replacing the instance tint.
  const shade=.84+.16*Math.max(0,Math.min(1,(.5-z)));
  colors.set([shade,shade,shade],i*3);
 }
 p.needsUpdate=true;
 geo.setAttribute('color',new T.BufferAttribute(colors,3));
 if(airborne)geo.rotateX(Math.PI/2); // restore the shared particle engine's XY plane
 geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
 return geo;
}

// KAIST campus-planting.js uses a coordinate-derived crown hue per tree.
 // Apply the same existing palette blend to every leafy season: summer trees
 // vary in green tone and autumn trees vary in orange/gold progression.
 // No additional PRNG draws, geometry, mapped sites or altered spring hues.
export function quadSeasonalCrownHues(T,hues,x,z){
 if(hues.length<3)return hues;
 const tint=new T.Color(hues[0]).lerp(new T.Color(hues[2]),quadSiteSeed(x,z)/4294967295);
 return hues.map(hue=>new T.Color(hue).lerp(tint,.28));
}
// Keep the previously exported spring helper for integration compatibility.
export function quadSpringCrownHues(T,hues,x,z){
 return quadSeasonalCrownHues(T,hues,x,z);
}

// KAIST stemGeometry starts limbs inside the trunk rather than placing
// a flat cut cap directly against its surface. Apply the same overlap to
// the existing aerial Quad joints, leaving each branch tip and all roots
// and mapped trunk bases at their original coordinates.
export function quadBranchStart(a,b,r){
 const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
 if(!Number.isFinite(length)||length<=0||!Number.isFinite(r)||r<=0)return a.slice();
 const t=Math.min(r*.75,length*.15)/length;
 return a.map((v,i)=>v+(v-b[i])*t);
}

// Use the actual Three.js petal vertices and the shared Seattle triangle
// height sampler. A petal can straddle a DEM diagonal even when its centre
// normal is exact. Keep a small clearance above the mapped surface bias
// without changing the site's X/Z, orientation, scale or collision.
export function quadPetalSupportLift(T,geometry,matrix,heightAt,surfaceBias,vertex=new T.Vector3(),requireTerrain=false,sampleInterior=false){
 const p=geometry.attributes.position;
 let lift=0;
 const check=()=>{
  // Invalid transformed geometry must not turn Math.max into NaN and
  // accidentally report zero lift. Missing optional overlay hits are fine;
  // malformed geometry or a missing required surface bias is not.
  if(!Number.isFinite(vertex.x)||!Number.isFinite(vertex.y)||!Number.isFinite(vertex.z))return false;
  const h=heightAt(vertex.x,vertex.z);
  if(!Number.isFinite(h)){
   return !requireTerrain;
  }
  const bias=typeof surfaceBias==='function'?surfaceBias(vertex.x,vertex.z):surfaceBias;
  if(!Number.isFinite(bias)){
   return !requireTerrain;
  }
  const clearance=h+bias+.002-vertex.y;
  if(!Number.isFinite(clearance))return NaN;
  lift=Math.max(lift,clearance);
  return true;
 };
 for(let i=0;i<p.count;i++){
  vertex.fromBufferAttribute(p,i).applyMatrix4(matrix);
  if(!check())return NaN;
 }
 // A narrow raised surface or a concave DEM crease can meet the interior
 // of a petal even when every vertex clears it. Sample the actual indexed
 // triangles at edge midpoints and centroids for the one-time ground pass.
 // This is conservative additional sampling, not exact triangle clipping.
 if(sampleInterior&&geometry.index){
  const index=geometry.index;
  for(let i=0;i+2<index.count;i+=3){
   const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
   for(const [u,v,w] of [[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]]){
    vertex.set(p.getX(a)*u+p.getX(b)*v+p.getX(c)*w,
     p.getY(a)*u+p.getY(b)*v+p.getY(c)*w,
     p.getZ(a)*u+p.getZ(b)*v+p.getZ(c)*w).applyMatrix4(matrix);
    if(!check())return NaN;
   }
  }
 }
 return lift>1e-5?lift:0;
}

// Mature woody limbs have a fuller shoulder below their midpoint. Keep the
// existing KAIST-derived cylinder, its end caps and maximum base radius.
// This restrained profile is a photo-guided approximation, not a measured taper.
export function quadBarkShoulder(y){
 const t=Math.max(0,Math.min(1,y+.5));
 return 1+.45*t*(1-t)*(1-t);
}

// Reuse the current UW quad-landscape.js photo-guided stature rule
// (blob ec47e10d936104f24f9cb81fb1be7d0b0fc28a60). The shorter trees
// near the southwest end should not acquire the mature row's full crown.
// Normalize the original .69/.95 baselines; retain the mapped trunk/fork
// and terrain-contact roots. This is an artistic estimate, not tree survey data.
export function quadUpperCrownScale(x,z){
 const u=(x+16-z-207)*Math.SQRT1_2,v=(x+16+z+207)*Math.SQRT1_2;
 return v>0&&v<41&&u<49?.69/.95:1;
}
// Reuse KAIST stemGeometry's tapered central support, with the existing
// Quad bark and clearance rules. Dimensions are visual estimates.
export function quadCrownLeader(fork,tip,angle,heightAt,blocked=()=>false,scale=1){
 if(!Number.isFinite(scale)||scale<=0||scale>1||!Number.isFinite(angle)||
    ![fork,tip].every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))||tip[1]-fork[1]<.5)return [];
 const reach=Math.min(.35,(tip[1]-fork[1])*.12)*scale;
 const joint=[(fork[0]+tip[0])/2+Math.cos(angle)*reach,
  fork[1]+(tip[1]-fork[1])*.56,(fork[2]+tip[2])/2+Math.sin(angle)*reach];
 const rows=[[fork,joint,.12*scale,0x52443c],[joint,tip,.065*scale,0x63534a]];
 for(const [a,b,r] of rows){
  // The embedded-start grid does not necessarily land on the nominal
  // connection. Check it explicitly at this cylinder's own bark radius,
  // as in quadArchJoint; preserve all existing samples.
  const h=heightAt(a[0],a[2]);
  if(!Number.isFinite(h)||a[1]-h<1.9||blocked(a[0],a[2],r*1.145))return [];
  const start=quadBranchStart(a,b,r),distance=Math.hypot(b[0]-start[0],b[2]-start[2]);
  const n=Math.max(1,Math.ceil(distance/.10));
  const clearance=r*1.145+distance/(2*n);
  for(let i=0;i<=n;i++){
   const t=i/n,x=start[0]+(b[0]-start[0])*t,y=start[1]+(b[1]-start[1])*t,z=start[2]+(b[2]-start[2])*t,h=heightAt(x,z);
   if(!Number.isFinite(h)||y-h<1.9||blocked(x,z,clearance))return [];
  }
 }
 return rows;
}

// Reuse the existing branchlet clearance sampling for the crown's terminal
// woody support, including its embedded start and widest bark radius.
// A failed terminal span must not leave an unsupported crown or branchlets.
export function quadTerminalClear(a,b,heightAt,blocked=()=>false,scale=1){
 if(!Number.isFinite(scale)||scale<=0||scale>1||
    ![a,b].every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))return false;
 const radius=.04*scale,start=quadBranchStart(a,b,radius);
 // Test the nominal joint as well as the existing embedded-start grid.
 const h=heightAt(a[0],a[2]);
 if(!Number.isFinite(h)||a[1]-h<1.9||blocked(a[0],a[2],radius*1.145))return false;
 const distance=Math.hypot(b[0]-start[0],b[2]-start[2]);
 const steps=Math.max(1,Math.ceil(distance/.10));
 // Match the root flare's continuous clearance: the closest point of a
 // narrow facade obstruction can lie between two centreline samples.
 // Keep the nominal joint check, limb endpoints and DEM samples unchanged.
 const clearance=radius*1.145+distance/(2*steps);
 for(let i=0;i<=steps;i++){
  const t=i/steps,x=start[0]+(b[0]-start[0])*t,y=start[1]+(b[1]-start[1])*t,z=start[2]+(b[2]-start[2])*t;
  const h=heightAt(x,z);
  if(!Number.isFinite(h)||y-h<1.9||blocked(x,z,clearance))return false;
 }
 return true;
}

// Use the existing mapped footprint distance and the actual crown mesh's
// horizontal envelope. Only foliage is fitted; branch axes, mapped tree
// sites, collisions and DEM are unchanged. With no verified facade heights,
// keep the crown outside the entire footprint (conservative visual policy).
export function quadCrownBuildingScale(p,s,rings,unitRadius){
 const radius=Math.max(s[0],s[2])*unitRadius;
 if(!Number.isFinite(radius)||radius<=0)return 0;
 let distance=Infinity;
 for(const ring of rings)distance=Math.min(distance,quadRingDistance([p[0],p[2]],ring));
 // A tiny margin keeps Float32 instance transforms clear of the footprint.
 return Math.max(0,Math.min(1,(distance-.02)/radius));
}

// Use the same exact mapped footprint distance as the crown fit for woody
// spans. The live collision predicate is still authoritative; its cardinal
// probes alone can miss a small facade corner inside a swept bark radius.
// Only the visual grove uses this conservative outer-ring clearance.
export function quadWoodBlocker(rings,blocked=()=>false){
 const entries=rings.map(ring=>{
  const [x0,z0,x1,z1]=quadPointBounds(ring);
  return {ring,x0,z0,x1,z1};
 });
 return (x,z,r=0)=>{
  if(blocked(x,z,r))return true;
  if(![x,z,r].every(Number.isFinite)||r<0)return false;
  return entries.some(({ring,x0,x1,z0,z1})=>
   x+r>=x0&&x-r<=x1&&z+r>=z0&&z-r<=z1&&quadRingDistance([x,z],ring)<=r);
 };
}

export function createQuadDistrict(T,world,{heightAt,blocked=()=>false,season='spring',leafMaterial,crownLod=false,ground,shadows=true}={}){
  const terrainGrade=quadTerrainGrade(ground);
  heightAt=quadSupportedHeight(heightAt,terrainGrade);
  const records=typeof heightAt==='function'?quadTreeRecords(world,{blocked,heightAt:quadTrunkSiteHeight(heightAt,terrainGrade)}):[];
  const sites=records.map(t=>t.point.slice());
  const group=new T.Group();group.name='UW Quad Yoshino grove';group.userData={treeCount:sites.length,placement:'OSM tagged cherry tree nodes',sites,osmTreeIds:records.map(t=>t.id).filter(id=>id!=null),siteTreeIds:records.map(t=>t.id??null),season};
  if(!sites.length)return group;
  const seedRand=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const wood=[],crown=[],petals=[],rootPairs=[];
  group.userData.rootPairs=rootPairs;
  const up=new T.Vector3(0,1,0),o=new T.Object3D();
  const colors={spring:[0xffe2e9,0xf5c2d0,0xfff0f0,0xe9b2c7],summer:[0x587e3e,0x76954b,0x426b37],autumn:[0xcf8848,0xb75236,0xf2ad59],winter:[]};
  const hues=colors[season]||colors.spring;
  // Reuse the stock UW flowering-cherry.js axial bark rotation, but seed it
  // from each limb's existing endpoints instead of the batch index. The
  // branch axis, taper, mapped tree sites and season-independent geometry
  // stay fixed even if another mapped tree is removed from the inventory.
  function branch(a,b,r,shade,join=false){
    const start=new T.Vector3(...(join?quadBranchStart(a,b,r):a)),end=new T.Vector3(...b),axis=end.clone().sub(start);
    const rotation=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize());
    const seed=(quadSiteSeed(a[0],a[2])^Math.imul(quadSiteSeed(b[0],b[2]),31)^Math.imul(Math.round((b[1]-a[1])*100),19349663))>>>0;
    rotation.multiply(new T.Quaternion().setFromAxisAngle(up,seed/4294967296*Math.PI*2));
    wood.push({position:start.clone().lerp(end,.5),rotation,scale:[r,axis.length(),r],shade});
  }
  const groveBounds=quadPointBounds(sites);
  const crownBuildings=quadBuildingRings(world,groveBounds,12);
  const woodBlocked=quadWoodBlocker(crownBuildings,blocked);
  const groveRoads=quadGroveRoadSurfaces(world,sites);
  for(const [siteIndex,[x,z]] of sites.entries()){
    const y=heightAt(x,z);if(!Number.isFinite(y))continue;
    const rnd=seedRand(quadSiteSeed(x,z));
    const crownHues=quadSeasonalCrownHues(T,hues,x,z);
    const shapeScale=quadUpperCrownScale(x,z);
    const upperY=offset=>shapeScale===1?y+offset:y+2.1+(offset-2.1)*shapeScale;
    const h=5.0+rnd()*2.2,spin=rnd()*Math.PI*2,leanX=(rnd()-.5)*.7,leanZ=(rnd()-.5)*.7;
    const fork=[x+leanX,y+2.1,z+leanZ],trunkRadius=quadTrunkMinRadius+rnd()*quadTrunkRadiusRange;
    branch([x,quadTrunkBase(x,z,heightAt,trunkRadius,y,fork),z],fork,trunkRadius,0x473c34);
    // Root flares stay within the original 0.8 m trunk clearance; follow the DEM.
    const roads=groveRoads[siteIndex];
    // Reuse the existing airborne surface broad phase for static petals.
    // Interior triangle samples multiply the startup queries; retain exact
    // strip/fan tests and the unindexed root clearance. No geometry changes.
    const petalRoads=season==='spring'?quadRoadSurfaceIndex(roads):null;
    const rootBlocked=(px,pz,r)=>woodBlocked(px,pz,r)||roads.some(strip=>quadRoadClearance([px,pz],strip)<r);
    // Embed the tapered outer root into the inner flare using the existing
    // KAIST-derived limb overlap. Leave its buried tip and the trunk fixed.
    const roots=quadRootSegments(x,z,heightAt,rootBlocked,spin);
    for(let i=0;i<roots.length;i+=2){
      rootPairs.push({first:wood.length,segments:roots.slice(i,i+2)});
      for(const [j,[a,b,r,shade]] of roots.slice(i,i+2).entries())branch(a,b,r,shade,j===1);
    }
    for(let i=0;i<5;i++){
      const a=spin+i*2*Math.PI/5+(rnd()-.5)*.4,reach=(3.0+rnd()*1.7)*shapeScale;
      const joint=[x+Math.cos(a)*reach*.5,upperY(h*.49),z+Math.sin(a)*reach*.5],tip=[x+Math.cos(a)*reach,upperY(h*(.68+rnd()*.15)),z+Math.sin(a)*reach];
      // Keep the existing stock southwest crown proportion in the supporting limbs.
      const innerRadius=(.16+rnd()*.05)*shapeScale,outerRadius=(.08+rnd()*.035)*shapeScale;
      const arch=quadArchJoint(fork,joint,tip,a,i%2===0?1:-1,heightAt,woodBlocked,innerRadius,outerRadius);
      if(arch){branch(fork,arch,innerRadius,0x52443c,true);branch(arch,tip,outerRadius,0x63534a,true);}
      for(let k=0;k<2;k++){
        const angle=a+(k===0?-.7:.7),end=[tip[0]+Math.cos(angle)*.85*shapeScale,tip[1]+.55*shapeScale+rnd()*.55*shapeScale,tip[2]+Math.sin(angle)*.85*shapeScale];
        const s=[1.1+rnd()*.85,.65+rnd()*.45,1.1+rnd()*.85].map(v=>v*shapeScale),rotation=rnd()*6.28,paletteIndex=rnd();
        // Consume the same seeded draws even when an unsupported terminal
        // is omitted, so the other limbs and fallen petals never move.
        if(!arch||!quadTerminalClear(tip,end,heightAt,woodBlocked,shapeScale))continue;
        branch(tip,end,.04*shapeScale,0x806a5e,true);
        if(hues.length)crown.push({p:end,s,a:rotation,color:crownHues[Math.floor(paletteIndex*crownHues.length)]});
        // Keep the woody silhouette identical across seasons. Use the existing
        // crown batch for smaller pendant blossom clusters, not more draw calls.
        for(const twig of quadHangingTwigs(end,angle,heightAt,woodBlocked,shapeScale)){
          branch(end,twig.joint,.023*shapeScale,0x786357,true);
          branch(twig.joint,twig.end,.012*shapeScale,0x877164,true);
          // Keep the existing KAIST-derived crown geometry/material for all leafy seasons.
          // Summer retains fine terminal foliage; autumn sheds the second seeded cluster.
          // Keep the original index even if the first branchlet is rejected.
          if(season==='spring'||season==='summer'||(season==='autumn'&&twig.index===0)){
            const s=(season==='autumn'?[.22,.19,.22]:[.28,.24,.28]).map(v=>v*shapeScale);
            crown.push({p:twig.end,s,a:rotation,color:crownHues[Math.floor(paletteIndex*crownHues.length)]});
          }
        }
      }
    }
    const centerTip=[x+leanX,upperY(h),z+leanZ];
    const leader=quadCrownLeader(fork,centerTip,spin,heightAt,woodBlocked,shapeScale);
    for(const [a,b,r,shade] of leader)branch(a,b,r,shade,true);
    // A rejected central leader must not leave an unsupported floating crown.
    if(hues.length&&leader.length)crown.push({p:centerTip,s:[2.05,.95,1.9].map(v=>v*shapeScale),a:spin,color:crownHues[0]});
    if(season==='spring')for(let i=0;i<80;i++){
      // Fit the existing seeded petal scatter to the stock smaller southwest crowns.
      // Keep the 0.5 m inner radius and all candidate draws; recheck the actual DEM and roads.
      const a=rnd()*6.28,r=.5+Math.sqrt(rnd())*(4.2*shapeScale),px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      const surfaceBias=quadPetalLift(px,pz,petalRoads(px,pz));
      // Match the woody/crown exact OSM footprint guard; a cardinal-only
      // collision probe can miss the corner of a facade below a fallen petal.
      const frame=quadPetalFrame(px,pz,heightAt,woodBlocked,surfaceBias,terrainGrade),s=[.018+rnd()*.022,1,.013+rnd()*.014],rotation=rnd()*6.28;
      if(frame)petals.push({...frame,s,a:rotation,surfaceBias,roadSurfaces:petalRoads,color:hues[i%hues.length]});
    }
  }
  function batch(name,geometry,rows,apply,makeMaterial){
    if(!rows.length){geometry.dispose();return}
    const material=makeMaterial?makeMaterial():new T.MeshStandardMaterial({color:0xffffff,roughness:.92,vertexColors:!!geometry.attributes.color});
    const m=new T.InstancedMesh(geometry,material,rows.length);m.name=name;
    rows.forEach((r,i)=>{apply(r,o);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,new T.Color(r.color??r.shade));});
    m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;m.computeBoundingSphere();
    // Match KAIST campus-planting.js: canopy and wood participate in the
    // existing renderer's shadow map, if enabled. Petals receive shadows
    // but never cast them; their tiny silhouettes need no shadow pass.
    m.castShadow=!!shadows&&name!=='Fallen cherry petals';
    m.receiveShadow=!!shadows;
    group.add(m);return m;
  }
  // Same taper, color function and transforms at both detail levels.
  function barkGeometry(distant=false){
  const radialSegments=distant?6:12,heightSegments=distant?1:4;
  const barkGeo=new T.CylinderGeometry(.54,1,1,radialSegments,heightSegments);const bp=barkGeo.attributes.position;
  const barkColors=new Float32Array(bp.count*3);
  for(let i=0;i<bp.count;i++){
    const x=bp.getX(i),y=bp.getY(i),z=bp.getZ(i),a=Math.atan2(z,x);
    const ridge=1+.10*Math.cos(a*5)+.045*Math.sin(a*9+y*13);
    const shoulder=quadBarkShoulder(y);
    bp.setXYZ(i,x*ridge*shoulder,y,z*ridge*shoulder);
    const shade=.82+.12*Math.sin(a*7+y*9)+.05*Math.cos(a*11-y*7);
    // Neutral bark shading; the material applies thickness/orientation-aware
    // moss to the existing instance colors at both detail levels.
    barkColors.set([shade,shade,shade],i*3);
  }
  bp.needsUpdate=true;barkGeo.setAttribute('color',new T.BufferAttribute(barkColors,3));
  // Keep the existing tapered, ridged cylinder and KAIST-derived smooth
  // shading. As for the ripple-aware Quad crown, differentiate the actual
  // radial displacement instead of averaging coarse triangle normals.
  // The six-sided distant bark retains the same underlying lighting profile.
  const normals=barkGeo.attributes.normal;
  const sideCount=(radialSegments+1)*(heightSegments+1);
  for(let i=0;i<sideCount;i++){
    const y=bp.getY(i),a=Math.atan2(bp.getZ(i),bp.getX(i)),t=y+.5;
    const base=1-.46*t,shoulder=quadBarkShoulder(y);
    const ridge=1+.10*Math.cos(a*5)+.045*Math.sin(a*9+y*13);
    const ridgeA=-.50*Math.sin(a*5)+.405*Math.cos(a*9+y*13);
    const ridgeY=.585*Math.cos(a*9+y*13);
    const shoulderY=.45*(1-t)*(1-3*t);
    const radiusY=(-.46*shoulder+base*shoulderY)*ridge+base*shoulder*ridgeY;
    const slopeA=ridgeA/ridge;
    const c=Math.cos(a),s=Math.sin(a);
    const nx=c+s*slopeA,ny=-radiusY,nz=s-c*slopeA;
    const len=Math.hypot(nx,ny,nz);
    normals.setXYZ(i,nx/len,ny/len,nz/len);
  }
  // Three's duplicated UV seam must match bit-for-bit for positions,
  // colors and normals, not just normals. Keep the distinct UV coordinates.
  // Copy each cap rim from the corresponding side row as well: radial
  // deformation must not open a seam at a branch tip. The original cylinder
  // cap normals stay sharp and the index and UV buffers are untouched.
  const stride=radialSegments+1;
  const copyRim=(to,from)=>{
    bp.setXYZ(to,bp.getX(from),bp.getY(from),bp.getZ(from));
    barkColors.set(barkColors.subarray(from*3,from*3+3),to*3);
  };
  for(let row=0;row<=heightSegments;row++){
    const first=row*stride,last=first+radialSegments;
    copyRim(last,first);
    normals.setXYZ(last,normals.getX(first),normals.getY(first),normals.getZ(first));
  }
  // Three r160 CylinderGeometry emits the torso, then each cap's repeated
  // centers and radialSegments+1 rim vertices (top before bottom).
  const topRim=sideCount+radialSegments;
  const bottomRim=topRim+stride+radialSegments;
  for(let i=0;i<stride;i++){
    copyRim(topRim+i,i);
    copyRim(bottomRim+i,heightSegments*stride+i);
  }
  bp.needsUpdate=true;
  barkGeo.attributes.color.needsUpdate=true;
  normals.needsUpdate=true;
  return barkGeo;
  }
  const nearWood=batch('Yoshino trunks and branches',barkGeometry(),wood,(r,o)=>{o.position.copy(r.position);o.quaternion.copy(r.rotation);o.scale.set(...r.scale)},()=>quadBarkMaterial(T));
  const blossomGeo=quadCrownGeometry(T);
  const normal=new T.Vector3();
  const apply=(r,o)=>{
    o.position.set(...r.p);
    if(r.normal){o.quaternion.setFromUnitVectors(up,normal.set(...r.normal));o.rotateY(r.a)}
    else o.rotation.set(0,r.a,0);
    o.scale.set(...r.s);
  };
  // Reuse the shared authorized KAIST detail shader for leafy and spring seasons.
  const leafy=season==='summer'||season==='autumn';
  const crownMaterial=leafy&&typeof leafMaterial==='function'?()=>leafMaterial(T,0xffffff):
    season==='spring'&&typeof leafMaterial==='function'&&globalThis.document?.createElement?
      ()=>quadBlossomMaterial(T,leafMaterial,globalThis.document.createElement('canvas')):undefined;
  // The near geometry includes all vertices of the distant lobes. Its
  // horizontal radius conservatively covers both shared-buffer LODs.
  const cp=blossomGeo.attributes.position;
  let crownRadius=0;
  for(let i=0;i<cp.count;i++)crownRadius=Math.max(crownRadius,Math.hypot(cp.getX(i),cp.getZ(i)));

  const fittedCrown=[];
  let fitted=0,omitted=0;
  for(const row of crown){
    const factor=quadCrownBuildingScale(row.p,row.s,crownBuildings,crownRadius);
    if(factor<.15){omitted++;continue;}
    if(factor<1){fitted++;fittedCrown.push({...row,s:row.s.map(v=>v*factor)});}
    else fittedCrown.push(row);
  }
  group.userData.crownFootprintFit={fitted,omitted};
  const nearCrown=batch('Yoshino seasonal crowns',blossomGeo,fittedCrown,apply,crownMaterial);
  // Reuse KAIST campus-planting.js's shared-buffer LOD pattern for this single
  // compact mapped grove. The low-detail lobes retain the same envelopes.
  function attachDetailLod(near,geometry,name,distance){
    const lod=new T.LOD(),far=geometry?new T.InstancedMesh(geometry,near.material,0):new T.Group();
    if(geometry){
      far.count=near.count;
      far.instanceMatrix=near.instanceMatrix;
      far.instanceColor=near.instanceColor;
      // Reuse KAIST's matching shadow state at both LODs, avoiding popping.
      far.castShadow=near.castShadow;far.receiveShadow=near.receiveShadow;
      far.computeBoundingSphere();
    }
    far.name=near.name+' distant';
    lod.name=name;
    lod.position.copy(near.boundingSphere.center);
    near.position.copy(lod.position).negate();
    far.position.copy(near.position);
    lod.addLevel(near,0);
    lod.addLevel(far,near.boundingSphere.radius+distance,.12);
    far.visible=false;
    group.add(lod);
  }
  // Preserve the established crownLod opt-out for both woody and crown detail.
  // KAIST switches stems at distance as well; keep every original Quad branch.
  if(crownLod&&nearWood)attachDetailLod(nearWood,barkGeometry(true),'Yoshino wood LOD',110);
  if(crownLod&&nearCrown)attachDetailLod(nearCrown,quadCrownGeometry(T,true),'Yoshino crown LOD',110);
  const petalGeo=quadPetalGeometry(T);
  const nearPetals=batch('Fallen cherry petals',petalGeo,petals,apply);
  // Only use exact DEM geometry, not the approximate fallback grade. This
  // one-time correction precedes LOD creation so its sphere includes the
  // lifted instances. The legacy lawn/brick surface raycast still follows.
  if(nearPetals&&terrainGrade){
    const matrix=new T.Matrix4(),vertex=new T.Vector3();
    let lifted=0,unsupported=0;
    for(let i=0;i<nearPetals.count;i++){
      nearPetals.getMatrixAt(i,matrix);
      const {surfaceBias,roadSurfaces}=petals[i];
      // A curled petal may cross a raised curb or the outside of a road
      // bend even when its centre is on turf. Reuse the shared street-strip
      // and fan support at each actual vertex; keep the centre bias as a
      // minimum so existing clearances are never reduced.
      const lift=quadPetalSupportLift(T,petalGeo,matrix,heightAt,
        (x,z)=>Math.max(surfaceBias,quadPetalLift(x,z,roadSurfaces(x,z))),vertex,true,true);
      if(!Number.isFinite(lift)){
        // Preserve the seeded slot and translation, but render no geometry.
        // The existing exact height guard must cover the whole silhouette,
        // not only its centre. Do not extrapolate the clamped DEM.
        quadHideUnsupportedPetal(matrix.elements,NaN);
        nearPetals.setMatrixAt(i,matrix);unsupported++;continue;
      }
      if(lift){
        matrix.elements[13]+=lift+1e-5;
        nearPetals.setMatrixAt(i,matrix);lifted++;
      }
    }
    if(lifted||unsupported){nearPetals.instanceMatrix.needsUpdate=true;nearPetals.computeBoundingSphere();}
    group.userData.petalTerrainSeamLifts=lifted;
    group.userData.petalUnsupportedTerrain=unsupported;
  }
  // SNU streetscape.js hides tiny props at distance; use the already ported
  // KAIST LOD pattern here. An empty far level avoids submitting tiny petals.
  // The sphere radius makes this conservative for both ends of the grove.
  if(crownLod&&nearPetals)attachDetailLod(nearPetals,null,'Yoshino petal LOD',30);
  return group;
}

// Replace only matched mapped nodes. Leave row ways and distinct neighbouring
// trees intact; never promote estimated row samples into the mapped inventory.
// Integration owner must use the returned landcoverBlocked callback ONLY for
// generic landcover, never for player/building collisions.
// Preserve distinct mapped neighbours, even inside the generic node dedup radius.
// Co-located records represent the same visual planting; nearby Yoshino
// duplicates follow quadTreeRecords' existing 5 cm tolerance.
export function quadRemainingTrees(trees,sites,acceptedIds=[],parkRing=null){
 const keys=new Set(sites.map(p=>`${p[0]},${p[1]}`));
 const ids=new Set(acceptedIds.filter(id=>id!=null).map(String));
 return (trees||[]).filter(t=>{
  const p=t?.point;if(!validPoint(p))return true;
  if(keys.has(`${p[0]},${p[1]}`))return false;
  // A partial OSM refresh can retain an older copy of an accepted node
  // with a different position and missing species tags. Remove it from
  // the generic visual pass too, but only inside the verified Quad park.
  // Distinct IDs and records outside this district remain untouched.
  if(parkRing&&t.id!=null&&ids.has(String(t.id))&&insideRing(p,parkRing))return false;
  return !isMappedCherry(t)||!sites.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.05);
 });
}
// Adapt the shared KAIST-derived systems/tree-placement.js 4 m grid
// (blob d28b71552fbf9f0fc412572daca7b218d092d14f). A fixed 3x3 neighborhood covers the
// strict four-metre proxy exclusion radius, including negative coordinates.
// Keep the original collision callback and exact mapped-node precedence.
export function quadLandcoverBlocker(trees,sites,blocked=()=>false){
 const cellSize=4,grid=new Map();
 const key=(gx,gz)=>gx+','+gz;
 const pointKey=(x,z)=>`${x},${z}`;
 const preserved=new Set(trees.filter(t=>validPoint(t?.point)).map(t=>pointKey(...t.point)));
 for(const p of sites){
  const k=key(Math.floor(p[0]/cellSize),Math.floor(p[1]/cellSize));
  if(!grid.has(k))grid.set(k,[]);
  grid.get(k).push(p);
 }
 return (x,z,r)=>{
  if(blocked(x,z,r))return true;
  if(preserved.has(pointKey(x,z)))return false;
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  const gx=Math.floor(x/cellSize),gz=Math.floor(z/cellSize);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const points=grid.get(key(gx+dx,gz+dz));
   if(points?.some(p=>Math.hypot(p[0]-x,p[1]-z)<4))return true;
  }
  return false;
 };
}

export function replaceQuadTrees(T,scene,world,{heightAt,blocked=()=>false,season,leafMaterial,crownLod=false,ground,shadows=true}={}){
 const group=createQuadDistrict(T,world,{heightAt,blocked,season,leafMaterial,crownLod,ground,shadows});
 const sites=group.userData.sites;
 const ring=typeof heightAt==='function'?quadParkRing(world):null;
 if(!ring)return {world,group,landcoverBlocked:blocked};
 const remaining=quadRemainingTrees(world.trees,sites,group.userData.osmTreeIds,ring);
 // Do not give a rejected Quad Yoshino back to the older Quad renderer or
 // generic landcover: both may draw a tree on a path or invalid DEM cell.
 // Filter only explicit cherry records within the same verified park ring.
 // Source inventory, distinct neighbouring species and rows remain intact.
 const rejected=remaining.filter(node=>quadParkCherry(node,ring));
 const trees=remaining.filter(node=>!quadParkCherry(node,ring));
 group.userData.rejectedTreeNodes=rejected.length;
 // A rejected mapped planting must not be silently replaced by an estimated
 // tree-row or woodland proxy. Apply the existing KAIST-derived 4 m exclusion
 // to rejected positions too, preserving distinct mapped neighbours and the
 // original collision callback. This is visual landcover only.
 const occupied=[...sites,...rejected.map(node=>node.point)];
 const landcoverBlocked=occupied.length?quadLandcoverBlocker(trees,occupied,blocked):blocked;
 if(!sites.length)return {world:trees.length===(world.trees||[]).length?world:{...world,trees},group,landcoverBlocked};
 scene.add(group);
 return {world:{...world,trees},group,landcoverBlocked};
}

// One-call adapter for the existing landcover pass, not a second renderer.
// Preserve review diagnostics for the original inventory and replaced nodes.
export function buildQuadLandcover(T,scene,world,{heightAt,blocked=()=>false,ground,season='spring',addLandcover,leafMaterial,crownLod=true,shadows=true}={}){
 if(typeof addLandcover!=='function')throw new TypeError('Existing addLandcover is required');
 if(!ground||typeof heightAt!=='function')return addLandcover(T,scene,world,heightAt,blocked,ground);
 const replacement=replaceQuadTrees(T,scene,world,{heightAt,blocked,season,leafMaterial,crownLod,ground,shadows});
 const stats=addLandcover(T,scene,replacement.world,heightAt,replacement.landcoverBlocked,ground);
 const count=replacement.group.userData.treeCount;
 return {...stats,trees:(stats.trees||0)+count,treeNodeInventory:(world.trees||[]).length,treeRowInventory:(world.treeRows||[]).length,quadCherries:count};
}

// The shared cherryPetals geometry has nonzero local Z curvature. Its
// animation scales X/Y but leaves Z at one metre, so fading petals still
// stretch along the rotated Z axis. Preserve rotation and use the
// existing animated size for the third basis vector as well. Idempotent.
// The shared particle factory culls against trees[0]. Translate only its
// distance-test view to the nearest mapped tree; the actual camera and
// particle transforms are unchanged. Keep the shared engine's 220 m cutoff.
export function quadPetalCamera(camera,nodes){
 if(!camera||!Number.isFinite(camera.x)||!Number.isFinite(camera.z)||!nodes.length)return camera;
 const first=nodes[0].point;
 let nearest=first,distance=Infinity;
 for(const node of nodes){
  const p=node.point,dx=camera.x-p[0],dz=camera.z-p[1],d=dx*dx+dz*dz;
  if(d<distance){distance=d;nearest=p;}
 }
 return nearest===first?camera:{x:first[0]+(camera.x-nearest[0]),z:first[1]+(camera.z-nearest[1])};
}

// Reuse the mapped building broad phase and the live collision predicate.
// The shared factory drifts up to 1.43 m east and 1.09 m south/west from
// a spawn within 5.4 m of its tree. Eight metres covers the entire flight
// envelope, including petal radius. Only nearby buildings need a live
// collision query; never change player physics or the particle trajectory.
export function quadAirborneBuildingBlocker(world,sites,blocked=()=>false){
 if(!sites.length)return ()=>false;
 const [x0,z0,x1,z1]=quadPointBounds(sites);
 const bounds=[x0-8,z0-8,x1+8,z1+8];
 // Keep the existing outer-footprint broad phase, but include the actual
 // OSM courtyard boundaries. The shared insideBuilding predicate in
 // systems/landmark-sites.js already respects holes; the live blocked()
 // callback remains authoritative for passages and all collision decisions.
 const outer=quadBuildingRings(world,bounds,0),selected=new Set(outer);
 const holesByOuter=new Map();
 for(const building of world.buildings||[]){
  if(selected.has(building?.points)&&Array.isArray(building.holes))
   holesByOuter.set(building.points,building.holes.filter(validQuadRing));
 }
 const entries=outer.map(ring=>({rings:[ring,...(holesByOuter.get(ring)||[])],box:quadPointBounds(ring)}));
 return (x,z,r=.07)=>{
  if(![x,z,r].every(Number.isFinite)||r<0)return false;
  const nearby=entries.filter(({box:[x0,z0,x1,z1]})=>
   x+r>=x0&&x-r<=x1&&z+r>=z0&&z-r<=z1);
  if(!nearby.length)return false;
  if(blocked(x,z,r))return true;
  // game.js blocked() probes the centre and four cardinal points. A
  // curled petal can overlap a diagonal facade corner between them.
  // Probe the four remaining directions on the same clearance circle,
  // through the live predicate (including courtyard holes), not an AABB
  // hit. Keep the original fast path and player collision unchanged.
  if(!r)return false;
  const d=r*Math.SQRT1_2;
  for(const sx of [-1,1])for(const sz of [-1,1]){
   if(blocked(x+sx*d,z+sz*d,0))return true;
  }
  // The eight samples still miss small facade corners between directions.
  // Project onto the actual OSM edges, then ask the live predicate about
  // that point and both sides of the edge. It remains authoritative for
  // courtyards/passages; never hide a petal solely on an outer-ring hit.
  for(const {rings} of nearby)for(const ring of rings)for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   if(!len)continue;
   const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(len*len)));
   const px=a[0]+u*dx,pz=a[1]+u*dz,dist=Math.hypot(px-x,pz-z);
   if(dist>r)continue;
   if(blocked(px,pz,0))return true;
   const e=Math.min(.0001,(r-dist)/3);
   // Tangent offsets also enter the interior at a projected corner.
   if(e>0)for(const sign of [-1,1])for(const tangent of [0,-1,1]){
    if(blocked(px+(tangent*dx-sign*dz)/len*e,pz+(tangent*dz+sign*dx)/len*e,0))return true;
   }
  }
  return false;
 };
}

// Missing DEM support must not poison the shared instance buffer or its
// bounding sphere. A collapsed instance is restored by the next factory
// frame; never invent a replacement terrain elevation for a failed sample.
export function quadHideUnsupportedPetal(e,height){
 if(Number.isFinite(height)&&e.every(Number.isFinite))return false;
 for(const j of [0,1,2,4,5,6,8,9,10])e[j]=0;
 for(const j of [12,13,14])if(!Number.isFinite(e[j]))e[j]=0;
 e[3]=e[7]=e[11]=0;e[15]=1;
 return true;
}

// The shared factory's 13 cm floor applies at the centre only. A curled,
// rotating petal can still intersect the raised brick edge or a DEM crease.
// Reuse the fallen-petal vertex support check only near the ground, where
// the .123 m overlay and the centimetre-scale petal can meet.
// Reuse the mapped street strips and bend fans for airborne petals.
// Unlike ground petals, uncovered DEM receives no turf bias.
export function quadAirborneSurfaceHeight(x,z,y,roadSurfaces,surfaceHeight){
 if(!Number.isFinite(y))return y;
 const street=y+quadPetalLift(x,z,roadSurfaces,0);
 const overlay=surfaceHeight?.(x,z,y);
 return Number.isFinite(overlay)?Math.max(street,overlay):street;
}
export function quadAirborneFloorLift(T,geometry,matrix,particleHeight,centerHeight,vertex=new T.Vector3(),terrainHeight=particleHeight){
 const e=matrix.elements;
 if(!Number.isFinite(centerHeight))return NaN;
 if(e[13]>=centerHeight+.33){
  // High above the centre is not necessarily high above every vertex at
  // a DEM crease or grid edge. Use only the shared DEM sampler here; do
  // not query road ribbons or the expensive legacy overlay raycaster
  // unless a vertex actually approaches its own local terrain.
  const proximity=quadPetalSupportLift(T,geometry,matrix,terrainHeight,.33,vertex,true);
  if(!Number.isFinite(proximity))return NaN;
  if(!proximity)return 0;
 }
 const floor=particleHeight(e[12],e[14],centerHeight)+.13;
 if(!Number.isFinite(floor))return NaN;
 const centerLift=Number.isFinite(floor)&&e[13]<floor-1e-5?floor-e[13]:0;
 // The airborne floor uses required DEM support, unlike optional overlay rays.
 const edgeLift=quadPetalSupportLift(T,geometry,matrix,particleHeight,0,vertex,true);
 if(!Number.isFinite(edgeLift))return NaN;
 return Math.max(centerLift,edgeLift?edgeLift+1e-5:0);
}

// The current shared cherryPetals factory emits eleven consecutive slots
// per mapped tree. Keep its motion, seed and petal size; fit the flight
// envelope to the stock smaller southwest crowns. Re-sample the DEM at
// the moved position, preserving height above the shared .13 m floor.
// Retain the shared factory's seeded fall height above the local DEM as
// wind moves a petal away from its original terrain sample. The factory
// regenerates its matrix each active frame, so this is never cumulative.
// Near-ground street/overlay clearance is still handled by the existing lift.
export function quadAirborneTerrainFollow(e,spawnHeight,currentHeight){
 if(!Number.isFinite(spawnHeight)||!Number.isFinite(currentHeight)||!Number.isFinite(e[13]))return false;
 const y=Math.fround(e[13]+currentHeight-spawnHeight);
 if(y===e[13]||!Number.isFinite(y))return false;
 e[13]=y;
 return true;
}

export function quadAirborneCrownPosition(e,site,heightAt,oldHeight,scale){
 if(scale===1)return oldHeight;
 if(!Number.isFinite(oldHeight)||!Number.isFinite(e[13]))return NaN;
 const x=Math.fround(site[0]+(e[12]-site[0])*scale);
 const z=Math.fround(site[1]+(e[14]-site[1])*scale);
 const h=heightAt(x,z);
 if(!Number.isFinite(h))return NaN;
 e[13]=Math.fround(h+.13+(e[13]-oldHeight-.13)*scale);
 e[12]=x;e[14]=z;
 return h;
}

// At the shared factory's exact fade endpoints both planar axes are zero.
// Collapse its remaining unit depth before terrain sampling and exclude the
// invisible slot from the grove's culling bounds. The next factory frame
// still restores the original seed, trajectory and size.
export function quadCollapseFadedPetal(e){
 if(!e.every(Number.isFinite)||[0,1,2,4,5,6].some(i=>e[i]!==0))return false;
 e[8]=e[9]=e[10]=0;
 return true;
}

export function quadScaleAirbornePetal(e){
 const size=Math.hypot(e[0],e[1],e[2]),depth=Math.hypot(e[8],e[9],e[10]);
 if(!Number.isFinite(size)||!Number.isFinite(depth)||depth===0||Math.abs(size-depth)<1e-7)return false;
 const ratio=size/depth;
 e[8]*=ratio;e[9]*=ratio;e[10]*=ratio;
 return true;
}

/**
 * Compose with the current UW Quad landscape pass, which also owns the
 * mapped brick walks, lawns and its remaining (unmatched) cherry animation.
 * Call this instead of addQuadLandscape, not after it. The generic landcover
 * pass must receive landcoverBlocked; the player's collision stays unchanged.
 */
// Share the existing Three.js raycaster between fallen and airborne petals.
// Mesh.raycast uses a geometry bounding box when available; compute it once
// for these static, DEM-draped surfaces. No approximated surface elevations.
export function quadSurfaceSampler(T,surfaces){
 const ray=new T.Raycaster(),origin=new T.Vector3(),down=new T.Vector3(0,-1,0),hits=[];
 ray.far=1;
 // Use the same static overlay bounds that Three's Mesh.raycast uses,
 // transformed to world space once. As in SNU streetscape's broad phase,
 // reject a missed footprint before submitting work to the exact raycaster.
 // Include the full vertical ray segment and conservative transformed bounds.
 const entries=surfaces.map(mesh=>{
  mesh.updateWorldMatrix(true,false);
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
  return {mesh,box:mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)};
 });
 const candidates=[];
 return (x,z,y)=>{
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(y))return null;
  const top=y+.5,bottom=top-ray.far;
  candidates.length=0;
  for(const {mesh,box} of entries){
   // Allow a tiny numerical margin at coincident triangle edges.
   const e=1e-7;
   if(x>=box.min.x-e&&x<=box.max.x+e&&z>=box.min.z-e&&z<=box.max.z+e&&
    top>=box.min.y-e&&bottom<=box.max.y+e)candidates.push(mesh);
  }
  if(!candidates.length)return null;
  hits.length=0;
  ray.set(origin.set(x,top,z),down);
  ray.intersectObjects(candidates,false,hits);
  return hits.length?hits[0].point.y:null;
 };
}

export function quadOverlayPetalLift(T,geometry,matrix,surfaceHeight,vertex=new T.Vector3()){
 const e=matrix.elements,y=e[13];
 const center=surfaceHeight(e[12],e[14],y);
 const centerLift=Number.isFinite(center)&&center+.02>y+1e-5?center+.02-y:0;
 // A petal can cross the lawn/brick edge even if its centre is on the lawn
 // or outside both overlay meshes. Reuse the existing vertex support check.
 const edgeLift=quadPetalSupportLift(T,geometry,matrix,(x,z)=>surfaceHeight(x,z,y),0,vertex,false,true);
 return Math.max(centerLift,edgeLift?edgeLift+1e-5:0);
}

// The legacy brick overlay is wider than several generic OSM ribbons.
// Reuse its actual projected triangles (including clipped and extended ends)
// instead of copying PATH_WIDTHS or changing mapped planting positions.
// The existing four-metre tree clearance grid and ring-distance helper keep
// this one-time root check local. No extra mesh or draw pass is allocated.
export function quadBrickWalkBlocker(T,meshes){
 const size=4,grid=new Map(),key=(x,z)=>x+','+z,v=new T.Vector3();
 for(const mesh of meshes){
  const geo=mesh.geometry,p=geo?.attributes?.position,index=geo?.index;
  if(!p)continue;
  mesh.updateWorldMatrix(true,false);
  for(let i=0,n=index?.count??p.count;i+2<n;i+=3){
   const ring=[];
   for(let j=0;j<3;j++){
    v.fromBufferAttribute(p,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld);
    ring.push([v.x,v.z]);
   }
   if(!validQuadRing(ring))continue;
   const x0=Math.min(...ring.map(p=>p[0])),x1=Math.max(...ring.map(p=>p[0]));
   const z0=Math.min(...ring.map(p=>p[1])),z1=Math.max(...ring.map(p=>p[1]));
   for(let x=Math.floor(x0/size);x<=Math.floor(x1/size);x++)
    for(let z=Math.floor(z0/size);z<=Math.floor(z1/size);z++){
     const k=key(x,z);
     if(!grid.has(k))grid.set(k,[]);
     grid.get(k).push(ring);
    }
  }
 }
 return (x,z,r)=>{
  if(![x,z,r].every(Number.isFinite)||r<0)return false;
  for(let gx=Math.floor((x-r)/size);gx<=Math.floor((x+r)/size);gx++)
   for(let gz=Math.floor((z-r)/size);gz<=Math.floor((z+r)/size);gz++)
    if(grid.get(key(gx,gz))?.some(ring=>quadRingDistance([x,z],ring)<=r))return true;
  return false;
 };
}
export function quadRootTouchesWalk(segments,blocked){
 for(const [i,[a,b,r]] of segments.entries()){
  const from=i?quadBranchStart(a,b,r):a;
  const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-from[0],b[2]-from[2])/.05));
  // Include half the sample interval so a narrow crossing between samples
  // cannot escape the same conservative bark clearance used at creation.
  const radius=(i?.12:.19)+.025;
  for(let j=0;j<=steps;j++){
   const t=j/steps,x=from[0]+(b[0]-from[0])*t,z=from[2]+(b[2]-from[2])*t;
   if(blocked(x,z,radius))return true;
  }
 }
 return false;
}
export function quadHideWalkRoots(T,group,blocked){
 const wood=group.getObjectByName('Yoshino trunks and branches');
 if(!wood?.isInstancedMesh)return 0;
 const matrix=new T.Matrix4();
 let clipped=0;
 for(const {first,segments} of group.userData.rootPairs||[]){
  if(!quadRootTouchesWalk(segments,blocked))continue;
  // Collapse the complete connected pair, not the trunk or its branches.
  // Preserve translations and the shared near/far matrix buffer.
  for(let i=first;i<first+2;i++){
   wood.getMatrixAt(i,matrix);
   for(const j of [0,1,2,4,5,6,8,9,10])matrix.elements[j]=0;
   wood.setMatrixAt(i,matrix);
  }
  clipped++;
 }
 if(clipped){
  wood.instanceMatrix.needsUpdate=true;
  wood.computeBoundingSphere();
  group.getObjectByName('Yoshino trunks and branches distant')?.computeBoundingSphere();
 }
 return clipped;
}

export function replaceQuadLandscapeTrees(T,scene,world,{
 heightAt,blocked=()=>false,ground,season='spring',leafMaterial,crownLod=true,
 shadows=true,addQuadLandscape,addFallingPetals
}={}){
 if(typeof addQuadLandscape!=='function')throw new TypeError('Existing addQuadLandscape is required');
 if(!ground||typeof heightAt!=='function'){
  return {...addQuadLandscape(T,scene,world,heightAt,blocked,ground),landcoverBlocked:blocked};
 }
 const replacement=replaceQuadTrees(T,scene,world,{heightAt,blocked,ground,season,leafMaterial,crownLod,shadows});
 const before=new Set(scene.children);
 const legacy=addQuadLandscape(T,scene,replacement.world,heightAt,blocked,ground);
 // Preserve the legacy renderer's shared height interface. Only the new
 // mapped grove and its particle correction use the exact mesh support guard.
 heightAt=quadSupportedHeight(heightAt,quadTerrainGrade(ground));
 const count=replacement.group.userData.treeCount;
 // The existing Quad renderer overlays mapped lawns (+.075 m) and brick
 // walks (+.123 m). Reuse its actual draped meshes, not a second path-width
 // table or a fabricated elevation. Lift only petals hidden by those surfaces.
 const surfaces=[];
 for(const child of scene.children){
  if(before.has(child))continue;
  child.traverse(mesh=>{
   if(mesh.isMesh&&(mesh.name==='Liberal Arts Quad brick walks'||mesh.name==='Liberal Arts Quad mapped lawns')){
    // Match the KAIST planting shadow quality policy on the actual legacy
    // lawn/brick receivers. Otherwise their raised surfaces hide the tree
    // shadows on the underlying DEM. Never render the overlays as casters.
    mesh.receiveShadow=!!shadows;
    mesh.castShadow=false;
    surfaces.push(mesh);
   }
  });
 }
 const bricks=surfaces.filter(mesh=>mesh.name==='Liberal Arts Quad brick walks');
 replacement.group.userData.rootPairsClipped=bricks.length
  ?quadHideWalkRoots(T,replacement.group,quadBrickWalkBlocker(T,bricks)):0;
 const surfaceHeight=surfaces.length?quadSurfaceSampler(T,surfaces):null;
 const petals=replacement.group.getObjectByName('Fallen cherry petals');
 let lifted=0;
 if(petals&&surfaces.length){
  const matrix=new T.Matrix4(),vertex=new T.Vector3();
  for(let i=0;i<petals.count;i++){
   petals.getMatrixAt(i,matrix);
   // The exact DEM pass may have hidden an unsupported edge. Do not
   // raycast or raise that collapsed slot over a legacy overlay.
   if([0,1,2,4,5,6,8,9,10].every(j=>matrix.elements[j]===0))continue;
   const lift=quadOverlayPetalLift(T,petals.geometry,matrix,surfaceHeight,vertex);
   if(lift){
    matrix.elements[13]+=lift;petals.setMatrixAt(i,matrix);lifted++;
   }
  }
  if(lifted){petals.instanceMatrix.needsUpdate=true;petals.computeBoundingSphere();}
 }
 // Reuse current UW flowering-cherry.js for the exact mapped replacements.
 // Integration supplies its existing cherryPetals export; no duplicate engine.
 let airborne=null,groundAirborne=()=>{},airborneCamera=camera=>camera,airborneVisible=()=>true;
 if(season==='spring'&&count&&typeof addFallingPetals==='function'){
  // Keep the exact accepted OSM identity and order. A rejected duplicate
  // ID can share a coordinate with a later accepted record; the shared
  // particle factory seeds each tree from its ID, not just its position.
  const {sites,siteTreeIds}=replacement.group.userData;
  const siteIndex=new Map(sites.map((p,i)=>[p.join(','),i]));
  const matched=new Array(sites.length);
  for(const node of world.trees||[]){
   if(!validPoint(node?.point)||!isMappedCherry(node))continue;
   const i=siteIndex.get(node.point.join(','));
   if(i!==undefined&&!matched[i]&&(node.id??null)===siteTreeIds[i])matched[i]=node;
  }
  const nodes=matched.filter(Boolean);
  // The shared particle factory samples the ground once at each seeded
  // spawn. Use the highest existing draped lawn/brick surface at that
  // coordinate, just as for the static petals. Keep physics on the DEM.
  // Reuse the already sampled DEM height during the animated floor check.
  // The shared factory still calls this with two arguments at spawn.
  // Reuse the same strip objects throughout the 8 m flight envelope.
  // Deduplicate by identity before testing spawn and animated floor.
  const flightRoads=quadRoadSurfaceIndex([...new Set(quadGroveRoadSurfaces(world,sites,8).flat())]);
  const particleHeight=(x,z,y=heightAt(x,z))=>
   quadAirborneSurfaceHeight(x,z,y,flightRoads(x,z),surfaceHeight);
  // The current shared factory samples height once per seeded row in slot
  // order. Record the exact height supplied to it, including any draped
  // road or overlay. The animation follows the local DEM above its floor;
  // retaining the original surface bias would carry a raised brick or curb
  // height into unrelated airspace after the petal drifts off the pavement.
  // The current surface is still enforced by the existing floor correction.
  const spawnHeights=[];
  airborne=addFallingPetals(T,replacement.group,nodes,(x,z)=>{
   const y=particleHeight(x,z);
   spawnHeights.push(y);
   return y;
  });
   airborneCamera=camera=>quadPetalCamera(camera,nodes);
  const airborneBlocked=quadAirborneBuildingBlocker(world,replacement.group.userData.sites,blocked);
  const mesh=replacement.group.getObjectByName('Falling Yoshino petals');
  if(mesh?.isInstancedMesh){
   // Reuse the existing notched ground-petal silhouette for the flying petals.
   // The shared cherryPetals factory owns this unique geometry and material.
   // Keep the factory's instance buffer, colors, material and motion unchanged.
   const originalGeometry=mesh.geometry;
   mesh.geometry=quadPetalGeometry(T,true);
   mesh.material.vertexColors=true;
   mesh.material.needsUpdate=true;
   // Match the existing KAIST-derived ground-petal shadow policy. Airborne
   // petals receive canopy shadows but never add a shadow-map draw pass.
   mesh.receiveShadow=!!shadows;
   mesh.castShadow=false;
   originalGeometry.dispose();
   airborneVisible=()=>mesh.visible;
   // Match the pinned shared factory's contiguous 11 slots per tree.
   // Do not guess an assignment when another factory changes the count.
   const flightSites=mesh.count===nodes.length*11&&airborne.count===mesh.count
    ?nodes.map(node=>({point:node.point,scale:quadUpperCrownScale(...node.point)})):null;
   const flightHeights=flightSites&&spawnHeights.length===mesh.count?spawnHeights:null;
   const matrix=new T.Matrix4(),particleSphere=new T.Sphere(),vertex=new T.Vector3();
   if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
   if(!mesh.boundingSphere)mesh.boundingSphere=new T.Sphere();
   // The shared engine's floor is spawn-relative. Recheck the current
   // position against the real DEM as wind carries petals uphill. Only
   // raycast the existing lawn/brick overlays near the ground (their
   // current maximum bias is .123 m); preserve the engine's .13 m floor.
   groundAirborne=()=>{
    if(!mesh.visible)return;
    let changed=false;
    const sphere=mesh.boundingSphere;
    sphere.makeEmpty();
    for(let i=0;i<mesh.count;i++){
     mesh.getMatrixAt(i,matrix);
     const e=matrix.elements;
     if(quadCollapseFadedPetal(e)){
      mesh.setMatrixAt(i,matrix);changed=true;continue;
     }
     let y=Number.isFinite(e[12])&&Number.isFinite(e[14])?heightAt(e[12],e[14]):NaN;
     // Follow the DEM on both rising and falling ground before fitting
     // the flight envelope to the smaller southwest trees.
     const terrainShift=flightHeights?quadAirborneTerrainFollow(e,flightHeights[i],y):false;
     const flight=flightSites?.[Math.floor(i/11)];
     const scaled=!!flight&&flight.scale!==1;
     if(scaled)y=quadAirborneCrownPosition(e,flight.point,heightAt,y,flight.scale);
     // The shared factory may have sampled a missing DEM cell at spawn,
     // or wind may carry a petal into one. Collapse just that instance;
     // exclude its placeholder position from the visible grove bounds.
     if(quadHideUnsupportedPetal(e,y)){
      mesh.setMatrixAt(i,matrix);changed=true;continue;
     }
     let corrected=quadScaleAirbornePetal(e)||scaled||terrainShift;
     const lift=quadAirborneFloorLift(T,mesh.geometry,matrix,particleHeight,y,vertex,heightAt);
     if(!Number.isFinite(lift)){
      // A valid centre does not guarantee the curled petal fits the DEM.
      // Collapse this slot and omit it from the bounds until the next frame.
      quadHideUnsupportedPetal(e,NaN);
      mesh.setMatrixAt(i,matrix);changed=true;continue;
     }
     if(lift){e[13]+=lift;corrected=true;}
     // Hide only the rendered instance while its flight enters a mapped
     // building. The next factory update restores the original trajectory
     // and fade; keep translation, floor correction and particle count.
     if(airborneBlocked(e[12],e[14])){
      for(const j of [0,1,2,4,5,6,8,9,10])e[j]=0;
      // As with unsupported DEM samples, a hidden slot contributes no
      // visible geometry. Exclude it from the shared culling sphere.
      mesh.setMatrixAt(i,matrix);changed=true;continue;
     }
     if(corrected){
      // Match the Float32 instance buffer before computing its exact bounds.
      // Only the corrected depth basis and elevation can have changed.
      for(const j of [8,9,10,13])e[j]=Math.fround(e[j]);
      mesh.setMatrixAt(i,matrix);changed=true;
     }
     // Same Sphere.applyMatrix4/union sequence as Three r160's
     // InstancedMesh.computeBoundingSphere (used by KAIST planting),
     // but reuse the matrix already read for terrain/size correction.
     sphere.union(particleSphere.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix));
    }
    if(changed)mesh.instanceMatrix.needsUpdate=true;
    mesh.frustumCulled=Number.isFinite(sphere.radius)&&sphere.radius>=0&&
     [sphere.center.x,sphere.center.y,sphere.center.z].every(Number.isFinite);
   };
   groundAirborne();
  }
 }
 const update=airborne?.update
  ? (dt,camera)=>{
   // The shared factory accumulates age and writes matrices directly. A
   // non-finite frame delta permanently poisons its age; a non-finite view
   // incorrectly hides the grove. Treat either as a missing sample, not
   // as a new simulation state. Valid frames use the original factory.
   const step=Number.isFinite(dt)&&dt>0?dt:0;
   const view=camera&&Number.isFinite(camera.x)&&Number.isFinite(camera.z)?camera:undefined;
   if(view||step>0)legacy.update?.(step,view);
   // Camera-free paused calls must not regenerate uncorrected matrices.
   // Without a new camera sample, preserve the last distance visibility.
   if(view||(step>0&&airborneVisible())){
    airborne.update(step,airborneCamera(view));
    if(step>0)groundAirborne();
   }
  }
  : legacy.update;
 // Count removed source records separately from rendered trees, as game.js
 // does when it restores the original OSM inventory after the landscape pass.
 const removed=(world.trees||[]).length-(replacement.world.trees||[]).length;
 const stats=legacy.stats;
 return {...legacy,update,landcoverBlocked:replacement.landcoverBlocked,stats:{...stats,
  trees:stats.trees+count,replacedTreeNodes:stats.replacedTreeNodes+removed,
  petals:stats.petals+(petals?.count||0)+(airborne?.count||0),quadYoshino:count,quadRejectedTreeNodes:replacement.group.userData.rejectedTreeNodes||0,quadPetalsLifted:lifted,quadAirbornePetals:airborne?.count||0}};
}
