import {insideRing} from './landmark-sites.js';
import {crownGeometry} from './tree-geometry.js';

const SITE_ID = 'relation/16056550';
const PLAZA = [[-1317, 28], [-1289, 19], [-1255, 10.2], [-1253, 21],
  [-1278, 29.6], [-1282.7, 45], [-1291.7, 45], [-1295.5, 37.8], [-1317, 37.5]];
const BEDS = [
  [[-1308, 30.2], [-1299.8, 26.7], [-1297.9, 28.6], [-1303.9, 33.8]],
  [[-1292.5, 36.5], [-1286.5, 27.8], [-1282.4, 32.8], [-1286.5, 37.3]],
  [[-1279.8, 22], [-1263, 16.1], [-1260.7, 17.7], [-1278.8, 24.2]],
  [[-1312.2, 116.2], [-1302.9, 116.8], [-1296.7, 121.3], [-1312.1, 123.7]],
  [[-1292.8, 117.4], [-1284.5, 115.3], [-1277.1, 117.3], [-1276.2, 121.7], [-1293.3, 123.1]],
  [[-1274.6, 117.6], [-1254.5, 111.8], [-1253.5, 120.4], [-1272.3, 122.0]],
];
const WIDTH = {secondary: 10.7, tertiary: 8.7, residential: 7.7, service: 4.6,
  footway: 2.1, cycleway: 3.0, path: 1.4, pedestrian: 4, steps: 1.8};

function distanceToSegment(point, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const fraction = dx || dz
    ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / (dx * dx + dz * dz))) : 0;
  return Math.hypot(point[0] - a[0] - fraction * dx, point[1] - a[1] - fraction * dz);
}

function roadSegments(roads, x, z) {
  const segments = [];
  for (const road of roads) {
    const tags = road.tags || {};
    if (!(tags.highway in WIDTH) || tags.tunnel === 'yes') continue;
    const tagged = Number.parseFloat(tags.width);
    const radius = (tagged > 0 && tagged < 50 ? tagged : WIDTH[tags.highway]) / 2;
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      if (Math.min(a[0], b[0]) > x + 51 || Math.max(a[0], b[0]) < x - 51 ||
          Math.min(a[1], b[1]) > z + 67 || Math.max(a[1], b[1]) < z - 67) continue;
      segments.push({a, b, radius});
    }
  }
  return segments;
}

function pavingTexture(T, seams) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  let seed = 146517;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const variation = 0.86 + (seed >>> 24) / 1800;
    const seam = seams && (x === 0 || x === 64 || y === 0 || y === 64) ? 0.70 : 1;
    const index = 4 * (size * y + x);
    for (let channel = 0; channel < 3; channel++) pixels[index + channel] = Math.round(255 * variation * seam);
    pixels[index + 3] = 255;
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function terrainSurface(T, group, name, polygons, height, free, offset, material) {
  const positions = [], uv = [];
  const halfway = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  function add(a, b, c) {
    const ab = halfway(a, b), bc = halfway(b, c), ca = halfway(c, a);
    const longest = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]),
      Math.hypot(c[0] - a[0], c[1] - a[1]));
    if (longest > 1.4) {
      add(a, ab, ca); add(ab, b, bc); add(ca, bc, c); add(ab, bc, ca);
      return;
    }
    const center = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    if (![a, b, c, ab, bc, ca, center].every(point => free(point, 0.16))) return;
    const clockwise = (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0]);
    for (const [x, z] of clockwise ? [a, c, b] : [a, b, c]) {
      positions.push(x, height(x, z) + offset, z);
      uv.push(x / 6.0, z / 6.0);
    }
  }
  for (const polygon of polygons) {
    const path = polygon.map(([x, z]) => new T.Vector2(x, z));
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(path, [])) add(polygon[a], polygon[b], polygon[c]);
  }
  if (!positions.length) return 0;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  group.add(mesh);
  return positions.length / 9;
}

