import {createStudent} from './student.js';

const places = [
  ['The Quad', 41, -264], ['Denny Yard', -67, -358], ['Red Square', -120, -126],
  ['Husky Union Building', 204, 29], ['Drumheller Fountain', 25, 113],
  ['Rainier Vista', 100, 242], ['Stevens Way', 165, -405],
];
// District chatter follows the Gwanak npc-mind.js rule-based dialogue-pool
// pattern (blob 8488041ebc4b972f2c434b7f6b24f3e723d6b9d9). Original fictional
// English lines; no upstream API keys, AI calls, or save records.
// Local context: https://www.washington.edu/visit/exploring-seattle/
// Ai2 research context: https://allenai.org/about
const chatter={
 'The Ave':["My coffee has a syllabus. I have not read it.","I came for a textbook and left with a burrito.","My budget is now three loyalty-card stamps."],
 'University Village Promenade':["This receipt is longer than my thesis.","I bought one thing. The tote bag disagrees.","Window shopping counts as cardio, right?"],
 'Burke-Gilman Trail':["On your left! My dissertation has a faster pace than I do.","This is my scenic route to avoiding email.","I am training for the highly competitive coffee commute."],
 'Ai2 Northlake':["The model converged. My lunch plans did not.","It passes the benchmark. Now try Seattle rain.","I named the experiment final_final_really_final."],
 campus:["My schedule says free time. My inbox says fiction.","I have twelve tabs open and one coherent thought.","Meet me at the library. If I remember which floor.","The cherry trees get better attendance than my lecture."]
};
// Location-specific fictional campus jokes; keep the existing crowd limits.
const campusChatter={
 'The Quad':["The cherry trees have a better attendance record than I do.","My group project met here. Two of us were fictional.","I scheduled a study break. The studying is still pending."],
 'Red Square':["My shortcut has developed a scenic subplot.","I am late, but my walking playlist is perfectly on time."],
 'Husky Union Building':["I joined three clubs. My calendar has filed a complaint.","The club meeting has an agenda for deciding on an agenda."],
 'Drumheller Fountain':["I came out for one minute of peace. My phone came too.","The fountain has fewer deadlines than I do."],
 'Denny Yard':["My reading list has started its own reading list.","Office hours: where my questions acquire more questions."],
 'Rainier Vista':["My thesis has a distant finish line, too.","I took the scenic route to my next deadline."],
 'Stevens Way':["I have a meeting across campus and a very optimistic clock.","My backpack is now a portable branch of the library."]
};
const jackets = [0x4b2e83, 0x78583e, 0x425963, 0x977a44, 0x527054, 0x553c53, 0xd4c7ae];
const skin = [0xe4b695, 0xbd8a67, 0x925c42, 0x663d2d, 0xe1a982];
const hair = [0x302622, 0x472e23, 0x171410, 0x6b4830, 0xaa794f];

function publicPath(tags) {
  const {highway, footway, access, foot, bridge, tunnel, layer, indoor, level}=tags;
  return (['footway','pedestrian','path'].includes(highway) ||
    highway==='cycleway' && ['yes','designated','permissive'].includes(foot)) &&
    footway !== 'crossing' && tags.crossing==null &&
    [access,foot].every(v=>v==null||['yes','designated','permissive','public'].includes(v)) &&
    (!bridge || bridge === 'no') && (!tunnel || tunnel === 'no') &&
    [layer,level].every(v=>v==null||v===0||typeof v==='string'&&/^[+-]?0+(?:\.0+)?$/.test(v)) &&
    (!indoor||indoor==='no') && (!tags.ford||tags.ford==='no') &&
    (!tags.opening_hours||tags.opening_hours==='24/7') &&
    (!tags.seasonal||tags.seasonal==='no') &&
    (!tags.construction||tags.construction==='no') &&
    (!tags['oneway:foot']||tags['oneway:foot']==='no') &&
    (!tags['foot:oneway']||tags['foot:oneway']==='no') &&
    tags.smoothness!=='impassable' && tags.status!=='closed' &&
    !Object.keys(tags).some(k=>/^(?:(?:access|foot):(?:conditional|forward|backward)|(?:oneway:foot|foot:oneway):conditional)(?::|$)/.test(k));
}
// Verified OSM Northlake sidewalk identity also used by Ai2 discovery PR #50.
// No copied discovery/terrain logic; this is an ambient NPC anchor only.
export function districtPedestrianPlaces(roads, anchors, blocked) {
  const names=['The Ave','University Village Promenade','Burke-Gilman Trail'];
  const result=[];
  for(const name of names){
    const p=anchors.find(a=>a.name===name&&Number.isFinite(a.x)&&Number.isFinite(a.z));
    if(p&&!blocked(p.x,p.z,.36))result.push([name,p.x,p.z]);
  }
  const ways=roads.filter(r=>String(r.id)==='607520191'&&r.tags?.highway==='footway'&&r.tags.footway==='sidewalk'&&publicPath(r.tags));
  if(ways.length===1){
    const pts=ways[0].points;
    const segments=pts.slice(1).map((b,i)=>{
      const a=pts[i];return {x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,length:Math.hypot(b[0]-a[0],b[1]-a[1])};
    }).filter(p=>Number.isFinite(p.length)&&p.length>=4).sort((a,b)=>b.length-a.length||a.x-b.x||a.z-b.z);
    const p=segments.find(p=>!blocked(p.x,p.z,.36));
    if(p)result.push(['Ai2 Northlake',p.x,p.z]);
  }
  return result;
}

