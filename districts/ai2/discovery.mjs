// Ai2 district adapter for systems/progression.js and the existing campus journal.
// Way IDs from UW data/world.json (main 6e9f1eb), © OpenStreetMap contributors.
// https://www.openstreetmap.org/way/163631482 ; https://www.openstreetmap.org/way/163631468 ; https://www.openstreetmap.org/way/66775791 ; https://www.openstreetmap.org/way/607520191
// https://kingcounty.gov/en/dept/dnrp/nature-recreation/parks-recreation/king-county-parks/trails/leafline-trails/burke-gilman
// https://www.weberthompson.com/ai-research-institute-northlake-commons/
// Original adapter only: no upstream source copied, no new XP, UI or storage system.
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
  ['construction','disused','abandoned','proposed','demolished','removed','razed','destroyed'].some(k=>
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
const checkpointClearanceRadius=1;
function clearCheckpoint(p, blocked) {
  if (blocked(p.x,p.z,checkpointClearanceRadius)) return false;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    if(blocked(p.x+Math.cos(a)*checkpointClearanceRadius,p.z+Math.sin(a)*checkpointClearanceRadius,checkpointClearanceRadius)) return false;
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
function validatedApproach(p, points, blocked, height, direction, checkpointElevation) {
  let x=p.x,z=p.z,remaining=6,previous=checkpointElevation,maxGrade=0;
  const route=[[x,z]];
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
    if(remaining<=1e-9)return {maxGrade,entryElevation:previous,netRise:checkpointElevation-previous,ascent,descent,maxUphill,maxDownhill,points:route.reverse(),samples};
    x=bx;z=bz;
  }
  return null;
}
// Both independent entries share the same walking-order summary. Retain
// the final mapped leg, not just the entry-to-checkpoint chord.
function summarizeApproach(g) {
  const roundMetre=v=>Math.round(v*10)/10 || 0;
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
// Keep full-precision values associated with each public profile without
// changing its serialized shape. Entries are weakly held and never reused
// for another profile or terrain load.
const rawProfileElevations=new WeakMap();
function summarizeProfile(g) {
  const round=v=>Math.round(v*1000)/1000 || 0;
  const samples=g.samples.slice().reverse();
  const profile=samples.map((s,i,a)=>({
    distanceMetres:i===0?0:i===a.length-1?6:round(6-s.distanceFromCheckpoint),
    xz:s.xz.slice(),
    modelElevationMetres:round(s.elevation)
  }));
  rawProfileElevations.set(profile,samples.map(s=>s.elevation));
  return profile;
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
    signedGradePercent:Math.round(best.grade*10)/10||0};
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
        // Sample the shared endpoint once per candidate. Both walking profiles,
        // their net rises and the journal ground elevation use this same value.
        const y=height(p.x,p.z);
        if(!Number.isFinite(y))return false;
        const approaches=[validatedApproach(p,r.points,blocked,height,1,y),validatedApproach(p,r.points,blocked,height,-1,y)].filter(g=>g!==null);
        if(!approaches.length)return false;
        // Ties use the entry coordinates, then the mapped route itself, so
        // reversing OSM node order cannot flip the suggested entry direction.
        approaches.sort((a,b)=>a.maxGrade-b.maxGrade || a.points[0][0]-b.points[0][0] || a.points[0][1]-b.points[0][1] || (JSON.stringify(a.points)<JSON.stringify(b.points)?-1:JSON.stringify(a.points)>JSON.stringify(b.points)?1:0));
        const [chosen,alternate]=approaches;
        // Values describe the rendered dry-ground model, not a survey, water
        // depth or accessibility rating. The shared terrain loader validates NAVD88.
        p.observation={approachMetres:6,maxSampledGradePercent:Math.round(chosen.maxGrade*1000)/10,groundElevationMetres:Math.round(y*10)/10,
          maxSampledUphillGradePercent:Math.round(chosen.maxUphill*1000)/10 || 0,
          maxSampledDownhillGradePercent:Math.round(chosen.maxDownhill*1000)/10 || 0};
        // A local six-metre approach cue for the shared journal/map; not a
        // full route from the player, nor a surveyed accessibility claim.
        p.approach=summarizeApproach(chosen);
        p.approachProfile=summarizeProfile(chosen);
        p.approachSteepestSection=steepestSection(chosen);
        const entry=p.approach.points[0];
        // Preserve a second independently validated local entry when it is
        // genuinely distinct. Do not direct players across an untested chord.
        if(alternate){
          const e=alternate.points[0], dx=e[0]-p.x,dz=e[1]-p.z;
          if(Math.hypot(e[0]-entry[0],e[1]-entry[1])>=1 && Math.hypot(dx,dz)>=1){
            p.alternativeApproachProfile=summarizeProfile(alternate);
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
        for(const key of ['surface','width','incline']){
          if(typeof t[key]==='string' && t[key].trim())mapEvidence[key]=t[key].trim();
        }
        result.push({name:site.name,x:p.x,z:p.z,osmId:wayId,story:site.story,source:site.source,observation:p.observation,approach:p.approach,approachProfile:p.approachProfile,approachSteepestSection:p.approachSteepestSection,mapEvidence,...(p.alternativeApproach?{alternativeApproach:p.alternativeApproach,alternativeApproachProfile:p.alternativeApproachProfile,alternativeApproachSteepestSection:p.alternativeApproachSteepestSection}:{})});break;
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
// Dry-profile topology guard reused from UW PR #113; check intervals as well
// as sampled points so narrow mapped Lake Union inlets cannot be skipped.
function mappedDryPoint(xz,lakes,segments) {
  const [x,z]=xz;
  return !lakes.some(lake=>ring(x,z,lake.outer)&&!lake.holes.some(h=>ring(x,z,h))) &&
    !segments.some(([a,b])=>boundarySegmentsTouch(xz,xz,a,b));
}
function mappedDryProfile(profile,lakes,segments) {
  if(!Array.isArray(profile)||!profile.length)return false;
  // Every polygon has already passed the topology guard. A continuous
  // polyline starting on dry ground cannot enter water without touching
  // an outer or hole edge. Classify its first point once, then test every
  // closed interval (including both endpoints) against all mapped edges.
  // This retains tangencies and sub-sample inlets without re-running the
  // point-in-polygon test for each interpolated DEM sample.
  if(!mappedDryPoint(profile[0].xz,lakes,segments))return false;
  for(let i=1;i<profile.length;i++){
    const previous=profile[i-1].xz,xz=profile[i].xz;
    if(segments.some(([a,b])=>boundarySegmentsTouch(previous,xz,a,b)))return false;
  }
  return true;
}
// For disjoint segments the minimum distance occurs at an endpoint of
// at least one segment. The existing NHD intersection guard runs first.
// Use full mapped edges and approach intervals rather than sample-to-vertex
// distances: the nearest point can fall between DEM samples.
function pointSegmentDistance(p,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],len2=dx*dx+dz*dz;
  const t=len2>0?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/len2)):0;
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);
}
function minimumMappedClearance(profile,segments,world) {
  let distance=Infinity;
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1].xz,b=profile[i].xz;
    const minX=Math.min(a[0],b[0]),maxX=Math.max(a[0],b[0]);
    const minZ=Math.min(a[1],b[1]),maxZ=Math.max(a[1],b[1]);
    for(const [c,d] of segments){
      // Bounding-box separation is a lower bound, not an approximate
      // shoreline distance. Skip only edges strictly beyond the best exact
      // distance so near edges and the collision-radius equality survive.
      const dx=Math.max(0,minX-Math.max(c[0],d[0]),Math.min(c[0],d[0])-maxX);
      const dz=Math.max(0,minZ-Math.max(c[1],d[1]),Math.min(c[1],d[1])-maxZ);
      if(Math.hypot(dx,dz)>distance+1e-9)continue;
      distance=Math.min(distance,pointSegmentDistance(a,c,d),pointSegmentDistance(b,c,d),
        pointSegmentDistance(c,a,b),pointSegmentDistance(d,a,b));
    }
  }
  // NHD is clipped to the loaded extent. Along each straight approach
  // interval the nearest extent edge occurs at an endpoint; the entire
  // route must be farther from the crop than its nearest mapped water.
  const coverage=Math.min(...profile.map(({xz:[x,z]})=>distanceToCoverageEdge({x,z},world)));
  return {
    nearestMetres:Number.isFinite(distance)&&Number.isFinite(coverage)&&distance+.002<coverage?distance:null,
    // A known nearby edge is positive evidence even if the crop is closer.
    // Conversely, a crop inside the probe radius cannot certify clearance.
    probeOverlap:distance<=checkpointClearanceRadius?true:
      Number.isFinite(coverage)&&coverage>checkpointClearanceRadius+.002?false:null
  };
}
// Validate each independent water feature before using its geometry. A damaged
// sibling cannot erase a positive collision with an intact feature.
function validWaterPolygon(lake) {
  if(!lake || typeof lake!=='object' || !simpleBoundary(lake.outer) || !Array.isArray(lake.holes))return false;
  for(const hole of lake.holes){
    if(!simpleBoundary(hole)||!strictlyContainedHole(hole,lake.outer))return false;
  }
  for(let i=0;i<lake.holes.length;i++){
    for(let j=0;j<i;j++)if(!disjointHoles(lake.holes[i],lake.holes[j]))return false;
  }
  return true;
}
function prepareWaterEvidence(collection) {
  // All checkpoints in one append use the same loaded NHD collection.
  // Validate topology and canonicalize edges once, not once per checkpoint.
  // Do not cache across calls: a later terrain load may supply new geometry.
  if(!Array.isArray(collection) || !collection.length)return null;
  const polygons=Array.from(collection).filter(validWaterPolygon);
  const complete=polygons.length===collection.length;
  const namesVerified=complete&&polygons.every(p=>typeof p.name==='string' &&
    p.name.length>0 && p.name===p.name.trim() &&
    (p.name==='Lake Union'||p.name.replace(/\s+/g,' ').toLowerCase()!=='lake union'));
  const lakes=polygons.filter(p=>p.name==='Lake Union');
  const level=namesVerified&&lakes.length&&lakes.every(p=>Number.isFinite(p.level)&&p.level===lakes[0].level)?lakes[0].level:null;
  const edges=[];
  for(const lake of polygons){
    for(const ring of [lake.outer,...lake.holes]){
      const kind=ring===lake.outer?'outer':'hole';
      for(let i=1;i<ring.length;i++){
        const a=ring[i-1],b=ring[i];
        const segment=a[0]<b[0] || (a[0]===b[0] && a[1]<=b[1])?[a,b]:[b,a];
        const [start,end]=segment;
        const dx=end[0]-start[0],dz=end[1]-start[1],len2=dx*dx+dz*dz;
        if(Number.isFinite(len2)&&len2>0)edges.push({segment,kind,lakeName:lake.name,dx,dz,len2});
      }
    }
  }
  return {polygons,complete,lakes,level,edges,segments:edges.map(e=>e.segment)};
}
function attachWaterEvidence(target, world, prepared) {
  // Every mapped Ai2 walk needs independent NHD clearance; only Waterway 15
  // has a site-specific Lake Union shoreline observation.
  const shorelineSite=target.osmId===66775791;
  if(!prepared){
    // An unavailable collection is not evidence of dry ground. Keep the
    // checkpoint and model samples, but withhold walking cues and comparisons.
    target.localNhdEvidence={primaryDry:null,
      ...(target.alternativeApproachProfile?{alternativeDry:null}:{}),complete:false};
    return;
  }
  const {polygons,complete,lakes,level,edges,segments}=prepared;
  // Multiple NHD parts may contain duplicate or intersecting exterior
  // rings. Without a verified polygon union their shared edges are not
  // trustworthy shoreline evidence. Fail closed for touching/overlapping
  // outer rings (including nested parts); retain valid disjoint parts.
  // The rendered water geometry and the discovery checkpoint stay unchanged.
  let distance=Infinity, nearest=null, nearestSegment=null, boundaryKind=null;
  // Reuse the numerical tie guard from PR #113. A canonical edge is not a unique direction.
  let nearCandidates=[];
  const tieTolerance=1e-6; // Numerical tolerance, not a survey accuracy claim.
  // Preserve the original mapped segment; the nearest edge may bound a dry island.
  const segmentOrder=(a,b)=>a[0][0]-b[0][0] || a[0][1]-b[0][1] || a[1][0]-b[1][0] || a[1][1]-b[1][1];
  if(shorelineSite)for(const {segment,kind,lakeName,dx,dz,len2} of edges){
    if(lakeName!=='Lake Union')continue;
    const [[ax,az]]=segment;
    const t=Math.max(0,Math.min(1,((target.x-ax)*dx+(target.z-az)*dz)/len2));
    const x=ax+t*dx,z=az+t*dz,d=Math.hypot(target.x-x,target.z-z);
    if(!Number.isFinite(d))continue;
    if(d<distance-tieTolerance)nearCandidates=[];
    if(d<=distance+tieTolerance)nearCandidates.push({d,x,z});
    if(d<distance || (d===distance && (x<nearest[0] || (x===nearest[0] && (z<nearest[1] || (z===nearest[1] && segmentOrder(segment,nearestSegment)<0)))))){
      distance=d;nearest=[x,z];nearestSegment=segment;boundaryKind=kind;
    }
  }
  // Independently cross-check the sampled walking intervals against the
  // mapped Lake Union polygon. Keep discovery identity and rewards intact.
  const dry=profile=>{
    const clear=mappedDryProfile(profile,polygons,segments);
    return clear&&!complete?null:clear;
  };
  target.localNhdEvidence={primaryDry:dry(target.approachProfile),
    ...(target.alternativeApproachProfile?{alternativeDry:dry(target.alternativeApproachProfile)}:{}),
    ...(!complete?{complete:false}:{})};
  // Keep a separate, optional horizontal observation for all three mapped
  // walks. A positive distance is neither a surveyed safety margin nor a
  // water depth. Never present clearance for an incomplete collection or
  // a route that intersects a mapped boundary.
  if(complete){
    const primary=target.localNhdEvidence.primaryDry===true?
      minimumMappedClearance(target.approachProfile,segments,world):null;
    const alternative=target.localNhdEvidence.alternativeDry===true?
      minimumMappedClearance(target.alternativeApproachProfile,segments,world):null;
    const rounded=n=>Math.round(n*10)/10||0;
    const clearance={
      ...(primary?.nearestMetres!=null?{primaryMetres:rounded(primary.nearestMetres)}:{}),
      ...(alternative?.nearestMetres!=null?{alternativeMetres:rounded(alternative.nearestMetres)}:{})
    };
    if(Object.keys(clearance).length)target.mappedWaterClearance=clearance;
    // Exact proximity and coverage are distinct from the globally nearest edge.
    if(primary||alternative)target.mappedWaterProbeOverlap={
      ...(primary?{primary:primary.probeOverlap}:{}),
      ...(alternative?{alternative:alternative.probeOverlap}:{})
    };
  }
  // Even an incomplete collection can establish a positive conflict with an
  // intact water edge. Never publish nearest distance or certify clearance
  // from partial data; keep the other entry unknown independently.
  if(!complete){
    const positive=profile=>profile?.length &&
      minimumMappedClearance(profile,segments,world).probeOverlap===true;
    const overlap={
      ...(target.localNhdEvidence.primaryDry!==false&&positive(target.approachProfile)?{primary:true}:{}),
      ...(target.localNhdEvidence.alternativeDry!==false&&positive(target.alternativeApproachProfile)?{alternative:true}:{})
    };
    if(Object.keys(overlap).length)target.mappedWaterProbeOverlap=overlap;
  }
  if(!complete || !shorelineSite)return;
  // Geometry has been checked independently, so preserve conflict warnings
  // even when the Lake Union model datum cannot be established.
  // Overlapping parts invalidate nearest-boundary evidence, not positive
  // water intersections. Each valid polygon independently constrains walking.
  for(let i=0;i<lakes.length;i++){
    for(let j=0;j<i;j++){
      if(!disjointHoles(lakes[i].outer,lakes[j].outer))return;
    }
  }
  if(!Number.isFinite(level))return;
  // A model-dry marker inside mapped water cannot supply a shoreline observation.
  // Preserve exact-edge behavior; verified dry holes remain eligible.
  if(distance>1e-6 && !mappedDryPoint([target.x,target.z],polygons,segments))return;
  const coverage=distanceToCoverageEdge(target,world);
  if(!nearest || !Number.isFinite(distance) || !Number.isFinite(coverage) || distance+.002>=coverage)return;
  // A named Lake Union edge may be submerged within a differently named
  // NHD polygon. It is not independent land/water boundary evidence there.
  // Test only the equally-near candidate points: remote overlap does not
  // invalidate a local observation, and all polygons still constrain walks.
  const otherWater=polygons.filter(p=>p.name!=='Lake Union');
  if(otherWater.length){
    const otherSegments=edges.filter(e=>e.lakeName!=='Lake Union').map(e=>e.segment);
    if(nearCandidates.some(q=>q.d-distance<=tieTolerance &&
      !mappedDryPoint([q.x,q.z],otherWater,otherSegments)))return;
  }
  // Use the exact samples accepted during approach validation rather than
  // querying the terrain again or subtracting from rounded journal values.
  // All coordinates have already passed the same DEM coverage check.
  const ground=rawProfileElevations.get(target.approachProfile)?.at(-1);
  if(!Number.isFinite(ground))return;
  const datumRange=profile=>{
    const samples=rawProfileElevations.get(profile);
    if(!samples?.length)return null;
    const values=samples.map(y=>y-level);
    return values.every(Number.isFinite)?{minimumMetres:Math.round(Math.min(...values)*10)/10||0,
      maximumMetres:Math.round(Math.max(...values)*10)/10||0}:null;
  };
  const primary=target.localNhdEvidence.primaryDry?datumRange(target.approachProfile):null;
  const alternative=target.localNhdEvidence.alternativeDry?datumRange(target.alternativeApproachProfile):null;
  const bearingAmbiguous=nearCandidates.some(q=>q.d-distance<=tieTolerance && Math.hypot(q.x-nearest[0],q.z-nearest[1])>tieTolerance);
  target.waterEvidence={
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
    ...(bearingAmbiguous?{boundaryBearingAmbiguous:true}:{}),
    boundaryBearingDegrees:distance<tieTolerance||bearingAmbiguous?null:
      (Math.round(Math.atan2(nearest[0]-target.x,target.z-nearest[1])*180/Math.PI)+360)%360,
    // An exact NHD edge is not independently verified dry land.
    ...(distance>tieTolerance?{modelGroundMinusWaterMetres:Math.round((ground-level)*10)/10 || 0}:{}),
    source:'Washington Ecology NHD / USACE Seattle District'
  };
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
function withFieldNotes(target) {
  const o=target.observation;
  const notes=[target.story,
    'Model field notes (NAVD88): ground '+o.groundElevationMetres.toFixed(1)+' m; maximum sampled grade '+o.maxSampledGradePercent.toFixed(1)+'% along the '+o.approachMetres+' m approach.'];
  // Interpolation density is not DEM resolution. Report the actual grid
  // spacing independently of the local sampling step; the renderer also
  // adjusts the surface near the mapped shoreline.
  const e=target.elevationEvidence;
  if(e)notes.push('Model evidence: terrain grid spacing '+e.gridSpacingMetres[0].toFixed(2)+' × '+e.gridSpacingMetres[1].toFixed(2)+' m; approach samples at most '+e.maxApproachSampleSpacingMetres+' m apart are interpolated from the rendered surface, not independent elevation measurements.');
  // Directional grades use the same samples in walking order, not the
  // direction in which OSM nodes happen to be stored.
  notes.push('Sampled walking grades: uphill '+o.maxSampledUphillGradePercent.toFixed(1)+'%; downhill '+o.maxSampledDownhillGradePercent.toFixed(1)+'% (maximum magnitudes).');
  // Give the player a local fieldwork cue using the already validated path.
  // The compass points from the checkpoint toward its entry, not along a
  // straight-line shortcut or a complete route from the player's position.
  const primaryConflict=target.localNhdEvidence?.primaryDry===false;
  const alternativeConflict=target.localNhdEvidence?.alternativeDry===false;
  const primaryCropUnknown=target.mappedWaterProbeOverlap?.primary===null;
  const alternativeCropUnknown=target.mappedWaterProbeOverlap?.alternative===null;
  const primaryUnknown=target.localNhdEvidence?.primaryDry===null||primaryCropUnknown;
  const alternativeUnknown=target.localNhdEvidence?.alternativeDry===null||alternativeCropUnknown;
  const primaryNear=target.mappedWaterProbeOverlap?.primary===true;
  const alternativeNear=target.mappedWaterProbeOverlap?.alternative===true;
  const a=target.approach, entry=a?.points?.[0];
  if(point(entry)&&Number.isFinite(a.entryElevationMetres)&&Number.isFinite(a.netRiseMetres)){
    const dx=entry[0]-target.x,dz=entry[1]-target.z;
    const direction=!primaryConflict&&!primaryUnknown&&!primaryNear&&Math.hypot(dx,dz)>=1?
      ' Entry bearing from the checkpoint: '+((Math.round(Math.atan2(dx,-dz)*180/Math.PI)+360)%360)+'° (north = 0°). Follow the mapped path, not a straight-line shortcut.':'';
    const rise=a.netRiseMetres;
    const change=rise===0?'no net elevation change at 0.1 m precision':(rise>0?'net rise ':'net descent ')+Math.abs(rise).toFixed(1)+' m';
    notes.push('Local model approach: entry elevation '+a.entryElevationMetres.toFixed(1)+' m NAVD88; '+change+' toward the checkpoint.'+direction);
    if(!primaryConflict&&!primaryUnknown&&!primaryNear&&Number.isInteger(a.arrivalBearingDegrees))
      notes.push('Mapped final-leg walking heading: '+a.arrivalBearingDegrees+'° (north = 0°).');
    if(Number.isFinite(a.entryChordMetres)&&a.entryChordMetres<o.approachMetres-.1)
      notes.push('The mapped approach bends or doubles back: '+a.entryChordMetres.toFixed(1)+' m straight-line separation versus '+o.approachMetres+' m along the path.');
    if(Number.isFinite(a.sampledAscentMetres)&&Number.isFinite(a.sampledDescentMetres))
      notes.push('Sampled cumulative ascent '+a.sampledAscentMetres.toFixed(1)+' m; descent '+a.sampledDescentMetres.toFixed(1)+' m. These describe the rendered terrain, including shoreline adjustments, not a raw DEM survey.');
  }
  const profile=target.approachProfile;
  if(profile?.length){
    const elevations=profile.map(s=>s.modelElevationMetres);
    notes.push('Sampled model elevation range: '+Math.min(...elevations).toFixed(1)+'–'+Math.max(...elevations).toFixed(1)+' m NAVD88 along the local approach; interpolated, not surveyed.');
  }
  const alt=target.alternativeApproach;
  if(primaryConflict)notes.push('Primary entry conflicts with mapped NHD water; its sampled grades are model observations, not a confirmed dry walking route.');
  if(alternativeConflict)notes.push('Alternative entry conflicts with mapped NHD water; do not use it as a dry walking route.');
  if(target.localNhdEvidence?.primaryDry===null||target.localNhdEvidence?.alternativeDry===null)
    notes.push('Incomplete mapped NHD geometry; an unverified entry is not a confirmed dry walking route.');
  if(primaryCropUnknown||alternativeCropUnknown)
    notes.push('The mapped NHD extent does not cover the full collision-probe radius of '+[primaryCropUnknown?'primary':null,alternativeCropUnknown?'alternative':null].filter(Boolean).join(' and ')+' entry. Walking headings are withheld; water outside the map is unknown.');
  if(primaryNear||alternativeNear){
    const entries=[primaryNear?'primary':null,alternativeNear?'alternative':null].filter(Boolean);
    notes.push('Field task: '+entries.join(' and ')+' mapped path centreline'+(entries.length===1?' is':'s are')+
      ' within the '+checkpointClearanceRadius+' m collision-probe radius of a mapped NHD water edge. Walking headings for these entries are withheld; discrete probes do not establish continuous clearance or surveyed path width.');
  }
  if(alt){
    notes.push((alternativeUnknown?'Alternative model entry (NHD unverified): maximum sampled grade ':alternativeConflict?'Alternative model entry (NHD conflict): maximum sampled grade ':alternativeNear?'Alternative model entry (near mapped water): maximum sampled grade ':'Alternative validated local entry: '+alt.entryBearingDegrees+'° from the checkpoint; maximum sampled grade ')+alt.maxSampledGradePercent.toFixed(1)+'% along the 6 m mapped path. Neither entry is a complete route.');
    if(!alternativeConflict&&!alternativeUnknown&&!alternativeNear&&Number.isInteger(alt.arrivalBearingDegrees))
      notes.push('Alternative final-leg walking heading: '+alt.arrivalBearingDegrees+'° (north = 0°).');
    // Reuse the comparative journal's independent alternative elevation log
    // (PR #113). The profile is already sampled by the live terrain adapter.
    const altProfile=target.alternativeApproachProfile;
    if(altProfile?.length){
      const elevations=altProfile.map(s=>s.modelElevationMetres);
      if([alt.entryElevationMetres,alt.netRiseMetres,...elevations].every(Number.isFinite)){
        const rise=alt.netRiseMetres;
        const change=rise===0?'0.0 m (rounded)':(rise>0?'+':'')+rise.toFixed(1)+' m';
        notes.push('Alternative model elevation log (NAVD88): entry '+alt.entryElevationMetres.toFixed(1)+' m; sampled range '+Math.min(...elevations).toFixed(1)+'–'+Math.max(...elevations).toFixed(1)+' m; signed net rise '+change+'. Interpolated, not surveyed.');
      }
    }
    // Compare cumulative walking effort, not just the signed endpoint rise.
    // Both entries are already validated and sampled in walking order.
    if([alt.sampledAscentMetres,alt.sampledDescentMetres].every(Number.isFinite)){
      notes.push('Alternative sampled cumulative ascent '+alt.sampledAscentMetres.toFixed(1)+' m; descent '+alt.sampledDescentMetres.toFixed(1)+' m.');
      if(!primaryConflict&&!alternativeConflict&&!primaryUnknown&&!alternativeUnknown&&!primaryNear&&!alternativeNear&&Number.isFinite(a?.sampledAscentMetres)){
        const difference=alt.sampledAscentMetres-a.sampledAscentMetres;
        notes.push('Field task: '+(Math.abs(difference)<.05?'both entries have the same rounded sampled ascent':
          (difference>0?'the primary entry':'the alternative entry')+' has '+Math.abs(difference).toFixed(1)+' m less sampled ascent')+'. Compare the full profiles; this is not an accessibility rating.');
      }
    }
    notes.push('Alternative sampled walking grades: uphill '+alt.maxSampledUphillGradePercent.toFixed(1)+'%; downhill '+alt.maxSampledDownhillGradePercent.toFixed(1)+'%.');
  }
  // Expose the steep interval as a fieldwork cue in the existing story
  // slot. A flat or unavailable interval is not a fabricated slope.
  const steep=steepIntervalNote(target.approachSteepestSection,'Primary steepest sampled interval');
  const alternateSteep=steepIntervalNote(target.alternativeApproachSteepestSection,'Alternative steepest sampled interval');
  if(steep)notes.push(steep);
  if(alt&&alternateSteep)notes.push(alternateSteep);
  if(alt&&!primaryConflict&&!alternativeConflict&&!primaryUnknown&&!alternativeUnknown&&!primaryNear&&!alternativeNear&&(steep||alternateSteep))notes.push('Field task: compare the two validated local entries in walking order; neither is a surveyed accessibility assessment.');
  const clearance=target.mappedWaterClearance;
  if(clearance){
    const fmt=n=>n===0?'less than 0.1 m':n.toFixed(1)+' m';
    const entries=[Number.isFinite(clearance.primaryMetres)?'primary '+fmt(clearance.primaryMetres):null,
      Number.isFinite(clearance.alternativeMetres)?'alternative '+fmt(clearance.alternativeMetres):null].filter(Boolean);
    if(entries.length)notes.push('Closest horizontal separation from mapped NHD water edges: '+entries.join('; ')+
      '. Model geometry only, not surveyed clearance, flood risk, or water depth.');
  }
  // A comparative field exercise, not a route recommendation: only compare
  // independently verified entries with both observations available. Use the
  // displayed precision, so an apparent tie cannot become a claimed tradeoff.
  if(clearance && alt && Number.isFinite(clearance.primaryMetres) &&
      Number.isFinite(clearance.alternativeMetres) &&
      Number.isFinite(o.maxSampledGradePercent) &&
      Number.isFinite(alt.maxSampledGradePercent)){
    const gradeDifference=o.maxSampledGradePercent-alt.maxSampledGradePercent;
    const distanceDifference=clearance.primaryMetres-clearance.alternativeMetres;
    if(gradeDifference*distanceDifference>0){
      const gentler=gradeDifference<0?'primary':'alternative';
      notes.push('Field task: the '+gentler+' entry has a lower maximum sampled grade but is closer to mapped water edges. Compare the observations independently; neither establishes accessibility or safety.');
    }
  }
  // Way tags are mapper-supplied, not measurements of the DEM approach.
  // Accept only plain, unambiguous display values; raw evidence remains intact.
  const mapped=target.mapEvidence||{}, attributes=[];
  if(typeof mapped.surface==='string' && /^[a-z][a-z_]{0,39}$/.test(mapped.surface))
    attributes.push('surface '+mapped.surface.replace(/_/g,' '));
  if(typeof mapped.width==='string' && /^(?:[0-9]+(?:\.[0-9]+)?)(?: m)?$/.test(mapped.width) && Number.isFinite(parseFloat(mapped.width)) && parseFloat(mapped.width)>0)
    attributes.push('width '+parseFloat(mapped.width)+' m');
  if(typeof mapped.incline==='string' && /^[+-]?[0-9]+(?:\.[0-9]+)?%$/.test(mapped.incline))
    attributes.push('way incline '+mapped.incline);
  if(attributes.length)notes.push('OpenStreetMap way tags: '+attributes.join('; ')+'. These are mapped attributes, not field measurements.');
  if(target.osmId===66775791){
    // Architect's documented design, not a simulated hydrology result.
    // No assumption about the visibility, accessibility or depth of the swale.
    const context=target.siteContext;
    if(context)notes.push(context.documentedFact+' '+context.fieldTask);
  }
  if(target.waterEvidence){
    const w=target.waterEvidence;
    notes.push('Mapped Lake Union boundary: '+w.mappedBoundaryDistanceMetres.toFixed(1)+' m away; model water level '+w.modelWaterLevelMetres+' m NAVD88. Not a walking route or live gauge reading.');
    if(w.boundaryKind==='hole')notes.push('The nearest edge bounds an interior dry area in the mapped water polygon, not necessarily the mainland shoreline.');
    if(w.boundaryBearingDegrees!==null)
      notes.push('Model bearing to mapped boundary: '+w.boundaryBearingDegrees+' degrees from north.');
    else if(w.boundaryBearingAmbiguous)
      notes.push('Equally near mapped boundary points give no unique compass bearing; record the distance without selecting a direction.');
    const primary=w.primaryApproachGroundMinusWater,alternative=w.alternativeApproachGroundMinusWater;
    if(primary||alternative){
      const fmt=v=>v.minimumMetres.toFixed(1)+' to '+v.maximumMetres.toFixed(1)+' m';
      const entries=[primary?'primary '+fmt(primary):null,alternative?'alternative '+fmt(alternative):null].filter(Boolean).join('; ');
      notes.push('Local entry elevation offsets from the model water datum (outside mapped NHD water): '+entries+'. These are model offsets, not water depth or flood extent.');
      // A dry mapped polygon classification and a vertical model offset
      // are independent observations. Explicitly flag a negative displayed
      // offset rather than treating the water datum as an inundation model.
      const below=[primary?.minimumMetres<0?'primary':null,
        alternative?.minimumMetres<0?'alternative':null].filter(Boolean);
      if(below.length)notes.push('Field task: '+below.join(' and ')+(below.length===1?' entry has':' entries have')+
        ' model samples below the water datum despite being outside mapped NHD water. Record the discrepancy; elevation alone does not establish flooding or connectivity.');
      // Distinguish a sampled profile spanning the datum from one entirely
      // below it. Compare only the displayed ranges; do not infer where a
      // real shoreline or a water crossing lies between model samples.
      const spanning=[primary&&primary.minimumMetres<0&&primary.maximumMetres>0?'primary':null,
        alternative&&alternative.minimumMetres<0&&alternative.maximumMetres>0?'alternative':null].filter(Boolean);
      if(spanning.length)notes.push('Field task: '+spanning.join(' and ')+(spanning.length===1?' entry spans':' entries span')+
        ' the model water datum at the displayed precision. Compare the signed elevation profiles; this is not a mapped water crossing.');
    }
    const difference=w.modelGroundMinusWaterMetres;
    if(Number.isFinite(difference))
      notes.push('Model ground minus water elevation: '+difference.toFixed(1)+' m. This is not water depth.');
    else notes.push('The checkpoint lies on the mapped boundary; a dry-ground elevation offset is not established.');
  }else if(target.osmId===66775791){
    notes.push('Mapped shoreline observation unavailable; record the missing evidence rather than estimating it.');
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
  const prepared=added.length?prepareWaterEvidence(terrain.polygons):null;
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
    attachWaterEvidence(target,world,prepared);
    target.story=withFieldNotes(target);
  }
  landmarks.push(...added);
  return added;
}
