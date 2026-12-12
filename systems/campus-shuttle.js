import {createVehicle, placeVehicleOnGround} from './vehicles.js';
import {streetVisualWidth,streetLaneCount,streetDirection} from './streets.js';

// One representative campus loop using continuous, directed OSM motor ways.
const loop = [
  4708348, 623761309, 452786123, 455866870, 452786117, 454591826, 459073938, 253553519,
  283038445, 438074614, 438074617, 283038446, 394229218, 454591825, 261638220, 459082636,
  361455663, 361455662, 428097437, 454591830, 428097442, 455866865, 428097441, 428097439,
  428097436, 428097440, 459088299, 460438480, 257827943, 992915366, 428097435,
  428098920, 634081888, 1383933686, 263551598, 428098919, 4708342, 459088301, 459088300,
];
const stops = [[215.21,54.97], [127.09,288.68], [-46.79,312.68]];

// Use the existing SNU/KAIST-derived road paint adapters so the shuttle
// follows the same rendered carriageway and validated lane count.
// Center a single lane, including implicit one-way roundabouts.
export function shuttleLaneOffset(tags,maneuver='through'){
  const lanes=streetLaneCount(tags), width=streetVisualWidth(tags);
  const outside=width*(.5-.5/lanes);
  // OSM turn lanes are ordered left to right in the direction of travel.
  // Trust only complete forward arrays; never use backward turn markings.
  const oneWay=streetDirection(tags)===1;
  const raw=oneWay?tags['turn:lanes:forward']??tags['turn:lanes']:tags['turn:lanes:forward'];
  const forward=oneWay?lanes:Number(tags['lanes:forward']);
  if(typeof raw!=='string'||!Number.isInteger(forward)||forward<1||forward>lanes||
     (!oneWay&&(!/^[1-9]\d*$/.test(String(tags['lanes:forward']))||forward>=lanes))||
     String(tags.lanes)!==String(lanes))return outside;
  const turns=raw.split('|');
  if(turns.length!==forward)return outside;
  const permitted=token=>token===''||token==='none'||token.split(';').includes(maneuver);
  for(let i=turns.length-1;i>=0;i--){
    if(permitted(turns[i]))return outside-(turns.length-1-i)*width/lanes;
  }
  // Incomplete or contradictory map evidence: retain the existing preview
  // lane rather than inventing a permitted movement or a surveyed lane.
  return outside;
}

// Classify the existing route's next way using non-duplicate end vertices.
// This is a game estimate, not a surveyed intersection or a legal turn check.
export function shuttleExitManeuver(points,next){
  if(!Array.isArray(points)||!Array.isArray(next)||points.length<2||next.length<2)return 'through';
  const b=points.at(-1);
  const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  if(!valid(b)||!valid(next[0])||b[0]!==next[0][0]||b[1]!==next[0][1])return 'through';
  const distinct=p=>valid(p)&&(p[0]!==b[0]||p[1]!==b[1]);
  const a=points.slice(0,-1).findLast(distinct),c=next.slice(1).find(distinct);
  if(!a||!c)return 'through';
  const x=b[0]-a[0],z=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1];
  const turn=Math.atan2(x*v-z*u,x*u+z*v);
  return Math.abs(turn)<=Math.PI/6?'through':turn>0?'right':'left';
}

function makeRoute(roads) {
  if (!Array.isArray(roads)) return null;
  const mapped = new Map();
  const required = new Set(loop);
  for (const way of roads) {
    const id=Number(way?.id);
    if (!required.has(id)) continue;
    // Duplicate IDs are ambiguous, even if one has valid points.
    if (mapped.has(id)) return null;
    mapped.set(id,way);
  }
  const segments = [];
  let distance = 0, first = null, last = null;
  for (let routeIndex=0;routeIndex<loop.length;routeIndex++) {
    const id=loop[routeIndex];
    const way = mapped.get(id);
    if (!way || !Array.isArray(way.points) || way.points.length<2) return null;
    const points=way.points, tags=way.tags??{};
    // A partial or corrupt OSM update must not spawn a NaN vehicle.
    // The existing loop consists exclusively of directed motor-road ways.
    if (typeof tags!=='object'||Array.isArray(tags)||streetDirection(tags)===-1||
        !['motorway','trunk','primary','secondary','tertiary','unclassified','residential',
          'living_street','service','motorway_link','trunk_link','primary_link',
          'secondary_link','tertiary_link'].includes(tags.highway)||
        tags.area==='yes'||['reversible','alternating'].includes(tags.oneway)||
        !points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))) return null;
    if (last && (last[0] !== points[0][0] || last[1] !== points[0][1])) return null;
    first ??= points[0];
    last = points.at(-1);
    const nextWay=mapped.get(loop[(routeIndex+1)%loop.length]);
    const offset = shuttleLaneOffset(tags,shuttleExitManeuver(points,nextWay?.points));
    for (let i = 1; i < points.length; i++) {
      const [x,z] = points[i-1], [bx,bz] = points[i];
      const length = Math.hypot(bx-x,bz-z);
      // Identical vertices are harmless; nonzero short segments must not
      // leave a gap between distinct coordinates.
      if (!Number.isFinite(length)) return null;
      if (length === 0) continue;
      segments.push({x,z,ux:(bx-x)/length,uz:(bz-z)/length,length,distance,offset});
      distance += length;
    }
  }
  if (!first || first[0] !== last[0] || first[1] !== last[1] ||
      !Number.isFinite(distance) || distance <= 0) return null;
  return {segments,distance};
}