function instances(T, group, name, geometry, material, entries) {
  if (!entries.length) { geometry.dispose(); material.dispose(); return; }
  const mesh = new T.InstancedMesh(geometry, material, entries.length);
  const pose = new T.Object3D();
  for (const [index, item] of entries.entries()) {
    pose.position.set(...item.position);
    pose.scale.set(...item.scale);
    if (item.quaternion) pose.quaternion.copy(item.quaternion);
    else pose.rotation.set(0, item.yaw || 0, 0);
    pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
    if (item.color !== undefined) mesh.setColorAt(index, new T.Color(item.color));
  }
  mesh.name = name;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

function shadeMaterial(T, color, options = {}) {
  return new T.MeshStandardMaterial({color, roughness: 0.93, ...options});
}

function grassMesh(T) {
  const positions = [];
  for (let index = 0; index < 6; index++) {
    const angle = index * Math.PI / 3, x = Math.cos(angle), z = Math.sin(angle);
    positions.push(-z * 0.04, 0, x * 0.04, z * 0.04, 0, -x * 0.04,
      x * 0.37, 0.80 + (index % 3) * 0.10, z * 0.37);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function addNorthlakeLandscape(T, scene, data, height = () => 0) {
  const site = data.buildings.find(building => String(building.id) === SITE_ID);
  if (!site) return null;
  const minX = Math.min(...site.points.map(point => point[0]));
  const minZ = Math.min(...site.points.map(point => point[1]));
  const dx = minX + 1314.962, dz = minZ - 19.472;
  const world = ([x, z]) => [x + dx, z + dz];
  const roads = roadSegments(data.roads, -1284 + dx, 70 + dz);
  const nearby = data.buildings.filter(building => building.points.some(([x, z]) =>
    Math.abs(x + 1284 - dx) < 49 && Math.abs(z - 70 - dz) < 68));
  const free = (point, margin) => {
    const [x, z] = point;
    return !roads.some(({a, b, radius}) => distanceToSegment(point, a, b) < radius + margin) &&
      !nearby.some(({points}) => insideRing(x, z, points) || points.some((a, i) =>
        distanceToSegment(point, a, points[(i + 1) % points.length]) < margin));
  };
  const group = new T.Group();
  group.name = 'Northlake Commons outdoor public realm';
  const paved = terrainSurface(T, group, 'Burke-Gilman plaza scored concrete', [PLAZA.map(world)], height, free, 0.05,
    shadeMaterial(T, 0xc3c2b8, {map: pavingTexture(T, true)}));
  const beds = BEDS.map(polygon => polygon.map(world));
  const mulch = terrainSurface(T, group, 'Northlake plaza planting beds and bioswale soil', beds, height, free, 0.072,
    shadeMaterial(T, 0x64503a, {map: pavingTexture(T, false)}));

  const stone = [], wood = [], rails = [], trunks = [], leaves = [], grasses = [], shrubs = [], flowers = [], rocks = [];
  const up = new T.Vector3(0, 1, 0);
  const cylinder = (entries, start, end, radius) => {
    const a = new T.Vector3(...start), b = new T.Vector3(...end), span = b.clone().sub(a);
    entries.push({position: a.clone().addScaledVector(span, 0.5).toArray(), scale: [radius, span.length(), radius],
      quaternion: new T.Quaternion().setFromUnitVectors(up, span.normalize())});
  };
  const benches = [[-1306.25, 31.3, 0.31], [-1288.9, 30.7, 0.70], [-1271.25, 21.97, 0.31]];
  let seatCount = 0, rackCount = 0;
  for (const [x, z, yaw] of benches) {
    const point = world([x, z]);
    if (!free(point, 2.3)) continue;
    const h = height(...point);
    for (let tier = 0; tier < 2; tier++) {
      const width = 3.0 - tier * 0.41, depth = 1.02 - tier * 0.27, rise = 0.24;
      const position = [point[0], h + 0.13 + tier * rise, point[1]];
      stone.push({position, scale: [width, rise, depth], yaw});
    }
    wood.push({position: [point[0], h + 0.51, point[1]], scale: [2.42, 0.064, 0.63], yaw});
    seatCount++;
  }

  for (const [cx, cz, yaw] of [[-1297.0, 31.0, 0.29], [-1268.3, 19.8, 0.29]]) {
    for (let index = 0; index < 3; index++) {
      const x = cx + (index - 1) * 1.05, z = cz - (index - 1) * 0.31;
      const point = world([x, z]);
      if (!free(point, 0.62)) continue;
      const base = height(...point) + 0.06, arc = [];
      for (let i = 0; i <= 8; i++) {
        const phi = Math.PI * i / 8, reach = 0.29 * Math.cos(phi);
        arc.push([point[0] + Math.cos(yaw) * reach, base + 0.61 + 0.29 * Math.sin(phi), point[1] - Math.sin(yaw) * reach]);
      }
      arc.unshift([arc[0][0], base, arc[0][2]]);
      arc.push([arc.at(-1)[0], base, arc.at(-1)[2]]);
      for (let i = 1; i < arc.length; i++) cylinder(rails, arc[i - 1], arc[i], 0.026);
      rackCount++;
    }
  }
  const service = world([-1298.1, 32.8]);
  if (free(service, 0.41)) {
    const h = height(...service);
    wood.push({position: [service[0], h + 0.53, service[1]], scale: [0.14, 1.06, 0.17], color: 0x356177});
    cylinder(rails, [service[0] - 0.17, h + 0.99, service[1]], [service[0] + 0.17, h + 0.99, service[1]], 0.025);
  }

  let seed = 745093;
  const random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const grassColors = [0x947445, 0x777739, 0x6f7c40, 0x9fa05a, 0x54734a];
  const shrubColors = [0x566f35, 0x506e48, 0x738245, 0x695538];
  const flowerColors = [0xdeb64b, 0xd6ab44, 0x9b709c, 0xd3cfb1];
  for (const [index, polygon] of beds.entries()) {
    const xs = polygon.map(point => point[0]), zs = polygon.map(point => point[1]);
    for (let x = Math.min(...xs) + 0.2; x < Math.max(...xs); x += 0.66) {
      for (let z = Math.min(...zs) + 0.2; z < Math.max(...zs); z += 0.72) {
        const p = [x + random() * 0.39, z + random() * 0.38];
        if (!insideRing(...p, polygon) || !free(p, 0.31)) continue;
        const [a, b] = p, y = height(a, b) + 0.07, size = 0.40 + random() * 0.54, yaw = random() * 6.28;
        if (random() < 0.23) {
          shrubs.push({position: [a, y + 0.23 * size, b], scale: [size * 0.65, size * 0.46, size * 0.66], yaw,
            color: shrubColors[Math.floor(random() * shrubColors.length)]});
        } else {
          grasses.push({position: [a, y, b], scale: [size, size * 0.84, size], yaw,
            color: grassColors[Math.floor(random() * grassColors.length)]});
        }
        if (random() < 0.25) flowers.push({position: [a - 0.12, y + size * 0.27, b], scale: [0.12, 0.098, 0.14],
          color: flowerColors[Math.floor(random() * flowerColors.length)]});
        if (index >= 3 && random() < 0.13) rocks.push({position: [a, y + 0.09, b], scale: [0.34, 0.18, 0.30], yaw,
          color: random() < 0.5 ? 0x85837a : 0xa29b86});
      }
    }
  }

  for (const [x, z] of [[-1302.7, 31.2], [-1286.1, 34.85], [-1267.3, 18.54], [-1307.65, 119.7], [-1285.1, 120.75], [-1263.5, 116.9]]) {
    const p = world([x, z]);
    if (!free(p, 0.92)) continue;
    const h = height(...p), tall = 1.85 + random() * 0.5;
    cylinder(trunks, [p[0], h, p[1]], [p[0], h + tall, p[1]], 0.045);
    for (let index = 0; index < 6; index++) {
      const phi = index * 2.399, reach = 0.28 + random() * 0.30;
      leaves.push({position: [p[0] + Math.cos(phi) * reach, h + tall + (index % 3) * 0.22, p[1] + Math.sin(phi) * reach],
        scale: [0.49, 0.60, 0.47], yaw: phi, color: shrubColors[(index + 1) % shrubColors.length]});
    }
  }

  const mesh = (name, geometry, material, entries) => instances(T, group, name, geometry, material, entries);
  mesh('Tiered light concrete seating', new T.BoxGeometry(1, 1, 1), shadeMaterial(T, 0xb8b5a9), stone);
  mesh('Timber seat slats and bicycle service post', new T.BoxGeometry(1, 1, 1), shadeMaterial(T, 0xd4ac83), wood);
  mesh('Brushed stainless bike racks and fittings', new T.CylinderGeometry(1, 1, 1, 8),
    shadeMaterial(T, 0x9da5a5, {roughness: 0.53, metalness: 0.56}), rails);
  mesh('Plaza tree trunks', new T.CylinderGeometry(.78, 1, 1, 10), shadeMaterial(T, 0x65523f), trunks);
  mesh('Small plaza tree crowns', crownGeometry(T, true), shadeMaterial(T, 0xffffff), leaves);
  mesh('Clumping ornamental grasses', grassMesh(T), shadeMaterial(T, 0xffffff, {side: T.DoubleSide}), grasses);
  mesh('Low planting masses', new T.IcosahedronGeometry(1, 0), shadeMaterial(T, 0xffffff), shrubs);
  mesh('Seasonal flower clusters', new T.IcosahedronGeometry(1, 0), shadeMaterial(T, 0xffffff), flowers);
  mesh('Bioretention stream stones', new T.IcosahedronGeometry(1, 1), shadeMaterial(T, 0xffffff), rocks);
  scene.add(group);
  return {pavingTriangles: paved, plantingTriangles: mulch, seats: seatCount, bikeRacks: rackCount,
    plantInstances: grasses.length + shrubs.length + leaves.length + flowers.length, meshes: group.children.length};
}
