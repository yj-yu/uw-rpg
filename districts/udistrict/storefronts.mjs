import {triangleHeight} from '../../systems/terrain.js';
import {streetVisualWidth,sidewalkSigns,validStreetPath,streetRibbonPoints,markedCycleCrossing} from '../../systems/streets.js';
import {validParcelRing} from '../../systems/landcover.js';
import {footprintFoundation} from '../../systems/building-batches.js';
// The older storefront candidate predates the shared UW cloud adapter.
// A namespace import keeps that branch usable until integration onto main.
import * as SeattleSky from '../../systems/seattle-sky.js';
// District-only enhancement of the existing UW building batches. OSM mapped retail footprints, not photo-reconstructed facades.
// Keep the planner and mesh generator on identical bay boundaries.
function bayLayout(len){
 const margin=.25,usable=len-2*margin,count=Math.max(1,Math.floor(usable/2.4));
 return {margin,count,width:usable/count};
}
export function planStorefronts(world,batchedIds){
 // Keep all footprints as occluders, but decorate only actual batched shells
 // when the integration owner supplies the IDs passed to batches.add().
 if(batchedIds!==undefined&&!(batchedIds instanceof Set))return [];
 // Only actual ground-level Ave centerlines support retail frontage. Reuse
 // buildStreets' whole-way validation, so an unrendered way cannot anchor
 // glazing or reserve a side-street ribbon. Treat
 // explicit OSM bridge=no/tunnel=no as surface ways, as the shared UW
 // streets and terrain modules do. Never join across an invalid station.
 const surfaceTag=value=>value==null||value===''||value==='no';
 // An area highway is a surface outline, not a mapped centerline. A
 // nonzero layer is not confirmed at grade relative to the storefront.
 // KAIST campus-roads.js (blob 5cb227c85e1e7312c2d4a200917fa165273721f0)
 // excludes indoor roads. Preserve explicit indoor=no in this OSM adapter;
 // an explicitly underground/underwater location cannot anchor a facade.
 // Match the shared SNU-derived crossingLayerKey signed integer grammar.
 // A signed/zero-padded zero is still the default ground layer, not a deck.
 const groundLayer=value=>value==null||value===''||(/^[+-]?\d+$/.test(String(value))&&Number(value)===0);
 // Match the shared terrain adapter's dense-input rule: Array.every skips holes.
 const station=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
 const validRing=p=>{
  if(!Array.isArray(p)||p.length<3)return false;
  for(let i=0;i<p.length;i++)if(!Object.hasOwn(p,i)||!station(p[i]))return false;
  return true;
 };
 if(!station(world?.origin)||Math.abs(world.origin[0]+122.308)>.02||Math.abs(world.origin[1]-47.655)>.02)return [];
 const ave=(Array.isArray(world.roads)?world.roads:[]).filter(r=>/^(University Way (Northeast|NE))$/i.test(r?.tags?.name||"")&&/^(secondary|tertiary|residential|unclassified)$/.test(r.tags?.highway||"")&&surfaceTag(r.tags?.bridge)&&surfaceTag(r.tags?.tunnel)&&groundLayer(r.tags?.layer)&&surfaceTag(r.tags?.indoor)&&!['underground','underwater','roof','rooftop'].includes(r.tags?.location)&&r.tags?.area!=='yes'&&validStreetPath(r.points));
 const segments=[];
 for(const r of ave)for(let i=1;i<r.points.length;i++){
  let a=r.points[i-1],b=r.points[i];
  if(!station(a)||!station(b))continue;
  // Frontage matching is unoriented. OSM may reverse a way without moving
  // its centerline; canonical endpoints avoid floating-point differences
  // in projection, setback scores and the surveyed overlay's cache key.
  const flipped=a[0]>b[0]||(a[0]===b[0]&&a[1]>b[1]);
  if(flipped)[a,b]=[b,a];
  // Road direction and length are invariant across candidate walls. Compute
  // them once instead of allocating a new descriptor for every wall/segment.
  const sx=b[0]-a[0],sz=b[1]-a[1],sl=Math.hypot(sx,sz);
  // Reuse the actual UW carriageway and sidewalk selection. The shared
  // street mesh adds 1.7 m on each selected side; reserve that strip plus
  // the existing 80 mm projection allowance. Separately mapped sidewalks
  // are not duplicated. Canonical endpoint reversal also reverses side tags.
  const width=streetVisualWidth(r.tags),sides=sidewalkSigns(r.tags,/secondary|tertiary|residential/.test(r.tags.highway))
   .map(sign=>flipped?-sign:sign);
  const setbacks=[-1,1].map(sign=>Math.max(6,width/2+(sides.includes(sign)?1.7:0)+.08));
  // Match the surveyed (DEM-draped) shared street ribbon threshold.
  // Its bend fans retain the separate 5 cm minimum below.
  if(Number.isFinite(sl)&&sl>=.001)segments.push({s:{a,b,id:r.id},sx,sz,sl,setbacks,
   minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),minZ:Math.min(a[1],b[1]),maxZ:Math.max(a[1],b[1])});
 }
 // Preserve valid triangular neighboring footprints, even when the input
 // ring omits its closing station. They can obstruct a mapped shop just
 // like a rectangular building. Never turn a malformed station into an edge.
 const rings=[];
 for(const b of Array.isArray(world.buildings)?world.buildings:[]){
  const points=b?.points;
  if(!validRing(points))continue;
  const closed=points[0][0]===points.at(-1)[0]&&points[0][1]===points.at(-1)[1];
  const p=closed?points.slice(0,-1):points.slice();
  if(p.length<3||new Set(p.map(v=>v.join(','))).size<3)continue;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const [x,z] of p){
   minX=Math.min(minX,x);maxX=Math.max(maxX,x);
   minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
  }
  rings.push({b,p,minX,maxX,minZ,maxZ});
 }
 // Use a local spatial broad phase, following the upstream KAIST 20 m
 // building lookup pattern. Keep the exact footprint/corridor tests below.
 // Oversized bounds fall back to the full scan instead of allocating an
 // unbounded number of buckets for a malformed or unusually large polygon.
 const cell=20;
 const limits=(minX,maxX,minZ,maxZ)=>[Math.floor(minX/cell),Math.floor(maxX/cell),Math.floor(minZ/cell),Math.floor(maxZ/cell)];
 const bounded=([a,b,c,d])=>[a,b,c,d].every(Number.isSafeInteger)&&(b-a+1)*(d-c+1)<=4096;
 const key=(x,z)=>x+','+z;
 // Reuse the footprint broad phase for road and sidewalk polygons too.
 // Keep oversized features in the fallback set and deduplicate multi-cell
 // hits. The original exact intersection tests remain authoritative.
 function spatialLookup(items){
  const buckets=new Map(),large=[];
  for(const item of items){
   const range=limits(item.minX,item.maxX,item.minZ,item.maxZ);
   if(!bounded(range)){large.push(item);continue;}
   const [a,b,c,d]=range;
   for(let x=a;x<=b;x++)for(let z=c;z<=d;z++){
    const k=key(x,z);
    if(!buckets.has(k))buckets.set(k,[]);
    buckets.get(k).push(item);
   }
  }
  return (minX,maxX,minZ,maxZ)=>{
   const range=limits(minX,maxX,minZ,maxZ);
   if(!bounded(range))return items;
   const [a,b,c,d]=range,found=new Set(large);
   for(let x=a;x<=b;x++)for(let z=c;z<=d;z++)
    for(const item of buckets.get(key(x,z))||[])found.add(item);
   return [...found];
  };
 }
 const nearby=spatialLookup(rings);
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const intersects=(a,b,c,d)=>{
  const e=1e-8,abC=cross(a,b,c),abD=cross(a,b,d),cdA=cross(c,d,a),cdB=cross(c,d,b);
  const on=(p,q,r,v)=>Math.abs(v)<=e&&r[0]>=Math.min(p[0],q[0])-e&&r[0]<=Math.max(p[0],q[0])+e&&r[1]>=Math.min(p[1],q[1])-e&&r[1]<=Math.max(p[1],q[1])+e;
  return ((abC>e&&abD< -e||abC< -e&&abD>e)&&(cdA>e&&cdB< -e||cdA< -e&&cdB>e))||on(a,b,c,abC)||on(a,b,d,abD)||on(c,d,a,cdA)||on(c,d,b,cdB);
 };
 const inside=(p,ring)=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
 }return yes;};
 // Include the candidate itself: another arm of a concave footprint can hide a frontage.
 const blockedRay=(start,end)=>nearby(Math.min(start[0],end[0]),Math.max(start[0],end[0]),Math.min(start[1],end[1]),Math.max(start[1],end[1])).some(r=>r.minX<=Math.max(start[0],end[0])&&r.maxX>=Math.min(start[0],end[0])&&r.minZ<=Math.max(start[1],end[1])&&r.maxZ>=Math.min(start[1],end[1])&&(inside(start,r.p)||inside(end,r.p)||r.p.some((v,j)=>intersects(start,end,v,r.p[(j+1)%r.p.length]))));
 // A thin mapped building may lie entirely between sample rays. Test the
 // swept bay-to-road corridor against the full footprint rings, including
 // the candidate's own concave arms. Touching boundaries count as blocked.
 const blockedStrip=strip=>{
  const minX=Math.min(...strip.map(p=>p[0])),maxX=Math.max(...strip.map(p=>p[0]));
  const minZ=Math.min(...strip.map(p=>p[1])),maxZ=Math.max(...strip.map(p=>p[1]));
  return nearby(minX,maxX,minZ,maxZ).some(r=>r.minX<=maxX&&r.maxX>=minX&&r.minZ<=maxZ&&r.maxZ>=minZ&&(
   strip.some(p=>inside(p,r.p))||r.p.some(p=>inside(p,strip))||
   strip.some((p,i)=>r.p.some((q,j)=>intersects(p,strip[(i+1)%strip.length],q,r.p[(j+1)%r.p.length])))
  ));
 };
 // Preserve explicitly mapped side-street carriageways, sidewalk and crossing ribbons.
 // The Ave-facing setback alone cannot detect a perpendicular service road
 // or a separately mapped sidewalk crossing a shop's projected facade.
 // Use the shared KAIST/SNU-derived width and directional sidewalk rules;
 // no surveyed widths or new street coordinates are inferred here.
 // A parallel sidewalk is expected to abut the building; its 75 mm
 // shallow wall trim is not a cross-street obstruction. Explicit crossings
 // and carriageways reserve clearance at any angle.
 const aveWays=new Set(ave),surfaceStrips=[];
 // The Seattle import also stores explicit area:highway polygons in
 // world.areas, rather than roads. Reserve mapped cycle surfaces and
 // explicit pedestrian access/crossing areas and mapped motor carriageway
 // polygons, not ordinary sidewalks or amenity=parking parcels. A filled
 // service-road apron can intersect a bay without any centerline.
 // Reuse the same closed-ring and ground-level guards as the road areas.
 const reserveTravelArea=(feature)=>{
  const t=feature?.tags||{};
  if(!surfaceTag(t.bridge)||!surfaceTag(t.tunnel)||!surfaceTag(t.indoor)||
     !groundLayer(t.layer)||['underground','underwater','roof','rooftop'].includes(t.location)||
     !validParcelRing(feature.points))return;
  const p=feature.points.slice(0,-1);
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const [x,z] of p){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
  surfaceStrips.push({p,allAngles:true,ux:0,uz:0,minX,maxX,minZ,maxZ});
 };
 const motorKind=/^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service)(?:_link)?$/;
 for(const area of Array.isArray(world.areas)?world.areas:[]){
  const t=area?.tags||{},kind=t['area:highway'];
  if(motorKind.test(kind)||kind==='cycleway'||['footway','pedestrian','path'].includes(kind)&&
     (t.bicycle==='designated'||['crossing','access_aisle'].includes(t.footway)||t.junction==='yes'))reserveTravelArea(area);
 }
 for(const road of Array.isArray(world.roads)?world.roads:[]){
  const t=road?.tags||{},kind=t.highway||'';
  const motor=motorKind.test(kind);
  // Shared streets.js recognizes footway=crossing independently of its
  // highway class. Keep explicitly mapped path/pedestrian crossings and
  // access aisles clear even when the mapper uses those alternative classes.
  const pedestrianKind=['footway','path','pedestrian'].includes(kind);
  const crossing=pedestrianKind&&t.footway==='crossing'||kind==='cycleway'&&t.cycleway==='crossing';
  const aisle=pedestrianKind&&t.footway==='access_aisle';
  // A separately mapped at-grade cycleway is a travel lane, not ordinary
  // sidewalk adjacency. Protect its full shared width even parallel to a shop.
  // OSM also uses bicycle=designated on footways and pedestrian ways.
  // Use their actual shared street width, including separately mapped
  // shared-use sidewalks; bicycle=yes alone does not designate a lane.
  const cycleLane=kind==='cycleway'||pedestrianKind&&t.bicycle==='designated';
  // Explicit mapped tracks are also travel corridors (shared renderer WIDTH.track).
  // Keep ordinary paths and plazas eligible for their normal frontage adjacency.
  const trackLane=kind==='track';
  // Mapped stairs are access lanes, not ordinary sidewalk adjacency.
  const stairLane=kind==='steps';
  // OSM highway=platform/public_transport=platform ways are mapped boarding access.
  // UW streets.js renders these as ordinary nonmotor pavement ribbons (including
  // closed outlines), not filled plazas. Keep their actual rendered width clear.
  const platformLane=kind==='platform'&&t.public_transport==='platform';
  // Ordinary mapped pedestrian ribbons also need clearance when they meet a
  // storefront across its frontage. Aligned paths keep normal sidewalk
  // adjacency; filled plazas continue through the separate area policy.
  const walk=crossing||aisle||cycleLane||trackLane||stairLane||platformLane||pedestrianKind;
  // Preserve filled, mapped pedestrian access aisles as well as ribbons.
  // Match the shared KAIST-derived appendPedestrianArea input contract.
  // An ordinary plaza can abut a storefront; reserve explicit access aisles and crossings.
  // A mapped bicycle-designated pedestrian area is also a shared-use
  // travel surface. Reuse the closed-ring guard used by appendPedestrianArea;
  // do not reserve ordinary pedestrian plazas or invent a centerline.
  const sharedUseArea=cycleLane&&['pedestrian','footway'].includes(kind);
  // Explicit pedestrian junction polygons are travel intersections, not ordinary plazas.
  const pedestrianJunction=pedestrianKind&&t.junction==='yes';
  if((motor||aisle||crossing||sharedUseArea||kind==='cycleway'||pedestrianJunction)&&t.area==='yes'){
   reserveTravelArea(road);
   continue;
  }
  // Track and stair areas are still perimeter ribbons in the shared street renderer.
  // Reserve only their actual strip, not the entire polygon interior.
  if(!motor&&!walk||!validStreetPath(road.points)||(t.area==='yes'&&!trackLane&&!stairLane&&!platformLane)||
     !surfaceTag(t.bridge)||!surfaceTag(t.tunnel)||!surfaceTag(t.indoor)||!groundLayer(t.layer)||
     ['underground','underwater','roof','rooftop'].includes(t.location))continue;
  const width=streetVisualWidth(t);
  if(!Number.isFinite(width)||width<=0)continue;
  const sides=motor?sidewalkSigns(t,/primary|secondary|tertiary|residential/.test(kind)):[];
  const left=width/2+(sides.includes(-1)?1.7:0),right=width/2+(sides.includes(1)?1.7:0);
  // Match the DEM renderer's KAIST-derived exact duplicate removal.
  // Do not collapse crossing stations or closed area outlines.
  const points=t.area!=='yes'&&t.footway!=='crossing'&&!markedCycleCrossing(t)?streetRibbonPoints(road.points):road.points;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   if(!station(a)||!station(b))continue;
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
   if(!Number.isFinite(len)||len<.001)continue;
   const nx=-dz/len,nz=dx/len;
   const addStrip=(l,r,allAngles,carriageway=false)=>{
    const p=[[a[0]-nx*l,a[1]-nz*l],[b[0]-nx*l,b[1]-nz*l],
     [b[0]+nx*r,b[1]+nz*r],[a[0]+nx*r,a[1]+nz*r]];
    surfaceStrips.push({p,allAngles,ave:aveWays.has(road),carriageway,ux:dx/len,uz:dz/len,minX:Math.min(...p.map(v=>v[0])),maxX:Math.max(...p.map(v=>v[0])),
     minZ:Math.min(...p.map(v=>v[1])),maxZ:Math.max(...p.map(v=>v[1]))});
   };
   addStrip(left,right,crossing||aisle||cycleLane||trackLane||stairLane||platformLane||motor&&!sides.length,motor&&!sides.length);
   // Mirror the shared UW streets.js addRibbonBend outside wedge for
   // carriageways and mapped walking/cycle ribbons. Straight strips alone
   // leave an untested gap at a bend. Use the same angle threshold and tessellation as the actual
   // road mesh, not a new road alignment or an inferred sidewalk corner.
   if(motor||walk){
    const c=points[i+1]??(motor&&['roundabout','circular'].includes(t.junction)&&t.area!=='yes'&&
     points.length>=4&&b[0]===points[0][0]&&b[1]===points[0][1]?points[1]:null);
    if(station(c)){
     const vx=c[0]-b[0],vz=c[1]-b[1],second=Math.hypot(vx,vz);
     const turn=Math.atan2(dx*vz-dz*vx,dx*vx+dz*vz);
     // The surveyed DEM bend now has the same 1 mm guard as its strips (#302).
     if(len>=.001&&Number.isFinite(second)&&second>=.001&&Math.abs(turn)>=.025&&Math.abs(turn)<=Math.PI-.05){
      const angle=Math.atan2(dz,dx)-Math.sign(turn)*Math.PI/2;
      const pieces=Math.ceil(Math.abs(turn)/.38),p=[b];
      for(let j=0;j<=pieces;j++){
       const arc=angle+turn*j/pieces;
       p.push([b[0]+width/2*Math.cos(arc),b[1]+width/2*Math.sin(arc)]);
      }
      surfaceStrips.push({p,allAngles:motor||crossing||aisle||cycleLane||trackLane||stairLane||platformLane,ux:dx/len,uz:dz/len,vx:vx/second,vz:vz/second,
       minX:Math.min(...p.map(v=>v[0])),maxX:Math.max(...p.map(v=>v[0])),
       minZ:Math.min(...p.map(v=>v[1])),maxZ:Math.max(...p.map(v=>v[1]))});
      // Shared streets.js also drapes an outer sidewalk annulus at this
      // bend (SNU-derived sidewalkStrip). Reserve the same 1.7 m wedge
      // where the mapped outer side has a sidewalk. As with straight
      // sidewalk strips, allow normal parallel frontage adjacency.
      if(motor&&t.area!=='yes'&&sides.includes(-Math.sign(turn))){
       const at=(j,radius)=>{
        const arc=angle+turn*j/pieces;
        return [b[0]+radius*Math.cos(arc),b[1]+radius*Math.sin(arc)];
       };
       for(let j=0;j<pieces;j++){
        const p=[at(j,width/2),at(j,width/2+1.7),at(j+1,width/2+1.7),at(j+1,width/2)];
        surfaceStrips.push({p,allAngles:false,ux:dx/len,uz:dz/len,vx:vx/second,vz:vz/second,
         minX:Math.min(...p.map(v=>v[0])),maxX:Math.max(...p.map(v=>v[0])),
         minZ:Math.min(...p.map(v=>v[1])),maxZ:Math.max(...p.map(v=>v[1]))});
       }
      }
     }
    }
   }
   // Parallel sidewalk adjacency is normal, but the carriageway itself
   // must never intersect the glazing, even on a parallel service lane.
   if(motor&&sides.length)addStrip(width/2,width/2,true,true);
  }
 }
 const nearbyRoadSurfaces=spatialLookup(surfaceStrips);
 const overlapsSurface=(p,near,ux,uz)=>{
  const minX=Math.min(...p.map(v=>v[0])),maxX=Math.max(...p.map(v=>v[0]));
  const minZ=Math.min(...p.map(v=>v[1])),maxZ=Math.max(...p.map(v=>v[1]));
  // Parallel Ave sidewalk-inclusive rectangles are checked by the matching setback
  // and coverage intervals. Other Ave orientations and bend fans must
  // still reserve their road envelope, even when another way matches.
  return near.some(s=>{
   const aligned=Math.abs(s.ux*ux+s.uz*uz)>=.85;
   if(s.ave&&aligned&&!s.carriageway)return false;
   if(!(s.allAngles||!aligned||s.vx!==undefined&&Math.abs(s.vx*ux+s.vz*uz)<.85)||
      s.minX>maxX||s.maxX<minX||s.minZ>maxZ||s.maxZ<minZ)return false;
   // The carriageway of another aligned Ave way may cover this wall even
   // when a farther centerline supplies a valid setback. Allow only an
   // endpoint seam shared by adjacent bays at a mapped width transition.
   const inset=s.ave&&aligned&&s.carriageway?1e-5:0;
   const ring=inset?p.map(([x,z],i)=>[x+ux*inset*(i===0||i===3?1:-1),z+uz*inset*(i===0||i===3?1:-1)]):p;
   return ring.some(v=>inside(v,s.p))||s.p.some(v=>inside(v,ring))||
    ring.some((v,i)=>s.p.some((q,j)=>intersects(v,ring[(i+1)%ring.length],q,s.p[(j+1)%s.p.length])));
  });
 };
 // A repeated OSM building ID is ambiguous: two overlays can share one
 // batch owner and overlap. Keep every valid ring as an occluder, but do
 // not decorate any shell with a duplicated or missing identifier. Count
 // malformed records too: they still make ownership ambiguous, even when
 // they cannot supply an occluding ring. Numeric/string IDs share a key.
 const idCounts=new Map();
 for(const b of Array.isArray(world.buildings)?world.buildings:[]){
  if(b?.id==null)continue;
  const id=String(b.id);
  idCounts.set(id,(idCounts.get(id)||0)+1);
 }
 const result=[];
 const protectedTypes=new Set(['university','school','college','kindergarten','hospital','civic','public','church','chapel','cathedral','mosque','synagogue','temple','dormitory','house','detached','semidetached_house','terrace','residential','apartments']);
 for(const {b,p:rawRing,minX,maxX,minZ,maxZ} of rings){
  let p=rawRing;
  if(b.id==null||idCounts.get(String(b.id))!==1)continue;
  if(batchedIds!==undefined&&!batchedIds.has(b.id))continue;
  const t=b.tags||{};
  // Explicit mapped banks and post offices have street-facing service
  // frontages. Generic bays do not assert signage or exact windows.
  // Keep institutional/residential shells and all existing visibility guards.
  // A shop tag can describe an institutional workshop or a business inside
  // a residential building. Preserve the mapped institutional or residential shell.
  // An indoor shop or subterranean building is not a street-facing shell.
  // Apply the same explicit OSM surface policy as the Ave centerline above;
  // keep its footprint in the occlusion index, never invent an exterior.
  // A roof-level or explicitly raised retail shell is not a ground-floor storefront.
  // An OSM level list may include ground level (0); leave unknown formats
  // unchanged rather than guessing a floor. Keep these rings as occluders.
  const levels=String(t.level??'').trim().split(';').map(v=>v.trim());
  const numericLevels=levels.every(v=>/^[+-]?\d+(?:\.\d+)?$/.test(v));
  const raised=Number.parseFloat(t['building:min_level'])>0||Number.parseFloat(t.min_height)>0;
  // Reuse the same explicit bridge/tunnel surface policy as the mapped Ave.
  // A retail-tagged bridge or tunnel shell is not a confirmed street-level
  // frontage. Preserve its mapped footprint as an obstruction.
  if(!surfaceTag(t.indoor)||!surfaceTag(t.bridge)||!surfaceTag(t.tunnel)||!groundLayer(t.layer)||t.building==='bridge'||
     ['underground','underwater','roof','rooftop'].includes(t.location)||
     raised||(numericLevels&&!levels.some(v=>Number(v)===0)))continue;
  // A mapped single-storey commercial shell with an explicit Ave address
  // can reuse generic ground-floor glazing without inventing a shop or sign.
  // Unspecified commercial uses elsewhere still use only the common shell.
  // Address-tagged Ave apartment shells can use a residential window band,
  // not a retail display or invented entrance. Keep all other residences protected.
  const aveApartment=t.building==='apartments'&&
   /^(University Way (Northeast|NE))$/i.test(t['addr:street']||'')&&
   (!t['building:use']||['residential','apartments'].includes(t['building:use']))&&
   // Explicit OSM use=no confirms an absent use, not mixed occupancy.
    [t.shop,t.amenity,t.office,t.craft].every(surfaceTag);
  const aveCommercial=t.building==='commercial'&&t['building:levels']==='1'&&
   /^(University Way (Northeast|NE))$/i.test(t['addr:street']||'')&&
   !t.amenity&&!t.office&&!t.craft&&!t.shop;
  // Explicit shop=vacant on a generic or commercial shell is mapped retail
  // evidence too. Keep the same clearance and protected-building gates.
  if(b.landmark||!surfaceTag(t['building:part'])||(!aveApartment&&(protectedTypes.has(t.building)||protectedTypes.has(t['building:use'])))||t['operator:abbr']==='UW'||t.operator==='University of Washington'||!(aveApartment||aveCommercial||t.building==='retail'||(t.shop&&t.shop!=='no'&&(t.shop!=='vacant'||['commercial','yes'].includes(t.building)))||['cafe','restaurant','fast_food','bakery','bank','post_office'].includes(t.amenity)))continue;
  // Match the shared UW building batch's windowless/service shell rule.
  // Never cover a mapped blank wall or service roof with invented glazing.
  if(t.window==='no'||/garage|shed|roof|industrial/.test(t.building||''))continue;
  if(b.points[0][0]!==b.points.at(-1)[0]||b.points[0][1]!==b.points.at(-1)[1])continue;
  // Repeated non-closing stations and self-crossing rings do not establish
  // a reliable exterior normal. Leave the existing shell and occlusion
  // index unchanged, but do not attach a storefront to an ambiguous wall.
  if(new Set(p.map(v=>v.join(','))).size!==p.length)continue;
  let selfCrossing=false;
  for(let i=0;i<p.length&&!selfCrossing;i++)for(let j=i+2;j<p.length;j++){
   if(i===0&&j===p.length-1)continue; // neighboring closing edge
   if(intersects(p[i],p[(i+1)%p.length],p[j],p[(j+1)%p.length])){
    selfCrossing=true;break;
   }
  }
  if(selfCrossing)continue;
  // A frontage target cannot be more than 32 m from its supporting wall.
  // Cull whole road segments by their bounds before testing each wall,
  // retaining segments that cross the search envelope even when both ends
  // are outside it. The extra 0.1 m safely covers projection roundoff.
  // Keep all building rings in the occlusion index above.
  const candidates=segments.filter(s=>s.minX<=maxX+32.1&&s.maxX>=minX-32.1&&
   s.minZ<=maxZ+32.1&&s.maxZ>=minZ-32.1);
  if(!candidates.length)continue;
  const nearbySurfaces=nearbyRoadSurfaces(minX-.08,maxX+.08,minZ-.08,maxZ+.08).filter(s=>s.minX<=maxX+.08&&s.maxX>=minX-.08&&s.minZ<=maxZ+.08&&s.maxZ>=minZ-.08);
  let area=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0);
  if(!Number.isFinite(area)||Math.abs(area)<1)continue;
  // Match the common batch's CCW winding, then rotate to a stable start.
  // OSM may rotate or reverse a closed way without moving any wall.
  // Normalize only the local render plan, never mutate the source footprint.
  if(area<0){p=p.slice().reverse();area=-area;}
  let first=0;
  for(let i=1;i<p.length;i++)if(p[i][0]<p[first][0]||(p[i][0]===p[first][0]&&p[i][1]<p[first][1]))first=i;
  if(first)p=p.slice(first).concat(p.slice(0,first));
  const center=[p.reduce((s,a)=>s+a[0],0)/p.length,p.reduce((s,a)=>s+a[1],0)/p.length];
  const shellHeight=parseFloat(t.height)||(parseFloat(t['building:levels'])||3)*3.2;
  // Match the actual batch roof: never raise a short mapped shell to an
  // invented 2 m minimum, or decorate a nonpositive/nonfinite roof.
  if(!Number.isFinite(shellHeight)||shellHeight<=0)continue;
  const h=Math.min(150,shellHeight);
  // OSM may split one straight facade into several short edges at survey
  // stations. Join only exactly collinear, same-direction edges for the
  // frontage search. Keep the original ring for the shared shell foundation,
  // occlusion, center and collision; never bridge a corner or a reversal.
  const frontage=p.filter((v,i)=>{
   const a=p[(i+p.length-1)%p.length],q=p[(i+1)%p.length];
   const dx=v[0]-a[0],dz=v[1]-a[1],ex=q[0]-v[0],ez=q[1]-v[1];
   return dx*ez-dz*ex!==0||dx*ex+dz*ez<=0;
  });
  let best=null;
  for(let i=0;i<frontage.length;i++){
   const a=frontage[i],q=frontage[(i+1)%frontage.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
   if(!Number.isFinite(len)||len<4)continue;
   const n=[Math.sign(area)*dz/len,-Math.sign(area)*dx/len],mid=[(a[0]+q[0])/2,(a[1]+q[1])/2];
   // The Ave is split into many OSM ways. Match each bay to the actual
   // aligned centerline, not to a single way chosen by the wall midpoint.
   const aligned=candidates.filter(({sx,sz,sl})=>Math.abs((dx*sx+dz*sz)/(len*sl))>=.85)
    // The outward wall normal points toward the street; the wall lies on
    // the opposite side of the canonical road normal.
    .map(s=>({...s,minSetback:s.setbacks[(-s.sz*n[0]+s.sx*n[1])>0?0:1]}));
   // Clip projected road coverage to the same setback and outward-facing
   // constraints as target(). Three sample rays can miss a narrow gap.
   const intervals=[];
   for(const {s,sx,sz,sl,minSetback} of aligned){
    let nx=-sz/sl,nz=sx/sl;
    if(nx*n[0]+nz*n[1]<0){nx=-nx;nz=-nz;}
    if(nx*n[0]+nz*n[1]<.9)continue;
    const x=a[0]+n[0]*.08,z=a[1]+n[1]*.08,wx=dx/len,wz=dz/len;
    let lo=0,hi=len;
    const clip=(v,k,min,max)=>{
     if(Math.abs(k)<1e-12)return v>=min&&v<=max;
     const l=(min-v)/k,r=(max-v)/k;
     lo=Math.max(lo,Math.min(l,r));hi=Math.min(hi,Math.max(l,r));
     return lo<=hi;
    };
    if(clip(((x-s.a[0])*sx+(z-s.a[1])*sz)/(sl*sl),(wx*sx+wz*sz)/(sl*sl),0,1)&&
       clip((s.a[0]-x)*nx+(s.a[1]-z)*nz,-wx*nx-wz*nz,minSetback-.08,32-.08))
     intervals.push({lo,hi,s,sx,sz,sl});
   }
   intervals.sort((a,b)=>a.lo-b.lo);
   const covered=(l,r)=>{
    let end=l;
    const startAt=u=>[a[0]+dx/len*u+n[0]*.08,a[1]+dz/len*u+n[1]*.08];
    // An overlapping, more distant way may be blocked behind a prefix
    // already proved clear by a nearer way. Revisit it after advancing
    // coverage; the result must not depend on OSM way order.
    while(end<r-1e-7){
     let furthest=end;
     for(const {lo,hi,s,sx,sz,sl} of intervals){
      if(lo>end+1e-7)break;
      if(hi<=furthest+1e-7)continue;
      const left=Math.max(end,lo),right=Math.min(r,hi);
      if(right-left<=1e-7)continue;
      const startL=startAt(left),startR=startAt(right);
      const project=p=>{
       const t=Math.max(0,Math.min(1,((p[0]-s.a[0])*sx+(p[1]-s.a[1])*sz)/(sl*sl)));
       return [s.a[0]+t*sx,s.a[1]+t*sz];
      };
      if(blockedStrip([startL,startR,project(startR),project(startL)]))continue;
      furthest=Math.max(furthest,right);
      if(furthest>=r-1e-7)return true;
     }
     if(furthest<=end+1e-7)return false;
     end=furthest;
    }
    return false;
   };
   const target=along=>{
    const start=[a[0]+dx/len*along+n[0]*.08,a[1]+dz/len*along+n[1]*.08];
    let nearest=null;
    for(const {s,sx,sz,sl,minSetback} of aligned){
     const u=((start[0]-s.a[0])*sx+(start[1]-s.a[1])*sz)/(sl*sl);
     // Do not extend a mapped street across gaps or around a corner.
     if(u< -1e-9||u>1+1e-9)continue;
     const ru=Math.max(0,Math.min(1,u)),end=[s.a[0]+ru*sx,s.a[1]+ru*sz];
     const vx=end[0]-start[0],vz=end[1]-start[1],d=Math.hypot(vx,vz);
     if(d+.08<minSetback||d+.08>32||(vx*n[0]+vz*n[1])/d<.9)continue;
     // Choose the nearest clear mapped segment, not a blocked nearer way.
     // The full swept-strip proof in covered() is still mandatory.
     // Coincident or equally distant OSM ways can arrive in a different
     // order after a data refresh. Use a stable ID tie-breaker so the
     // surveyed mount's plan key does not invalidate an unchanged mesh.
     const prefer=!nearest||d<nearest.d||(d===nearest.d&&String(s.id)<String(nearest.id));
     if(prefer&&!blockedRay(start,end))nearest={start,end,d,id:s.id};
    }
    return nearest;
   };
   const {margin,count,width}=bayLayout(len),visibleBays=[],matches=[];
   for(let bay=0;bay<count;bay++){
    const left=margin+bay*width,right=left+width;
    // The road visibility sweep starts 80 mm away from the facade, beyond
    // the 75 mm sill. Check the omitted near-wall strip as well: a mapped
    // neighboring wall or concave arm can intersect the actual overlay.
    // A 1 mm gap excludes the candidate's own supporting wall boundary.
    const at=(u,offset)=>[a[0]+dx/len*u+n[0]*offset,a[1]+dz/len*u+n[1]*offset];
    if(blockedStrip([at(left,.001),at(right,.001),at(right,.08),at(left,.08)]))continue;
    if(overlapsSurface([at(left,.001),at(right,.001),at(right,.075),at(left,.075)],nearbySurfaces,dx/len,dz/len))continue;
    if(!covered(left,right))continue;
    const rays=[0,.5,1].map(f=>target(margin+(bay+f)*width));
    if(rays.every(Boolean)){
     visibleBays.push(bay);matches.push(rays[1]);
    }
   }
   if(!visibleBays.length)continue;
   const dist=matches.reduce((sum,m)=>sum+m.d+.08,0)/matches.length;
   const representative=matches.reduce((a,b)=>a.d<=b.d?a:b);
   const score=dist-Math.min(len,18)*.14+4*(1-visibleBays.length/count);
   if(!best||score<best.score)best={id:b.id,roadId:representative.id,a,q,n,len,center,h,dist,score,visibleBays};
  }
  if(best){
   // Preserve the canonical support ring for the shared batch foundation.
   // This is also part of the surveyed mount's immutable plan snapshot.
   best.footprint=p;
   if(aveApartment)best.residential=true;
   const material=t['building:material'];
   if(material==='brick'||material==='concrete')best.shellMaterial=material;
   // Match the existing UW shell's deterministic OSM-id tint when no
   // explicit brick/concrete swatch applies. This is not a surveyed material.
   const seed=Math.abs(Number(b.id)||0);
   if(!best.shellMaterial&&Number.isSafeInteger(seed))best.shellTint=seed%5;
   // Explicit vacancy in the OSM snapshot is a visual state, not a new business.
   if(t.shop==='vacant'||t.amenity==='vacant')best.vacant=true;
   result.push(best);
  }
 }
 // Canonicalize render-plan order by mapped ID so a reordered OSM building
 // collection does not hide the existing surveyed mesh on a retry.
 result.sort((a,b)=>{
  const x=String(a.id),y=String(b.id);
  return x<y?-1:x>y?1:0;
 });
 return result;
}