// Blend the two adjacent lane-offset vectors at each shared OSM vertex.
 // The offset never exceeds either local lane offset, and straight portions
 // retain their exact lane center. KAIST vehicles.js routePose (blob
 // 71783fcdcce7f224d6617f15e5a02047eff186c0) informs axle sampling; this
 // join is UW-specific because its road widths can change at every way.
export function sampleShuttleRoute(route, at) {
  const wrapped = (at % route.distance + route.distance) % route.distance;
  const segments=route.segments;
  let lo=0,hi=segments.length-1;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(wrapped<segments[mid].distance+segments[mid].length)hi=mid;
    else lo=mid+1;
  }
  const s=segments[lo], {x,z,ux,uz,distance,offset,length}=s;
  const local=wrapped-distance;
  let ox=-uz*offset,oz=ux*offset;
  const side=local<=length/2?-1:1;
  const edge=side<0?local:length-local;
  const adjacent=segments[(lo+side+segments.length)%segments.length];
  const span=Math.min(3,length/2,adjacent.length/2);
  if(edge<span&&span>0){
    const t=Math.max(0,Math.min(1,edge/span));
    const blend=.5*(1-t*t*(3-2*t));
    ox+=blend*(-adjacent.uz*adjacent.offset-ox);
    oz+=blend*(adjacent.ux*adjacent.offset-oz);
  }
  return [x+ux*local+ox,z+uz*local+oz];
}
const sample=sampleShuttleRoute;

// Use the shortest wrapped heading difference. sin(delta) alone incorrectly
// treats a near reversal as straight. Preserve the existing cruise range.
// A short continuous-clear interval prevents stop/start chatter at the edge
// of the swept player envelope. The immediate stop still takes precedence.
// Use simulation time (not wall clock) so a background tab cannot clear it.
// KAIST vehicles.js contains() uses the chassis-local oriented rectangle
// (blob 71783fcdcce7f224d6617f15e5a02047eff186c0). UW uses the existing
// vehicle spec and conservative game clearance; this is a yield check,
// not a physical collision solver or a survey of sidewalk widths.
export function shuttleYieldContact(p,player,spec,height){
  if(!player||![p.x,p.z,p.yaw,player.x,player.z].every(Number.isFinite))return false;
  const width=Number.isFinite(spec?.width)&&spec.width>0?spec.width:2.38;
  const length=Number.isFinite(spec?.length)&&spec.length>0?spec.length:6.6;
  const dx=player.x-p.x,dz=player.z-p.z;
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
  if(Math.abs(dx*cos-dz*sin)>width/2+1.3 ||
     Math.abs(dx*sin+dz*cos)>length/2+1.3)return false;
  // The UW caller supplies the actual player/vehicle position, including
  // bridge-deck elevation. KAIST vehicles.js uses a vertical proximity
  // check for vehicle entry; adapt the idea to the UW terrain sampler.
  // Include both ground heights to avoid ignoring a pedestrian on a grade.
  // Unknown elevation retains the conservative horizontal yield behavior.
  if(Number.isFinite(player.y)&&typeof height==='function'){
    const a=height(p.x,p.z),b=height(player.x,player.z);
    if(Number.isFinite(a)&&Number.isFinite(b)){
      const roof=Number.isFinite(spec?.height)&&spec.height>0?spec.height:2.62;
      if(player.y<Math.min(a,b)-1.5||player.y>Math.max(a,b)+roof+1.5)return false;
    }
  }
  return true;
}

export function shuttleYieldHold(remaining,blocked,dt){
  if(blocked)return .4;
  if(!Number.isFinite(dt)||dt<=0)return remaining;
  return Math.max(0,remaining-dt);
}

