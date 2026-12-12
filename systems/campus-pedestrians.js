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

// Fictional recurring characters, not representations of real UW personnel.
// Role-based personalities follow Gwanak npc-mind.js; their English identities,
// clothing palettes and walk/response parameters are original UW content.
// Yielding is adapted from UW PR #38's mapped-people.js (6058753), which
// already reused KAIST vehicles.js movement. Keep this single mapped crowd.
const personalities={
 'The Ave':[
  {name:'Maya',role:'Barista',jacket:0x9a573b,bag:0x605240,speed:.96,yieldRadius:1.5,yieldLine:"Careful! Imaginary espresso on board."},
  {name:'Eli',role:'Student',jacket:0x345a82,bag:0xb0954d,speed:1.35,yieldRadius:1.15,yieldLine:"Go ahead. My lecture is already judging me."}],
 'University Village Promenade':[
  {name:'Robin',role:'Shopper',jacket:0x9b657c,bag:0x9f8656,speed:.83,yieldRadius:1.65,yieldLine:"After you. My imaginary shopping bag needs its own lane."}],
 'Burke-Gilman Trail':[
  {name:'Casey',role:'Trail runner',jacket:0x217b79,bag:0x293340,speed:1.7,yieldRadius:1.7,yieldLine:"Passing etiquette is my favorite elective."}],
 'Ai2 Northlake':[
  {name:'Sam',role:'Researcher',jacket:0x3d4866,bag:0xb28d46,speed:1.12,yieldRadius:1.4,yieldLine:"Collision avoidance passed the field test."}],
 'The Quad':[
  {name:'Nora',role:'First-year student',jacket:0x8160ac,bag:0xd4aa55,speed:1.25,yieldRadius:1.25,yieldLine:"You first! I am still learning the shortcuts."}],
 'Denny Yard':[
  {name:'Professor Rowan',role:'Fictional professor',jacket:0x65584b,bag:0x49382c,speed:.88,yieldRadius:1.55,yieldLine:"An excellent demonstration of right of way."}],
 'Red Square':[
  {name:'Jordan',role:'Fictional campus steward',jacket:0x314e67,bag:0x293340,speed:1.08,yieldRadius:1.6,yieldLine:"A little space makes the plaza nicer for everyone."}],
 'Husky Union Building':[
  {name:'Alex',role:'Club organizer',jacket:0xb15a42,bag:0x365e4a,speed:1.4,yieldRadius:1.25,yieldLine:"After you! I have enough meetings already."}]
};

 // Role-specific fictional walking routines. Adapt Gwanak npc-mind.js
 // goals()/doingNow() (blob 8488041ebc4b972f2c434b7f6b24f3e723d6b9d9)
 // to pauses at existing verified route endpoints; not real UW schedules.
 // Durations use simulation seconds, so pause and review mode freeze them.
const routines={
 Maya:{gesture:'check',wait:5,line:"Checking my coffee orders. Even imaginary foam has standards.",accessory:"apron"},
 Eli:{gesture:'check',wait:2,line:"Checking my class notes. The last page is just coffee stains."},
 Robin:{gesture:'check',wait:4,line:"Inventory check: one tote, three plans, no budget."},
 Casey:{gesture:'rest',wait:1.5,line:"Quick recovery break. The trail is not going anywhere.",accessory:"cap"},
 Sam:{gesture:'check',wait:6,line:"Logging an imaginary experiment. Results pending snacks."},
 Nora:{gesture:'check',wait:3,line:"Checking my map again. Campus has a plot twist."},
 "Professor Rowan":{gesture:'check',wait:7,line:"A moment to review my notes before the next fictional lecture."},
 Jordan:{gesture:'scan',wait:4,line:"Taking a look around the plaza. All clear.",accessory:"cap"},
 Alex:{gesture:'check',wait:3.5,line:"Checking the club agenda. It has acquired a subcommittee."}
};

