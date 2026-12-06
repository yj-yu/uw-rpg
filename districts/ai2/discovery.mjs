// Ai2 district adapter for systems/progression.js and the existing campus journal.
// Way IDs from UW data/world.json (main 6e9f1eb), © OpenStreetMap contributors.
// https://www.openstreetmap.org/way/163631482 ; https://www.openstreetmap.org/way/163631468 ; https://www.openstreetmap.org/way/66775791 ; https://www.openstreetmap.org/way/607520191
// https://kingcounty.gov/en/dept/dnrp/nature-recreation/parks-recreation/king-county-parks/trails/leafline-trails/burke-gilman
// https://www.weberthompson.com/ai-research-institute-northlake-commons/
// Original adapter only: no upstream source copied, no new XP, UI or storage system.
import {DISTRICT_JOBS} from '../../systems/progression.js';
const sites = [
  {ids:[163631482,163631468], road:'Burke-Gilman Trail', name:'Ai2 Research Walk — Burke-Gilman Trail', highway:'cycleway', story:'Map a commuting corridor. Follow the former railway trail and record how a shared route connects research and campus life.', source:'https://kingcounty.gov/en/dept/dnrp/nature-recreation/parks-recreation/king-county-parks/trails/leafline-trails/burke-gilman'},
  {ids:[66775791], road:'Waterway 15 Path', name:'Ai2 Research Walk — Waterway 15', highway:'footway', story:'Collect a virtual shoreline observation. Compare mapped water and land elevation without assuming an underwater depth.', source:'https://www.openstreetmap.org/way/66775791'},
  // Unnamed mapped public sidewalk between the trail and waterfront.
  {ids:[607520191], road:null, name:'Ai2 Research Walk — Northlake Sidewalk', highway:'footway', footway:'sidewalk', story:'Practice reproducible research: visit the mapped sidewalk, note the route, and distinguish observations from assumptions. Ai2 develops open AI research in Seattle.', source:'https://allenai.org/about'}
];
const point = p => Array.isArray(p) && p.length===2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
// Sparse arrays can occur in partially assembled runtime map data. Array.every
// skips holes, so explicitly verify each indexed node before walking a way.
const mappedPoints = p => Array.isArray(p) && p.length>=2 && Array.from(p).every(point);
// Only public through-access is eligible for a discovery walk. Unknown or
// restricted explicit access tags fail closed; an untagged footway is allowed.
const publicAccess = v => v==null || ['yes','designated','permissive','public'].includes(v);
const publicFoot = v => v==null || ['yes','designated','permissive'].includes(v);
// A static exploration checkpoint cannot model timed or seasonal closures.
// Do not assume a path is open merely because its foot access is public.
const unavailableWalk = t =>
  (t.opening_hours!=null && t.opening_hours!=='24/7') ||
  (t.seasonal!=null && t.seasonal!=='no') ||
  t.smoothness==='impassable' || t.status==='closed' ||
  (t.construction!=null && t.construction!=='no') ||
  // A stale highway tag can coexist with an OSM lifecycle marker. A static
  // research walk must not route onto a proposed or retired facility.
  // https://wiki.openstreetmap.org/wiki/Lifecycle_prefix
  ['construction','disused','abandoned','proposed','planned','demolished','removed','razed','destroyed','was'].some(k=>
    (t[k]!=null && t[k]!=='no') || Object.hasOwn(t,k+':highway'));
const directionalAccess = t => Object.keys(t).some(k=>/^(foot|access):(forward|backward)(:|$)/.test(k));
// A conditional tag whose value is missing or malformed is not proof of
// unrestricted access. The static game does not evaluate any such schedules.
const conditionalAccess = t => Object.keys(t).some(k=>/^(foot|access):conditional(:|$)/.test(k));
// Number('') and Number(' ') are zero, but missing/ambiguous mapped level
// values do not establish ground-level access. Allow explicit numeric zero.
const groundLevel = v => v==null || v===0 || (typeof v==='string' && /^[+-]?0+(?:\.0+)?$/.test(v));
// The shared terrain renderer cannot establish grade-separated or indoor
// pedestrian connectivity. Keep discovery checkpoints off mapped crossings,
// fords, indoor/area routes, and directional pedestrian ways. Ordinary bicycle
// or vehicle one-way tags do not imply a pedestrian restriction.
const nonGroundWalk = t => ['bridge','tunnel','ford','indoor','area','crossing_link'].some(k=>t[k]!=null && t[k]!=='no') ||
  !groundLevel(t.level) || !groundLevel(t.layer) ||
  ['underground','overground','underwater','roof'].includes(t.location) ||
  t.footway==='crossing' || t.cycleway==='crossing' || t.crossing!=null ||
  ['oneway:foot','foot:oneway'].some(k=>t[k]!=null && t[k]!=='no') ||
  Object.keys(t).some(k=>/^(oneway:foot|foot:oneway):conditional$/.test(k));
