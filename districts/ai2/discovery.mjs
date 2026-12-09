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
  ['disused','abandoned','proposed','demolished','removed'].some(k=>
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
        // The source way is a mapped fragment, not the entire named trail.
        // Only the six-metre local approach was checked for collision and grade.
        // Sort segment lengths so reversing OSM node order cannot alter rounding.
        const lengths=r.points.slice(1).map((b,i)=>Math.hypot(b[0]-r.points[i][0],b[1]-r.points[i][1]));
        const length=lengths.sort((a,b)=>a-b).reduce((sum,v)=>sum+v,0);
        const roundedLength=Math.round(length*10)/10;
        const mappedWayExtent=Number.isFinite(roundedLength)&&roundedLength>=6
          ?{lengthMetres:roundedLength,validatedApproachMetres:p.observation.approachMetres,
            // Opposite entries cover different chainage intervals of this stored
            // way, even when a loop revisits the same physical ground.
            localEntryCount:p.alternativeApproach?2:1,
            sampledWayChainageMetres:p.observation.approachMetres*(p.alternativeApproach?2:1)}:null;
        result.push({name:site.name,x:p.x,z:p.z,osmId:wayId,story:site.story,source:site.source,observation:p.observation,approach:p.approach,approachProfile:p.approachProfile,approachSteepestSection:p.approachSteepestSection,mapEvidence,...(mappedWayExtent?{mappedWayExtent}:{}),...(p.alternativeApproach?{alternativeApproach:p.alternativeApproach,alternativeApproachProfile:p.alternativeApproachProfile,alternativeApproachSteepestSection:p.alternativeApproachSteepestSection}:{})});break;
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
  // Array.every skips sparse indices; an absent vertex is not a shoreline.
  if(!Array.isArray(ring)||ring.length<4||!Array.from(ring).every(point)||
     ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1]||
     new Set(ring.map(p=>p.join(','))).size<3)return false;
  const twiceArea=signedDoubleArea(ring);
  // Only reject effectively zero area at the mapped millimetre scale.
  return Number.isFinite(twiceArea)&&Math.abs(twiceArea)>2e-6;
}
// Shared local-metre shoelace calculation for validated water/building rings.
function signedDoubleArea(ring) {
  const [x0,z0]=ring[0];
  let twiceArea=0;
  for(let i=1;i<ring.length;i++){
    const [ax,az]=ring[i-1],[bx,bz]=ring[i];
    twiceArea+=(ax-x0)*(bz-z0)-(bx-x0)*(az-z0);
  }
  return twiceArea;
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
// Share the existing mapped-edge projection between building and water evidence.
// Neither distance is a route, a survey, or an entrance locator.
function nearestOnSegment(target,start,end){
  const [ax,az]=start,[bx,bz]=end,dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz;
  if(!Number.isFinite(len2)||len2===0)return null;
  const t=Math.max(0,Math.min(1,((target.x-ax)*dx+(target.z-az)*dz)/len2));
  const x=ax+t*dx,z=az+t*dz,d=Math.hypot(target.x-x,target.z-z);
  return Number.isFinite(d)?{x,z,d}:null;
}
const segmentOrder=(a,b)=>a[0][0]-b[0][0] || a[0][1]-b[0][1] || a[1][0]-b[1][0] || a[1][1]-b[1][1];
// Compare compass bearings in walking order, not camera orientation or OSM node order.
// Use the existing final-leg heading; this is an observation cue, not a route.
function relativeObservation(bearing,heading) {
  if(!Number.isInteger(bearing)||!Number.isInteger(heading)||
     bearing<0||bearing>=360||heading<0||heading>=360)return null;
  const offset=(bearing-heading+540)%360-180;
  const direction=Math.abs(offset)<=15?'ahead':Math.abs(offset)>=165?'behind':offset>0?'right':'left';
  return {arrivalHeadingDegrees:heading,offsetDegrees:offset,direction};
}
// Use the runtime relation already supplied by systems/landmark-sites.js,
// not another hardcoded Seattle footprint. Only the exterior is compared.
function attachCommonsEvidence(target,world){
  if(target.osmId!==607520191||!Array.isArray(world.buildings))return;
  const matches=world.buildings.filter(b=>b?.id==='relation/16056550');
  if(matches.length!==1)return;
  const b=matches[0],tags=b.tags||{};
  if(tags.name!=='Northlake Commons'||tags.building!=='office'||
     tags['addr:housenumber']!=='3800'||tags['addr:street']!=='Latona Avenue Northeast'||
     !simpleBoundary(b.points)||ring(target.x,target.z,b.points))return;
  let distance=Infinity,nearest=null,nearestSegment=null;
  for(let i=1;i<b.points.length;i++){
    const a=b.points[i-1],b1=b.points[i];
    const [start,end]=a[0]<b1[0]||(a[0]===b1[0]&&a[1]<=b1[1])?[a,b1]:[b1,a];
    const hit=nearestOnSegment(target,start,end);
    if(!hit)continue;
    const {x,z,d}=hit;
    const segment=[start,end];
    if(d<distance || (d===distance && (x<nearest[0] || (x===nearest[0] && (z<nearest[1] || (z===nearest[1] && segmentOrder(segment,nearestSegment)<0)))))){
      distance=d;nearest=[x,z];nearestSegment=segment;
    }
  }
  const coverage=distanceToCoverageEdge(target,world);
  if(!Number.isFinite(distance)||distance<=.002||!Number.isFinite(coverage)||distance+.002>=coverage)return;
  target.commonsEvidence={osmId:b.id,address:'3800 Latona Avenue Northeast',
    exteriorDistanceMetres:Math.round(distance*10)/10,
    source:'https://www.openstreetmap.org/relation/16056550'};
  // Preserve an independent copy of the mapped edge for repeatable fieldwork.
  target.commonsBoundaryEvidence={nearestXZ:nearest.map(v=>Math.round(v*100)/100||0),
    segmentXZ:nearestSegment.map(p=>p.slice()),
    bearingDegrees:(Math.round(Math.atan2(nearest[0]-target.x,target.z-nearest[1])*180/Math.PI)+360)%360};
  const orientation=relativeObservation(target.commonsBoundaryEvidence.bearingDegrees,target.approach?.arrivalBearingDegrees);
  if(orientation)target.commonsOrientationEvidence=orientation;
  const alternativeOrientation=relativeObservation(target.commonsBoundaryEvidence.bearingDegrees,target.alternativeApproach?.arrivalBearingDegrees);
  if(alternativeOrientation)target.commonsAlternativeOrientationEvidence=alternativeOrientation;
  // The exterior distance remains useful if courtyard data is missing or
  // malformed. Area evidence requires the entire relation, not a clipped
  // polygon or an assumed solid rectangle. Reuse the shoreline topology guards.
  const holes=b.holes;
  if(!Array.isArray(holes)||!Array.from(holes).every(h=>simpleBoundary(h)&&strictlyContainedHole(h,b.points)))return;
  for(let i=0;i<holes.length;i++){
    for(let j=0;j<i;j++)if(!disjointHoles(holes[i],holes[j]))return;
  }
  if(![b.points,...holes].every(r=>r.every(([x,z])=>distanceToCoverageEdge({x,z},world)>.002)))return;
  const gross=Math.abs(signedDoubleArea(b.points))/2;
  const opening=holes.map(h=>Math.abs(signedDoubleArea(h))/2).sort((a,b)=>a-b).reduce((sum,a)=>sum+a,0);
  const net=gross-opening;
  if(!Number.isFinite(net)||net<=0)return;
  // Round only presentation values; retain the unrounded difference first.
  target.commonsFootprintEvidence={outerAreaSquareMetres:Math.round(gross),
    interiorOpeningSquareMetres:Math.round(opening),netFootprintSquareMetres:Math.round(net),
    interiorRingCount:holes.length};
}
function attachWaterEvidence(target, terrain, world) {
  if(target.osmId!==66775791 || !Array.isArray(terrain.polygons))return;
  const lakes=terrain.polygons.filter(p=>p?.name==='Lake Union');
  if(!lakes.length || !lakes.every(p=>Number.isFinite(p.level)&&p.level===lakes[0].level))return;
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
  let distance=Infinity, nearest=null, nearestSegment=null, boundaryKind=null;
  // Compare the actual mapped boundary at each validated local entry, not
  // the checkpoint's closest segment extended as an imaginary shoreline.
  const entries=[['primary',target.approach],['alternative',target.alternativeApproach]]
    .filter(([,a])=>point(a?.points?.[0]))
    .map(([key,a])=>({key,x:a.points[0][0],z:a.points[0][1],distance:Infinity}));
  // Reuse every already validated approach sample for an evidence-only
  // shoreline profile. Do not interpolate a new walking path or infer depth.
  const profiles=entries.map(({key})=>({key,samples:(key==='primary'?target.approachProfile:target.alternativeApproachProfile)
    .map(s=>({x:s.xz[0],z:s.xz[1],chainage:s.distanceMetres,distance:Infinity}))}));
  // Preserve the original mapped segment; the nearest edge may bound a dry island.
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
        for(const entry of entries){
          const sample=nearestOnSegment(entry,start,end);
          if(sample)entry.distance=Math.min(entry.distance,sample.d);
        }
        for(const profile of profiles)for(const sample of profile.samples){
          const hit=nearestOnSegment(sample,start,end);
          if(hit)sample.distance=Math.min(sample.distance,hit.d);
        }
        const hit=nearestOnSegment(target,start,end);
        if(!hit)continue;
        const {x,z,d}=hit;
        const segment=[start,end];
        if(d<distance || (d===distance && (x<nearest[0] || (x===nearest[0] && (z<nearest[1] || (z===nearest[1] && segmentOrder(segment,nearestSegment)<0)))))){
          distance=d;nearest=[x,z];nearestSegment=segment;boundaryKind=kind;
        }
      }
    }
  }
  const coverage=distanceToCoverageEdge(target,world);
  if(!nearest || !Number.isFinite(distance) || !Number.isFinite(coverage) || distance+.002>=coverage)return;
  const ground=terrain.height(target.x,target.z);
  if(!Number.isFinite(ground))return;
  target.waterEvidence={
    waterBody:'Lake Union',verticalDatum:'NAVD88',
    modelWaterLevelMetres:lakes[0].level,
    mappedBoundaryDistanceMetres:Math.round(distance*10)/10 || 0,
    // Seattle local metres: east is +x, north is -z. A compass observation
    // points toward the mapped polygon edge, NOT a walkable route or depth.
    nearestMappedBoundaryXZ:nearest.map(v=>Math.round(v*100)/100 || 0),
    boundaryKind,
    mappedBoundarySegmentXZ:nearestSegment.map(p=>p.slice()),
    boundaryBearingDegrees:distance<1e-6?null:
      (Math.round(Math.atan2(nearest[0]-target.x,target.z-nearest[1])*180/Math.PI)+360)%360,
    modelGroundMinusWaterMetres:Math.round((ground-lakes[0].level)*10)/10 || 0,
    source:'Washington Ecology NHD / USACE Seattle District'
  };
  // Independently apply the map crop guard at each entry. Omit a
  // comparison if the nearest boundary could lie outside loaded coverage.
  // These are plan-view offsets, not distance walked or water depth.
  const roundDistance=v=>Math.round(v*10)/10||0;
  const offsets={};
  for(const entry of entries){
    const edge=distanceToCoverageEdge(entry,world);
    if(!Number.isFinite(entry.distance)||!Number.isFinite(edge)||entry.distance+.002>=edge)continue;
    offsets[entry.key]={entryDistanceMetres:roundDistance(entry.distance),
      checkpointDistanceMetres:roundDistance(distance),
      changeMetres:roundDistance(distance-entry.distance)};
  }
  if(Object.keys(offsets).length)target.waterBoundaryOffsetEvidence=offsets;
  // The closest point can occur between endpoints on a bending shoreline.
  // Require trustworthy loaded coverage at *every* existing sample. Ties
  // retain the earliest walking-order sample (within the numerical tolerance).
  const sampledOffsets={};
  for(const {key,samples} of profiles){
    if(!samples.length||samples.some(s=>{
      const edge=distanceToCoverageEdge(s,world);
      return !Number.isFinite(s.distance)||!Number.isFinite(edge)||s.distance+.002>=edge;
    }))continue;
    let closest=samples[0],farthest=samples[0];
    for(const s of samples){
      if(s.distance<closest.distance-1e-9)closest=s;
      if(s.distance>farthest.distance+1e-9)farthest=s;
    }
    sampledOffsets[key]={minDistanceMetres:roundDistance(closest.distance),
      maxDistanceMetres:roundDistance(farthest.distance),
      closestChainageMetres:closest.chainage};
  }
  if(Object.keys(sampledOffsets).length)target.waterBoundaryProfileEvidence=sampledOffsets;
  // Compare the whole validated dry-ground model profile with the same
  // lake level used for the checkpoint. Below-level terrain is not evidence
  // of inundation: the shared NHD predicate, not elevation, defines water.
  const profileRange=profile=>{
    if(!Array.isArray(profile)||!profile.length)return null;
    let min=Infinity,max=-Infinity;
    for(const sample of profile){
      const delta=sample?.modelElevationMetres-lakes[0].level;
      if(!Number.isFinite(delta))return null;
      min=Math.min(min,delta);max=Math.max(max,delta);
    }
    const round=v=>Math.round(v*10)/10||0;
    return {minGroundMinusWaterMetres:round(min),maxGroundMinusWaterMetres:round(max)};
  };
  const primaryRange=profileRange(target.approachProfile);
  const alternativeRange=target.alternativeApproach?profileRange(target.alternativeApproachProfile):null;
  if(primaryRange)target.waterApproachEvidence={primary:primaryRange,...(alternativeRange?{alternative:alternativeRange}:{})};
  // Compare both independently validated final-leg headings, not the
  // player's camera or a route across the water. A zero-distance boundary
  // has no meaningful bearing; do not fabricate a relative direction.
  const bearing=target.waterEvidence.boundaryBearingDegrees;
  const primary=relativeObservation(bearing,target.approach?.arrivalBearingDegrees);
  const alternative=relativeObservation(bearing,target.alternativeApproach?.arrivalBearingDegrees);
  if(primary)target.waterOrientationEvidence={primary,...(alternative?{alternative}:{})};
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
  const a=target.approach, entry=a?.points?.[0];
  if(point(entry)&&Number.isFinite(a.entryElevationMetres)&&Number.isFinite(a.netRiseMetres)){
    const dx=entry[0]-target.x,dz=entry[1]-target.z;
    const direction=Math.hypot(dx,dz)>=1?
      ' Entry bearing from the checkpoint: '+((Math.round(Math.atan2(dx,-dz)*180/Math.PI)+360)%360)+'° (north = 0°). Follow the mapped path, not a straight-line shortcut.':'';
    const rise=a.netRiseMetres;
    const change=rise===0?'no net elevation change':(rise>0?'net rise ':'net descent ')+Math.abs(rise).toFixed(1)+' m';
    notes.push('Local model approach: entry elevation '+a.entryElevationMetres.toFixed(1)+' m NAVD88; '+change+' toward the checkpoint.'+direction);
    if(Number.isInteger(a.arrivalBearingDegrees))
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
  if(alt){
    notes.push('Alternative validated local entry: '+alt.entryBearingDegrees+'° from the checkpoint; maximum sampled grade '+alt.maxSampledGradePercent.toFixed(1)+'% along the 6 m mapped path. Neither entry is a complete route.');
    if(Number.isInteger(alt.arrivalBearingDegrees))
      notes.push('Alternative final-leg walking heading: '+alt.arrivalBearingDegrees+'° (north = 0°).');
    notes.push('Alternative sampled walking grades: uphill '+alt.maxSampledUphillGradePercent.toFixed(1)+'%; downhill '+alt.maxSampledDownhillGradePercent.toFixed(1)+'%.');
  }
  // Expose the steep interval as a fieldwork cue in the existing story
  // slot. A flat or unavailable interval is not a fabricated slope.
  const steep=steepIntervalNote(target.approachSteepestSection,'Primary steepest sampled interval');
  const alternateSteep=steepIntervalNote(target.alternativeApproachSteepestSection,'Alternative steepest sampled interval');
  if(steep)notes.push(steep);
  if(alt&&alternateSteep)notes.push(alternateSteep);
  if(alt&&(steep||alternateSteep))notes.push('Field task: compare the two validated local entries in walking order; neither is a surveyed accessibility assessment.');
  const extent=target.mappedWayExtent;
  if(extent){
    const count=extent.localEntryCount;
    notes.push('Field task: compare the '+extent.lengthMetres.toFixed(1)+' m mapped OSM way fragment with '+extent.sampledWayChainageMetres+' m of sampled way chainage across '+count+' displayed local '+(count===1?'entry':'entries')+' ('+extent.validatedApproachMetres+' m each). Chainage counts distance along the mapped node sequence, not unique ground coverage. The samples do not establish continuous clearance of the whole way; this is not the length of the entire named trail or a verified route.');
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
  if(target.commonsEvidence){
    const c=target.commonsEvidence;
    notes.push('Northlake Commons field task: compare the mapped building exterior at '+c.address+' (OSM relation 16056550), '+c.exteriorDistanceMetres.toFixed(1)+' m away in plan view, with the local walking approach. This is not a route, entrance location, or permission to enter.');
    const edge=target.commonsBoundaryEvidence;
    if(edge)notes.push('Observe the mapped exterior edge at '+edge.bearingDegrees+' degrees from north; this is a plan-view bearing, not a confirmed facade, sightline, or entrance.');
    const orientation=target.commonsOrientationEvidence;
    if(orientation)notes.push('Orientation task: relative to the primary mapped arrival heading, the exterior observation is '+orientation.direction+' ('+Math.abs(orientation.offsetDegrees)+' degrees). This is a plan-view cue, not camera guidance or a verified line of sight.');
    const alternateOrientation=target.commonsAlternativeOrientationEvidence;
    if(alternateOrientation)notes.push('From the other validated local entry, the exterior observation is '+alternateOrientation.direction+' ('+Math.abs(alternateOrientation.offsetDegrees)+' degrees). Compare the two mapped arrival headings; this is not a verified sightline or entrance.');
    const f=target.commonsFootprintEvidence;
    if(f)notes.push('Mapped plan-view research: the outer footprint encloses about '+f.outerAreaSquareMetres+' square metres; mapped interior openings total about '+f.interiorOpeningSquareMetres+' square metres, leaving a net footprint of about '+f.netFootprintSquareMetres+' square metres. Compare the courtyard opening with the exterior; this is not usable floor area, surveyed dimensions, or a claim of public access.');
    else notes.push('Complete footprint area evidence unavailable; do not assume the courtyard is filled.');
  }
  if(target.waterEvidence){
    const w=target.waterEvidence;
    notes.push('Mapped Lake Union boundary: '+w.mappedBoundaryDistanceMetres.toFixed(1)+' m away; model water level '+w.modelWaterLevelMetres+' m NAVD88. Not a walking route or live gauge reading.');
    if(w.boundaryKind==='hole')notes.push('The nearest edge bounds an interior dry area in the mapped water polygon, not necessarily the mainland shoreline.');
    if(w.boundaryBearingDegrees!==null)
      notes.push('Model bearing to mapped boundary: '+w.boundaryBearingDegrees+' degrees from north.');
    const orientation=target.waterOrientationEvidence;
    if(orientation){
      const describe=o=>o.direction+' ('+Math.abs(o.offsetDegrees)+' degrees)';
      notes.push('Shoreline orientation: relative to the primary mapped arrival heading, the boundary is '+describe(orientation.primary)+(orientation.alternative?'; from the other validated entry, it is '+describe(orientation.alternative):'')+'. Compare in plan view only; this is not a verified line of sight or permission to approach the water.');
    }
    const difference=w.modelGroundMinusWaterMetres;
    notes.push('Model ground minus water elevation: '+difference.toFixed(1)+' m. This is not water depth.');
    const offsets=target.waterBoundaryOffsetEvidence;
    if(offsets){
      const describe=(key,entry)=>key+' '+entry.entryDistanceMetres.toFixed(1)+' to '+entry.checkpointDistanceMetres.toFixed(1)+' m';
      notes.push('Field task: compare plan-view offsets to the mapped Lake Union boundary in walking order: '+Object.entries(offsets).map(([key,entry])=>describe(key,entry)).join('; ')+'. These are straight-line offsets at the validated endpoints, not a walking route, water depth, or continuously checked distance to the shore.');
    }
    const sampledOffsets=target.waterBoundaryProfileEvidence;
    if(sampledOffsets){
      const describe=([key,s])=>key+' '+s.minDistanceMetres.toFixed(1)+'–'+s.maxDistanceMetres.toFixed(1)+' m (closest sample '+s.closestChainageMetres.toFixed(1)+' m from entry)';
      notes.push('Sampled mapped boundary offset range: '+Object.entries(sampledOffsets).map(describe).join('; ')+'. Compare the closest sample with the endpoints; this is plan-view model evidence, not continuous shoreline clearance or underwater depth.');
    }
    const ranges=target.waterApproachEvidence;
    if(ranges){
      const describe=r=>r.minGroundMinusWaterMetres.toFixed(1)+' to '+r.maxGroundMinusWaterMetres.toFixed(1)+' m';
      notes.push('Sampled local model ground minus Lake Union level: primary '+describe(ranges.primary)+(ranges.alternative?'; alternative '+describe(ranges.alternative):'')+'. Negative values alone do not establish inundation; these are not water depths.');
    }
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
    attachCommonsEvidence(target,world);
    attachWaterEvidence(target,terrain,world);
    target.story=withFieldNotes(target);
  }
  landmarks.push(...added);
  return added;
}
