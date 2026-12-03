import {createVehicle, placeVehicleOnGround} from './vehicles.js';
import {mappedRoadWidth} from './streets.js';

// One representative campus loop using continuous, directed OSM motor ways.
const loop = [
  4708348, 623761309, 452786123, 455866870, 452786117, 454591826, 459073938, 253553519,
  283038445, 438074614, 438074617, 283038446, 394229218, 454591825, 261638220, 459082636,
  361455663, 361455662, 428097437, 454591830, 428097442, 455866865, 428097441, 428097439,
  428097436, 428097440, 459088299, 460438480, 257827943, 992915366, 428097435,
  428098920, 634081888, 1383933686, 263551598, 428098919, 4708342, 459088301, 459088300,
];
const stops = [[215.21,54.97], [127.09,288.68], [-46.79,312.68]];

function makeRoute(roads) {
  const mapped = new Map(roads.map(way => [Number(way.id),way]));
  const segments = [];
  let distance = 0, first = null, last = null;
  for (const id of loop) {
    const way = mapped.get(id);
    if (!way?.points?.length || way.tags?.oneway === '-1') return null;
    const {points,tags} = way;
    if (last && (last[0] !== points[0][0] || last[1] !== points[0][1])) return null;
    first ??= points[0];
    last = points.at(-1);
    const width = mappedRoadWidth(tags.width) || (tags.highway === 'primary' ? 11 : 7);
    const lanes = Number(tags.lanes) || 2;
    const offset = tags.oneway === 'yes' && lanes === 1 ? 0 : width*(.5-.5/lanes);
    for (let i = 1; i < points.length; i++) {
      const [x,z] = points[i-1], [bx,bz] = points[i];
      const length = Math.hypot(bx-x,bz-z);
      if (length < .05) continue;
      segments.push({x,z,ux:(bx-x)/length,uz:(bz-z)/length,length,distance,offset});
      distance += length;
    }
  }
  if (!first || first[0] !== last[0] || first[1] !== last[1]) return null;
  return {segments,distance};
}

function sample(route, at) {
  const wrapped = (at % route.distance + route.distance) % route.distance;
  const segment = route.segments.find(s => wrapped < s.distance+s.length) ?? route.segments.at(-1);
  const {x,z,ux,uz,distance,offset} = segment;
  return [x + ux*(wrapped-distance) - uz*offset,z + uz*(wrapped-distance) + ux*offset];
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
  }).filter(Number.isFinite).sort((a,b)=>a-b);

  const shuttle = createVehicle(T,'shuttle',0x4b2e83);
  shuttle.name = 'UW NightRide campus shuttle';
  scene.add(shuttle);
  let at = ((rest[0] ?? 530) - 14 + route.distance) % route.distance;
  let waiting = 0, speed = 4.3;
  function pose(distance) {
    const [ax,az] = sample(route,distance-2.4), [bx,bz] = sample(route,distance+2.4);
    return {x:(ax+bx)*.5,z:(az+bz)*.5,yaw:Math.atan2(ax-bx,az-bz)};
  }
  function update(dt,viewer,player) {
    const current = pose(at);
    shuttle.visible = Math.hypot(current.x-viewer.x,current.z-viewer.z)<300;
    if (dt>0) {
      const next = pose(at+6);
      const yielding = player && Math.hypot(next.x-player.x,next.z-player.z)<4.6;
      const nextStop = Math.min(Infinity,...rest.map(s=>(s-at+route.distance)%route.distance).filter(d=>d>.06));
      const cruise = 7.2 - 2.8*Math.min(1,Math.abs(Math.sin(next.yaw-current.yaw))*2);
      const wanted = yielding||waiting>0 ? 0 : Math.min(cruise, Math.sqrt(5*nextStop));
      speed += Math.max(-3.7*dt,Math.min(1.9*dt,wanted-speed));
      waiting = Math.max(0,waiting-dt);
      if (nextStop < Math.max(.08,speed*dt)) {
        at = (at+nextStop+.061)%route.distance;
        waiting = 7;
        speed = 0;
      } else {
        at = (at+speed*dt)%route.distance;
      }
    }
    if (shuttle.visible) {
      const {x,z,yaw} = pose(at);
      placeVehicleOnGround(shuttle,x,z,yaw,height);
      shuttle.userData.animate(dt,speed,0);
    }
  }
  update(0,{x:215,z:55});
  return {
    update,
    setBody(model){
      for (const part of [...shuttle.children]) if (part.isMesh) shuttle.remove(part);
      shuttle.add(model);
    },
    stats(){return {distance:route.distance,stops:rest.length,position:shuttle.position.toArray()};},
  };
}