function publicPath(tags) {
  const {highway, footway, access, foot, bridge, tunnel, layer, indoor, level}=tags;
  return (['footway','pedestrian','path'].includes(highway) ||
    highway==='cycleway' && ['yes','designated','permissive'].includes(foot)) &&
    // A bicycle-designated path needs an explicit pedestrian permission (#38).
    !(highway==='path' && tags.bicycle==='designated' && foot==null) &&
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
const validPathPoints=points=>Array.isArray(points)&&points.length>=2&&
  points.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
export function districtPedestrianPlaces(roads, anchors, blocked) {
  const names=['The Ave','University Village Promenade','Burke-Gilman Trail'];
  const result=[];
  for(const name of names){
    const p=anchors.find(a=>a.name===name&&Number.isFinite(a.x)&&Number.isFinite(a.z));
    if(p&&!blocked(p.x,p.z,.36))result.push([name,p.x,p.z]);
  }
  const ways=roads.filter(r=>String(r.id)==='607520191'&&r.tags?.highway==='footway'&&r.tags.footway==='sidewalk'&&publicPath(r.tags));
  if(ways.length===1&&validPathPoints(ways[0].points)){
    const pts=ways[0].points;
    const segments=pts.slice(1).map((b,i)=>{
      const a=pts[i];return {x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,length:Math.hypot(b[0]-a[0],b[1]-a[1])};
    }).filter(p=>Number.isFinite(p.length)&&p.length>=4).sort((a,b)=>b.length-a.length||a.x-b.x||a.z-b.z);
    const p=segments.find(p=>!blocked(p.x,p.z,.36));
    if(p)result.push(['Ai2 Northlake',p.x,p.z]);
  }
  return result;
}

// Distinct OSM ways can describe the same narrow sidewalk in opposite
// directions. Reserve overlapping corridors rather than spawning two walkers
// that cannot pass without leaving their verified routes. Crossing paths
// still use the existing dynamic yielding logic (UW PR #38).
function sharedCorridor(a,b){
  return a.segments.some(p=>b.segments.some(q=>{
    const parallel=Math.abs(p.dx*q.dx+p.dz*q.dz);
    if(parallel<.995)return false;
    const ax=q.ax-p.ax,az=q.az-p.az;
    const bx=ax+q.dx*q.length,bz=az+q.dz*q.length;
    const t0=ax*p.dx+az*p.dz,t1=bx*p.dx+bz*p.dz;
    const lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(p.length,Math.max(t0,t1));
    if(hi-lo<.8)return false;
    const cross0=ax*p.dz-az*p.dx,cross1=bx*p.dz-bz*p.dx;
    const lateral=t=>cross0+(cross1-cross0)*(t-t0)/(t1-t0);
    return Math.max(Math.abs(lateral(lo)),Math.abs(lateral(hi)))<.8;
  }));
}

// Adapted from yj-yu/koreaworld-rpg public/npc/npc.js. Notice someone once
// per approach. Give a short nod at close range, then look back to the path.
// The outer radius keeps someone hovering near the inner edge from retriggering.
function pedestrianAttention(r,dt,dx,dz,yaw,seed,known,talking){
 const d2=dx*dx+dz*dz,reach=known?7:4.5+(seed%5)*.4;
 if(!(d2<81))r.noticed=false;
 let target=0;
 if(d2>.09&&d2<(talking?64:reach*reach)){
  const delta=Math.atan2(dx,dz)-yaw,a=Math.atan2(Math.sin(delta),Math.cos(delta));
  if(Math.abs(a)<1.75){
   if(!r.noticed){r.noticed=true;r.noticeTime=0;}
   if(r.noticeTime<1.25+(seed%7)*.14||talking){
    target=Math.max(-.86,Math.min(.86,a));
    if(d2<9&&r.nodTime==null&&(known||talking||seed%3===0))r.nodTime=0;
   }
  }
 }
 if(r.noticed)r.noticeTime+=dt;
 r.gaze=(r.gaze||0)+(target-(r.gaze||0))*(-Math.expm1(-dt*7));
 if(Math.abs(r.gaze)<.0005&&!target)r.gaze=0;
 if(r.nodTime!=null)r.nodTime+=dt;
 r.nod=r.nodTime!=null&&r.nodTime<.62 ? .14*Math.sin(Math.PI*r.nodTime/.62)**2 : 0;
 if(!r.noticed&&!r.nod)r.nodTime=null;
}
// Keep collision headings exact. Smooth only the model, along the shortest arc.
function pedestrianFacing(r,yaw,dt){
 if(r.facing==null)r.facing=yaw;
 const a=yaw-r.facing;
 return r.facing+=Math.atan2(Math.sin(a),Math.cos(a))*(-Math.expm1(-dt*12));
}

// Adapt the existing Gwanak npc-mind.js chatter cooldown (blob
// 5ca0a0d08314183742e986576ba40bccf73b9a94) to UW's persistent speaker identities.
// Re-entering listening range or switching speakers cannot skip a line's cooldown.
export function createChatterRotation(interval=6){
  const heard=new WeakMap();
  return {index(person,count,clock){
    if(!Number.isInteger(count)||count<1)return -1;
    let entry=heard.get(person);
    if(!entry)entry={index:person.index%count,next:clock+interval};
    else if(clock>=entry.next)entry={index:(entry.index+1)%count,next:clock+interval};
    heard.set(person,entry);
    return entry.index%count;
  }};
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
      // Split long OSM ways into continuous local walks rather than dropping
      // them. Adapt the mapped-people PR #38 (6058753) and KAIST vehicles.js
      // cumulative-distance route approach. No synthetic links or coordinates.
      if(!validPathPoints(way.points))continue;
      let nearest=Infinity,distance=0,segments=[];
      const flush=()=>{
        if(nearest<68&&distance>=19)paths.push({way,segments,distance,nearest});
        nearest=Infinity;distance=0;segments=[];
      };
      // Equal-length windows avoid a short orphan at the end of a long way.
      const total=way.points.slice(1).reduce((sum,b,i)=>{
        const a=way.points[i];const l=Math.hypot(b[0]-a[0],b[1]-a[1]);
        return sum+(l>=.1?l:0);
      },0);
      if(!Number.isFinite(total)||total<19)continue;
      const limit=total/Math.ceil(total/155);
      for(let i=1;i<way.points.length;i++){
        const [ax,az]=way.points[i-1],[bx,bz]=way.points[i];
        const length=Math.hypot(bx-ax,bz-az);
        if(length<.1)continue;
        const dx=(bx-ax)/length,dz=(bz-az)/length;
        let offset=0;
        while(offset<length-1e-8){
          const take=Math.min(length-offset,limit-distance);
          if(take<=1e-8){flush();continue;}
          const sx=ax+dx*offset,sz=az+dz*offset;
          const at=Math.max(0,Math.min(take,(x-sx)*dx+(z-sz)*dz));
          nearest=Math.min(nearest,Math.hypot(sx+dx*at-x,sz+dz*at-z));
          segments.push({ax:sx,az:sz,dx,dz,distance,length:take});
          distance+=take;offset+=take;
          if(distance>=limit-1e-8)flush();
        }
      }
      flush();
    }

    let selected = 0;
    for (const route of paths.sort((a,b) => a.nearest - b.nearest || a.way.id - b.way.id)) {
      if(used.has(route.way.id))continue;
      const clear = route.segments.every(({ax, az, dx, dz, length}) => {
        const steps = Math.ceil(length / .75);
        for (let i = 0; i <= steps; i++) {
          const offset = length * i / steps;
          if (blocked(ax + dx*offset, az + dz*offset, .36)) return false;
        }
        return true;
      });
      if (!clear || people.some(p=>sharedCorridor(p.route,route))) continue;
      const index = people.length;
      const persona=personalities[place]?.[selected]??null;
      const routine=persona?routines[persona.name]:null;
      const walker = createStudent(T, persona?.jacket??jackets[index % jackets.length], {
        skin:skin[index % skin.length], hair:hair[(index * 3) % hair.length],
        bag:persona?.bag??(index % 2 ? 0x605240 : 0x393742), pants:index % 3 ? 0x283443 : 0x524940,
        accessory:routine?.accessory,
      });
      if(persona)walker.userData.persona={name:persona.name,role:persona.role};
      walker.name = place + ' pedestrian ' + (selected + 1);
      const stature=.9 + (index * 13 % 19) * .01;
      walker.scale.setScalar(stature);
      group.add(walker);
      used.add(route.way.id);
      people.push({walker, route, place, index, persona, routine, stature, idle:false, ready:false, stopped:false, yielding:false,
        seconds:route.distance * (.18 + (index * 19 % 7)*.10),
        speed:persona?.speed??(1.04 + (index * 13 % 17)*.023), phase:index * 1.32});
      if (++selected === (Object.hasOwn(chatter,place)?2:4)) break;
    }
  }

  // Gwanak npc-mind.js uses a chatter cooldown and dialogue pools. Adapt
  // the timing to UW's simulation clock and existing proximity HUD, no net state.
  let dialogueClock=0;
  const rotation=createChatterRotation();
  function sample(person, seconds) {
    const {route,speed,routine}=person;
    const duration=route.distance/speed, wait=routine?.wait??0;
    const period=duration*2+wait*1.5, t=seconds%period;
    const direction=t<duration+wait?1:-1;
    const idle=(t>=duration&&t<duration+wait)||t>=duration*2+wait;
    const at=direction===1?Math.min(route.distance,t*speed):
      Math.max(0,route.distance-(t-duration-wait)*speed);
    const segment=route.segments.find(s=>at<=s.distance+s.length)??route.segments.at(-1);
    const offset=at-segment.distance;
    // Unwrapped arc length follows bends and turnarounds. Endpoint rest
    // contributes zero even though the routine clock continues to run.
    const travel=2*route.distance*Math.floor(seconds/period)+(direction===1?at:2*route.distance-at);
    return {travel,x:segment.ax+segment.dx*offset,z:segment.az+segment.dz*offset,
      yaw:Math.atan2(-segment.dx*direction,-segment.dz*direction),idle};
  }
  function update(dt, camera, target=null, inVehicle=false) {
    const step=Number.isFinite(dt)&&dt>0?Math.min(dt,.1):0;
    dialogueClock+=step;
    const hasTarget=Number.isFinite(target?.x)&&Number.isFinite(target?.z);
    for (const person of people) {
      const {walker,persona}=person;
      // Cache each walker's accepted location. The separation check retains
      // roster priority without resampling every other route for each person.
      const current=person.point??=sample(person,person.seconds);
      const proposed=step?sample(person,person.seconds+step):current;

      const radius=inVehicle?3.5:persona?.yieldRadius??1.25;
      // Only stop if approaching the player; a walker already moving away
      // may clear the path. No lateral teleport or synthetic route.
      const gap=hasTarget?Math.hypot(current.x-target.x,current.z-target.z):Infinity;
      const nextGap=hasTarget?Math.hypot(proposed.x-target.x,proposed.z-target.z):Infinity;
      const moving=Math.hypot(proposed.x-current.x,proposed.z-current.z)>1e-7;
      const yielding=step>0&&moving&&hasTarget&&nextGap<radius&&nextGap<=gap;
      if(step>0)person.yielding=yielding;
      // Adapt PR #38's 0.8 m pedestrian separation check to the existing
      // continuous OSM route sampler. Earlier roster entries have priority
      // at crossings; later entries wait before the shared space.
      // Never push a walker off its mapped path. Sample hidden walkers too.
      const crowdStop=step>0&&moving&&people.some(other=>{
        if(other===person)return false;
        const p=other.point??=sample(other,other.seconds);
        const gap=Math.hypot(current.x-p.x,current.z-p.z);
        const nextGap=Math.hypot(proposed.x-p.x,proposed.z-p.z);
        if(nextGap>=gap-1e-8)return false;
        const margin=other.index<person.index?1.6:.8;
        return nextGap<margin;
      });
      const stop=step>0?(yielding||crowdStop||blocked(proposed.x,proposed.z,.36)):person.stopped;
      if(step>0)person.stopped=stop;
      const point=stop?current:proposed;
      walker.visible=Math.hypot(point.x-camera.x,point.z-camera.z)<160;
      const y=height(point.x,point.z);
      if(!Number.isFinite(y)){walker.visible=false;person.ready=false;continue;}
      if(!stop){
        person.seconds+=step;person.point=point;
        person.phase+=Math.max(0,point.travel-current.travel)*(2*Math.PI)/(1.36*person.stature);
      }
      // Camera culling must not change the simulation: hidden walkers still
      // yield and respect the same mapped clearance, but skip mesh updates.
      if(!walker.visible){person.ready=false;continue;}
      if(person.ready&&!step)continue;
      if(!person.ready){person.facing=point.yaw;person.gaze=0;person.nodTime=null;}
      walker.position.set(point.x,y+.05,point.z);person.ready=true;person.idle=point.idle;
      walker.rotation.y=pedestrianFacing(person,point.yaw,step);
      const gesture=!stop&&!person.yielding&&point.idle?person.routine?.gesture:null;
      const nearby=hasTarget&&!inVehicle&&gap<9&&!gesture&&(!Number.isFinite(target.y)||Math.abs(target.y-y)<2.4);
      // UW faces -Z. Keep role gestures independent of the walking cycle.
      pedestrianAttention(person,step,nearby?point.x-target.x:Infinity,nearby?point.z-target.z:0,walker.rotation.y,
        person.index,false,person.yielding);
      walker.userData.animate(gesture?dialogueClock*5.9:person.phase,stop||person.yielding||point.idle?0:.61,gesture,person.gaze,-person.nod);
    }
  }
  // Reuse the existing HUD notice slot; no overlay or extra persistent state.
  // Hysteresis avoids rapid speaker changes at the edge of the listening range.
  let speaker=null;
  function banter(position) {
    if(!Number.isFinite(position?.x)||!Number.isFinite(position?.z)){speaker=null;return '';}
    const gap=p=>Math.hypot(position.x-p.walker.position.x,position.z-p.walker.position.z);
    const eligible=p=>p.ready&&p.walker.visible;
    if(!speaker||!eligible(speaker)||gap(speaker)>10){
      speaker=null;let nearest=7;
      for(const p of people){if(!eligible(p))continue;const d=gap(p);if(d<=nearest){nearest=d;speaker=p;}}
    }
    if(!speaker)return '';
    const lines=chatter[speaker.place]??campusChatter[speaker.place]??chatter.campus;
    const lineIndex=rotation.index(speaker,lines.length,dialogueClock);
    const label=speaker.persona?speaker.persona.name+' ('+speaker.persona.role+')':speaker.place+' NPC';
    const line=speaker.yielding&&speaker.persona?speaker.persona.yieldLine:
      speaker.idle&&speaker.routine?speaker.routine.line:lines[lineIndex];
    return label+': “'+line+'”';
  }
  return {count:people.length, update, banter};
}