// Split a wall-parallel line at the exact shared terrain triangle edges.
// The grid's diagonal is a+b=1, so normalized x+z is integral there.
// The supplied runtime height callback remains authoritative.
function baySamples(l,r,point,height,wallBottom,grid){
 const g=grid;
 const valid=g&&Number.isInteger(g.nx)&&Number.isInteger(g.nz)&&g.nx>=2&&g.nz>=2&&
  [g.x,g.z,g.dx,g.dz].every(Number.isFinite)&&g.dx>0&&g.dz>0;
 const norm=u=>{const [x,z]=point(u);return [(x-g.x)/g.dx,(z-g.z)/g.dz];};
 const inside=([x,z])=>x>=0&&z>=0&&x<=g.nx-1&&z<=g.nz-1;
 const exact=valid&&inside(norm(l))&&inside(norm(r));
 let cuts=[l,r];
 if(exact){
  const [x0,z0]=norm(l),[x1,z1]=norm(r);
  function split(a,b,min,max){
   if(Math.abs(b-a)<1e-12)return;
   for(let k=Math.max(min,Math.ceil(Math.min(a,b)));k<=Math.min(max,Math.floor(Math.max(a,b)));k++){
    const t=(k-a)/(b-a);
    if(t>1e-9&&t<1-1e-9)cuts.push(l+(r-l)*t);
   }
  }
  split(x0,x1,1,g.nx-2);split(z0,z1,1,g.nz-2);
  split(x0+z0,x1+z1,1,g.nx+g.nz-3);
 }else{
  const steps=Math.ceil((r-l)/.5);
  cuts=Array.from({length:steps+1},(_,j)=>l+(r-l)*j/steps);
 }
 cuts.sort((a,b)=>a-b);
 cuts=cuts.filter((u,i)=>!i||u-cuts[i-1]>1e-8);
 const raw=cuts.map(u=>({u,ground:height(...point(u))+.12,wall:wallBottom(u)}));
 if(raw.some(s=>!Number.isFinite(s.ground)||!Number.isFinite(s.wall)))return [];
 const samples=[];
 for(let j=0;j<raw.length;j++){
  const a=raw[j],b=raw[j+1];samples.push({u:a.u,y:Math.max(a.ground,a.wall)});
  // Both surfaces are linear within a terrain triangle; insert their
  // intersection so the maximum follows both without an unsupported chord.
  if(exact&&b){
   const d0=a.ground-a.wall,d1=b.ground-b.wall;
   if(d0*d1<0){
    const t=d0/(d0-d1),u=a.u+(b.u-a.u)*t;
    if(u-a.u>1e-8&&b.u-u>1e-8)samples.push({u,y:wallBottom(u)});
   }
  }
 }
 return samples;
}