export function shuttleCruiseSpeed(fromYaw,toYaw){
  const delta=toYaw-fromYaw;
  const turn=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
  return 7.2-2.8*Math.min(1,turn*2);
}

// Fictional game schedule, not the real NightRide route or timetable:
 // https://transportation.uw.edu/getting-around/shuttles/nightride
// Keep an absolute next-stop cursor (including across loop wrap) rather than
// discarding a stop when a slow approach is within a fixed epsilon.
export function advanceShuttleMotion(state,dt,distance,rest,cruise,yielding){
  if(!Number.isFinite(dt)||dt<=0)return;
  if(state.waiting>0){
    state.waiting=Math.max(0,state.waiting-dt);
    state.speed=0;
    return;
  }
  // Immediate yield for the fictional pedestrian/player safety envelope.
  if(yielding){state.speed=0;return;}
  const remaining=state.nextAt-state.at;
  const wanted=Math.min(cruise,Math.sqrt(5*Math.max(0,remaining)));
  state.speed+=Math.max(-3.7*dt,Math.min(1.9*dt,wanted-state.speed));
  const travel=state.speed*dt;
  if(rest.length&&remaining<=Math.max(1e-8,travel)){
    state.at=state.nextAt;
    const old=rest[state.nextIndex];
    state.nextIndex=(state.nextIndex+1)%rest.length;
    let gap=rest[state.nextIndex]-old;
    if(gap<=0)gap+=distance;
    state.nextAt+=gap;
    state.waiting=7;
    state.speed=0;
  }else{
    state.at+=travel;
  }
}

// KAIST vehicles.js (blob 71783fcdcce7f224d6617f15e5a02047eff186c0)
// derives front-wheel angle from wheelbase * heading change / travel.
// UW faces local -Z and animate() expects a normalized, sign-reversed steer.
// Use actual displacement so a stop or culled-frame return cannot spin wheels
// according to a commanded speed that was not travelled.
export function shuttleWheelMotion(before,after,dt,wheelbase=6.6*.64){
  if(!Number.isFinite(dt)||dt<=0)return {speed:0,steer:0};
  const travel=Math.hypot(after.x-before.x,after.z-before.z);
  if(!Number.isFinite(travel)||travel<1e-7)return {speed:0,steer:0};
  const delta=after.yaw-before.yaw;
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  const steer=Number.isFinite(turn)?Math.max(-1,Math.min(1,-Math.atan(wheelbase*turn/travel)/.42)):0;
  return {speed:travel/dt,steer:steer===0?0:steer};
}

// The authored NightRide GLB builder names its red lenses "Red brake and
// tail light" and their material "Red lamp lens". The procedural fallback
// calls them "Tail light". Clone only those materials, not shared paint or
// headlamps, so changing one shuttle cannot alter another model.
function collectBrakeLamps(root){
  const clones=new Map(), originals=new Map();
  const key=value=>String(value??'').toLowerCase().replace(/[^a-z0-9]/g,'');
  root.traverse?.(part=>{
    if(!part.isMesh||!part.material)return;
    const name=key(part.name);
    const replace=material=>{
      if(!material?.emissive||typeof material.clone!=='function'||
         !(name.startsWith('redbrakeandtaillight')||name.startsWith('taillight')||
           key(material.name).startsWith('redlamplens')))return material;
      if(!clones.has(material)){
        const clone=material.clone();
        clone.emissive.setHex(0xff172c);
        clones.set(material,clone);
      }
      return clones.get(material);
    };
    const original=part.material;
    const replacement=Array.isArray(original)?original.map(replace):replace(original);
    if(Array.isArray(original)?replacement.some((m,i)=>m!==original[i]):replacement!==original){
      originals.set(part,{original,replacement});
      part.material=replacement;
    }
  });
  return {
    lamps:[...clones.values()],
    release(){
      // Restore caller-owned materials before disposing our clones. This
      // makes replacing and later reusing a cached GLB safe.
      for(const [part,{original,replacement}] of originals){
        if(part.material===replacement)part.material=original;
      }
      for(const clone of clones.values())clone.dispose?.();
      originals.clear();
      clones.clear();
      this.lamps.length=0;
    }
  };
}

function showBrakeLamps(lamps,braking){
  for(const lamp of lamps.lamps)lamp.emissiveIntensity=braking?1.8:.25;
}