export function addCampusPedestrians(T, scene, roads, height, blocked, anchors=null) {
  const group = new T.Group();
  group.name = 'UW campus pedestrians';
  scene.add(group);
  const candidates = roads.filter(way => publicPath(way.tags ?? {}));
  const used = new Set(), people = [];

  for (const [place, x, z] of [...(anchors?districtPedestrianPlaces(roads,anchors,blocked):[]),...places]) {
    const paths = [];
    for (const way of candidates) {
      if (used.has(way.id)) continue;
      let nearest = Infinity, distance = 0;
      const segments = [];
      for (let i = 1; i < way.points.length; i++) {
        const [ax, az] = way.points[i - 1], [bx, bz] = way.points[i];
        const length = Math.hypot(bx - ax, bz - az);
        if (length < .1) continue;
        const dx = (bx - ax) / length, dz = (bz - az) / length;
        const at = Math.max(0, Math.min(length, (x - ax)*dx + (z - az)*dz));
        nearest = Math.min(nearest, Math.hypot(ax + dx*at - x, az + dz*at - z));
        segments.push({ax, az, dx, dz, distance, length});
        distance += length;
      }
      if (nearest < 68 && distance >= 19 && distance <= 155) paths.push({way, segments, distance, nearest});
    }

    let selected = 0;
    for (const route of paths.sort((a,b) => a.nearest - b.nearest || a.way.id - b.way.id)) {
      const clear = route.segments.every(({ax, az, dx, dz, length}) => {
        const steps = Math.ceil(length / .75);
        for (let i = 0; i <= steps; i++) {
          const offset = length * i / steps;
          if (blocked(ax + dx*offset, az + dz*offset, .36)) return false;
        }
        return true;
      });
      if (!clear) continue;
      const index = people.length;
      const walker = createStudent(T, jackets[index % jackets.length], {
        skin:skin[index % skin.length], hair:hair[(index * 3) % hair.length],
        bag:index % 2 ? 0x605240 : 0x393742, pants:index % 3 ? 0x283443 : 0x524940,
      });
      walker.name = place + ' pedestrian ' + (selected + 1);
      walker.scale.setScalar(.9 + (index * 13 % 19) * .01);
      group.add(walker);
      used.add(route.way.id);
      people.push({walker, route, place, index, ready:false, seconds:route.distance * (.18 + (index * 19 % 7)*.10),
        speed:1.04 + (index * 13 % 17)*.023, phase:index * 1.32});
      if (++selected === (Object.hasOwn(chatter,place)?2:4)) break;
    }
  }

  // Gwanak npc-mind.js uses a chatter cooldown and dialogue pools. Adapt
  // the timing to UW's simulation clock and existing proximity HUD, no net state.
  let dialogueClock=0, nextLineAt=0;
  const heard=new Map();
  function update(dt, camera) {
    if(Number.isFinite(dt)&&dt>0)dialogueClock+=dt;
    for (const person of people) {
      const {walker, route, speed, phase} = person;
      const travel = (person.seconds * speed) % (route.distance * 2);
      const direction = travel < route.distance ? 1 : -1;
      const at = direction === 1 ? travel : route.distance * 2 - travel;
      const segment = route.segments.find(s => at <= s.distance + s.length) ?? route.segments.at(-1);
      const offset = at - segment.distance;
      const x = segment.ax + segment.dx*offset, z = segment.az + segment.dz*offset;
      walker.visible = Math.hypot(x-camera.x,z-camera.z) < 160;
      person.seconds += dt;
      if (!walker.visible) continue;
      const y=height(x,z);if(!Number.isFinite(y)){walker.visible=false;continue;}
      walker.position.set(x,y + .05,z);person.ready=true;
      walker.rotation.y = Math.atan2(-segment.dx*direction,-segment.dz*direction);
      walker.userData.animate(phase + person.seconds * speed * 5.9,.61);
    }
  }
  // Reuse the existing HUD notice slot; no overlay or extra persistent state.
  // Hysteresis avoids rapid speaker changes at the edge of the listening range.
  let speaker=null;
  function banter(position) {
    if(!Number.isFinite(position?.x)||!Number.isFinite(position?.z)){speaker=null;return '';}
    const gap=p=>Math.hypot(position.x-p.walker.position.x,position.z-p.walker.position.z);
    const eligible=p=>p.ready&&p.walker.visible;
    let fresh=false;
    if(!speaker||!eligible(speaker)||gap(speaker)>10){
      speaker=null;let nearest=7;
      for(const p of people){if(!eligible(p))continue;const d=gap(p);if(d<=nearest){nearest=d;speaker=p;}}
      fresh=!!speaker;
    }
    if(!speaker)return '';
    const lines=chatter[speaker.place]??campusChatter[speaker.place]??chatter.campus;
    if(fresh||dialogueClock>=nextLineAt){
      const previous=heard.get(speaker);
      heard.set(speaker,previous===undefined?speaker.index%lines.length:(previous+1)%lines.length);
      nextLineAt=dialogueClock+6;
    }
    return speaker.place+' NPC: “'+lines[heard.get(speaker)]+'”';
  }
  return {count:people.length, update, banter};
}