// Same brick/concrete swatches as systems/building-batches.js (KAIST-derived
// UW common shell). Three.Color converts those sRGB hex colors to linear RGB;
// vertex colors must use the same conversion. For other OSM shells reuse
// the five deterministic tint swatches from systems/building-batches.js.
// Keep the neutral fascia for standalone plans without shell metadata.
const srgbByteToLinear=v=>{const s=v/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;};
const brickHeader=[0xa7,0x78,0x64].map(srgbByteToLinear);
const concreteHeader=[0xc5,0xc1,0xba].map(srgbByteToLinear);
const shellHeaders=[0xb89c85,0xd1c4b1,0x9d8273,0xb7b9b3,0xc7ac8d]
 .map(hex=>[hex>>16&255,hex>>8&255,hex&255].map(srgbByteToLinear));
export function storefrontVertices(plans,height,grid){
 const positions=[],colors=[],ids=[],materialIndices=[[],[],[]];
 const palette={frame:[.13,.15,.16],glass:[.16,.25,.29],transom:[.24,.36,.39],base:[.29,.25,.22],baseUpper:[.34,.30,.26],baseTrim:[.205,.22,.23],sill:[.23,.25,.26],ledge:[.21,.23,.24],stileDepth:[.18,.20,.21],railDepth:[.19,.21,.22],bottomRail:[.215,.235,.245],transomStop:[.225,.245,.255],jambDepth:[.17,.19,.20],headDepth:[.22,.24,.25],header:[.37,.31,.27],headerReturn:[.26,.23,.21],sideReturn:[.25,.22,.20],baseReturn:[.28,.24,.21]};
 for(const p of plans){
  const header=p.shellMaterial==='brick'?brickHeader:p.shellMaterial==='concrete'?concreteHeader:shellHeaders[p.shellTint]??palette.header;
  // Match the existing shell swatch on the exposed top return as well.
  // Preserve the neutral fixture palette and use the same linear RGB as the fascia.
  const headerReturn=header===palette.header?palette.headerReturn:header.map(v=>v*.70);
  // Residential ground floors use the existing shell masonry rather than
  // a continuous commercial kickplate. Keep the DEM-draped backing and
  // its gradient, with no change to the supporting wall or collision.
  const plinthLow=p.residential?header.map(v=>v*.70):palette.base;
  const plinthHigh=p.residential?header.map(v=>v*.88):palette.baseUpper;
  // Continue the residential shell swatch beneath the raised masonry base.
  // The sheltered underside is slightly darker than its exposed lower edge.
  const baseReturn=p.residential?plinthLow.map(v=>v*.85):palette.baseReturn;
  const base=height(...p.center),top=base+Math.min(3.15,p.h-.15),margin=.25;
  if(!Number.isFinite(base)||!Number.isFinite(top)||p.len<=margin*2)continue;
  const dx=(p.q[0]-p.a[0])/p.len,dz=(p.q[1]-p.a[1])/p.len;
  const point=(u,offset=.035)=>[p.a[0]+dx*u+p.n[0]*offset,p.a[1]+dz*u+p.n[1]*offset];
  const {count:n,width:w}=bayLayout(p.len);
  // The current shared UW shell uses a level perimeter-sampled foundation,
  // not a line between the frontage endpoints. Reuse its exact helper so
  // glazing and plinths can follow a dip where the shell still supports them.
  // Retain the old linear contract for standalone synthetic plans that
  // deliberately omit the actual support ring.
  const foundation=p.footprint?footprintFoundation(p.footprint,height):null;
  const wallA=p.footprint?foundation:height(...p.a)-.3;
  const wallB=p.footprint?foundation:height(...p.q)-.3;
  if(!Number.isFinite(wallA)||!Number.isFinite(wallB))continue;
  const wallBottom=u=>wallA+(wallB-wallA)*u/p.len+.01;
  // Normalize winding to the outward OSM footprint normal, independent of ring order.
  const reverse=(-dz*p.n[0]+dx*p.n[1])<0;
  function quad(u,v,yl,yr,ytl,ytr,c,lower=c,upper=c){
   const a=point(u),b=point(v);
   const corners=[[a[0],yl,a[1]],[b[0],yr,b[1]],[b[0],ytr,b[1]],[a[0],ytl,a[1]]];
   const indices=materialIndices[c===palette.glass||c===palette.transom?2:c===palette.frame||c===palette.sill||c===palette.ledge?1:0];
   for(const i of reverse?[0,2,1,0,3,2]:[0,1,2,0,2,3]){indices.push(positions.length/3);positions.push(...corners[i]);colors.push(...(i<2?lower:upper));}
  }
  // A generic shallow metal drip edge gives the level sill a real silhouette.
  // This is a small visual approximation, not a photo-surveyed projection.
  // Keep its ends inset so neighboring bays cannot produce coplanar end caps.
  function metalProjection(l,r,low,high,front,color,undersideScale=1,frontDrop=0,frontBevel=0,sideBevel=0){
   if(r<=l||high<=low||frontDrop<0||frontBevel<0||high-frontDrop-frontBevel<=low||frontBevel>=front-.035)return;
   const vertex=(u,v,offset)=>{const [x,z]=point(u,offset);return [x,v,z];};
   const back=.035;
   if(sideBevel<0||2*sideBevel>=r-l||sideBevel>=front-back||sideBevel&&(frontDrop||frontBevel))return;
   const a=vertex(l,low,back),b=vertex(r,low,back),c=vertex(r,high,back),d=vertex(l,high,back);
   const A=vertex(l,low,front),B=vertex(r,low,front),C=vertex(r,high-frontDrop-frontBevel,front),D=vertex(l,high-frontDrop-frontBevel,front);
   function face(corners,normal){
    // A recessed underside receives less ambient light than the exposed face.
    const faceColor=normal[1]<0&&undersideScale!==1?color.map(v=>v*undersideScale):color;
    const [u,v,w]=corners;
    const x=v.map((q,i)=>q-u[i]),z=w.map((q,i)=>q-u[i]);
    const cross=[x[1]*z[2]-x[2]*z[1],x[2]*z[0]-x[0]*z[2],x[0]*z[1]-x[1]*z[0]];
    const flip=cross.reduce((s,q,i)=>s+q*normal[i],0)<0;
    for(let k=1;k<corners.length-1;k++)for(const i of flip?[0,k+1,k]:[0,k,k+1]){
     materialIndices[1].push(positions.length/3);positions.push(...corners[i]);colors.push(...faceColor);
    }
   }
   // A constant-height extrusion can use a chamfer on both exposed
   // vertical edges. Keep the original rectangular attachment at the wall.
   if(sideBevel>0){
    const e=vertex(l,low,front-sideBevel),f=vertex(r,low,front-sideBevel);
    const g=vertex(l,high,front-sideBevel),h=vertex(r,high,front-sideBevel);
    const L=vertex(l+sideBevel,low,front),R=vertex(r-sideBevel,low,front);
    const U=vertex(l+sideBevel,high,front),V=vertex(r-sideBevel,high,front);
    face([L,R,V,U],[p.n[0],0,p.n[1]]);
    face([e,L,U,g],[p.n[0]-dx,0,p.n[1]-dz]);
    face([R,f,h,V],[p.n[0]+dx,0,p.n[1]+dz]);
    face([a,e,g,d],[-dx,0,-dz]);face([b,c,h,f],[dx,0,dz]);
    face([d,g,U,V,h,c],[0,1,0]);face([a,b,f,R,L,e],[0,-1,0]);
    return;
   }
   // The existing flat frame/sill closes the back; no duplicate rear quad.
   face([A,B,C,D],[p.n[0],0,p.n[1]]);
   if(frontBevel>0){
    // Chamfer the exposed upper corner without increasing the projection.
    const E=vertex(l,high-frontDrop,front-frontBevel),F=vertex(r,high-frontDrop,front-frontBevel);
    face([d,E,F,c],[0,1,0]);face([E,D,C,F],[p.n[0],1,p.n[1]]);
    face([a,b,B,A],[0,-1,0]);
    face([a,A,D,E,d],[-dx,0,-dz]);face([b,c,F,C,B],[dx,0,dz]);
   }else{
    face([d,D,C,c],[0,1,0]);face([a,b,B,A],[0,-1,0]);
    face([a,A,D,d],[-dx,0,-dz]);face([b,c,C,B],[dx,0,dz]);
   }
  }
  const rendered=new Map();
  for(let i=0;i<n;i++){
   if(p.visibleBays&&!p.visibleBays.includes(i))continue;
   const l=margin+i*w,r=l+w;
   const samples=baySamples(l,r,point,height,wallBottom,grid);
   if(samples.length<2)continue;
   const steps=samples.length-1;
   // The metal sill extends to 75 mm while the backing face is at 35 mm.
   // On a cross-slope the outer edge can be higher than the backing grade.
   // Reuse the same DEM triangle splits for the outer edge; retain the
   // backing samples for the plinth itself. No added geometry or collision.
   const outer=baySamples(l,r,u=>point(u,.075),height,wallBottom,grid);
   if(outer.length<2)continue;
   let high=Math.max(...samples.map(s=>s.y),...outer.map(s=>s.y));
   // A piecewise-linear DEM can peak inside the narrow projection strip,
   // not just on its two long edges. Include its end cuts and interior
   // grid nodes; these are the remaining vertices of the clipped triangles.
   // No extra mesh geometry or invented elevations.
   if(grid&&Number.isInteger(grid.nx)&&Number.isInteger(grid.nz)&&grid.nx>=2&&grid.nz>=2&&
      [grid.x,grid.z,grid.dx,grid.dz].every(Number.isFinite)&&grid.dx>0&&grid.dz>0){
    const corners=[point(l),point(r),point(l,.075),point(r,.075)];
    const xs=corners.map(c=>(c[0]-grid.x)/grid.dx),zs=corners.map(c=>(c[1]-grid.z)/grid.dz);
    if(Math.min(...xs)>=0&&Math.max(...xs)<=grid.nx-1&&Math.min(...zs)>=0&&Math.max(...zs)<=grid.nz-1){
     for(const u of [l,r]){
      const cap=baySamples(.035,.075,offset=>point(u,offset),height,()=>wallBottom(u),grid);
      if(cap.length<2){high=NaN;break;}
      for(const s of cap)high=Math.max(high,s.y);
     }
     for(let iz=Math.ceil(Math.min(...zs));iz<=Math.floor(Math.max(...zs));iz++)
      for(let ix=Math.ceil(Math.min(...xs));ix<=Math.floor(Math.max(...xs));ix++){
       const x=grid.x+ix*grid.dx,z=grid.z+iz*grid.dz;
       const rx=x-p.a[0],rz=z-p.a[1],u=rx*dx+rz*dz,offset=rx*p.n[0]+rz*p.n[1];
       if(u>=l-1e-9&&u<=r+1e-9&&offset>=.035-1e-9&&offset<=.075+1e-9){
        const sample=height(x,z);
        // Math.max can silently ignore -Infinity. Reject invalid interior
        // DEM samples just like the boundary sampler.
        high=Number.isFinite(sample)?Math.max(high,sample+.12):NaN;
       }
      }
    }
   }
   if(!Number.isFinite(high))continue;
   // Apartment windows use an opaque head frame, not the retail display transom.
   const band=top-.32,f=.07,mullion=.055,glassTop=band-.42,glassBottom=high+(p.residential?1.10:.38);
   const openingTop=p.residential?band-f:glassTop;
   // Each half-pane needs positive width after the central mullion and
   // both side frames. Keep clearance for the 6 mm glazing-stop insets.
   // Otherwise narrow bays emit inverted or degenerate triangles.
   if(openingTop<=glassBottom+.25||Math.min(w,p.residential?1.8:w)<=2*f+mullion+.024)continue;
   for(let j=0;j<steps;j++){
    const a=samples[j],b=samples[j+1];
    // A subtle masonry plinth gradient reuses the glazing's vertex-color path.
    // Preserve the surveyed lower edge and level sill; no extra geometry.
    quad(a.u,b.u,a.y,b.y,glassBottom-.10,glassBottom-.10,plinthLow,plinthLow,plinthHigh);
    // Close the underside of the raised base strip against its supporting
    // wall. Reuse each exact DEM/linear wall intersection sample so a
    // slope or ridge cannot create an open seam between the two planes.
    const backA=point(a.u,0),backB=point(b.u,0),frontA=point(a.u),frontB=point(b.u);
    const bottom=[[backA[0],a.y,backA[1]],[backB[0],b.y,backB[1]],
      [frontB[0],b.y,frontB[1]],[frontA[0],a.y,frontA[1]]];
    for(const k of reverse?[0,2,1,0,3,2]:[0,1,2,0,2,3]){
     materialIndices[0].push(positions.length/3);
     positions.push(...bottom[k]);colors.push(...baseReturn);
    }
   }
   // A shallow level plinth trim uses the existing five-face metal profile.
   // Set it above the highest sampled ground and below the sill; no new
   // collision, surveyed detail, or projection beyond the existing envelope.
   // An 8 mm chamfer softens the exposed plinth corner and catches daylight.
   // The backing, underside and maximum 55 mm projection remain unchanged.
   // The shop kickplate trim is not residential window hardware.
   if(!p.residential)metalProjection(l+.025,r-.025,high+.07,high+.16,.055,palette.baseTrim,1,0,.008);
   // A continuous level metal sill partitions the base without protruding
   // into the sidewalk or overlapping the existing glazing.
   // Keep the backing sill within each residential opening. Continue the
   // existing shell tint across the adjacent masonry instead of a shop-wide
   // metal stripe. Blend the opaque sill sides from the plinth's upper tint
   // to the shell color, then fade the piers to the fascia's lower tint.
   // The projected drip edge, grade and envelope stay fixed.
   const inset=p.residential?Math.max(0,(w-1.8)/2):0;
   if(inset>1e-9){
    quad(l,l+inset,glassBottom-.10,glassBottom-.10,glassBottom,glassBottom,header,plinthHigh,header);
    quad(r-inset,r,glassBottom-.10,glassBottom-.10,glassBottom,glassBottom,header,plinthHigh,header);
   }
   quad(l+inset,r-inset,glassBottom-.10,glassBottom-.10,glassBottom,glassBottom,palette.sill);
   // Slope the exposed drip edge 6 mm down towards the street so the
   // generic rain-shedding profile reads as a projecting sill, not a flat shelf.
   // Keep its rear attachment, underside, and existing collision envelope.
   // Reuse the fascia's 4 mm exposed bevel to soften the sill lip.
   // Match the projecting sill to each individual residential opening.
   // Leave the backing plinth and its continuous level trim unchanged.
   // The existing 75 mm rain-shedding profile remains inside the envelope.
   metalProjection(l+inset+.025,r-inset-.025,glassBottom-.082,glassBottom-.018,.075,palette.ledge,1,.006,.004);
   // Adjacent panels partition the face; no stacked coplanar polygons.
   // Residential windows should read as individual openings in masonry,
   // not continuous commercial display glazing. Reuse the common shell
   // tint and quad emitter; 1.8 m is a generic art width, not a survey.
   const windowL=l+inset,windowR=r-inset;
   // Keep raised residential jambs and center stile below the solid head frame.
   // The existing retail transom and its full-height metalwork are unchanged.
   const hardwareTop=p.residential?openingTop:band;
   if(inset>1e-9){
    quad(l,windowL,glassBottom,glassBottom,band,band,header,header,plinthHigh);
    quad(windowR,r,glassBottom,glassBottom,band,band,header,header,plinthHigh);
   }
   quad(windowL,windowL+f,glassBottom,glassBottom,band,band,palette.frame);
   quad(windowR-f,windowR,glassBottom,glassBottom,band,band,palette.frame);
   // Side jambs reuse the existing metal extrusion and remain inside the backing frame.
   for(const [left,right] of [[windowL+.006,windowL+f-.006],[windowR-f+.006,windowR-.006]]){
    // Reuse the center stile's existing chamfer profile on the outer jambs.
    // Generic 4 mm corners remain inside the original frame envelope.
    metalProjection(left,right,glassBottom+.015,hardwareTop-.015,.055,palette.jambDepth,1,0,0,.004);
   }
   // Give the opaque residential head its own raised horizontal frame.
   // Reuse the existing metal extrusion and stay clear of vertical jambs,
   // the glazing stops and the fascia flashing. Pitch its exposed top 4 mm
    // toward the street, like the existing sill. Generic art, not a survey.
   if(p.residential)metalProjection(windowL+.006,windowR-.006,openingTop+.006,band-.006,.055,[.194,.214,.224],1,.004,.004);
   // Split wide glazing into two panes with a continuous central metal stile.
   // Partition rather than overlay the original rectangles: no z-fighting,
   // no new depth or collision and the transom aligns with the lower glass.
   const mid=(l+r)/2,half=mullion/2;
   // Three-stop glazing tint, like the gradient in SNU bld-plus.js's win()
   // and KAIST district-buildings.js's windowPane(). Keep this district's
   // muted palette and use vertex colors instead of a new canvas atlas.
   // Splitting at the midpoint avoids a flat sheet of identical dark glass.
   const paneTop=p.residential?openingTop:glassTop-mullion,paneMid=(glassBottom+paneTop)/2;
   const glassLow=[.16,.19,.22],glassHigh=[.16,.31,.35];
   const transomLow=[.24,.30,.33],transomHigh=[.24,.42,.45];
   // Reuse the existing glazing gradient and material group. Subdued glazing
   // is a generic game-art cue for mapped vacancy, not a surveyed glass color.
   // Break up repeated multi-bay glass using the existing KAIST-inspired
   // vertex-color gradient, not a new texture, signage or surveyed claim.
   // Index the full facade, not the visible subset, so blocked bays never
   // shift adjacent glass colors. Keep single-bay glazing unchanged.
   const shade=n===1?1:[1,.88,1.10][i%3];
   const tint=c=>c.map((v,channel)=>{
    const value=channel===0?v:v*shade;
    return p.vacant?value*.65:value;
   });
   const low=tint(glassLow),middle=tint(palette.glass),highTint=tint(glassHigh);
   const transomBottom=tint(transomLow),transomTop=tint(transomHigh);
   for(const [left,right] of [[windowL+f,mid-half],[mid+half,windowR-f]]){
    // Residential sash rails partition glazing rather than overlaying it.
    // Reuse the existing metal profile with the same 4 mm outward pitch;
     // 50 mm is a generic art dimension.
    const railHalf=p.residential?.025:0;
    quad(left,right,glassBottom,glassBottom,paneMid-railHalf,paneMid-railHalf,palette.glass,low,middle);
    if(p.residential){
     quad(left,right,paneMid-railHalf,paneMid-railHalf,paneMid+railHalf,paneMid+railHalf,palette.frame);
     metalProjection(left+.006,right-.006,paneMid-railHalf+.006,paneMid+railHalf-.006,.055,[.195,.215,.225],1,.004,.004);
    }
    // A shallow glazing shoe closes the lower pane's visual edge above the
    // sill. Use the existing five-face metal profile, not a new texture or
    // mesh; keep clear of jambs and center stile. The backing stays opaque.
    // Reuse the sill's rain-shedding profile and plinth bevel: the lower
    // glazing shoe now has a sloped top and chamfered exposed corner.
    // Its original back, base, depth and clearance remain unchanged.
    metalProjection(left+.006,right-.006,glassBottom+.006,glassBottom+.055,.055,palette.bottomRail,1,.004,.004);
    quad(left,right,paneMid+railHalf,paneMid+railHalf,paneTop,paneTop,palette.glass,middle,highTint);
    if(p.residential){
     quad(left,right,paneTop,paneTop,band,band,palette.frame);
    }else{
    quad(left,right,glassTop-mullion,glassTop-mullion,glassTop,glassTop,palette.frame);
    // Raised horizontal transom rail, inset from the side frames and
    // center stile so perpendicular metal pieces never intersect.
    // Reuse the plinth's chamfer profile on the exposed horizontal rail.
    // Keep the same backing, clearance and 55 mm projection envelope.
    metalProjection(left+.006,right-.006,glassTop-mullion+.006,glassTop-.006,.055,palette.railDepth,1,0,.004);
    quad(left,right,glassTop,glassTop,band,band,palette.transom,transomBottom,transomTop);
    }
    // The upper glazing stop reuses the existing metal profile, inset
    // from the jambs and center stile and below the opaque fascia.
    // Generic hardware, not a measured storefront detail.
    // Match the lower shoe's rain-shedding top and exposed chamfer.
    // Keep the existing upper stop's attachment and 55 mm projection.
    const stopTop=p.residential?paneTop:band;
    metalProjection(left+.006,right-.006,stopTop-.048,stopTop-.006,.055,palette.transomStop,1,.004,.004);
   }
   quad(mid-half,mid+half,glassBottom,glassBottom,band,band,palette.frame);
   // Reuse the sill extrusion for a shallow raised center stile. Keep it
   // inside the mapped bay and clear of the sill/header; no new collision.
   // Soften the full-height exposed corners with a 4 mm chamfer. This is
   // generic hardware, not a measured Seattle frame profile.
   metalProjection(mid-half+.003,mid+half-.003,glassBottom+.015,hardwareTop-.015,.060,palette.stileDepth,1,0,0,.004);
   // Reuse the existing vertex-color gradient for a restrained shadow
   // under the upper trim, keeping the top flush with the common shell tint.
   // KAIST district-buildings.js uses masonry atlas mortar gaps.
   // A mapped brick shell gets a generic joint above the head flashing.
   // Partition the existing fascia plane without changing its envelope.
   if(p.shellMaterial==='brick'){
    const lower=band+.23,upper=lower+.012,mortar=[.291,.245,.205];
    // Extend the existing masonry atlas-inspired joint pattern across the
    // whole fascia. Stagger alternate courses by half a brick, maintaining
    // the global wall stations even when a bay is hidden. These dimensions
    // are generic art, not measurements from Seattle imagery.
    const shadeAt=y=>header.map(v=>v*(.88+.12*Math.min(1,(y-band)/.23)));
    function brickCourse(y0,y1,phase){
     let station=l;
     const brick=(a,b)=>quad(a,b,y0,y0,y1,y1,header,shadeAt(y0),shadeAt(y1));
     for(let k=Math.floor((l-phase)/.2);k*.2+phase-.006<r;k++){
      const center=k*.2+phase;
      const left=Math.max(l,center-.006),right=Math.min(r,center+.006);
      if(right-left<=1e-9)continue;
      if(left-station>1e-9)brick(station,left);
      quad(left,right,y0,y0,y1,y1,mortar);
      station=right;
     }
     if(r-station>1e-9)brick(station,r);
    }
    const firstBed=band+.11;
    brickCourse(band,firstBed,0);
    quad(l,r,firstBed,firstBed,firstBed+.012,firstBed+.012,mortar);
    brickCourse(firstBed+.012,lower,.1);
    quad(l,r,lower,lower,upper,upper,mortar);
    brickCourse(upper,top,0);
   }else quad(l,r,band,band,top,top,header,header.map(v=>v*.88),header);
   // Close the 35 mm gap between the overlay and its existing support wall.
   // The cap is flush with the facade top and never extends beyond the
   // existing frontage envelope. Adjacent bays meet without overlapping.
   const cap=[point(l,0),point(r,0),point(r),point(l)];
   for(const j of reverse?[0,1,2,0,2,3]:[0,2,1,0,3,2]){
    materialIndices[0].push(positions.length/3);
    positions.push(cap[j][0],top,cap[j][1]);colors.push(...headerReturn);
   }
   // A shallow metal head flashing gives the upper fascia a real shadow line.
   // Inset ends avoid adjacent bay caps; stay inside the existing 75 mm envelope.
   // Shade only the sheltered underside of the existing metal head flashing.
   // Bevel the exposed lip by 4 mm, keeping the rear attachment and depth.
   // Pitch the top flashing 6 mm toward the street, using the same
   // generic rain-shedding profile as the existing sill. Rear edge stays fixed.
   // Residential head flashing follows each individual masonry opening, not the full shop bay.
   metalProjection(windowL+.025,windowR-.025,band+.10,band+.18,.065,palette.headDepth,.78,.006,.004);
   rendered.set(i,{l,r,lowL:samples[0].y,lowR:samples.at(-1).y});
   if(!ids.includes(p.id))ids.push(p.id);
  }
  // Close only exposed ends of successfully rendered runs (including bays
  // skipped for insufficient height). Adjacent bays need no internal cap.
  for(const [i,bay] of rendered){
   for(const [side,u,low] of [[-1,bay.l,bay.lowL],[1,bay.r,bay.lowR]]){
    if(rendered.has(i+side))continue;
    const [bx,bz]=point(u,0),[fx,fz]=point(u);
    const corners=[[bx,low,bz],[fx,low,fz],[fx,top,fz],[bx,top,bz]];
    const nx=-(fz-bz)*(top-low),nz=(fx-bx)*(top-low);
    const flip=(nx*dx+nz*dz)*side<0;
    for(const j of flip?[0,2,1,0,3,2]:[0,1,2,0,2,3]){
     materialIndices[0].push(positions.length/3);// Match the adjacent fascia cap at the top; preserve the darker plinth edge.
     // Apartment returns inherit their masonry plinth tint rather than a retail kickplate.
     // Keep the existing vertex-color interpolation and material batch.
     positions.push(...corners[j]);colors.push(...(j<2?(p.residential?plinthLow:palette.sideReturn):headerReturn));
    }
   }
  }
 }
 return {positions,colors,ids,materialIndices};
}