// The shared blocked() only checks water and map bounds at its center, not
// at the requested collision radius. Probe the surrounding player clearance
// too, without inventing shoreline geometry or another collision engine.
function clearCheckpoint(p, blocked) {
  if (blocked(p.x,p.z,1)) return false;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    if(blocked(p.x+Math.cos(a),p.z+Math.sin(a),1)) return false;
  }
  return true;
}
// Require a sampled six-metre approach along the mapped way, in at least
// one direction. Follow bends and short segments rather than cutting across
// water or buildings. This is local clearance, not a full routing guarantee.
// A gameplay threshold, not a surveyed path grade or accessibility rating.
// Use the live DEM triangle sampler, never a fabricated flat fallback.
const maxApproachGrade=.25;
// Half-metre samples reduce the chance of averaging out a short steep rise
// and fall across a DEM triangle boundary. This is not a survey guarantee.
const approachSampleSpacing=.5;
function validatedApproach(p, points, blocked, height, direction) {
  let x=p.x,z=p.z,remaining=6,previous=height(x,z),maxGrade=0;
  if(!Number.isFinite(previous))return null;
  const checkpointElevation=previous, route=[[x,z]];
  // Retain the exact validated DEM samples for a future journal profile.
  // Distances are along the mapped polyline, not the entry chord.
  const samples=[{distanceFromCheckpoint:0,xz:[x,z],elevation:previous}];
  // Sampling runs from checkpoint outward; accumulate the reversed walking
  // direction (entry to checkpoint). These are sampled, not surveyed totals.
  let ascent=0,descent=0,maxUphill=0,maxDownhill=0;
  let last=route[0];
  for(let i=direction>0?p.segment:p.segment-1;i>=0&&i<points.length;i+=direction){
    const [bx,bz]=points[i], length=Math.hypot(bx-x,bz-z);
    if(length<1e-9)continue;
    const travel=Math.min(length,remaining), steps=Math.ceil(travel/approachSampleSpacing);
    for(let j=1;j<=steps;j++){
      const f=(travel*j/steps)/length;
      const sample={x:x+(bx-x)*f,z:z+(bz-z)*f};
      if(!clearCheckpoint(sample,blocked))return null;
      const y=height(sample.x,sample.z);
      if(!Number.isFinite(y))return null;
      const walkingRise=previous-y;
      const walkingGrade=walkingRise/(travel/steps);
      // Use a dimensionless rounding tolerance: a fixed height allowance
      // can admit a very steep grade on a short mapped segment.
      if(!Number.isFinite(walkingGrade)||Math.abs(walkingGrade)>maxApproachGrade+1e-8)return null;
      maxGrade=Math.max(maxGrade,Math.abs(walkingGrade));
      maxUphill=Math.max(maxUphill,walkingGrade);
      maxDownhill=Math.max(maxDownhill,-walkingGrade);
      ascent+=Math.max(0,walkingRise);
      descent+=Math.max(0,-walkingRise);
      previous=y;
      last=[sample.x,sample.z];
      samples.push({distanceFromCheckpoint:6-remaining+travel*j/steps,xz:last,elevation:y});
    }
    // Keep mapped bends and the actual final sample, not a straight-line
    // shortcut. Return the route in walking order, entry to checkpoint.
    route.push(last);
    remaining-=travel;
    if(remaining<=1e-9)return {maxGrade,entryElevation:previous,netRise:checkpointElevation-previous,ascent,descent,maxUphill,maxDownhill,points:route.reverse(),samples,walkingWayDirection:-direction};
    x=bx;z=bz;
  }
  return null;
}
// Both independent entries share the same walking-order summary. Retain
// the final mapped leg, not just the entry-to-checkpoint chord.
function summarizeApproach(g) {
  const roundMetre=signedDecimetres;
  const route=g.points, entry=route[0], end=route.at(-1);
  const previous=route.slice(0,-1).reverse().find(q=>Math.hypot(end[0]-q[0],end[1]-q[1])>1e-6);
  return {
    points:route,
    entryElevationMetres:roundMetre(g.entryElevation),
    netRiseMetres:roundMetre(g.netRise),
    sampledAscentMetres:roundMetre(g.ascent),
    sampledDescentMetres:roundMetre(g.descent),
    entryChordMetres:roundMetre(Math.hypot(end[0]-entry[0],end[1]-entry[1])),
    arrivalBearingDegrees:previous?
      (Math.round(Math.atan2(end[0]-previous[0],previous[1]-end[1])*180/Math.PI)+360)%360:null
  };
}
// Walking order, with chainage measured from the validated entry. Keep the
// profile separate from the compact map polyline and report model values only.
// Journal ranges round the original samples directly to decimetres.
// Rounding the millimetre profile first can cross a half-decimetre boundary.
function elevationRange(g) {
  const elevations=g.samples.map(s=>s.elevation);
  return {minimumMetres:signedDecimetres(Math.min(...elevations)),maximumMetres:signedDecimetres(Math.max(...elevations))};
}
function summarizeProfile(g) {
  const round=v=>Math.round(v*1000)/1000 || 0;
  return g.samples.slice().reverse().map((s,i,a)=>({
    distanceMetres:i===0?0:i===a.length-1?6:round(6-s.distanceFromCheckpoint),
    xz:s.xz.slice(),
    modelElevationMetres:round(s.elevation)
  }));
}
// Locate the steepest interval using unrounded, validated samples in walking order.
function steepestSection(g) {
  const samples=g.samples.slice().reverse();
  let best=null, magnitude=0;
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i],length=a.distanceFromCheckpoint-b.distanceFromCheckpoint;
    if(length<=1e-9)continue;
    const grade=(b.elevation-a.elevation)/length*100;
    if(!Number.isFinite(grade)||Math.abs(grade)<=magnitude+1e-8)continue;
    magnitude=Math.abs(grade);
    best={a,b,grade};
  }
  if(!best||Math.round(magnitude*10)===0)return null;
  const round=v=>Math.round(v*1000)/1000||0;
  return {startDistanceMetres:round(6-best.a.distanceFromCheckpoint),
    endDistanceMetres:round(6-best.b.distanceFromCheckpoint),
    startXZ:best.a.xz.slice(),endXZ:best.b.xz.slice(),
    signedGradePercent:signedDecimetres(best.grade)};
}
export function ai2DiscoveryTargets(world, blocked, height, reserved=[]) {
  // The demo world is not geographic. The collision callback must be the shared
  // live one (terrain.wet + buildings + bounds), after build() completes.
  if (world?.origin?.[0]!==-122.308 || world.origin[1]!==47.655 ||
      !Array.isArray(world.roads) || typeof blocked!=='function' || typeof height!=='function') return [];
  // The shared progression engine awards every landmark within 24m. Keep
  // new checkpoints more than two reward radii from existing landmarks, too,
  // so visiting a nearby building cannot also complete this research walk.
  const occupied=reserved.filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.z));
  const result=[];
  for (const site of sites) {
    if(reserved.some(q=>q?.name===site.name))continue;
    // OSM can split or retag a trail. Keep the primary way first to preserve
    // existing checkpoints; only try independently verified same-name ways
    // if no safe primary candidate exists. The saved discovery name is stable.
    for (const wayId of site.ids) {
      const matches=world.roads.filter(r=>r && String(r.id)===String(wayId));
      if(matches.length!==1)continue;
      const r=matches[0], t=r.tags||{};
      if((t.name??null)!==site.road || t.highway!==site.highway || (site.footway && t.footway!==site.footway) || !publicAccess(t.access) || !publicFoot(t.foot) || directionalAccess(t) || conditionalAccess(t) ||
          (site.highway==='cycleway' && !['yes','designated','permissive'].includes(t.foot)) ||
          nonGroundWalk(t) || unavailableWalk(t) ||
          !mappedPoints(r.points)) continue;
      const candidates=[], fallback=[];
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1], b=r.points[i], length=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if(!Number.isFinite(length)||length<.5)continue;
        // Sample on the mapped centerline, not a guessed shoreline or building center.
        // Canonicalize segment orientation so an OSM way reversal does not move
        // a checkpoint, including ties and obstructed midpoints. Retain the
        // original segment index for the live approach traversal.
        const [start,end]=a[0]<b[0] || (a[0]===b[0] && a[1]<=b[1])?[a,b]:[b,a];
        const candidate=(f,priority)=>({x:start[0]+(end[0]-start[0])*f,z:start[1]+(end[1]-start[1])*f,length,segment:i,priority});
        for(const f of [.5,.25,.75]) candidates.push(candidate(f,f===.5?0:1));
        // Retain all preferred checkpoints for stable saves. Only when every
        // preferred sample fails, search the rest of the real centerline at
        // roughly four-metre intervals (bounded for malformed long segments).
        const divisions=Math.min(256,Math.ceil(length/4));
        for(let j=1;j<divisions;j++){
          const f=j/divisions;
          if(f!==.25&&f!==.5&&f!==.75)fallback.push(candidate(f,2));
        }
      }
      const order=(a,b)=>b.length-a.length || a.priority-b.priority || a.x-b.x || a.z-b.z;
      const eligible=p=>{
        if(!occupied.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>48) ||
           !result.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>48) || !clearCheckpoint(p,blocked))return false;
        // Report the gentler of the two independently validated approaches.
        // This is invariant to OSM way reversal; null means no safe approach.
        const approaches=[validatedApproach(p,r.points,blocked,height,1),validatedApproach(p,r.points,blocked,height,-1)].filter(g=>g!==null);
        if(!approaches.length)return false;
        // Ties use the entry coordinates, then the mapped route itself, so
        // reversing OSM node order cannot flip the suggested entry direction.
        approaches.sort((a,b)=>a.maxGrade-b.maxGrade || a.points[0][0]-b.points[0][0] || a.points[0][1]-b.points[0][1] || (JSON.stringify(a.points)<JSON.stringify(b.points)?-1:JSON.stringify(a.points)>JSON.stringify(b.points)?1:0));
        const [chosen,alternate]=approaches;
        const y=height(p.x,p.z);
        if(!Number.isFinite(y))return false;
        // Values describe the rendered dry-ground model, not a survey, water
        // depth or accessibility rating. The shared terrain loader validates NAVD88.
        p.observation={approachMetres:6,maxSampledGradePercent:Math.round(chosen.maxGrade*1000)/10,groundElevationMetres:signedDecimetres(y),
          maxSampledUphillGradePercent:Math.round(chosen.maxUphill*1000)/10 || 0,
          maxSampledDownhillGradePercent:Math.round(chosen.maxDownhill*1000)/10 || 0};
        // A local six-metre approach cue for the shared journal/map; not a
        // full route from the player, nor a surveyed accessibility claim.
        p.approach=summarizeApproach(chosen);
        // OSM incline is signed in node order. The validated samples walk
        // from entry toward the checkpoint, opposite the outward scan.
        const mappedIncline=inclinePercent(typeof t.incline==='string'?t.incline.trim():null);
        // The validated model mean is independent of mapper-supplied incline.
        p.modelMeanGradeEvidence={primaryWalkingPercent:meanWalkingGrade(chosen)};
        if(mappedIncline!==null){
          p.mappedInclineEvidence={primaryWalkingPercent:mappedIncline*chosen.walkingWayDirection||0};
          const difference=gradeDifference(chosen,mappedIncline);
          if(difference!==null)p.modelMinusMappedGradeEvidence={primaryPercentagePoints:difference};
        }
        p.approachProfile=summarizeProfile(chosen);
        p.approachElevationRange=elevationRange(chosen);
        p.approachSteepestSection=steepestSection(chosen);
        const entry=p.approach.points[0];
        // Preserve a second independently validated local entry when it is
        // genuinely distinct. Do not direct players across an untested chord.
        if(alternate){
          const e=alternate.points[0], dx=e[0]-p.x,dz=e[1]-p.z;
          if(Math.hypot(e[0]-entry[0],e[1]-entry[1])>=1 && Math.hypot(dx,dz)>=1){
            p.modelMeanGradeEvidence.alternativeWalkingPercent=meanWalkingGrade(alternate);
            if(p.mappedInclineEvidence){
              p.mappedInclineEvidence.alternativeWalkingPercent=mappedIncline*alternate.walkingWayDirection||0;
              const difference=gradeDifference(alternate,mappedIncline);
              if(p.modelMinusMappedGradeEvidence && difference!==null)
                p.modelMinusMappedGradeEvidence.alternativePercentagePoints=difference;
            }
            p.alternativeApproachProfile=summarizeProfile(alternate);
            p.alternativeApproachElevationRange=elevationRange(alternate);
            p.alternativeApproachSteepestSection=steepestSection(alternate);
            p.alternativeApproach={
              // Preserve the actual validated polyline for the existing map adapter.
              // The entry bearing alone cannot describe a bent approach.
              ...summarizeApproach(alternate),
              entryXZ:e.map(v=>Math.round(v*100)/100 || 0),
              entryBearingDegrees:(Math.round(Math.atan2(dx,-dz)*180/Math.PI)+360)%360,
              maxSampledGradePercent:Math.round(alternate.maxGrade*1000)/10 || 0,
              maxSampledUphillGradePercent:Math.round(alternate.maxUphill*1000)/10 || 0,
              maxSampledDownhillGradePercent:Math.round(alternate.maxDownhill*1000)/10 || 0
            };
          }
        }
        return true;
      };
      // Internal OSM vertices may be the only unreserved point at a bend.
      // Try them last so existing fractional checkpoints keep their position.
      // Do not use way endpoints, which can be incomplete or dead ends.
      const vertices=[];
      for(let i=1;i<r.points.length-1;i++){
        const [x,z]=r.points[i], a=r.points[i-1], b=r.points[i+1];
        const length=Math.max(Math.hypot(x-a[0],z-a[1]),Math.hypot(x-b[0],z-b[1]));
        if(Number.isFinite(length)&&length>=.5)vertices.push({x,z,length,segment:i,priority:3});
      }
      const p=candidates.sort(order).find(eligible) || fallback.sort(order).find(eligible) || vertices.sort(order).find(eligible);
      if(p){
        // Keep mapped attributes separate from DEM observations: OSM incline
        // is a way-level tag, not a measured grade at this checkpoint.
        const mapEvidence={url:'https://www.openstreetmap.org/way/'+wayId};
        for(const key of ['surface','width','incline','bicycle','foot','segregated']){
          if(typeof t[key]==='string' && t[key].trim())mapEvidence[key]=t[key].trim();
        }
        result.push({name:site.name,x:p.x,z:p.z,osmId:wayId,story:site.story,source:site.source,observation:p.observation,approach:p.approach,approachProfile:p.approachProfile,approachElevationRange:p.approachElevationRange,approachSteepestSection:p.approachSteepestSection,mapEvidence,modelMeanGradeEvidence:p.modelMeanGradeEvidence,...(p.mappedInclineEvidence?{mappedInclineEvidence:p.mappedInclineEvidence}:{}),...(p.modelMinusMappedGradeEvidence?{modelMinusMappedGradeEvidence:p.modelMinusMappedGradeEvidence}:{}),...(p.alternativeApproach?{alternativeApproach:p.alternativeApproach,alternativeApproachProfile:p.alternativeApproachProfile,alternativeApproachElevationRange:p.alternativeApproachElevationRange,alternativeApproachSteepestSection:p.alternativeApproachSteepestSection}:{})});break;
      }
    }
  }
  return result;
}
// Append once after the integration worker's landmark rebuild and before mountCampusUI.
// Pass the actual makeTerrain() result from systems/terrain.js, not game's height()
// wrapper: the latter returns 0 when the Seattle DEM fails to load. The shared
// terrain loader already validates the USGS/NAVD88 and NHD dataset; do not
// recreate it or enable field observations in the flat OSM/demo fallback.
// createProgress already holds this array by reference and persists visited names.
// Describe the existing rendered lake polygon, not a surveyed shoreline,
// live gauge reading, or bathymetry. Use its own NAVD88 level, not the
// terrain.waterLevel convenience value (which defaults to Lake Washington).
// The NHD importer clips polygons to world.bounds before simplification.
// A nearer shoreline might lie outside that crop. Only report a nearest
// boundary if it is strictly nearer than every edge of the loaded extent.
// Use the same local projection as tools/import_terrain.py (metre rounding
// there is 1 mm). This is a coverage guard, not a second shoreline model.
function projectedCoverage(world) {
  const bounds=world?.bounds, origin=world?.origin;
  if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||
     !Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite))return null;
  const [south,west,north,east]=bounds,[lon,lat]=origin;
  if(!(south>=-90&&north<=90&&west>=-180&&east<=180&&south<lat&&lat<north&&west<lon&&lon<east))return null;
  const scale=111320*Math.cos(lat*Math.PI/180);
  return [(west-lon)*scale,(lat-north)*110574,(east-lon)*scale,(lat-south)*110574];
}
function distanceToCoverageEdge(target, world) {
  const extent=projectedCoverage(world);
  if(!extent)return NaN;
  const [x0,z0,x1,z1]=extent;
  return Math.min(target.x-x0,x1-target.x,target.z-z0,z1-target.z);
}
// The renderer checks ring closure and distinct vertices. A degenerate ring
// can still have three collinear vertices, and must not be presented as a
// shoreline. Anchor the area calculation locally to avoid cancellation.
function hasBoundaryArea(ring) {
  if(!Array.isArray(ring)||ring.length<4||!Array.from(ring).every(point)||
     ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1]||
     new Set(ring.map(p=>p.join(','))).size<3)return false;
  const [x0,z0]=ring[0];
  let twiceArea=0;
  for(let i=1;i<ring.length;i++){
    const [ax,az]=ring[i-1],[bx,bz]=ring[i];
    twiceArea+=(ax-x0)*(bz-z0)-(bx-x0)*(az-z0);
  }
  // Only reject effectively zero area at the mapped millimetre scale.
  // This is not a full topology validator or a new hydrography model.
  return Number.isFinite(twiceArea)&&Math.abs(twiceArea)>2e-6;
}
// Reuse the exact ray-crossing predicate from systems/terrain.js for this
// evidence-only guard. Reject holes touching or crossing the outer boundary,
// including concave cutouts that the bounding box alone cannot detect.
// This is not a general polygon topology validator or a new water renderer.
const ring=(px,pz,p)=>{let yes=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>pz)!=(b[1]>pz)&&px<(b[0]-a[0])*(pz-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes};
function boundarySegmentsTouch(a,b,c,d) {
  if(Math.max(a[0],b[0])<Math.min(c[0],d[0]) || Math.max(c[0],d[0])<Math.min(a[0],b[0]) ||
     Math.max(a[1],b[1])<Math.min(c[1],d[1]) || Math.max(c[1],d[1])<Math.min(a[1],b[1]))return false;
  const side=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const u=side(a,b,c),v=side(a,b,d),s=side(c,d,a),t=side(c,d,b);
  return (u===0||v===0||Math.sign(u)!==Math.sign(v)) &&
         (s===0||t===0||Math.sign(s)!==Math.sign(t));
}
// Reuse the segment contact test for distinct holes. Nested, overlapping,
// or touching holes can create artificial internal shorelines when the
// shared renderer interprets all holes as independent dry islands.
function disjointHoles(a,b) {
  if(ring(a[0][0],a[0][1],b)||ring(b[0][0],b[0][1],a))return false;
  for(let i=1;i<a.length;i++){
    const p=a[i-1],q=a[i];
    if(p[0]===q[0]&&p[1]===q[1])continue;
    for(let j=1;j<b.length;j++){
      const r=b[j-1],s=b[j];
      if(r[0]===s[0]&&r[1]===s[1])continue;
      if(boundarySegmentsTouch(p,q,r,s))return false;
    }
  }
  return true;
}
function strictlyContainedHole(hole,outer) {
  if(hole.some(([x,z])=>!ring(x,z,outer)))return false;
  for(let i=1;i<hole.length;i++){
    const a=hole[i-1],b=hole[i];
    if(a[0]===b[0]&&a[1]===b[1])continue;
    for(let j=1;j<outer.length;j++){
      const c=outer[j-1],d=outer[j];
      if(c[0]===d[0]&&c[1]===d[1])continue;
      if(boundarySegmentsTouch(a,b,c,d))return false;
    }
  }
  return true;
}
// A nonzero signed area does not rule out a bow-tie or a self-touching
// shoreline. Reuse the existing segment predicate; skip only consecutive
// edges (including the closing pair), after collapsing adjacent duplicates.
function simpleBoundary(r) {
  if(!hasBoundaryArea(r))return false;
  const nodes=r.slice(0,-1).filter((p,i,a)=>!i||p[0]!==a[i-1][0]||p[1]!==a[i-1][1]);
  while(nodes.length>1&&nodes[0][0]===nodes.at(-1)[0]&&nodes[0][1]===nodes.at(-1)[1])nodes.pop();
  if(nodes.length<3)return false;
  const edges=nodes.map((a,i)=>{
    const b=nodes[(i+1)%nodes.length];
    return {a,b,i,minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0])};
  });
  // Adjacent edges may share their vertex, but cannot double back along
  // the same line. That would create a fictitious zero-width shoreline.
  for(let i=0;i<nodes.length;i++){
    const a=nodes[(i+nodes.length-1)%nodes.length],b=nodes[i],c=nodes[(i+1)%nodes.length];
    const ux=a[0]-b[0],uz=a[1]-b[1],vx=c[0]-b[0],vz=c[1]-b[1];
    if(ux*vz-uz*vx===0&&ux*vx+uz*vz>0)return false;
  }
  edges.sort((a,b)=>a.minX-b.minX);
  for(let i=0;i<edges.length;i++){
    const a=edges[i];
    for(let j=i+1;j<edges.length&&edges[j].minX<=a.maxX;j++){
      const b=edges[j],gap=Math.abs(a.i-b.i);
      if(gap===1||gap===nodes.length-1)continue;
      if(boundarySegmentsTouch(a.a,a.b,b.a,b.b))return false;
    }
  }
  return true;
}
// Round signed elevation differences symmetrically, including negative half-tenths.
// Use the same convention for shoreline, shared datum and peer comparisons.
const signedDecimetres = value => Math.sign(value)*Math.round(Math.abs(value)*10)/10 || 0;
// Compare the same validated dry approach samples with the existing model datum.
// Re-sample the unrounded heights at those coordinates, not the displayed profile.
// This is a range of sampled land elevations, not a flood or depth estimate.
function approachDatumRange(profile,height,level) {
  if(!Array.isArray(profile)||!profile.length)return null;
  const offsets=profile.map(s=>height(...s.xz)-level);
  if(!offsets.every(Number.isFinite))return null;
  return {minimumMetres:signedDecimetres(Math.min(...offsets)),
    maximumMetres:signedDecimetres(Math.max(...offsets))};
}
// Shared projection for the checkpoint and each validated walking sample.
function boundaryProjection(x,z,start,end) {
  const [ax,az]=start,[bx,bz]=end;
  const dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz;
  if(!Number.isFinite(len2)||len2===0)return null;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/len2));
  const px=ax+t*dx,pz=az+t*dz,d=Math.hypot(x-px,z-pz);
  return Number.isFinite(d)?{x:px,z:pz,d}:null;
}
// Distances are to the existing NHD polygon boundary, not a walkable route.
// A clipped extent or a sample inside mapped water cannot establish a dry
// local approach's boundary-distance range, even if a callback reports dry.
// Reuse the validated NHD polygons for inland datum notes as well as
// waterfront distance notes. A segment touching a mapped boundary cannot
// establish dry land, even when the runtime wet callback disagrees.
function mappedDryPoint(xz,lakes,segments) {
  const [x,z]=xz;
  return !lakes.some(lake=>ring(x,z,lake.outer)&&!lake.holes.some(h=>ring(x,z,h))) &&
    !segments.some(([a,b])=>boundarySegmentsTouch(xz,xz,a,b));
}
function mappedDryProfile(profile,lakes,segments) {
  if(!Array.isArray(profile)||!profile.length)return false;
  let previous=null;
  for(const {xz} of profile){
    if(!mappedDryPoint(xz,lakes,segments) ||
       (previous&&segments.some(([a,b])=>boundarySegmentsTouch(previous,xz,a,b))))return false;
    previous=xz;
  }
  return true;
}
function approachBoundaryRange(profile,lakes,segments,world) {
  if(!mappedDryProfile(profile,lakes,segments))return null;
  let minimum=Infinity,maximum=0,entryDistance=null,checkpointDistance=null;
  const observations=[];
  for(const sample of profile){
    const [x,z]=sample.xz;
    let d=Infinity;
    for(const [a,b] of segments){
      const q=boundaryProjection(x,z,a,b);
      if(q)d=Math.min(d,q.d);
    }
    const coverage=distanceToCoverageEdge({x,z},world);
    if(!Number.isFinite(d)||!Number.isFinite(coverage)||d<=1e-6||d+.002>=coverage)return null;
    minimum=Math.min(minimum,d);maximum=Math.max(maximum,d);
    observations.push({distance:d,chainage:sample.distanceMetres});
    if(entryDistance===null)entryDistance=d;
    checkpointDistance=d;
  }
  // Profiles are in walking order. Subtract unrounded distances so two
  // rounded endpoints cannot exaggerate or erase a local change.
  // Identify the nearest sampled station, not the unsampled continuous minimum.
  // Resolve ties against the final unrounded minimum; equal samples need
  // not be contiguous, and do not define a unique closest station.
  const closest=observations.filter(s=>s.distance-minimum<=1e-6);
  return {range:{minimumMetres:signedDecimetres(minimum),maximumMetres:signedDecimetres(maximum)},
    netChangeMetres:signedDecimetres(checkpointDistance-entryDistance),
    closestSample:{firstChainageMetres:closest[0].chainage,lastChainageMetres:closest.at(-1).chainage,count:closest.length}};
}
// Validate mapped water geometry independently of waterfront marker placement.
// Inland research still needs this check when Waterway 15 is unavailable.
function validatedLakeGeometry(terrain) {
  // A sparse or missing polygon record may conceal another Lake Union part.
  // Do not silently filter it out and certify incomplete NHD evidence.
  // The Seattle terrain contract names both water bodies. An absent or
  // noncanonical name could hide a Lake Union part; withhold independent
  // NHD certification rather than silently dropping that record.
  // Other well-formed named water bodies remain outside this local check.
  if(!Array.isArray(terrain.polygons) ||
     !Array.from(terrain.polygons).every(p=>p && typeof p==='object' && !Array.isArray(p) &&
       typeof p.name==='string' && p.name.length>0 && p.name===p.name.trim()))return null;
  const lakes=terrain.polygons.filter(p=>p.name==='Lake Union');
  if(!lakes.length)return null;
  // A missing or inconsistent water level invalidates the vertical datum,
  // not the independently mapped polygon geometry used for dry-route checks.
  const level=lakes.every(p=>Number.isFinite(p.level)&&p.level===lakes[0].level)?lakes[0].level:null;
  // Multiple NHD parts may contain duplicate or intersecting exterior
  // rings. Without a verified polygon union their shared edges are not
  // trustworthy shoreline evidence. Fail closed for touching/overlapping
  // outer rings (including nested parts); retain valid disjoint parts.
  // The rendered water geometry and the discovery checkpoint stay unchanged.
  if(!lakes.every(lake=>simpleBoundary(lake.outer)))return;
  for(let i=0;i<lakes.length;i++){
    for(let j=0;j<i;j++){
      if(!disjointHoles(lakes[i].outer,lakes[j].outer))return;
    }
  }
  const segments=[], boundaryEdges=[];
  for(const lake of lakes){
    if(!Array.isArray(lake.holes))return;
    // A hole cannot extend beyond the outer ring's bounding box. Reject
    // detached or partially outside hole data before finding any shoreline.
    // This is a necessary containment check, not a full topology validator.
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(const [x,z] of lake.outer){
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    }
    for(const hole of lake.holes){
      if(!simpleBoundary(hole)||hole.some(([x,z])=>x<minX||x>maxX||z<minZ||z>maxZ)||!strictlyContainedHole(hole,lake.outer))return;
    }
    for(let i=0;i<lake.holes.length;i++){
      for(let j=0;j<i;j++){
        if(!disjointHoles(lake.holes[i],lake.holes[j]))return;
      }
    }
    for(const ring of [lake.outer,...lake.holes]){
      const kind=ring===lake.outer?'outer':'hole';
      for(let i=1;i<ring.length;i++){
        // Canonical orientation and tie-breaking keep the observation stable
        // under NHD ring reversal, rotation or polygon ordering.
        const a=ring[i-1], b=ring[i];
        const [start,end]=a[0]<b[0] || (a[0]===b[0] && a[1]<=b[1])?[a,b]:[b,a];
        const len2=(end[0]-start[0])**2+(end[1]-start[1])**2;
        if(!Number.isFinite(len2)||len2===0)continue;
        const segment=[start,end];
        segments.push(segment);
        boundaryEdges.push({segment,kind});
      }
    }
  }
  return {lakes,segments,boundaryEdges,level};
}
function attachWaterEvidence(target, terrain, world, sampledHeight, geometry) {
  if(target.osmId!==66775791 || !geometry)return;
  const {lakes,segments,boundaryEdges,level}=geometry;
  let distance=Infinity, nearest=null, nearestSegment=null, boundaryKind=null;
  // Retain candidates within the current minimum tolerance; determine ties
  // against the final minimum, not a chain of successively closer edges.
  let nearCandidates=[];
  const tieTolerance=1e-6; // Numerical tolerance, not a survey accuracy claim.
  // Preserve the original mapped segment; the nearest edge may bound a dry island.
  const segmentOrder=(a,b)=>a[0][0]-b[0][0] || a[0][1]-b[0][1] || a[1][0]-b[1][0] || a[1][1]-b[1][1];
  for(const {segment,kind} of boundaryEdges){
    const [start,end]=segment;
    const projection=boundaryProjection(target.x,target.z,start,end);
    if(!projection)continue;
    const {x,z,d}=projection;
    // Two distinct equally near points do not define a unique bearing.
    // Keep the canonical nearest point for reproducibility, but withhold
    // the compass cue. Adjacent edges sharing a closest vertex are not ambiguous.
    if(d<distance-tieTolerance)nearCandidates=[];
    if(d<=distance+tieTolerance)nearCandidates.push({d,x,z});
    if(d<distance || (d===distance && (x<nearest[0] || (x===nearest[0] && (z<nearest[1] || (z===nearest[1] && segmentOrder(segment,nearestSegment)<0)))))){
      distance=d;nearest=[x,z];nearestSegment=segment;boundaryKind=kind;
    }
  }
  // The shared wet() predicate and mapped NHD polygons must agree on
  // strictly interior water. Preserve the existing exact-edge observation
  // (no compass bearing), but never propagate a contradictory dry interior
  // observation as the common water datum for other field checkpoints.
  if(distance>1e-6 && lakes.some(lake=>ring(target.x,target.z,lake.outer) &&
    !lake.holes.some(h=>ring(target.x,target.z,h))))return;
  const coverage=distanceToCoverageEdge(target,world);
  if(!nearest || !Number.isFinite(distance) || !Number.isFinite(coverage))return;
  const ground=sampledHeight(target.x,target.z);
  if(!Number.isFinite(ground))return;
  if(distance+.002>=coverage){
    target.shorelineCoverageLimited=true;
    target.shorelineDatumUnavailable=!Number.isFinite(level);
    // A cropped extent cannot establish the nearest shoreline, but does not
    // invalidate the independently sourced Lake Union vertical datum.
    // Keep the vertical-only record separate from waterEvidence: no nearest
    // point, bearing, route, or horizontal peer reference may be inferred.
    if(Number.isFinite(level)&&mappedDryPoint([target.x,target.z],lakes,segments)){
      const dryRange=(profile,dry)=>dry===true?approachDatumRange(profile,sampledHeight,level):null;
      const primary=dryRange(target.approachProfile,target.localNhdEvidence?.primaryDry);
      const alternative=dryRange(target.alternativeApproachProfile,target.localNhdEvidence?.alternativeDry);
      target.waterDatumEvidence={waterBody:'Lake Union',verticalDatum:'NAVD88',modelWaterLevelMetres:level,
        modelGroundMinusWaterMetres:signedDecimetres(ground-level),
        ...(primary?{primaryApproachGroundMinusWater:primary}:{}),
        ...(alternative?{alternativeApproachGroundMinusWater:alternative}:{}),
        source:'Washington Ecology NHD / USACE Seattle District'};
    }
    return;
  }
  const bearingAmbiguous=nearCandidates.some(q=>q.d-distance<=tieTolerance &&
    Math.hypot(q.x-nearest[0],q.z-nearest[1])>tieTolerance);
  const primaryBoundary=approachBoundaryRange(target.approachProfile,lakes,segments,world);
  const alternativeBoundary=approachBoundaryRange(target.alternativeApproachProfile,lakes,segments,world);
  // A local profile must be independently dry, but knowing its nearest
  // shoreline is not necessary to compare its DEM elevations to the same
  // validated water datum. A cropped map can withhold a distance range
  // while the profile remains entirely inside the sampled dry terrain.
  const primary=target.localNhdEvidence?.primaryDry===true&&Number.isFinite(level)?approachDatumRange(target.approachProfile,sampledHeight,level):null;
  const alternative=target.localNhdEvidence?.alternativeDry===true&&Number.isFinite(level)?approachDatumRange(target.alternativeApproachProfile,sampledHeight,level):null;
  // A marker exactly on the NHD edge is not verified dry ground, even
  // when the renderer's wet predicate says otherwise. Keep the boundary
  // observation but do not attach a land offset or share it as a dry reference.
  const dryMarker=distance>tieTolerance && mappedDryPoint([target.x,target.z],lakes,segments);
  target.waterEvidence={
    ...(primaryBoundary?{primaryApproachBoundaryDistance:primaryBoundary.range,
      primaryApproachBoundaryNetChangeMetres:primaryBoundary.netChangeMetres,
      primaryApproachClosestBoundarySample:primaryBoundary.closestSample}:{}),
    ...(alternativeBoundary?{alternativeApproachBoundaryDistance:alternativeBoundary.range,
      alternativeApproachBoundaryNetChangeMetres:alternativeBoundary.netChangeMetres,
      alternativeApproachClosestBoundarySample:alternativeBoundary.closestSample}:{}),
    ...(primary?{primaryApproachGroundMinusWater:primary}:{}),
    ...(alternative?{alternativeApproachGroundMinusWater:alternative}:{}),
    waterBody:'Lake Union',verticalDatum:'NAVD88',
    modelWaterLevelMetres:level,
    mappedBoundaryDistanceMetres:Math.round(distance*10)/10 || 0,
    // Seattle local metres: east is +x, north is -z. A compass observation
    // points toward the mapped polygon edge, NOT a walkable route or depth.
    nearestMappedBoundaryXZ:nearest.map(v=>Math.round(v*100)/100 || 0),
    boundaryKind,
    mappedBoundarySegmentXZ:nearestSegment.map(p=>p.slice()),
    ...(distance>=tieTolerance && bearingAmbiguous?{boundaryBearingAmbiguous:true}:{}),
    boundaryBearingDegrees:distance<tieTolerance || bearingAmbiguous?null:
      (Math.round(Math.atan2(nearest[0]-target.x,target.z-nearest[1])*180/Math.PI)+360)%360,
    ...(dryMarker&&Number.isFinite(level)?{modelGroundMinusWaterMetres:signedDecimetres(ground-level)}:{}),
    source:'Washington Ecology NHD / USACE Seattle District'
  };
  return;
}
// Use the existing quest story slot so the journal does not need a second
// renderer, save schema or reward path. These are virtual field notes, not
// live measurements; all numbers come from the already validated approach.
// Make the already validated steep interval usable in the existing journal.
// Chainage is measured along the mapped approach from its own entry, not
// from the player or by straight-line distance. Round only for display.
function steepIntervalNote(section, label) {
  if(!section)return null;
  const start=section.startDistanceMetres.toFixed(1),end=section.endDistanceMetres.toFixed(1);
  const where=start===end?'near '+start+' m':start+'–'+end+' m';
  const grade=section.signedGradePercent;
  return label+': '+where+' from its entry, '+Math.abs(grade).toFixed(1)+'% '+(grade>0?'uphill':'downhill')+' (sampled model grade).';
}
// OSM surface tags describe the mapped way, not the entire route or its
// condition today. Reuse the same display guard for local and peer notes.
const displaySurface = value => typeof value==='string' && /^[a-z][a-z_]{0,39}$/.test(value)
  ? value.replace(/_/g,' ') : null;
