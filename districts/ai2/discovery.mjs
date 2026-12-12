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
  // A stale highway tag can coexist with an OSM lifecycle marker. A static
  // research walk must not route onto a proposed or retired facility.
  ['construction','disused','abandoned','proposed','demolished','removed','razed'].some(k=>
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
  // OSM also represents enclosed features as location=indoor or outdoor=no.
  // https://wiki.openstreetmap.org/wiki/Tag:location%3Dindoor
  // https://wiki.openstreetmap.org/wiki/Tag:indoor%3Dyes
  t.outdoor==='no' || ['indoor','underground','overground','overhead','underwater','roof'].includes(t.location) ||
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
    // A retraced mapped segment is not an independent six-metre approach.
    // Reject only a numerical 180-degree reversal, not an ordinary bend.
    // Adjacent duplicate OSM nodes have already been skipped above.
    if(route.length>1){
      const prior=route[route.length-2];
      const ix=x-prior[0],iz=z-prior[1],incoming=Math.hypot(ix,iz);
      if(incoming>1e-9){
        const ux=ix/incoming,uz=iz/incoming,vx=(bx-x)/length,vz=(bz-z)/length;
        if(ux*vx+uz*vz<0 && Math.abs(ux*vz-uz*vx)<=1e-10)return null;
      }
    }
    const travel=Math.min(length,remaining), steps=Math.ceil(travel/approachSampleSpacing);
    // A local entry must be a simple path, not six metres accumulated by
    // circling a small mapped loop. Check the actual travelled segment
    // (including a partial final leg), never an unvisited continuation.
    // Adjacent bends remain valid; the reversal guard above handles overlap
    // with the immediately preceding leg.
    const end=[x+(bx-x)*(travel/length),z+(bz-z)*(travel/length)];
    for(let j=1;j<route.length-1;j++){
      if(boundarySegmentsTouch(route[j-1],route[j],[x,z],end))return null;
    }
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
// Two local entries may individually be simple but still cross each other
// before the checkpoint. Only their common final endpoint may touch.
function independentApproaches(a,b) {
  for(let i=1;i<a.length;i++){
    for(let j=1;j<b.length;j++){
      if(i===a.length-1&&j===b.length-1){
        const p=a[i], u=a[i-1],v=b[j-1];
        const ux=u[0]-p[0],uz=u[1]-p[1],vx=v[0]-p[0],vz=v[1]-p[1];
        // Same-ray final legs overlap, rather than merely sharing an endpoint.
        const scale=Math.hypot(ux,uz)*Math.hypot(vx,vz);
        if(scale>0&&ux*vx+uz*vz>0&&Math.abs(ux*vz-uz*vx)<=scale*1e-10)return false;
      }else if(boundarySegmentsTouch(a[i-1],a[i],b[j-1],b[j]))return false;
    }
  }
  return true;
}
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
      // Identical geometric segments can occur more than once on a looping way.
      // Break otherwise exact candidate ties by the canonical node sequence,
      // not the input traversal order. Keep ordinary checkpoint priorities.
      let canonicalForward=true;
      for(let i=0;i<r.points.length;i++){
        const a=r.points[i],b=r.points[r.points.length-1-i];
        const order=a[0]-b[0]||a[1]-b[1];
        if(order){canonicalForward=order<0;break;}
      }
      const candidates=[], fallback=[];
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1], b=r.points[i], length=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if(!Number.isFinite(length)||length<.5)continue;
        // Sample on the mapped centerline, not a guessed shoreline or building center.
        // Canonicalize segment orientation so an OSM way reversal does not move
        // a checkpoint, including ties and obstructed midpoints. Retain the
        // original segment index for the live approach traversal.
        const [start,end]=a[0]<b[0] || (a[0]===b[0] && a[1]<=b[1])?[a,b]:[b,a];
        const candidate=(f,priority)=>({x:start[0]+(end[0]-start[0])*f,z:start[1]+(end[1]-start[1])*f,length,segment:i,priority,tieIndex:canonicalForward?i:r.points.length-i});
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
      const order=(a,b)=>b.length-a.length || a.priority-b.priority || a.x-b.x || a.z-b.z || a.tieIndex-b.tieIndex;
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
          if(Math.hypot(e[0]-entry[0],e[1]-entry[1])>=1 && Math.hypot(dx,dz)>=1 &&
             independentApproaches(chosen.points,alternate.points)){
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
        if(Number.isFinite(length)&&length>=.5)vertices.push({x,z,length,segment:i,priority:3,tieIndex:canonicalForward?i:r.points.length-1-i});
      }
      const p=candidates.sort(order).find(eligible) || fallback.sort(order).find(eligible) || vertices.sort(order).find(eligible);
      if(p){
        // Keep mapped attributes separate from DEM observations: OSM incline
        // is a way-level tag, not a measured grade at this checkpoint.
        const mapEvidence={url:'https://www.openstreetmap.org/way/'+wayId};
        for(const key of ['surface','width','incline']){
          if(typeof t[key]==='string' && t[key].trim())mapEvidence[key]=t[key].trim();
        }
        // Reused from UW PR #250 (mapped way extent); no new geography.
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
  if(!Array.isArray(ring)||ring.length<4||!mappedPoints(ring)||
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
// The nearest point is computed by floating-point projection. An exact
// orientation test can miss a shared diagonal edge by roundoff alone.
// This tolerance is numerical only (0.1 micrometre, far below the
// imported millimetre coordinates), not an expansion of water geometry.
const mappedBoundaryEpsilon=1e-7;
function pointOnMappedBoundary(p,r) {
  const epsilon=mappedBoundaryEpsilon;
  for(let i=1;i<r.length;i++){
    const a=r[i-1],b=r[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const length=Math.hypot(dx,dz);
    if(length===0){
      if(Math.hypot(p[0]-a[0],p[1]-a[1])<=epsilon)return true;
      continue;
    }
    const ux=dx/length,uz=dz/length,px=p[0]-a[0],pz=p[1]-a[1];
    const along=px*ux+pz*uz;
    if(along>=-epsilon&&along<=length+epsilon&&Math.abs(px*uz-pz*ux)<=epsilon)return true;
  }
  return false;
}
// Exact boundary samples remain ambiguous rather than proving submergence.
function strictlyInMappedWater(p, polygon) {
  return ring(p[0],p[1],polygon.outer) &&
    ![polygon.outer,...polygon.holes].some(r=>pointOnMappedBoundary(p,r)) &&
    !polygon.holes.some(h=>ring(p[0],p[1],h));
}
// A narrow mapped water part can fall between two 0.5 m samples. Split
// each sampled segment at actual ring intersections and test the open
// intervals, not just endpoints. Tangencies and boundary-only travel
// are ambiguous, not evidence of submergence. No water width is invented.
function segmentMappedWaterStatus(a,b,polygon) {
  const dx=b[0]-a[0],dz=b[1]-a[1],length2=dx*dx+dz*dz;
  if(!length2)return 'clear';
  const cuts=[0,1];
  let contact=false;
  for(const r of [polygon.outer,...polygon.holes]){
    for(let i=1;i<r.length;i++){
      const c=r[i-1],d=r[i];
      if(!boundarySegmentsTouch(a,b,c,d)){
        // The sampled entry is interpolated. Apply the existing numerical
        // boundary tolerance to near contacts at either segment's endpoints,
        // including a short mapped edge wholly between approach samples.
        // Do not create crossing cuts or infer wet ground from proximity.
        const e=mappedBoundaryEpsilon;
        if(Math.max(a[0],b[0])+e>=Math.min(c[0],d[0])&&Math.min(a[0],b[0])-e<=Math.max(c[0],d[0])&&
           Math.max(a[1],b[1])+e>=Math.min(c[1],d[1])&&Math.min(a[1],b[1])-e<=Math.max(c[1],d[1])&&
           (pointOnMappedBoundary(a,[c,d])||pointOnMappedBoundary(b,[c,d])||
            pointOnMappedBoundary(c,[a,b])||pointOnMappedBoundary(d,[a,b])))contact=true;
        continue;
      }
      contact=true;
      const ex=d[0]-c[0],ez=d[1]-c[1],cx=c[0]-a[0],cz=c[1]-a[1];
      const cross=dx*ez-dz*ex;
      if(cross!==0){
        const t=(cx*ez-cz*ex)/cross;
        cuts.push(Math.max(0,Math.min(1,t)));
      }else{
        // Collinear edges can delimit a boundary-only interval.
        for(const q of [c,d]){
          const t=((q[0]-a[0])*dx+(q[1]-a[1])*dz)/length2;
          cuts.push(Math.max(0,Math.min(1,t)));
        }
      }
    }
  }
  cuts.sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++){
    if(cuts[i]===cuts[i-1])continue;
    const t=(cuts[i]+cuts[i-1])/2;
    if(strictlyInMappedWater([a[0]+dx*t,a[1]+dz*t],polygon))return 'conflict';
  }
  return contact?'boundary-contact':'clear';
}
function attachWaterEvidence(target, terrain, world) {
  // No NHD list or an empty export cannot independently corroborate the
  // live terrain/collision samples. Preserve local candidates, but expose
  // the missing evidence to the journal rather than claiming a water check.
  if(!Array.isArray(terrain.polygons)||!terrain.polygons.length){
    target.waterCheckStatus='unavailable';
    return;
  }
  // A missing record prevents a complete nearest-shore observation but must
  // not hide a known crossing of another usable mapped polygon.
  const records=Array.from(terrain.polygons);
  const usablePolygon=p=>p && typeof p==='object' && !Array.isArray(p) &&
    hasBoundaryArea(p.outer) && Array.isArray(p.holes) &&
    Array.from(p.holes).every(hasBoundaryArea);
  const polygons=records.filter(usablePolygon);
  // Reuse the same mapped-water predicate for the checkpoint and the
  // existing approach samples. The live wet/collision callbacks may
  // disagree with NHD; preserve the checkpoint but never describe a
  // contradictory approach as a dry waterfront observation.
  // A usable exterior can still bound an unresolved local water part
  // when its holes are missing or malformed. Keep that part in the
  // route guard, but not in the complete shoreline evidence. An open or
  // zero-signed-area exterior with complete finite vertices can still bound
  // an unresolved local part; do not treat its envelope as proven water.
  // A partially missing exterior is not proof of a dry route either.
  // Retain the finite-vertex envelope as a local uncertainty guard, never
  // close a sparse ring or infer a water polygon from its surviving nodes.
  const parts=records.flatMap(p=>{
    if(!p || typeof p!=='object' || Array.isArray(p) || !Array.isArray(p.outer))return [];
    const finite=Array.from(p.outer).filter(point);
    if(new Set(finite.map(q=>q.join(','))).size<2)return [];
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(const [x,z] of finite){
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    }
    return [{p,minX,minZ,maxX,maxZ,valid:null}];
  });
  // A record without enough finite vertices has no local envelope to test.
  // Keep checking the other records, but never imply full NHD coverage.
  target.waterCheckStatus=parts.length!==records.length||polygons.length!==records.length?'partial':'mapped-records';
  function validPart(part) {
    if(part.valid===null){
      const p=part.p;
      part.valid=usablePolygon(p)&&simpleBoundary(p.outer)&&p.holes.every((hole,i)=>
        simpleBoundary(hole)&&strictlyContainedHole(hole,p.outer)&&
        p.holes.slice(0,i).every(previous=>disjointHoles(hole,previous)));
      if(!part.valid)target.waterCheckStatus='partial';
    }
    return part.valid;
  }
  function mappedDryPoints(points) {
    let dry=true;
    for(const part of parts){
      const {p,minX,minZ,maxX,maxZ}=part;
      const local=points.filter(([x,z])=>x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ);
      if(!local.length)continue;
      // A known crossing must not hide another locally invalid record.
      // Keep the topology diagnostic independent of the route verdict.
      if(!validPart(part)||local.some(q=>strictlyInMappedWater(q,p)))dry=false;
    }
    return dry;
  }
  function mappedProfileStatus(points) {
    let conflict=!mappedDryPoints(points), contact=false;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      for(const part of parts){
        const e=mappedBoundaryEpsilon;
        if(Math.max(a[0],b[0])+e<part.minX||Math.min(a[0],b[0])-e>part.maxX||
           Math.max(a[1],b[1])+e<part.minZ||Math.min(a[1],b[1])-e>part.maxZ)continue;
        if(!validPart(part)){conflict=true;continue;}
        // Once blocked, only topology diagnostics are still needed.
        if(conflict)continue;
        const status=segmentMappedWaterStatus(a,b,part.p);
        if(status==='conflict')conflict=true;
        if(status==='boundary-contact')contact=true;
      }
    }
    return conflict?'conflict':contact?'boundary-contact':'clear';
  }
  // Evaluate local routes independently of nearest-shore evidence. Even
  // an ambiguous shoreline or a contradictory checkpoint must not hide
  // a mapped water crossing. The landmark and its rewards stay unchanged.
  // Check the mapped segments between the existing samples as well.
  // This is an NHD evidence guard, not a flood or collision simulation.
  const conflicts=[], boundaryContacts=[];
  for(const [label,profile] of [['Primary',target.approachProfile],['Alternative',target.alternativeApproachProfile]]){
    if(!profile?.length)continue;
    const status=mappedProfileStatus(profile.map(s=>s.xz));
    if(status==='conflict')conflicts.push(label);
    else if(status==='boundary-contact')boundaryContacts.push(label);
  }
  if(conflicts.length)target.waterApproachConflicts=conflicts;
  if(boundaryContacts.length)target.waterApproachBoundaryContacts=boundaryContacts;
  // Every mapped research walk needs the same local water check, but only
  // Waterway 15 has a site-specific Lake Union shoreline observation.
  if(target.osmId!==66775791)return;
  if(polygons.length!==records.length)return;
  const lakes=polygons.filter(p=>p.name==='Lake Union');
  // Multiple NHD parts may contain duplicate or intersecting exterior
  // rings. Without a verified polygon union their shared edges are not
  // trustworthy shoreline evidence. Fail closed for touching/overlapping
  // outer rings (including nested parts); retain valid disjoint parts.
  // The rendered water geometry and the discovery checkpoint stay unchanged.
  // Validate named parts even when they do not intersect the two local
  // approaches. The shoreline query already requires their topology; reuse
  // the cached validator so a rejected distant Lake Union part also qualifies
  // the journal's independent mapped-water evidence.
  if(!parts.filter(part=>part.p.name==='Lake Union').every(validPart))return;
  for(let i=0;i<lakes.length;i++){
    for(let j=0;j<i;j++){
      if(!disjointHoles(lakes[i].outer,lakes[j].outer)){
        target.waterCheckStatus='partial';
        return;
      }
    }
  }
  let distance=Infinity, nearest=null, nearestSegment=null, boundaryKind=null;
  // Equally near mapped edges can have different axes (e.g. a dry corner
  // between two water parts). Keep the deterministic nearest-point record,
  // but do not turn its lexicographic tie-break into a unique orientation.
  // This epsilon is numerical only, not a positional accuracy claim.
  const axisTieEpsilon=1e-7;
  let nearEdges=[];
  // Preserve the original mapped segment; the nearest edge may bound a dry island.
  const segmentOrder=(a,b)=>a[0][0]-b[0][0] || a[0][1]-b[0][1] || a[1][0]-b[1][0] || a[1][1]-b[1][1];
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
        const [ax,az]=start, [bx,bz]=end;
        const dx=bx-ax,dz=bz-az,len2=dx*dx+dz*dz;
        if(!Number.isFinite(len2)||len2===0)continue;
        const t=Math.max(0,Math.min(1,((target.x-ax)*dx+(target.z-az)*dz)/len2));
        const x=ax+t*dx,z=az+t*dz,d=Math.hypot(target.x-x,target.z-z);
        if(!Number.isFinite(d))continue;
        const segment=[start,end];
        if(d<distance)nearEdges=nearEdges.filter(v=>v.distance<=d+axisTieEpsilon);
        if(d<=distance+axisTieEpsilon)nearEdges.push({distance:d,x,z});
        if(d<distance || (d===distance && (x<nearest[0] || (x===nearest[0] && (z<nearest[1] || (z===nearest[1] && segmentOrder(segment,nearestSegment)<0)))))){
          distance=d;nearest=[x,z];nearestSegment=segment;boundaryKind=kind;
        }
      }
    }
  }
  // Route conflicts depend on mapped geometry, not on a usable Lake Union
  // name or a consistent model water level. Keep those prerequisites only
  // for the named shoreline and elevation comparison.
  // Missing or invalid levels cannot establish a named shoreline datum,
  // but do not erase crossings of otherwise valid mapped polygons.
  if(!lakes.length || !lakes.every(p=>Number.isFinite(p.level)&&p.level===lakes[0].level)){
    target.waterCheckStatus='partial';
    target.waterDatumIssue=!lakes.length?'missing-lake-union':'invalid-lake-union-level';
    return;
  }
  if(terrain.polygons.some(p=>!Number.isFinite(p.level))){
    // A missing level in another mapped record also makes the independent
    // waterfront evidence incomplete. Retain known geometric conflicts.
    target.waterCheckStatus='partial';
    target.waterDatumIssue='invalid-other-water-level';
    return;
  }
  if(!mappedDryPoints([[target.x,target.z]]))return;
  const coverage=distanceToCoverageEdge(target,world);
  if(!nearest || !Number.isFinite(distance) || !Number.isFinite(coverage) || distance+.002>=coverage)return;
  // The named Lake Union edge can also be a seam against another NHD
  // water part. Do not report it as a shoreline if the closest point
  // lies on or inside another mapped water area. A dry interior hole
  // remains dry; no polygon union or new water geometry is inferred.
  // The canonical tie-break selects a record, not proof that every equally
  // near point is a dry shoreline. Check each tied candidate for water seams.
  // Keep the same numerical tie tolerance used for the bearing observation.
  const tiedPoints=[];
  for(const edge of nearEdges){
    if(edge.distance>distance+axisTieEpsilon)continue;
    const candidate=[edge.x,edge.z];
    if(!tiedPoints.some(p=>p[0]===candidate[0]&&p[1]===candidate[1]))tiedPoints.push(candidate);
  }
  let unresolvedShoreline=false;
  for(const candidate of tiedPoints){
    for(const part of parts){
      const other=part.p;
      if(other.name==='Lake Union')continue;
      // Only a part whose exterior envelope contains the nearest point
      // can affect this observation. Reuse the same cached topology guard
      // as the local approaches; rejected topology must qualify the
      // independent NHD evidence even when no walking segment crosses it.
      const e=mappedBoundaryEpsilon;
      if(candidate[0]<part.minX-e||candidate[0]>part.maxX+e||
         candidate[1]<part.minZ-e||candidate[1]>part.maxZ+e)continue;
      // A known seam must not hide unresolved topology at another tied
      // point or in a later overlapping record. Finish local diagnostics.
      if(!validPart(part)){unresolvedShoreline=true;continue;}
      const onBoundary=r=>pointOnMappedBoundary(candidate,r);
      if(onBoundary(other.outer)||other.holes.some(onBoundary)||
         (ring(candidate[0],candidate[1],other.outer)&&
          !other.holes.some(h=>ring(candidate[0],candidate[1],h))))unresolvedShoreline=true;
    }
  }
  if(unresolvedShoreline)return;
  const ground=terrain.height(target.x,target.z);
  if(!Number.isFinite(ground))return;
  // A projected interior point has one local mapped edge axis. At a
  // vertex the adjacent edge may turn, so do not assign a single axis.
  // Two millimetres is a numerical/display guard, not a survey tolerance.
  const [start,end]=nearestSegment;
  // A nearest point can be dry while another portion of the same finite
  // edge is an internal water seam. Do not use that entire segment for
  // orientation or distance-range tasks without a verified polygon union.
  // Preserve the valid point observation and its compass bearing.
  let segmentUnambiguous=true;
  for(const part of parts){
    const other=part.p;
    const e=mappedBoundaryEpsilon;
    if(other.name==='Lake Union' ||
       Math.max(start[0],end[0])+e<part.minX || Math.min(start[0],end[0])-e>part.maxX ||
       Math.max(start[1],end[1])+e<part.minZ || Math.min(start[1],end[1])-e>part.maxZ)continue;
    // The nearest point may be clear even when the rest of this finite
    // segment meets an unresolved water part. Reuse the topology guard;
    // inspect all relevant parts so a known seam cannot hide invalid data.
    if(!validPart(part) || segmentMappedWaterStatus(start,end,other)!=='clear')
      segmentUnambiguous=false;
  }
  const interior=segmentUnambiguous && nearEdges.length===1 && distance>1e-6 && [start,end].every(p=>Math.hypot(nearest[0]-p[0],nearest[1]-p[1])>.002);
  const axis=interior?(Math.round(Math.atan2(end[0]-start[0],start[1]-end[1])*180/Math.PI)%180+180)%180:null;
  // Multiple distinct closest points do not define one compass direction.
  // Adjacent segments sharing the same nearest vertex still do.
  const uniqueBearing=distance>1e-6 && nearEdges.every(v=>Math.hypot(v.x-nearest[0],v.z-nearest[1])<=axisTieEpsilon);
  target.waterEvidence={
    waterBody:'Lake Union',verticalDatum:'NAVD88',
    modelWaterLevelMetres:lakes[0].level,
    mappedBoundaryDistanceMetres:Math.round(distance*10)/10 || 0,
    // Seattle local metres: east is +x, north is -z. A compass observation
    // points toward the mapped polygon edge, NOT a walkable route or depth.
    nearestMappedBoundaryXZ:nearest.map(v=>Math.round(v*100)/100 || 0),
    boundaryKind,
    mappedBoundarySegmentXZ:nearestSegment.map(p=>p.slice()),
    ...(axis===null?{}:{mappedBoundaryAxisDegrees:axis}),
    boundaryBearingDegrees:!uniqueBearing?null:
      (Math.round(Math.atan2(nearest[0]-target.x,target.z-nearest[1])*180/Math.PI)+360)%360,
    modelGroundMinusWaterMetres:Math.round((ground-lakes[0].level)*10)/10 || 0,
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
// Locate a sampled interior crest or depression relative to both ends.
// A 0.1 m display threshold avoids describing millimetre rounding noise
// as a terrain feature. These are interpolated model samples, not surveys.
function interiorReliefNotes(profile, label) {
  if(!profile || profile.length<3)return [];
  const first=profile[0].modelElevationMetres,last=profile.at(-1).modelElevationMetres;
  let high=profile[1],low=profile[1];
  for(const sample of profile.slice(2,-1)){
    if(sample.modelElevationMetres>high.modelElevationMetres)high=sample;
    if(sample.modelElevationMetres<low.modelElevationMetres)low=sample;
  }
  const notes=[];
  const describe=(kind,s)=>label+' sampled '+kind+': '+s.modelElevationMetres.toFixed(1)+' m NAVD88 at '+s.distanceMetres.toFixed(1)+' m from its entry.';
  if(high.modelElevationMetres-Math.max(first,last)>=.1-1e-8)notes.push(describe('crest',high));
  if(Math.min(first,last)-low.modelElevationMetres>=.1-1e-8)notes.push(describe('depression',low));
  return notes;
}
// Select guidance from the existing validated local polylines, not the raw
// primary observation when it contradicts mapped water. Keep the observations
// and rewards intact. A consumer may draw only this candidate local entry;
// null means neither sampled entry should be advertised as a walk.
function localEntryGuidance(target) {
  const conflicts=target.waterApproachConflicts||[];
  const contacts=target.waterApproachBoundaryContacts||[];
  const entries=[['Primary',target.approach],['Alternative',target.alternativeApproach]];
  // A boundary-contact profile is retained for desk research, never
  // published through the route guidance interface (including map consumers).
  for(const [label,approach] of entries){
    if(!conflicts.includes(label)&&!contacts.includes(label)&&approach?.points?.length>=2)
      return {label,points:approach.points.map(p=>p.slice())};
  }
  return null;
}
function withFieldNotes(target) {
  const o=target.observation;
  const waterfrontDeskOnly=target.osmId===66775791 && target.waterCheckStatus!=='mapped-records';
  // Keep the research objective, but not an imperative to visit a path
  // when neither of its local entries survived the NHD evidence guard.
  const selectedContact=!target.localEntryGuidance&&(target.waterApproachBoundaryContacts||[]).some(
    label=>!(target.waterApproachConflicts||[]).includes(label));
  const story=selectedContact?
    'Desk-based field review: '+target.name+'. Compare the sampled profiles in the journal; no contact-free local entry was identified. Do not follow the unresolved boundary-contact candidate to collect observations.':
    target.localEntryGuidance&&waterfrontDeskOnly?
    'Desk-based waterfront review: '+target.name+'. Compare the existing model samples in the journal; independent mapped-water checks are incomplete. Do not use these candidates as field directions.':
    target.localEntryGuidance?target.story:
    'Desk-based field review: '+target.name+'. Review the existing mapped route and record why local entry guidance is unavailable. Do not visit a conflicting entry to collect observations.';
  const notes=[story,
    'Model field notes (NAVD88): ground '+o.groundElevationMetres.toFixed(1)+' m; maximum sampled grade '+o.maxSampledGradePercent.toFixed(1)+'% along the '+o.approachMetres+' m approach.'];
  // Interpolation density is not DEM resolution. Report the actual grid
  // spacing independently of the local sampling step; the renderer also
  // adjusts the surface near the mapped shoreline.
  const conflicts=target.waterApproachConflicts||[];
  for(const label of conflicts)
    notes.push(label+(target.osmId===66775791?' waterfront':' mapped')+' approach comparison unavailable: sampled path conflicts with mapped water or has unresolved local NHD topology.');
  if(conflicts.length){
    const guidance=target.localEntryGuidance;
    notes.push(selectedContact?
      'Local entry candidate retained for model review only; avoid the conflicting entry and do not follow the unresolved boundary-contact candidate.':
      guidance&&waterfrontDeskOnly?
      guidance.label+' local candidate retained for model review only; independent mapped-water checks are incomplete. Avoid the conflicting entry.':
      guidance?
      'Local entry guidance: use only the '+guidance.label.toLowerCase()+' mapped approach as a local candidate; avoid the conflicting entry. This is not a complete route.':
      'Local entry guidance withheld for every sampled approach. Record the unresolved evidence rather than following either entry.');
    notes.push('Treat the following route grades and elevations as model samples only, not evidence of a dry or walkable path.');
  }
  const boundaryContacts=target.waterApproachBoundaryContacts||[];
  if(boundaryContacts.length){
    notes.push('Mapped water boundary contact: '+boundaryContacts.join(', ')+'. Touching a mapped edge does not establish wet or dry ground.');
    if(target.localEntryGuidance){
      const label=target.localEntryGuidance.label;
      notes.push(waterfrontDeskOnly?
        'Local candidate for journal review: '+label.toLowerCase()+' has no detected mapped boundary contact, but independent water checks are incomplete. Do not use it as field directions.':
        'Local entry preference: '+label.toLowerCase()+' candidate has no detected mapped boundary contact; this is not a complete route or verified dry access.');
    }else if(selectedContact){
      notes.push('Local entry guidance withheld: remaining model candidates have unresolved boundary contact, not verified dry access.');
    }
  }
  if(target.waterCheckStatus==='unavailable')
    notes.push('Independent NHD polygon check unavailable: local candidates use the rendered terrain and collision samples only. Missing mapped water is not evidence of dry ground.');
  else if(target.waterCheckStatus==='partial'){
    if(target.waterDatumIssue)
      notes.push('Independent NHD waterfront check incomplete: '+(target.waterDatumIssue==='missing-lake-union'?'no named Lake Union polygon is available.':target.waterDatumIssue==='invalid-other-water-level'?'another mapped water record lacks a finite model water level.':'Lake Union model water levels are missing or inconsistent.')+' Remaining candidates are not confirmed dry; known mapped conflicts are still excluded.');
    else notes.push('Independent NHD polygon check incomplete: some records lack a usable local envelope or have unresolved polygon topology. Remaining candidates are not confirmed dry; known mapped conflicts are still excluded.');
  }
  const e=target.elevationEvidence;
  if(e)notes.push('Model evidence: terrain grid spacing '+e.gridSpacingMetres[0].toFixed(2)+' × '+e.gridSpacingMetres[1].toFixed(2)+' m; approach samples at most '+e.maxApproachSampleSpacingMetres+' m apart are interpolated from the rendered surface, not independent elevation measurements.');
  // Directional grades use the same samples in walking order, not the
  // direction in which OSM nodes happen to be stored.
  notes.push('Sampled walking grades: uphill '+o.maxSampledUphillGradePercent.toFixed(1)+'%; downhill '+o.maxSampledDownhillGradePercent.toFixed(1)+'% (maximum magnitudes).');
  // Give the player a local fieldwork cue using the already validated path.
  // The compass points from the checkpoint toward its entry, not along a
  // straight-line shortcut or a complete route from the player's position.
  const primaryConflict=conflicts.includes('Primary'), alternativeConflict=conflicts.includes('Alternative');
  const primaryContact=boundaryContacts.includes('Primary'), alternativeContact=boundaryContacts.includes('Alternative');
  // A numerical comparison of model samples is not a validated walking task.
  const bothEntriesClear=!conflicts.length&&!boundaryContacts.length;
  const a=target.approach, entry=a?.points?.[0];
  if(point(entry)&&Number.isFinite(a.entryElevationMetres)&&Number.isFinite(a.netRiseMetres)){
    const dx=entry[0]-target.x,dz=entry[1]-target.z;
    const direction=!primaryConflict&&!boundaryContacts.includes('Primary')&&Math.hypot(dx,dz)>=1?
      ' Entry bearing from the checkpoint: '+((Math.round(Math.atan2(dx,-dz)*180/Math.PI)+360)%360)+'° (north = 0°).'+(waterfrontDeskOnly?' Model orientation only; not field directions.':' Follow the mapped path, not a straight-line shortcut.'):'';
    const rise=a.netRiseMetres;
    const change=rise===0?'no net elevation change':(rise>0?'net rise ':'net descent ')+Math.abs(rise).toFixed(1)+' m';
    notes.push('Local model approach: entry elevation '+a.entryElevationMetres.toFixed(1)+' m NAVD88; '+change+' toward the checkpoint.'+direction);
    if(!primaryConflict&&!primaryContact&&Number.isInteger(a.arrivalBearingDegrees))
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
    notes.push(alternativeConflict?
      'Alternative model sample: maximum sampled grade '+alt.maxSampledGradePercent.toFixed(1)+'% along the 6 m mapped path; entry guidance withheld.':
      boundaryContacts.includes('Alternative')?
      'Alternative model candidate with unresolved mapped boundary contact: maximum sampled grade '+alt.maxSampledGradePercent.toFixed(1)+'% along the 6 m mapped path. This is not verified dry access.':
      'Alternative validated local entry: '+alt.entryBearingDegrees+'° from the checkpoint; maximum sampled grade '+alt.maxSampledGradePercent.toFixed(1)+'% along the 6 m mapped path. Neither entry is a complete route.'+(waterfrontDeskOnly?' Independent water checks incomplete; model orientation only.':''));
    if(!alternativeConflict&&!alternativeContact&&Number.isInteger(alt.arrivalBearingDegrees))
      notes.push('Alternative final-leg walking heading: '+alt.arrivalBearingDegrees+'° (north = 0°).');
    notes.push('Alternative sampled walking grades: uphill '+alt.maxSampledUphillGradePercent.toFixed(1)+'%; downhill '+alt.maxSampledDownhillGradePercent.toFixed(1)+'%.');
    // Compare cumulative effort using the same independently validated samples.
    // Net rise alone can conceal a crest or dip along a rolling approach.
    notes.push('Alternative sampled cumulative ascent '+alt.sampledAscentMetres.toFixed(1)+' m; descent '+alt.sampledDescentMetres.toFixed(1)+' m.');
    // Turn the existing measurements into a reproducible comparison, not
    // an accessibility recommendation. Compare at the displayed precision.
    const difference=Math.round((alt.maxSampledGradePercent-o.maxSampledGradePercent)*10)/10;
    if(bothEntriesClear&&difference>0)
      notes.push('Local entry comparison: primary maximum sampled grade is '+difference.toFixed(1)+' percentage points lower.');
    else if(bothEntriesClear&&difference===0)
      notes.push('Local entry comparison: maximum sampled grades match at the displayed precision.');
    // The gentler maximum absolute grade can still conceal a steeper climb.
    // Use walking-order uphill magnitudes, not signed OSM way directions.
    const uphillDifference=Math.round((o.maxSampledUphillGradePercent-alt.maxSampledUphillGradePercent)*10)/10;
    if(bothEntriesClear&&difference>=0 && uphillDifference>0)
      notes.push('Directional comparison: the alternative has a '+uphillDifference.toFixed(1)+' percentage point lower maximum sampled uphill grade, even though the primary has no greater maximum absolute grade. Compare descent as well; this is not an accessibility recommendation.');
    // Descending steep terrain is a separate observation from climbing.
    const descentDifference=Math.round((o.maxSampledDownhillGradePercent-alt.maxSampledDownhillGradePercent)*10)/10;
    if(bothEntriesClear&&descentDifference!==0){
      const gentler=descentDifference>0?'Alternative':'Primary';
      notes.push('Downhill comparison: '+gentler+' entry has a '+Math.abs(descentDifference).toFixed(1)+' percentage point lower maximum sampled downhill grade. This does not establish accessibility.');
    }else if(bothEntriesClear){
      notes.push('Downhill comparison: maximum sampled downhill grades match at the displayed precision.');
    }
    // Compare cumulative effort at the displayed precision. A single
    // maximum grade cannot tell which entry requires more total climbing.
    const climbDifference=Math.round((a.sampledAscentMetres-alt.sampledAscentMetres)*10)/10;
    if(bothEntriesClear&&climbDifference!==0){
      const easier=climbDifference>0?'Alternative':'Primary';
      notes.push('Cumulative ascent comparison: '+easier+' entry has '+Math.abs(climbDifference).toFixed(1)+' m less sampled climbing over the same 6 m path length.');
    }else if(bothEntriesClear){
      notes.push('Cumulative ascent comparison: both entries match at 0.1 m precision.');
    }
    if(bothEntriesClear)notes.push(waterfrontDeskOnly?
      'Desk research: compare cumulative ascent and maximum grade in the journal only; independent water checks are incomplete.':
      'Field task: compare cumulative ascent as well as maximum grade; neither determines accessibility.');
    else notes.push(conflicts.length?
      'Local entry comparison withheld because at least one approach conflicts with mapped water or unresolved NHD topology.':
      'Local entry comparison withheld because at least one approach touches a mapped water boundary. Compare the sampled grades and ascent in the journal only.');
    const alternativeProfile=target.alternativeApproachProfile;
    if(alternativeProfile?.length){
      const elevations=alternativeProfile.map(s=>s.modelElevationMetres);
      notes.push('Alternative sampled model elevation range: '+Math.min(...elevations).toFixed(1)+'–'+Math.max(...elevations).toFixed(1)+' m NAVD88; interpolated, not surveyed.');
    }
  }else{
    notes.push('Local entry comparison unavailable: no second independent six-metre approach was validated.');
  }
  const relief=[...interiorReliefNotes(profile,'Primary'),...interiorReliefNotes(target.alternativeApproachProfile,'Alternative')];
  if(relief.length){
    notes.push(...relief);
    if(bothEntriesClear)
      notes.push((waterfrontDeskOnly?
        'Desk research: compare interior relief with the entry and checkpoint elevations in the journal only. Independent water checks are incomplete.':
        'Field task: compare interior relief with the entry and checkpoint elevations.')+' A sampled crest or depression does not establish drainage, accessibility or flooding.');
    else
      notes.push('Interior relief is a model observation only. '+(conflicts.length?'Do not investigate a conflicting entry on foot. ':'')+(boundaryContacts.length?'Do not investigate a boundary-contact entry on foot. ':'')+'A sampled crest or depression does not establish drainage, accessibility or flooding.');
  }
  // Expose the steep interval as a fieldwork cue in the existing story
  // slot. A flat or unavailable interval is not a fabricated slope.
  const steep=steepIntervalNote(target.approachSteepestSection,'Primary steepest sampled interval');
  const alternateSteep=steepIntervalNote(target.alternativeApproachSteepestSection,'Alternative steepest sampled interval');
  if(steep)notes.push(steep);
  if(alt&&alternateSteep)notes.push(alternateSteep);
  if(alt&&!conflicts.length&&(steep||alternateSteep))notes.push(boundaryContacts.length?
    'Desk research: compare the two sampled profiles in the journal; mapped boundary contact remains unresolved, so do not treat both as verified dry entries.':
    waterfrontDeskOnly?'Desk research: compare the two sampled steep intervals in the journal only; independent water checks are incomplete.':
    'Field task: compare the two validated local entries in walking order; neither is a surveyed accessibility assessment.');
  // Reuse the mapped-way extent from UW PR #250. The water guard can
  // disqualify an entry without erasing its sampled research evidence.
  const extent=target.mappedWayExtent;
  if(extent){
    const count=extent.localEntryCount;
    // Count only entries eligible for guidance; retain all samples in mappedWayExtent.
    const excluded=new Set([...conflicts,...boundaryContacts]);
    const candidateCount=count-excluded.size;
    notes.push('Mapped OSM way fragment: '+extent.lengthMetres.toFixed(1)+' m; '+extent.sampledWayChainageMetres+' m of sampled way chainage across '+count+' local '+(count===1?'entry':'entries')+' ('+extent.validatedApproachMetres+' m each).');
    const checkLabel=target.waterCheckStatus==='unavailable'?'from rendered terrain checks only':
      target.waterCheckStatus==='partial'?'after partial mapped-water checks':'after mapped-water checks';
    notes.push('Remaining local entry candidates '+checkLabel+': '+candidateCount+'; '+(candidateCount*extent.validatedApproachMetres)+' m of sampled chainage. Chainage counts distance along the mapped node sequence, not unique ground coverage. These samples do not establish continuous clearance of the whole way, the length of the entire named trail, or a verified route.');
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
    if(context){
      notes.push(context.documentedFact);
      // A documented landscape feature is not a substitute for missing
      // local NHD evidence. Keep the exercise in the existing journal.
      if(!target.waterEvidence)
        notes.push('Desk research: record the missing mapped water elevation reference; the available model evidence cannot establish runoff direction, treatment performance, or underwater depth.');
      else if(target.waterCheckStatus!=='mapped-records')
        notes.push('Desk research: the independent NHD polygon check is incomplete. Compare the available land and water elevations in the journal only; they cannot establish runoff direction, treatment performance, or underwater depth.');
      else if(!target.localEntryGuidance)
        notes.push('Desk research: compare the mapped land and water elevations in the journal only; they cannot establish runoff direction, treatment performance, or underwater depth.');
      else notes.push(context.fieldTask);
    }
  }
  if(target.waterEvidence){
    const w=target.waterEvidence;
    const conflicts=target.waterApproachConflicts||[];
    notes.push('Mapped Lake Union boundary: '+w.mappedBoundaryDistanceMetres.toFixed(1)+' m away; model water level '+w.modelWaterLevelMetres+' m NAVD88. Not a walking route or live gauge reading.');
    if(w.boundaryKind==='hole')notes.push('The nearest edge bounds an interior dry area in the mapped water polygon, not necessarily the mainland shoreline.');
    if(w.boundaryBearingDegrees!==null)
      notes.push('Model bearing to mapped boundary: '+w.boundaryBearingDegrees+' degrees from north.');
    else if(w.mappedBoundaryDistanceMetres>0)
      notes.push('Multiple equally near mapped points; no unique compass bearing.');
    if(Number.isInteger(w.mappedBoundaryAxisDegrees)){
      const axis=w.mappedBoundaryAxisDegrees;
      notes.push('Local mapped boundary segment axis: '+axis+'° (undirected, north = 0°).');
      for(const [label,approach] of [['Primary',target.approach],['Alternative',target.alternativeApproach]]){
        if(conflicts.includes(label)||boundaryContacts.includes(label)||!Number.isInteger(approach?.arrivalBearingDegrees))continue;
        const delta=((approach.arrivalBearingDegrees-axis)%180+180)%180;
        notes.push(label+' final-leg heading differs from this mapped edge axis by '+Math.min(delta,180-delta)+'°.');
      }
      if(target.localEntryGuidance)
        notes.push(target.waterCheckStatus==='mapped-records'?
          'Field task: compare contact-free candidate path headings with the mapped edge orientation, not shoreline access or water flow.':
          'Desk research: compare the sampled path headings with the mapped edge orientation in the journal only; independent water checks are incomplete.');
      if(boundaryContacts.length)
        notes.push('Shoreline heading and distance comparisons withheld for boundary-contact entries; sampled elevations remain available for desk review.');
      // Compare distances to this one verified finite segment, not to an
      // invented shoreline extension or an independently nearest edge.
      const [start,end]=w.mappedBoundarySegmentXZ;
      const dx=end[0]-start[0],dz=end[1]-start[1],length2=dx*dx+dz*dz;
      const segmentDistance=([x,z])=>{
        const f=Math.max(0,Math.min(1,((x-start[0])*dx+(z-start[1])*dz)/length2));
        return Math.hypot(x-start[0]-f*dx,z-start[1]-f*dz);
      };
      for(const [label,profile] of [['Primary',target.approachProfile],['Alternative',target.alternativeApproachProfile]]){
        if(conflicts.includes(label)||boundaryContacts.includes(label)||!profile?.length)continue;
        let low=Infinity,high=-Infinity;
        for(const sample of profile){
          const distance=segmentDistance(sample.xz);
          low=Math.min(low,distance);high=Math.max(high,distance);
        }
        notes.push(label+' sampled distance to this same mapped edge: '+low.toFixed(1)+'–'+high.toFixed(1)+' m.');
        // Compare the two endpoints in walking order. A route can bend or
        // pass the end of the finite edge, so a range alone cannot tell
        // whether the player finishes nearer or farther from that edge.
        const startDistance=segmentDistance(profile[0].xz);
        const finishDistance=segmentDistance(profile.at(-1).xz);
        const change=Math.round((finishDistance-startDistance)*10)/10 || 0;
        notes.push(label+' entry-to-checkpoint distance to this edge: '+
          (change===0?'unchanged at 0.1 m precision':Math.abs(change).toFixed(1)+' m '+(change<0?'closer':'farther'))+
          '. This is an endpoint comparison, not continuous movement toward or away from water.');
      }
      if(target.localEntryGuidance)
        notes.push(target.waterCheckStatus==='mapped-records'?
          'Field task: examine how contact-free candidate paths approach this fixed edge; distances are not a nearest-shoreline survey or water-access route.':
          'Desk research: examine the sampled distances to this fixed edge in the journal only; independent water checks are incomplete.');
    }
    const difference=w.modelGroundMinusWaterMetres;
    notes.push('Model ground minus water elevation: '+difference.toFixed(1)+' m. This is not water depth.');
    // Use only the same independently validated local DEM samples. A low
    // dry-ground sample is not evidence of inundation or underwater depth.
    for(const [label,profile] of [['Primary',target.approachProfile],['Alternative',target.alternativeApproachProfile]]){
      if(conflicts.includes(label)||!profile?.length)continue;
      const low=profile.reduce((a,b)=>b.modelElevationMetres<a.modelElevationMetres?b:a);
      const high=profile.reduce((a,b)=>b.modelElevationMetres>a.modelElevationMetres?b:a);
      const signed=v=>(Math.round(v*10)/10||0).toFixed(1);
      notes.push(label+' sampled ground minus model water: '+signed(low.modelElevationMetres-w.modelWaterLevelMetres)+' to '+signed(high.modelElevationMetres-w.modelWaterLevelMetres)+' m; lowest sample '+low.distanceMetres.toFixed(1)+' m from its entry.');
      // At the same display precision, distinguish samples on both sides
      // of the model datum from values that merely round to the datum.
      // This is a reproducibility exercise, not a flood or depth estimate.
      const prefix=label+' '+(boundaryContacts.includes(label)?'desk-only ':'');
      // A sample tally describes observations, not path length or flooded area.
      // Use the same display classification as the transition brackets.
      const sides=profile.map(s=>Math.sign(Number(signed(s.modelElevationMetres-w.modelWaterLevelMetres))));
      const below=sides.filter(side=>side<0).length, above=sides.filter(side=>side>0).length;
      notes.push(prefix+'datum sample tally: '+below+' below, '+(sides.length-below-above)+' indistinguishable at 0.1 m precision, '+above+' above the model water level. Counts are interpolated observations, not distances or evidence of inundation.');
      if(below&&above){
        notes.push(prefix+'sampled elevations straddle the model water datum at 0.1 m precision; this does not establish inundation or water access.');
        // Bracket the first observed sign change in walking order. Samples
        // that round to zero do not prove an exact crossing; retain the
        // entire interval between the nonzero observations on either side.
        let previous=null,transitions=0;
        for(const [i,sample] of profile.entries()){
          const side=sides[i];
          if(!side)continue;
          if(previous&&previous.side!==side){
            transitions++;
            if(transitions===1)notes.push(prefix+'first sampled datum-transition bracket: '+previous.distance.toFixed(1)+'–'+sample.distanceMetres.toFixed(1)+' m from its entry. The exact transition location is unresolved; this is not a shoreline position.');
          }
          previous={side,distance:sample.distanceMetres};
        }
        if(transitions>1)notes.push(prefix+'sampled datum reversals: '+transitions+'. Compare the alternating nonzero observations in the journal; these are observed sign changes, not a count of actual shoreline crossings.');
      }

    }
    notes.push(target.localEntryGuidance && target.waterCheckStatus!=='mapped-records'?
      'Desk research: compare the model ground and water elevation references in the journal only; independent water checks are incomplete. These samples do not predict flooding or water depth.':
      target.localEntryGuidance?
      'Field task: compare the two elevation references where available. These model-route samples do not predict flooding or water depth.':
      'Desk research: record the model ground and water elevation references in the journal only, without inferring a dry approach, flooding or water depth.');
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
    attachWaterEvidence(target,terrain,world);
    target.localEntryGuidance=localEntryGuidance(target);
    target.story=withFieldNotes(target);
    // The journal can retain a model candidate without publishing a route
    // to consumers of localEntryGuidance. Incomplete independent water
    // checks at Waterway 15 are desk research, not navigation instructions.
    if(target.osmId===66775791 && target.waterCheckStatus!=='mapped-records' && target.localEntryGuidance){
      target.localEntryCandidate=target.localEntryGuidance;
      target.localEntryGuidance=null;
    }
    // Publish an explicit mode for shared journal, map and dispatch consumers.
    // The landmark and its sampled evidence remain available in both modes.
    // A journal-only target is not a waypoint, even if it has coordinates.
    target.researchMode=target.localEntryGuidance?'field':'journal';
  }
  landmarks.push(...added);
  return added;
}