export function addCampusShuttle(T,scene,roads,height) {
  const route = makeRoute(roads);
  if (!route) return null;
  const rest = stops.map(([x,z]) => {
    let best, nearest = 24;
    for (const s of route.segments) {
      const at = s.distance + Math.max(0,Math.min(s.length,(x-s.x)*s.ux+(z-s.z)*s.uz));
      const coordinates = sample(route,at);
      const distance = Math.hypot(coordinates[0]-x,coordinates[1]-z);
      if (distance < nearest) { best = at; nearest = distance; }
    }
    return best;
  }).filter(Number.isFinite).map(s=>s%route.distance).sort((a,b)=>a-b)
    .filter((s,i,all)=>i===0||s-all[i-1]>1e-6);

  const shuttle = createVehicle(T,'shuttle',0x4b2e83);
  shuttle.name = 'UW NightRide campus shuttle';
  scene.add(shuttle);
  const fallbackBody=shuttle.children.filter(part=>part.isMesh);
  let body=null, brakeLamps=collectBrakeLamps(shuttle), braking=false, yieldHold=0;
  showBrakeLamps(brakeLamps,braking);
  const at = (((rest[0] ?? 530) - 14) % route.distance + route.distance) % route.distance;
  const nextIndex=rest.findIndex(s=>s>=at);
  const index=nextIndex<0?0:nextIndex;
  const motion={at,speed:4.3,waiting:0,nextIndex:index,
    nextAt:rest.length?rest[index]+(nextIndex<0?route.distance:0):Infinity};
  function pose(distance) {
    const [ax,az] = sample(route,distance-2.4), [bx,bz] = sample(route,distance+2.4);
    return {x:(ax+bx)*.5,z:(az+bz)*.5,yaw:Math.atan2(ax-bx,az-bz)};
  }
  function update(dt,viewer,player) {
    // Ignore invalid clocks and discard long suspended-frame gaps: the
    // forward yield envelope is only six metres, not an arbitrary time step.
    const step=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
    const current=pose(motion.at);
    if(step>0){
      const next=pose(motion.at+6);
      // Check the present position and the entire short forward path rather
      // than only the point six metres ahead. KAIST vehicles.js clearGround
      // / moveVehicle (blob 71783fcdcce7f224d6617f15e5a02047eff186c0)
      // motivates checking successive positions; UW keeps its mapped loop.
      const blocked=Boolean(player)&&[0,1.5,3,4.5,6].some(d=>{
        const p=pose(motion.at+d);
        return shuttleYieldContact(p,player,shuttle.userData.spec,height);
      });
      const cruise=shuttleCruiseSpeed(current.yaw,next.yaw);
      const beforeSpeed=motion.speed;
      yieldHold=shuttleYieldHold(yieldHold,blocked,step);
      advanceShuttleMotion(motion,step,route.distance,rest,cruise,blocked||yieldHold>1e-9);
      // KAIST vehicles.js driverBraking distinguishes braking from travel;
      // this autonomous UW loop derives the signal from its motion state.
      const nextBraking=motion.speed===0||beforeSpeed-motion.speed>.5*step;
      if(nextBraking!==braking){
        braking=nextBraking;
        showBrakeLamps(brakeLamps,braking);
      }
    }
    const after=pose(motion.at);
    const {x,z,yaw}=after;
    shuttle.visible=Math.hypot(x-viewer.x,z-viewer.z)<300;
    // Keep the world transform current even while culled so stats and
    // re-entry do not expose a stale position.
    placeVehicleOnGround(shuttle,x,z,yaw,height);
    if(shuttle.visible){
      const wheel=shuttleWheelMotion(current,after,step);
      shuttle.userData.animate(step,wheel.speed,wheel.steer);
    }
  }
  update(0,{x:215,z:55});
  return {
    update,
    setBody(model){
      if(!model?.isObject3D||model===shuttle)return false;
      if(model===body)return true;
      // Do not reparent a wheel or descendant of the existing shuttle, or
      // attach one of its ancestors (which would create a scene graph cycle).
      for(let p=model.parent;p;p=p.parent)if(p===shuttle)return false;
      for(let p=shuttle.parent;p;p=p.parent)if(p===model)return false;
      if(shuttle.children.includes(model))return false;
      // Preserve the four animated wheel groups when a GLB arrives. Replacing
      // a loaded Group must not leave the preceding authored body in the scene.
      const lamps=collectBrakeLamps(model);
      if(body)shuttle.remove(body);
      else for(const part of fallbackBody)shuttle.remove(part);
      shuttle.add(model);
      body=model;
      brakeLamps.release();
      brakeLamps=lamps;
      showBrakeLamps(brakeLamps,braking);
      return true;
    },
    stats(){return {distance:route.distance,stops:rest.length,position:shuttle.position.toArray()};},
  };
}