// Preserve Three.js r160's reserved primitive-restart index (65535).
// Allocate the final grouped index stream once, without flat()/map() arrays.
export function groupedStorefrontIndices(groups,remap,vertexCount){
 const Index=vertexCount<=65535?Uint16Array:Uint32Array;
 const indices=new Index(groups.reduce((total,group)=>total+group.length,0));
 let cursor=0;
 for(const group of groups)for(const i of group)indices[cursor++]=remap[i];
 return indices;
}

export function addStorefronts(T,scene,world,height,grid,batchedIds,skyUniforms=null){
 return buildStorefrontMesh(T,scene,planStorefronts(world,batchedIds),height,grid,skyUniforms);
}
function buildStorefrontMesh(T,scene,plans,height,grid,skyUniforms){
 const data=storefrontVertices(plans,height,grid);
 if(!data.ids.length)return {count:0,mesh:null,ids:[]};
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));
 g.computeVertexNormals();
 // The planner emits triangle soup so its outward winding remains easy to test.
 // Weld only identical Float32 position, normal and color tuples. Preserve
 // hard metal edges, material seams, and the exact existing triangle order.
 const attrs=['position','normal','color'].map(name=>g.getAttribute(name).array);
 const [position,normal,color]=attrs;
 const lookup=new Map(),remap=new Uint32Array(position.length/3),unique=[[],[],[]];
 // Read the existing Float32 streams directly. Avoid allocating subarray
 // views, nine-element tuples and slices for every input vertex.
 for(let i=0,j=0;i<position.length;i+=3,j++){
  const x=position[i],y=position[i+1],z=position[i+2];
  const nx=normal[i],ny=normal[i+1],nz=normal[i+2];
  const r=color[i],gr=color[i+1],b=color[i+2];
  const key=`${x},${y},${z},${nx},${ny},${nz},${r},${gr},${b}`;
  let id=lookup.get(key);
  if(id===undefined){
   id=unique[0].length/3;lookup.set(key,id);
   unique[0].push(x,y,z);unique[1].push(nx,ny,nz);unique[2].push(r,gr,b);
  }
  remap[j]=id;
 }
 ['position','normal','color'].forEach((name,k)=>g.setAttribute(name,new T.Float32BufferAttribute(unique[k],3)));
 g.computeBoundingSphere();
 // Group indices by surface, not by bay: at most three draw calls for the district.
 // Opaque glazing avoids showing the solid original wall through transparent glass.
 g.setIndex(new T.BufferAttribute(groupedStorefrontIndices(data.materialIndices,remap,unique[0].length/3),1));
 let start=0;
 data.materialIndices.forEach((indices,i)=>{if(indices.length)g.addGroup(start,indices.length,i);start+=indices.length;});
 const materials=[{roughness:.85,metalness:0},{roughness:.36,metalness:.45},{roughness:.22,metalness:0}]
  .map(p=>new T.MeshStandardMaterial({...p,vertexColors:true,side:T.DoubleSide}));
 // Share the exact live sky uniform objects with the existing UW building
 // batches. All three groups are opaque MeshStandardMaterials, including
 // the illustrative glass; no new shader or light is introduced.
 for(const material of materials)SeattleSky.bindTerrainCloudShadow?.(T,material,skyUniforms);
 const mesh=new T.Mesh(g,materials);
 mesh.name='The Ave OSM street-facing frontage detail';scene.add(mesh);
 return {count:data.ids.length,mesh,ids:data.ids};
}

