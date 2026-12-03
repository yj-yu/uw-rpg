import {createStudent} from './student.js';

const places = [
  ['The Quad', 41, -264], ['Denny Yard', -67, -358], ['Red Square', -120, -126],
  ['Husky Union Building', 204, 29], ['Drumheller Fountain', 25, 113],
  ['Rainier Vista', 100, 242], ['Stevens Way', 165, -405],
];
const jackets = [0x4b2e83, 0x78583e, 0x425963, 0x977a44, 0x527054, 0x553c53, 0xd4c7ae];
const skin = [0xe4b695, 0xbd8a67, 0x925c42, 0x663d2d, 0xe1a982];
const hair = [0x302622, 0x472e23, 0x171410, 0x6b4830, 0xaa794f];

function publicPath({highway, footway, access, foot, bridge, tunnel, layer, indoor}) {
  return ['footway','pedestrian','path'].includes(highway) && footway !== 'crossing' &&
    ![access,foot].some(value => ['private','no','customers','destination'].includes(value)) &&
    (!bridge || bridge === 'no') && (!tunnel || tunnel === 'no') && !Number(layer) && indoor !== 'yes';
}

export function addCampusPedestrians(T, scene, roads, height, blocked) {
  const group = new T.Group();
  group.name = 'UW campus pedestrians';
  scene.add(group);
  const candidates = roads.filter(way => publicPath(way.tags ?? {}));
  const used = new Set(), people = [];

  for (const [place, x, z] of places) {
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
      people.push({walker, route, seconds:route.distance * (.18 + (index * 19 % 7)*.10),
        speed:1.04 + (index * 13 % 17)*.023, phase:index * 1.32});
      if (++selected === 4) break;
    }
  }

  function update(dt, camera) {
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
      walker.position.set(x,height(x,z) + .05,z);
      walker.rotation.y = Math.atan2(-segment.dx*direction,-segment.dz*direction);
      walker.userData.animate(phase + person.seconds * speed * 5.9,.61);
    }
  }
  return {count:people.length, update};
}