// OSM width is a way-level annotation, not a measured clear path width.
const displayWidthMetres = value => typeof value==='string' &&
  /^(?:[0-9]+(?:\.[0-9]+)?)(?: m)?$/.test(value) &&
  Number.isFinite(parseFloat(value)) && parseFloat(value)>0 ? parseFloat(value) : null;
// https://wiki.openstreetmap.org/wiki/Key:incline — signed percent in way direction.
// Only numeric finite percent tags are eligible; do not interpret "up" or "down".
function meanWalkingGrade(approach) {
  const percent=approach.netRise/6*100;
  return Math.sign(percent)*Math.round(Math.abs(percent)*10)/10||0;
}
// Subtract the signed OSM way tag from the unrounded local model mean.
// The result is a comparison in percentage points, not a survey error.
function gradeDifference(approach,mappedIncline) {
  const delta=approach.netRise/6*100-mappedIncline*approach.walkingWayDirection;
  return Number.isFinite(delta*10)?Math.sign(delta)*Math.round(Math.abs(delta)*10)/10||0:null;
}
function inclinePercent(value) {
  return typeof value==='string' && /^[+-]?[0-9]+(?:\.[0-9]+)?%$/.test(value) &&
    Number.isFinite(Number(value.slice(0,-1))) ? Number(value.slice(0,-1)) : null;
}
function withFieldNotes(target) {
  const o=target.observation;
  const primaryConflict=target.localNhdEvidence?.primaryDry===false;
  const alternativeConflict=target.localNhdEvidence?.alternativeDry===false;
  // The shared journal displays one story string. Lead with the actionable
  // field objective and conflicts before the detailed measurements, so the
  // optional dispatch and usable entry are not buried in the long field log.
  const c=target.comparisonEvidence, notes=[];
  if(primaryConflict){
    const dryAlternative=target.alternativeApproach && target.localNhdEvidence?.alternativeDry===true;
    notes.push(dryAlternative
      ?'Field objective: record the independently dry alternative entry only; exclude the primary entry.'
      :'Field objective: record the NHD/model disagreement; no independently dry local entry is available. Do not use this marker as a walking direction.');
  }else if(c){
    notes.push('Field objective: record local model observations and compare them at '+c.peerName+' using its separate map marker.');
  }else{
    notes.push('Field objective: record local model observations only; no independent peer checkpoint is available.');
  }
  if(primaryConflict)notes.push('Primary entry conflicts with mapped NHD water; do not follow it as a verified dry path. Local model grade and route cues withheld.');
  if(alternativeConflict)notes.push('Alternative entry conflicts with mapped NHD water; its model grade and route cues are withheld.');
  // Runtime collision and DEM validation are not proof of an independent NHD
  // cross-check. Preserve gameplay, but explicitly disclose missing geometry.
  if(!target.localNhdEvidence)notes.push('Independent Lake Union NHD geometry check unavailable; local entries are model-only observations, not independently verified dry paths.');
  notes.push(target.story);
  if(c?.dispatchId)notes.push('Optional dispatch: '+c.dispatchTitle+' uses this same checkpoint order. Start it from the existing dispatch menu.');
  if(c)notes.push('Peer checkpoint: '+c.separationMetres.toFixed(1)+' m straight-line separation, bearing '+c.bearingDegrees+'° from this checkpoint (north = 0°). Use its existing map marker and public paths; this is not a navigation route.');
  if(!primaryConflict)notes.push('Model field notes (NAVD88): ground '+o.groundElevationMetres.toFixed(1)+' m; maximum sampled grade '+o.maxSampledGradePercent.toFixed(1)+'% along the '+o.approachMetres+' m approach.');
  // Interpolation density is not DEM resolution. Report the actual grid
  // spacing independently of the local sampling step; the renderer also
  // adjusts the surface near the mapped shoreline.
  const e=target.elevationEvidence;
  if(e)notes.push('Model evidence: terrain grid spacing '+e.gridSpacingMetres[0].toFixed(2)+' × '+e.gridSpacingMetres[1].toFixed(2)+' m; approach samples at most '+e.maxApproachSampleSpacingMetres+' m apart are interpolated from the rendered surface, not independent elevation measurements.');
  // Directional grades use the same samples in walking order, not the
  // direction in which OSM nodes happen to be stored.
  if(!primaryConflict)notes.push('Sampled walking grades: uphill '+o.maxSampledUphillGradePercent.toFixed(1)+'%; downhill '+o.maxSampledDownhillGradePercent.toFixed(1)+'% (maximum magnitudes).');
  // Give the player a local fieldwork cue using the already validated path.
  // The compass points from the checkpoint toward its entry, not along a
  // straight-line shortcut or a complete route from the player's position.
  const a=target.approach, entry=a?.points?.[0];
  if(!primaryConflict&&point(entry)&&Number.isFinite(a.entryElevationMetres)&&Number.isFinite(a.netRiseMetres)){
    const dx=entry[0]-target.x,dz=entry[1]-target.z;
    const direction=Math.hypot(dx,dz)>=1?
      ' Entry bearing from the checkpoint: '+((Math.round(Math.atan2(dx,-dz)*180/Math.PI)+360)%360)+'° (north = 0°). Follow the mapped path, not a straight-line shortcut.':'';
    const rise=a.netRiseMetres;
    const change=rise===0?'no net elevation change at 0.1 m precision':(rise>0?'net rise ':'net descent ')+Math.abs(rise).toFixed(1)+' m';
    notes.push('Local model approach: entry elevation '+a.entryElevationMetres.toFixed(1)+' m NAVD88; '+change+' toward the checkpoint.'+direction);
    if(Number.isInteger(a.arrivalBearingDegrees))
      notes.push('Mapped final-leg walking heading: '+a.arrivalBearingDegrees+'° (north = 0°).');
    if(Number.isFinite(a.entryChordMetres)&&a.entryChordMetres<o.approachMetres-.1)
      notes.push('The mapped approach bends or doubles back: '+a.entryChordMetres.toFixed(1)+' m straight-line separation versus '+o.approachMetres+' m along the path.');
    if(Number.isFinite(a.sampledAscentMetres)&&Number.isFinite(a.sampledDescentMetres))
      notes.push('Sampled cumulative ascent '+a.sampledAscentMetres.toFixed(1)+' m; descent '+a.sampledDescentMetres.toFixed(1)+' m. These describe the rendered terrain, including shoreline adjustments, not a raw DEM survey.');
  }
  const range=target.approachElevationRange;
  if(!primaryConflict&&range){
    notes.push('Sampled model elevation range: '+range.minimumMetres.toFixed(1)+'–'+range.maximumMetres.toFixed(1)+' m NAVD88 along the local approach; interpolated, not surveyed.');
  }
  const alt=alternativeConflict?null:target.alternativeApproach;
  if(alt){
    notes.push('Alternative validated local entry: '+alt.entryBearingDegrees+'° from the checkpoint; maximum sampled grade '+alt.maxSampledGradePercent.toFixed(1)+'% along the 6 m mapped path. Neither entry is a complete route.');
    if(Number.isInteger(alt.arrivalBearingDegrees))
      notes.push('Alternative final-leg walking heading: '+alt.arrivalBearingDegrees+'° (north = 0°).');
    // The primary entry's altitude is not representative of the other
    // approach. Keep both independent model elevation logs comparable.
    const altRange=target.alternativeApproachElevationRange;
    if(!primaryConflict&&altRange&&[alt.entryElevationMetres,alt.netRiseMetres,altRange.minimumMetres,altRange.maximumMetres].every(Number.isFinite)){
      const rise=alt.netRiseMetres;
      const change=rise===0?'0.0 m (rounded)':(rise>0?'+':'')+rise.toFixed(1)+' m';
      notes.push('Alternative model elevation log (NAVD88): entry '+alt.entryElevationMetres.toFixed(1)+' m; sampled range '+altRange.minimumMetres.toFixed(1)+'–'+altRange.maximumMetres.toFixed(1)+' m; signed net rise '+change+'. Interpolated, not surveyed.');
    }
    notes.push('Alternative sampled walking grades: uphill '+alt.maxSampledUphillGradePercent.toFixed(1)+'%; downhill '+alt.maxSampledDownhillGradePercent.toFixed(1)+'%.');
    if(!primaryConflict&&[alt.sampledAscentMetres,alt.sampledDescentMetres,a?.sampledAscentMetres,a?.sampledDescentMetres].every(Number.isFinite)){
      notes.push('Field task: compare cumulative model climb / descent on the two validated local entries: '+a.sampledAscentMetres.toFixed(1)+' / '+a.sampledDescentMetres.toFixed(1)+' m on the primary entry; '+alt.sampledAscentMetres.toFixed(1)+' / '+alt.sampledDescentMetres.toFixed(1)+' m on the alternative. Even a level net change can include climbing and descending. These are sampled local terrain changes, not accessibility or energy estimates.');
    }
  }
  // Expose the steep interval as a fieldwork cue in the existing story
  // slot. A flat or unavailable interval is not a fabricated slope.
  const steep=steepIntervalNote(target.approachSteepestSection,'Primary steepest sampled interval');
  const alternateSteep=steepIntervalNote(target.alternativeApproachSteepestSection,'Alternative steepest sampled interval');
  if(!primaryConflict&&steep)notes.push(steep);
  if(alt&&alternateSteep)notes.push(alternateSteep);
  if(!primaryConflict&&alt&&(steep||alternateSteep))notes.push('Field task: compare the two validated local entries in walking order; neither is a surveyed accessibility assessment.');
  // Way tags are mapper-supplied, not measurements of the DEM approach.
  // Accept only plain, unambiguous display values; raw evidence remains intact.
  const mapped=target.mapEvidence||{}, attributes=[];
  const surface=displaySurface(mapped.surface);
  if(surface)attributes.push('surface '+surface);
  const width=displayWidthMetres(mapped.width);
  if(width!==null)attributes.push('width '+width+' m');
  if(inclinePercent(mapped.incline)!==null)
    attributes.push('way incline '+mapped.incline);
  if(attributes.length)notes.push('OpenStreetMap way tags: '+attributes.join('; ')+'. These are mapped attributes, not field measurements.');
  const mean=target.modelMeanGradeEvidence;
  if(mean&&!primaryConflict){
    const meanLabel=v=>v===0?'0.0% net grade (rounded)':Math.abs(v).toFixed(1)+'% '+(v>0?'uphill':'downhill');
    const other=!alternativeConflict&&Number.isFinite(mean.alternativeWalkingPercent)?'; alternative entry '+meanLabel(mean.alternativeWalkingPercent):'';
    notes.push('Signed mean model grade over 6 m (net rise divided by path length): primary entry '+meanLabel(mean.primaryWalkingPercent)+other+'. This is interpolated model terrain, not the maximum sampled grade or a survey.');
  }
  const mappedGrade=target.mappedInclineEvidence;
  if(mappedGrade&&!primaryConflict){
    const label=v=>v===0?'0% (level tag)':Math.abs(v)+'% '+(v>0?'uphill':'downhill');
    const alternative=!alternativeConflict&&Number.isFinite(mappedGrade.alternativeWalkingPercent)
      ? '; alternative entry '+label(mappedGrade.alternativeWalkingPercent):'';
    notes.push('Field task: compare the mapped way incline in walking order: primary entry '+label(mappedGrade.primaryWalkingPercent)+alternative+'. This is the OSM way-level tag interpreted in the selected entry direction, not a measurement of either 6 m approach. Compare with the sampled model grades without assuming they should agree.');
    const difference=target.modelMinusMappedGradeEvidence;
    if(difference){
      const signed=v=>(v>0?'+':'')+v.toFixed(1);
      const other=!alternativeConflict&&Number.isFinite(difference.alternativePercentagePoints)
        ? '; alternative entry '+signed(difference.alternativePercentagePoints):'';
      notes.push('Field task: record signed model mean minus mapped way incline (percentage points): primary entry '+signed(difference.primaryPercentagePoints)+other+'. Subtract before rounding; a difference does not establish which source is more accurate.');
    }
  }
  // When the primary entry conflicts with mapped water, the independently
  // dry alternative still has a complete model and mapped-incline record.
  // Do not reintroduce the invalid primary through a combined comparison.
  if(primaryConflict&&alt&&Number.isFinite(mean?.alternativeWalkingPercent)){
    const v=mean.alternativeWalkingPercent;
    const label=v===0?'0.0% net grade (rounded)':Math.abs(v).toFixed(1)+'% '+(v>0?'uphill':'downhill');
    notes.push('Alternative-only field task: signed mean model grade over 6 m: '+label+'. The primary entry is excluded; this is interpolated model terrain.');
    // Preserve the complete dry alternative's field log, not just its grade.
    // Elevations and vertical movement are rounded model samples, not a survey.
    const range=target.alternativeApproachElevationRange;
    if(range && [alt.entryElevationMetres,alt.netRiseMetres,alt.sampledAscentMetres,alt.sampledDescentMetres,range.minimumMetres,range.maximumMetres].every(Number.isFinite)){
      const rise=alt.netRiseMetres;
      const change=rise===0?'0.0 m (rounded)':(rise>0?'+':'')+rise.toFixed(1)+' m';
      notes.push('Alternative-only elevation log (NAVD88): entry '+alt.entryElevationMetres.toFixed(1)+' m; sampled range '+range.minimumMetres.toFixed(1)+'–'+range.maximumMetres.toFixed(1)+' m; signed net rise '+change+'.');
      notes.push('Alternative-only sampled cumulative ascent '+alt.sampledAscentMetres.toFixed(1)+' m; descent '+alt.sampledDescentMetres.toFixed(1)+' m. These are rounded interpolated terrain observations, not surveyed path elevations or accessibility estimates.');
    }
    if(Number.isFinite(mappedGrade?.alternativeWalkingPercent)){
      const m=mappedGrade.alternativeWalkingPercent;
      const mappedLabel=m===0?'0% (level tag)':Math.abs(m)+'% '+(m>0?'uphill':'downhill');
      notes.push('Alternative mapped way incline in walking order: '+mappedLabel+'. This is a way-level tag, not a measured local slope.');
      const d=target.modelMinusMappedGradeEvidence?.alternativePercentagePoints;
      if(Number.isFinite(d))notes.push('Alternative model mean minus mapped incline: '+(d>0?'+':'')+d.toFixed(1)+' percentage points. A difference does not establish which source is more accurate.');
    }
  }
  // A designated cycleway with designated pedestrian access and explicit
  // segregated=no is a mapped shared-use path, not a promise of safe passing
  // clearance. Never infer separation or bicycle access from missing tags.
  if(mapped.bicycle==='designated' && mapped.foot==='designated'){
    if(mapped.segregated==='no')notes.push('Field task: observe shared use on this mapped trail. OpenStreetMap records designated walking and cycling without separate lanes; yield to others. The tags do not establish current traffic or safe passing clearance.');
    else if(mapped.segregated==='yes')notes.push('Field task: observe the mapped separation of designated walking and cycling. OpenStreetMap does not establish the location of the dividing line or current conditions.');
  }
  if(target.osmId===66775791){
    // Architect's documented design, not a simulated hydrology result.
    // No assumption about the visibility, accessibility or depth of the swale.
    const context=target.siteContext;
    if(context)notes.push(context.documentedFact+' '+context.fieldTask);
  }
  if(target.comparisonEvidence){
    const c=target.comparisonEvidence;
    if(c.localMappedSurface || c.peerMappedSurface){
      const local=c.localMappedSurface || 'not recorded',peer=c.peerMappedSurface || 'not recorded';
      notes.push('Field task: compare OpenStreetMap way surfaces: '+local+' here versus '+peer+' at '+c.peerName+'. Record missing tags as unknown; surface tags do not establish current conditions, traction, or accessibility.');
    }
    if(c.localMappedWidthMetres!==null || c.peerMappedWidthMetres!==null){
      const widthLabel=v=>v===null?'not recorded':v+' m';
      notes.push('Field task: compare OpenStreetMap way widths: '+widthLabel(c.localMappedWidthMetres)+' here versus '+widthLabel(c.peerMappedWidthMetres)+' at '+c.peerName+'. Missing or ambiguous widths are unknown; mapped widths do not establish usable clearance or accessibility.');
    }
    const entryLabel=c.localPrimaryNhdDryVerified&&c.peerPrimaryNhdDryVerified
      ?'Compare the two independently NHD-checked dry 6 m entries: '
      :'Compare the two model-checked 6 m entries (independent NHD dry check unavailable for at least one): ';
    notes.push(entryLabel+'maximum sampled grade '+c.localMaxGradePercent.toFixed(1)+'% here versus '+c.peerMaxGradePercent.toFixed(1)+'% at the peer. Record both, even when equal; these are local model samples, not route-wide or surveyed accessibility grades.');
    notes.push('Walking-direction comparison (entry to checkpoint): uphill/downhill maximum sampled grades '+c.localUphillGradePercent.toFixed(1)+'% / '+c.localDownhillGradePercent.toFixed(1)+'% here versus '+c.peerUphillGradePercent.toFixed(1)+'% / '+c.peerDownhillGradePercent.toFixed(1)+'% at '+c.peerName+'. Record the direction as well as the magnitude; reversing an entry can change uphill to downhill.');
    if(Number.isFinite(c.localMeanGradePercent)&&Number.isFinite(c.peerMeanGradePercent)){
      const label=v=>v===0?'0.0% net grade (rounded)':Math.abs(v).toFixed(1)+'% '+(v>0?'uphill':'downhill');
      notes.push('Compare signed mean model grades of the primary entries: '+label(c.localMeanGradePercent)+' here versus '+label(c.peerMeanGradePercent)+' at '+c.peerName+'. A small net grade can hide steeper intervals; these are local 6 m observations, not grades between checkpoints.');
    }
    if([c.localAscentMetres,c.localDescentMetres,c.peerAscentMetres,c.peerDescentMetres].every(Number.isFinite))
      notes.push('Field task: compare cumulative model climb / descent of the primary entries: '+c.localAscentMetres.toFixed(1)+' / '+c.localDescentMetres.toFixed(1)+' m here versus '+c.peerAscentMetres.toFixed(1)+' / '+c.peerDescentMetres.toFixed(1)+' m at '+c.peerName+'. These are separate local samples, not the climb between checkpoints.');
    notes.push('Field task: compare this model elevation with '+c.peerName+' (look for its separate discovery marker). This checkpoint is '+(c.differenceMetres===0?'within the 0.1 m comparison precision of':Math.abs(c.differenceMetres).toFixed(1)+' m '+(c.differenceMetres>0?'higher than':'lower than'))+' that checkpoint. The NAVD88 model difference is rounded after subtraction, not a walking route or surveyed grade.');
  }
  if(target.waterReferenceEvidence){
    const r=target.waterReferenceEvidence;
    const d=r.roundedGroundMinusWaterMetres;
    if(r.referenceKind==='vertical-only')notes.push('Waterfront nearest shoreline unavailable because of map coverage; only the independently validated water-level datum is shared.');
    notes.push('Field task: compare this checkpoint with the validated '+r.referenceName+' water-level reference ('+r.modelWaterLevelMetres+' m NAVD88). Rounded model ground minus that reference: '+d.toFixed(1)+' m. This is a shared model datum comparison, not a local shoreline distance, flood prediction or water depth.');
    const primary=r.primaryApproachGroundMinusWater, alternative=r.alternativeApproachGroundMinusWater;
    if(primary||alternative){
      const range=v=>v.minimumMetres.toFixed(1)+' to '+v.maximumMetres.toFixed(1)+' m';
      const entries=[primary?'primary '+range(primary):null,alternative?'alternative '+range(alternative):null].filter(Boolean).join('; ');
      notes.push('Compare the sampled inland 6 m entry elevations against the same waterfront model datum: '+entries+'. These offsets do not imply local water, flood extent, or depth.');
    }
  }
  if(target.waterEvidence){
    const w=target.waterEvidence;
    notes.push('Mapped Lake Union boundary: '+w.mappedBoundaryDistanceMetres.toFixed(1)+' m away; '+(Number.isFinite(w.modelWaterLevelMetres)?'model water level '+w.modelWaterLevelMetres+' m NAVD88.':'model water level unavailable; record horizontal evidence only.')+' Not a walking route or live gauge reading.');
    if(w.boundaryKind==='hole')notes.push('The nearest edge bounds an interior dry area in the mapped water polygon, not necessarily the mainland shoreline.');
    if(w.boundaryBearingDegrees!==null)
      notes.push('Model bearing to mapped boundary: '+w.boundaryBearingDegrees+' degrees from north.');
    else if(w.boundaryBearingAmbiguous)
      notes.push('Equally near mapped boundary points give no unique compass bearing; record the distance without selecting a direction.');
    const primaryBoundary=w.primaryApproachBoundaryDistance, alternativeBoundary=w.alternativeApproachBoundaryDistance;
    if(primaryBoundary||alternativeBoundary){
      const range=r=>r.minimumMetres.toFixed(1)+' to '+r.maximumMetres.toFixed(1)+' m';
      const entries=[primaryBoundary?'primary entry '+range(primaryBoundary):null,
        alternativeBoundary?'alternative entry '+range(alternativeBoundary):null].filter(Boolean).join('; ');
      const direction=v=>v===0?'no net change at 0.1 m precision':Math.abs(v).toFixed(1)+' m '+(v<0?'closer to':'farther from')+' the mapped boundary';
      const changes=[Number.isFinite(w.primaryApproachBoundaryNetChangeMetres)?'primary '+direction(w.primaryApproachBoundaryNetChangeMetres):null,
        Number.isFinite(w.alternativeApproachBoundaryNetChangeMetres)?'alternative '+direction(w.alternativeApproachBoundaryNetChangeMetres):null].filter(Boolean).join('; ');
      notes.push('Field task: compare sampled straight-line distances to the mapped NHD boundary along the 6 m local entries: '+entries+'.'+(changes?' Net change while walking from entry to checkpoint: '+changes+'.':'')+' These are sampled distances, not a walking route or waterfront clearance survey.');
    }
    // Chainage follows each mapped entry, not the straight-line chord.
    const noDistance=[target.localNhdEvidence?.primaryDry===true&&!primaryBoundary?'primary entry':null,
      target.localNhdEvidence?.alternativeDry===true&&!alternativeBoundary?'alternative entry':null].filter(Boolean);
    if(noDistance.length){
      const hasDatum=noDistance.some(entry=>entry==='primary entry'?w.primaryApproachGroundMinusWater:w.alternativeApproachGroundMinusWater);
      notes.push('Nearest mapped boundary distance range unavailable for '+noDistance.join(' and ')+'. The loaded extent may omit a closer boundary.'+
        (hasDatum?' Retain the independently dry model datum offsets where available.':' Record the independently dry entry without estimating its boundary-distance range or water datum.'));
    }
    const closestNote=(label,s)=>s.count===1
      ?label+' '+s.firstChainageMetres.toFixed(2)+' m from entry'
      :label+' '+s.count+' equally close samples (first at '+s.firstChainageMetres.toFixed(2)+' m, last at '+s.lastChainageMetres.toFixed(2)+' m from entry)';
    const closest=[w.primaryApproachClosestBoundarySample?closestNote('primary',w.primaryApproachClosestBoundarySample):null,
      w.alternativeApproachClosestBoundarySample?closestNote('alternative',w.alternativeApproachClosestBoundarySample):null].filter(Boolean).join('; ');
    if(closest)notes.push('Field task: locate the closest sampled point(s) to the mapped boundary along each entry: '+closest+'. Chainage follows the mapped path; unsampled points may be closer.');
    const difference=w.modelGroundMinusWaterMetres;
    if(Number.isFinite(difference))notes.push('Model ground minus water elevation: '+difference.toFixed(1)+' m. This is not water depth.');
    else if(Number.isFinite(w.modelWaterLevelMetres))notes.push('The checkpoint touches the mapped boundary; a dry-ground datum comparison is unavailable.');
    else notes.push('The vertical datum comparison is unavailable; do not infer a water level or depth.');
    const primary=w.primaryApproachGroundMinusWater, alternative=w.alternativeApproachGroundMinusWater;
    if(primary||alternative){
      const range=r=>r.minimumMetres.toFixed(1)+' to '+r.maximumMetres.toFixed(1)+' m';
      const entries=[primary?'primary entry '+range(primary):null,
        alternative?'alternative entry '+range(alternative):null].filter(Boolean).join('; ');
      notes.push('Field task: sampled dry-ground elevation minus the same model water datum along the 6 m local entries: '+entries+'. These are local model offsets, not flood extent, clearance, or water depth.');
    }
  }else if(target.osmId===66775791){
    notes.push('Mapped shoreline observation unavailable; record the missing evidence rather than estimating it.');
    const d=target.waterDatumEvidence;
    if(target.shorelineCoverageLimited){
      notes.push('The loaded map extent cannot establish the nearest NHD shoreline. Do not infer its distance or direction.');
      if(target.shorelineDatumUnavailable)notes.push('Water level is unavailable; do not infer a vertical offset.');
    }
    if(d){
      notes.push('Independent vertical datum only: Lake Union model water level '+d.modelWaterLevelMetres+' m NAVD88; rounded model ground minus that reference '+d.modelGroundMinusWaterMetres.toFixed(1)+' m. The loaded extent may omit a nearer shoreline. This is not a local water depth, flood prediction, or direction.');
      const range=r=>r.minimumMetres.toFixed(1)+' to '+r.maximumMetres.toFixed(1)+' m';
      const entries=[d.primaryApproachGroundMinusWater?'primary entry '+range(d.primaryApproachGroundMinusWater):null,
        d.alternativeApproachGroundMinusWater?'alternative entry '+range(d.alternativeApproachGroundMinusWater):null].filter(Boolean).join('; ');
      if(entries)notes.push('Sampled independently dry entry elevations minus the same model water datum: '+entries+'. No shoreline distance is inferred.');
    }
  }
  return notes.join(' ');
}
export function appendAi2DiscoveryTargets(landmarks, world, blocked, terrain) {
  if(!Array.isArray(landmarks) || typeof blocked!=='function' ||
     !terrain?.grid || ![terrain.grid.nx,terrain.grid.nz].every(n=>Number.isInteger(n)&&n>=2) ||
     ![terrain.grid.dx,terrain.grid.dz].every(n=>Number.isFinite(n)&&n>0) ||
     typeof terrain.height!=='function' ||
     typeof terrain.wet!=='function' || typeof terrain.waterAt!=='function') return [];
  // Reuse both live collision and the same NHD water predicate even if a
  // caller's collision callback omits water. No fabricated bathymetry.
  // triangleHeight() deliberately clamps beyond the outer pixel centers.
  // The game verifies that world and DEM geographic bounds coincide; the
  // validated terrain grid is inset by half a pixel. Never treat clamped
  // edge elevations as research observations. Allow for the shared loader's
  // 0.3 m georeference tolerance, independently on each axis.
  const extent=projectedCoverage(world);
  if(!extent)return [];
  const [x0,z0,x1,z1]=extent;
  const mx=terrain.grid.dx/2+.3,mz=terrain.grid.dz/2+.3;
  const sampledHeight=(x,z)=>x>=x0+mx&&x<=x1-mx&&z>=z0+mz&&z<=z1-mz
    ?terrain.height(x,z):NaN;
  const added=ai2DiscoveryTargets(world,(x,z,r)=>terrain.wet(x,z)||blocked(x,z,r),
    sampledHeight,landmarks);
  const waterGeometry=added.length?validatedLakeGeometry(terrain):null;
  for(const target of added){
    target.elevationEvidence={
      verticalDatum:'NAVD88',
      gridSpacingMetres:[terrain.grid.dx,terrain.grid.dz],
      maxApproachSampleSpacingMetres:approachSampleSpacing,
      method:'interpolated rendered terrain (including shoreline adjustments)'
    };
    if(target.osmId===66775791)target.siteContext={
      source:'https://www.weberthompson.com/2026-wasla-award-winner-northlake-commons/',
      documentedFact:'The Northlake Commons landscape architect describes a vegetated bioswale that treats neighborhood runoff before it reaches Lake Union.',
      fieldTask:'Compare the mapped land and water elevations; they cannot establish runoff direction, treatment performance, or underwater depth.'
    };
    if(waterGeometry){
      const {lakes,segments}=waterGeometry;
      target.localNhdEvidence={primaryDry:mappedDryProfile(target.approachProfile,lakes,segments),
        ...(target.alternativeApproachProfile?{alternativeDry:mappedDryProfile(target.alternativeApproachProfile,lakes,segments)}:{})};
    }
    attachWaterEvidence(target,terrain,world,sampledHeight,waterGeometry);
  }
  // Follow the existing dispatch's ordered stops when all of its distinct
  // checkpoints were independently validated. If any is missing, keep an
  // independent comparison loop and do not advertise an unavailable dispatch.
  // Reuse progression's definition; do not duplicate the quest or reward.
  const job=DISTRICT_JOBS.find(j=>j.id==='ai2-field-notes');
  // A contradictory NHD primary entry cannot be described as a validated
  // peer elevation/grade comparison, even when the runtime reports dry.
  // Keep the existing markers and rewards; omit only the misleading notes.
  const comparable=added.filter(p=>p.localNhdEvidence?.primaryDry!==false);
  const byName=new Map(comparable.map(p=>[p.name,p]));
  const stops=job?.stops;
  const loop=Array.isArray(stops)&&stops.length>=3&&stops[0]===stops.at(-1)?stops.slice(0,-1):[];
  const linked=loop.length===added.length&&new Set(loop).size===loop.length&&loop.every(n=>byName.has(n));
  const order=linked?loop.map(n=>byName.get(n)):comparable;
  // Reuse the independently validated waterfront observation as a common
  // vertical reference. Never infer a shoreline or water level at inland
  // checkpoints, nor publish the comparison when NHD evidence is unavailable.
  const waterReference=added.find(p=>p.osmId===66775791 &&
    Number.isFinite((p.waterEvidence??p.waterDatumEvidence)?.modelGroundMinusWaterMetres));
  // Keep the landmark array in its existing order for stable discoveries.
  for(const target of added){
    if(!comparable.includes(target)){
      target.story+=' The mapped Lake Union boundary contradicts the primary local entry; peer elevation and grade comparison withheld.';
    }
    if(order.length>1&&order.includes(target)){
      const peer=order[(order.indexOf(target)+1)%order.length];
      // Derive the peer location from the selected, collision-checked marker,
      // not the original way midpoint or a guessed building entrance.
      const dx=peer.x-target.x,dz=peer.z-target.z;
      // Subtract before rounding. Round the magnitude, then restore the sign
      // so reciprocal observations agree even at a half-tenth boundary.
      const delta=sampledHeight(target.x,target.z)-sampledHeight(peer.x,peer.z);
      target.comparisonEvidence={...(linked?{dispatchId:job.id,dispatchTitle:job.title}:{}),peerName:peer.name,peerOsmId:peer.osmId,
        peerXZ:[peer.x,peer.z],separationMetres:Math.round(Math.hypot(dx,dz)*10)/10,
        bearingDegrees:(Math.round(Math.atan2(dx,-dz)*180/Math.PI)+360)%360,
        differenceMetres:signedDecimetres(delta),
        // Reuse the independently sampled primary approach summaries. Do not
        // derive a grade from the straight-line separation of the checkpoints.
        localPrimaryNhdDryVerified:target.localNhdEvidence?.primaryDry===true,
        peerPrimaryNhdDryVerified:peer.localNhdEvidence?.primaryDry===true,
        localMappedSurface:displaySurface(target.mapEvidence?.surface),
        peerMappedSurface:displaySurface(peer.mapEvidence?.surface),
        localMappedWidthMetres:displayWidthMetres(target.mapEvidence?.width),
        peerMappedWidthMetres:displayWidthMetres(peer.mapEvidence?.width),
        // Signed net grade is distinct from maximum absolute sample grade.
        // Both values describe independently validated entries in walking order.
        // Compare sampled cumulative vertical changes, not just net grade.
        // Use the same validated walking-order summaries already in the journal.
        localAscentMetres:target.approach.sampledAscentMetres,
        localDescentMetres:target.approach.sampledDescentMetres,
        peerAscentMetres:peer.approach.sampledAscentMetres,
        peerDescentMetres:peer.approach.sampledDescentMetres,
        localMeanGradePercent:target.modelMeanGradeEvidence.primaryWalkingPercent,
        peerMeanGradePercent:peer.modelMeanGradeEvidence.primaryWalkingPercent,
        localMaxGradePercent:target.observation.maxSampledGradePercent,
        peerMaxGradePercent:peer.observation.maxSampledGradePercent,
        localUphillGradePercent:target.observation.maxSampledUphillGradePercent,
        localDownhillGradePercent:target.observation.maxSampledDownhillGradePercent,
        peerUphillGradePercent:peer.observation.maxSampledUphillGradePercent,
        peerDownhillGradePercent:peer.observation.maxSampledDownhillGradePercent};
    }
    // Subtract the water datum from the unrounded validated model height,
    // as the waterfront observation does. Rounding the displayed ground
    // first can shift a comparison by 0.1 m or change its sign near zero.
    if(waterReference && waterGeometry && target!==waterReference &&
       mappedDryPoint([target.x,target.z],waterGeometry.lakes,waterGeometry.segments)){
      const ground=sampledHeight(target.x,target.z);
      const w=waterReference.waterEvidence??waterReference.waterDatumEvidence;
      if(Number.isFinite(ground)) {
      // Compare inland entry profiles with the same validated waterfront datum.
      // This does not establish water or inundation at the inland marker.
      const dryRange=profile=>mappedDryProfile(profile,waterGeometry.lakes,waterGeometry.segments)
        ?approachDatumRange(profile,sampledHeight,w.modelWaterLevelMetres):null;
      const primary=dryRange(target.approachProfile);
      const alternative=dryRange(target.alternativeApproachProfile);
      target.waterReferenceEvidence={
        ...(primary?{primaryApproachGroundMinusWater:primary}:{}),
        ...(alternative?{alternativeApproachGroundMinusWater:alternative}:{}),
        referenceName:waterReference.name,referenceOsmId:waterReference.osmId,
        ...(waterReference.waterDatumEvidence?{referenceKind:'vertical-only'}:{}),
        waterBody:w.waterBody,verticalDatum:w.verticalDatum,modelWaterLevelMetres:w.modelWaterLevelMetres,
        roundedGroundMinusWaterMetres:signedDecimetres(ground-w.modelWaterLevelMetres),
        source:w.source
      };
      }
    }
    target.story=withFieldNotes(target);
  }
  landmarks.push(...added);
  return added;
}