// Safe integration adapter: use the full validated NAVD88 grid, not
// makeTerrain().grid (which intentionally omits its origin). The runtime
// height callback remains authoritative for terrain and wall placement.
// Three.js can replace BufferAttributes or change draw ranges/groups without
// replacing the BufferGeometry object. Retain a lightweight render lease so
// integration cannot mistake a clipped or re-uploaded overlay for the original.
function overlayRenderState(geometry){
 const buffers=['position','normal','color'].map(name=>geometry.getAttribute(name));
 buffers.push(geometry.getIndex());
 return {
  buffers:buffers.map(attribute=>[attribute,attribute?.array,attribute?.version,attribute?.count,attribute?.itemSize,attribute?.normalized]),
  groups:geometry.groups.map(({start,count,materialIndex})=>[start,count,materialIndex]),
  range:[geometry.drawRange.start,geometry.drawRange.count]
 };
}
function sameOverlayRenderState(geometry,previous){
 const current=overlayRenderState(geometry);
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 return same(current.range,previous.range)&&
  current.groups.length===previous.groups.length&&current.groups.every((g,i)=>same(g,previous.groups[i]))&&
  current.buffers.every((b,i)=>same(b,previous.buffers[i]));
}
// The shared DEM must draw a filled visible surface, not just triangle
// edges or fully transparent fragments. Match Three.js material semantics:
// opacity affects visibility in this check only when blending is enabled.
export function supportsSolidTerrainMaterial(material){
 return !!material&&!Array.isArray(material)&&material.visible!==false&&
  material.colorWrite!==false&&material.wireframe!==true&&
  !(material.transparent===true&&material.opacity<=0);
}
const surveyedMounts=new WeakMap();
export function mountSurveyedStorefronts(T,scene,world,terrain,dem,batchedIds,skyUniforms=null){
 const previous=surveyedMounts.get(scene);
 // A caller can group an existing overlay below this scene. It is no
 // longer our direct child, but it is still rendered here. Do not build
 // a duplicate or change the caller-owned mesh; detach/release it first.
 if(previous?.result.mesh.parent!==scene){
  for(let parent=previous?.result.mesh.parent;parent;parent=parent.parent){
   if(parent===scene)return {count:0,mesh:null,ids:[]};
  }
 }
 // A rejected revalidation must not leave stale geometry visible. Preserve
 // caller ownership of disposal and restore only the visibility we changed.
 const empty=()=>{
  if(previous?.result.mesh.parent===scene&&!previous.suspended){
   previous.wasVisible=previous.result.mesh.visible;
   previous.suspended=true;
   previous.result.mesh.visible=false;
  }
  return {count:0,mesh:null,ids:[]};
 };
 // A surveyed mount is a production overlay, unlike the standalone planner.
 // Require explicit batch membership to avoid decorating replacement landmarks.
 if(!(batchedIds instanceof Set)||!batchedIds.size)return empty();
 const g=dem?.grid,summary=terrain?.grid;
 const same=(a,b,n)=>{
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==n||b.length!==n)return false;
  for(let i=0;i<n;i++)if(!Number.isFinite(a[i])||a[i]!==b[i])return false;
  return true;
 };
 if(!g||!summary||typeof terrain.height!=='function'||g.verticalDatum!=='NAVD88'||
    !same(world?.origin,dem.origin,2)||!same(world?.bounds,dem.bounds,4)||
    !Number.isInteger(g.nx)||!Number.isInteger(g.nz)||g.nx<2||g.nz<2||
    ![g.x,g.z,g.dx,g.dz].every(Number.isFinite)||g.dx<=0||g.dz<=0||
    !['nx','nz','dx','dz'].every(k=>g[k]===summary[k]))return empty();
 // Match the rendered terrain buffer's extent and orientation to the full
 // grid. The tolerance accounts for Float32 mesh coordinates.
 // Shared makeTerrain() adds its baked DEM mesh directly to this scene.
 // Local buffer agreement alone is insufficient if the terrain is moved,
 // scaled, rotated, detached or parented elsewhere. Check the actual local
 // matrix that will be used by Three.js (including manual matrix mode).
 const identityInScene=object=>{
  if(!object||object.parent!==scene||object.matrixWorldAutoUpdate===false)return false;
  if(object.matrixAutoUpdate)object.updateMatrix();
  const elements=object.matrix.elements;
  for(let i=0;i<16;i++)if(elements[i]!==((i%5===0)?1:0))return false;
  return true;
 };
 const ground=terrain.ground;
 // The shared DEM is a single-material mesh. A hidden mesh or material
 // must suspend the frontage too, even if its CPU buffers still agree.
 // A material array uses geometry groups, while the shared ground has none.
// A missing or depth-only material also cannot draw its visible support.
 if(!identityInScene(ground)||ground.visible===false||!supportsSolidTerrainMaterial(ground.material))return empty();
 // Match camera visibility to the supporting terrain. Three.js layers are
 // bit masks, including signed bit 31; a zero mask renders in no camera.
 const groundMask=ground.layers?.mask;
 if(!Number.isInteger(groundMask)||groundMask===0)return empty();
 // The overlay also uses baked Seattle coordinates. A caller may move it
 // independently of the validated terrain between integration retries.
 // Never return a displaced overlay as an aligned surveyed mount.
 if(previous?.result.mesh.parent===scene){
  const mesh=previous.result.mesh;
  // The integration caller can replace render resources on the same mesh.
  // Do not certify foreign geometry/materials as the surveyed overlay.
  if(!identityInScene(mesh)||mesh.layers.mask!==groundMask||mesh.geometry!==previous.geometry||
     !sameOverlayRenderState(mesh.geometry,previous.renderState)||
     !Array.isArray(mesh.material)||mesh.material.length!==previous.materials.length||
     previous.materials.some((material,i)=>mesh.material[i]!==material))return empty();
 }
 const pos=terrain.ground?.geometry?.getAttribute('position');
 const index=terrain.ground?.geometry?.getIndex();
 if(!pos||pos.count!==g.nx*g.nz||!index||index.count!==6*(g.nx-1)*(g.nz-1))return empty();
 // The indexed terrain can be clipped by Three.js without changing either
 // buffer. Only mount where all supporting DEM triangles will be drawn.
 const range=ground.geometry.drawRange;
 if(!range||!Number.isSafeInteger(range.start)||range.start<0||range.start%3!==0||
    !(range.count===Infinity||(Number.isSafeInteger(range.count)&&range.count>=0)))return empty();
 const drawEnd=Math.min(index.count,range.start+range.count);
 const matches=(i,x,z)=>Math.abs(pos.getX(i)-x)<.001&&Math.abs(pos.getZ(i)-z)<.001;
 if(!matches(0,g.x,g.z)||!matches(g.nx-1,g.x+g.dx*(g.nx-1),g.z)||
    !matches(g.nx*(g.nz-1),g.x,g.z+g.dz*(g.nz-1))||
    !matches(pos.count-1,g.x+g.dx*(g.nx-1),g.z+g.dz*(g.nz-1)))return empty();
 // Integration can retry startup hooks on the same scene. Do not stack
 // identical geometry (z-fighting and extra draw calls), or silently reuse
 // an overlay belonging to a different terrain or world instance.
 const mounted=previous?.result.mesh.parent===scene;
 if(mounted&&!(previous.world===world&&previous.terrain===terrain&&previous.dem===dem&&
    previous.height===terrain.height&&previous.wet===terrain.wet&&previous.ground===terrain.ground&&
    previous.skyUniforms===skyUniforms&&
    previous.position===pos&&previous.positionVersion===pos.version&&
    previous.index===index&&previous.indexVersion===index.version))return empty();
 // Even unchanged references can have invalid in-place terrain edits. Recheck
 // the touched cells before returning a cached overlay; never add a second mesh.
 // Verify every DEM cell touched by the supporting wall and its shallow
 // frontage envelope, not only the endpoints and building center. Split
 // long/diagonal walls into half-cell segments to keep this conservative
 // rectangular cell coverage local. The largest projection is 75 mm.
 const plans=planStorefronts(world,batchedIds);
 // The source object can be edited in place by an OSM reload. Snapshot
 // the actual render plan, not its object identity or only its IDs: a
 // changed bay, wall, height or material must not resurrect stale geometry.
 const planKey=JSON.stringify(plans);
 if(mounted&&previous.planKey!==planKey)return empty();
 if(!Array.isArray(g.heights)||g.heights.length!==pos.count)return empty();
 const checked=new Set(),checkedCells=new Set(),surveyedHeights=[];
 const checkCell=(ix,iz)=>{
  const k=iz*(g.nx-1)+ix;
  if(checkedCells.has(k))return true;
  checkedCells.add(k);
  // Match the shared Three.js PlaneGeometry topology, not just DEM nodes.
  // A flipped cell diagonal can render a different height from triangleHeight
  // even when the position buffer and CPU sampler agree perfectly.
  const nw=iz*g.nx+ix,ne=nw+1,sw=nw+g.nx,se=sw+1,offset=k*6;
  if(offset<range.start||offset+6>drawEnd)return false;
  const expectedIndices=[nw,sw,ne,sw,se,ne];
  for(let i=0;i<6;i++)if(index.getX(offset+i)!==expectedIndices[i])return false;
  // Node values alone cannot distinguish bilinear interpolation or the
  // opposite diagonal from the shared terrain triangle sampler.
  for(const [a,b] of [[1/3,1/3],[2/3,2/3],[.5,.5]]){
   const x=g.x+(ix+a)*g.dx,z=g.z+(iz+b)*g.dz;
   const expected=triangleHeight(g,g.heights,x,z);
   if(terrain.wet?.(x,z)||!(Math.abs(terrain.height(x,z)-expected)<.001))return false;
  }
  return true;
 };
 const checkArea=points=>{
  const u=points.map(([x])=>(x-g.x)/g.dx),v=points.map(([,z])=>(z-g.z)/g.dz);
  if(![...u,...v].every(Number.isFinite)||Math.min(...u)<0||Math.min(...v)<0||
     Math.max(...u)>g.nx-1||Math.max(...v)>g.nz-1)return false;
  const i0=Math.min(g.nx-2,Math.floor(Math.min(...u))),i1=Math.min(g.nx-2,Math.floor(Math.max(...u)));
  const j0=Math.min(g.nz-2,Math.floor(Math.min(...v))),j1=Math.min(g.nz-2,Math.floor(Math.max(...v)));
  for(let iz=j0;iz<=j1+1;iz++)for(let ix=i0;ix<=i1+1;ix++){
   const k=iz*g.nx+ix;
   if(checked.has(k))continue;
   checked.add(k);
   const px=g.x+ix*g.dx,pz=g.z+iz*g.dz,expected=g.heights[k];
   if(!matches(k,px,pz)||!Number.isFinite(expected)||
      terrain.wet?.(px,pz)||
      !(Math.abs(pos.getY(k)-expected)<.001)||
      !(Math.abs(terrain.height(px,pz)-expected)<.001))return false;
   surveyedHeights.push(k,expected);
  }
  for(let iz=j0;iz<=j1;iz++)for(let ix=i0;ix<=i1;ix++)if(!checkCell(ix,iz))return false;
  return true;
 };
 for(const plan of plans){
  if(!checkArea([plan.center]))return empty();
  // The shared shell's level foundation depends on the entire perimeter,
  // including the back of the building. Validate and snapshot the cells
  // actually sampled by the shared helper, without hashing the whole DEM.
  let supportValid=true;
  const support=footprintFoundation(plan.footprint,(x,z)=>{
   const value=terrain.height(x,z);
   if(!checkArea([[x,z]])||!(Math.abs(value-triangleHeight(g,g.heights,x,z))<.001))supportValid=false;
   return value;
  });
  if(!supportValid||!Number.isFinite(support))return empty();
  const steps=Math.ceil(plan.len/(Math.min(g.dx,g.dz)/2));
  const at=(f,offset)=>[plan.a[0]+(plan.q[0]-plan.a[0])*f+plan.n[0]*offset,
    plan.a[1]+(plan.q[1]-plan.a[1])*f+plan.n[1]*offset];
  for(let j=0;j<steps;j++){
   const l=j/steps,r=(j+1)/steps;
   if(!checkArea([at(l,0),at(r,0),at(l,.075),at(r,.075)]))return empty();
  }
 }
 // A coherent same-object DEM edit can pass every agreement check yet
 // leave the previous geometry at its old elevations. Snapshot only the
 // touched nodes and grid transform, not the entire Seattle raster.
 const surveyKey=JSON.stringify([g.x,g.z,g.dx,g.dz,g.nx,g.nz,surveyedHeights]);
 if(mounted){
  if(previous.surveyKey!==surveyKey)return empty();
  if(previous.suspended){
   previous.result.mesh.visible=previous.wasVisible;
   previous.suspended=false;
  }
  return previous.result;
 }
 const result=buildStorefrontMesh(T,scene,plans,terrain.height,g,skyUniforms);
 if(result.mesh)result.mesh.layers.mask=groundMask;
 if(result.mesh)surveyedMounts.set(scene,{world,terrain,dem,skyUniforms,height:terrain.height,wet:terrain.wet,ground:terrain.ground,
  position:pos,positionVersion:pos.version,index,indexVersion:index.version,planKey,surveyKey,result,
  geometry:result.mesh.geometry,renderState:overlayRenderState(result.mesh.geometry),materials:result.mesh.material.slice()});
 return result;
}

// Release only the surveyed overlay owned by this scene. Integration can
// explicitly rebuild after a coherent world/DEM reload without leaking GPU
// resources or touching the shared building batches or other scene objects.
// A mesh detached or reparented by the caller remains the caller's responsibility.
export function releaseSurveyedStorefronts(scene){
 const previous=surveyedMounts.get(scene);
 if(!previous)return false;
 const mesh=previous.result.mesh;
 // Do not forget a grouped overlay that is still rendered in this scene.
 // The caller owns its parent, so detach it before releasing or rebuilding.
 if(mesh.parent!==scene){
  for(let parent=mesh.parent;parent;parent=parent.parent)if(parent===scene)return false;
  surveyedMounts.delete(scene);
  return false;
 }
 surveyedMounts.delete(scene);
 scene.remove(mesh);
 // Dispose the resources we created, not replacements attached by a caller.
 previous.geometry.dispose();
 for(const material of previous.materials)material.dispose();
 return true;
}
