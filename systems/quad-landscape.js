import {drapeTriangles,validParcelRing} from './landcover.js';
import {addFloweringCherryGrove,cherryPetals} from './flowering-cherry.js';

// A right-handed local frame follows the historic NE–SW axis of the Quad.
const FRAME_ORIGIN = [-16, -207];
const toQuad = ([x, z]) => [
  (x - FRAME_ORIGIN[0] - z + FRAME_ORIGIN[1]) * Math.SQRT1_2,
  (x - FRAME_ORIGIN[0] + z - FRAME_ORIGIN[1]) * Math.SQRT1_2,
];
const fromQuad = ([u, v]) => [
  FRAME_ORIGIN[0] + (u + v) * Math.SQRT1_2,
  FRAME_ORIGIN[1] + (v - u) * Math.SQRT1_2,
];
const WALK_EXTENT = [-6, -9, 165, 53];
const PATH_WIDTHS = new Map([
  [343612258, 4.8], // The central spine.
  [343381955, 6.8], // King Lane cross-axis.
  [30925083, 2.6],
  [293139631, 2.6],
  [293139632, 4.2],
  [30925025, 4.7],
  [30922542, 2.65],
  [30925357, 2.5],
  [30925079, 2.2],
  [30925036, 2.2],
  [30925041, 2.2],
  [30925056, 2.2],
  [30925074, 2.2],
  [30925078, 2.2],
  [30925129, 2.2],
  [445396683, 2.2],
  [835345010, 2.3],
  [835345011, 2.6],
  [835345012, 2.1],
  [835345027, 2.1],
  [835345028, 2.6],
  [835345029, 2.5],
]);
const LAWN_IDS = new Set([
  835345013,835345014,835345015,835345016,835345017,835345018,835345019,835345020,
  835345021,835345022,835345023,835345024,835345025,835345026,835345030,835345031,
  835345032,835345033,835345034,835345035,835345036,835345037,835345040,835345041,
  835345045,835345049,835345050,835345054,
]);

function randomSource(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function diffuseTexture(T, size, rgba) {
  const texture = new T.DataTexture(rgba, size, size);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function groundTexture(T, paved) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const random = randomSource(paved ? 1809 : 8402);
  const common = paved ? [153, 116, 102] : [103, 137, 70];
  const bricks = Array.from({length: 96}, () => random() * 41 - 20);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (((y >> 3) % 2) * 8 + x) % size;
      const mortar = dx % 16 < 1 || y % 8 < 1;
      const blade = Math.sin(x * .58 + y * 2.1) * Math.sin(y * .7 + x * .16);
      const tint = paved
        ? bricks[((y >> 3) * 8 + (dx >> 4)) % bricks.length] + (random() - .5) * 14
        : blade * 11 + (random() - .5) * 30;
      const base = paved && mortar ? [115, 103, 91] : common;
      pixels.set([base[0]+tint, base[1]+tint, base[2]+tint, 255], 4 * (y * size + x));
    }
  }
  return diffuseTexture(T, size, pixels);
}

// Clip the authored material to the Quad when an OSM path continues into another district.
function clipSegment(a, b, [u0, v0, u1, v1]) {
  let from = 0, to = 1;
  for (const [i, low, high] of [[0,u0,u1],[1,v0,v1]]) {
    const span = b[i] - a[i];
    if (Math.abs(span) < 1e-7) {
      if (a[i] < low || a[i] > high) return null;
      continue;
    }
    const p = (low - a[i]) / span, q = (high - a[i]) / span;
    from = Math.max(from, Math.min(p,q));
    to = Math.min(to, Math.max(p,q));
  }
  if (to - from < 1e-6) return null;
  return [from,to].map(t=>[a[0] + (b[0]-a[0])*t,a[1] + (b[1]-a[1])*t]);
}

function walkPolygons(roads) {
  const polygons = [];
  for (const road of roads ?? []) {
    const width = PATH_WIDTHS.get(Number(road.id));
    if (!width || road.tags?.surface !== 'paving_stones') continue;
    for (let i = 1; i < road.points.length; i++) {
      const segment = clipSegment(toQuad(road.points[i-1]), toQuad(road.points[i]), WALK_EXTENT);
      if (!segment) continue;
      const [a,b] = segment, dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
      if (length < .08) continue;
      const ux=dx/length, uz=dz/length, px=-uz*width/2, pz=ux*width/2;
      const extend = Math.min(.55, length*.12);
      polygons.push([
        [a[0]-ux*extend+px,a[1]-uz*extend+pz],
        [a[0]-ux*extend-px,a[1]-uz*extend-pz],
        [b[0]+ux*extend-px,b[1]+uz*extend-pz],
        [b[0]+ux*extend+px,b[1]+uz*extend+pz],
      ].map(fromQuad));
    }
  }
  return polygons;
}

function groundCover(T, group, rings, height, ground, paved) {
  if (!rings.length) return;
  const vertices = [], indices = [];
  for (const ring of rings) {
    const shape = new T.Shape();
    ring.forEach(([x,z],i) => i ? shape.lineTo(x,-z) : shape.moveTo(x,-z));
    shape.closePath();
    const part = new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
    const offset = vertices.length / 3;
    vertices.push(...part.attributes.position.array);
    for (const i of part.index.array) indices.push(i + offset);
    part.dispose();
  }
  if (indices.length < 3) return;
  const source = new T.BufferGeometry();
  source.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
  source.setIndex(indices);
  const draped = ground ? drapeTriangles(T,source,ground,height) : source;
  if (ground) source.dispose();
  const p = draped.attributes.position, uv = [], shade = [];
  if (!p.count || (draped.index && draped.index.count < 3)) { draped.dispose(); return; }
  // The park polygon covers the same DEM triangles below these individual lawns.
  // Separate their depth from the broader park mesh and the ordinary path strips.
  const bias = paved ? .123 : .075;
  for (let i = 0; i < p.count; i++) {
    const x=p.getX(i), z=p.getZ(i), [u,v]=toQuad([x,z]);
    p.setY(i,height(x,z)+bias);
    uv.push(u/(paved?1.63:4.3),v/(paved?1.44:4.3));
    const tone = paved ? 1 : .92 + .08 * Math.sin(u*.19+v*.07)*Math.cos(v*.13);
    shade.push(tone,tone,tone);
  }
  draped.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  draped.setAttribute('color',new T.Float32BufferAttribute(shade,3));
  draped.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    map:groundTexture(T,paved), roughness:.96, vertexColors:true, side:T.DoubleSide,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:paved?-8:-4,
  });
  const mesh=new T.Mesh(draped,material);
  mesh.name=paved ? 'Liberal Arts Quad brick walks' : 'Liberal Arts Quad mapped lawns';
  group.add(mesh);
}

// Match the shared landcover/terrain guards: sparse arrays must not pass.
function validQuadPoint(p) {
  return Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
}
function validQuadWay(road) {
  if (!Array.isArray(road?.points) || road.points.length < 2) return false;
  for (const p of road.points) if (!validQuadPoint(p)) return false;
  return true;
}
function yoshinoTree(node) {
  if (!validQuadPoint(node?.point)) return false;
  const [u,v]=toQuad(node.point);
  const species=[node.tags?.species,node.tags?.['species:en']].filter(Boolean).join(' ');
  return u>17 && u<160 && v>-7 && v<50 && /yoshino|yedoensis/i.test(species);
}

/**
 * Author the Quad at its OSM position and give the stock landcover renderer
 * only the tree/lawn records it still needs to draw.
 */
export function addQuadLandscape(T,scene,data,height,blocked=()=>false,ground=null) {
  const stats={trees:0,replacedTreeNodes:0,lawns:0,walkSegments:0,petals:0};
  if (!data.origin) return {landcoverData:data,stats};
  const landcoverData={...data};
  const grove=[], points=new Set();
  landcoverData.trees=(data.trees ?? []).filter(node=>{
    if (!yoshinoTree(node)) return true;
    stats.replacedTreeNodes++;
    const [x,z]=node.point, key=x+','+z;
    if (!points.has(key) && !blocked(x,z,.8)) {
      points.add(key);
      grove.push(node);
    }
    return false;
  });
  const lawns=[];
  landcoverData.areas=(data.areas ?? []).filter(area=>{
    if (!LAWN_IDS.has(Number(area.id)) || area.tags?.landuse!=='grass' || !validParcelRing(area.points)) return true;
    lawns.push(area.points);
    return false;
  });
  const walks=walkPolygons((data.roads ?? []).filter(validQuadWay));
  const group=new T.Group();
  group.name='Liberal Arts Quad landscape';
  groundCover(T,group,lawns,height,ground,false);
  groundCover(T,group,walks,height,ground,true);
  addFloweringCherryGrove(T,group,grove,height,point=>{
    const [u,v]=toQuad(point);return v>0 && v<41 && u<49 ? .69 : .95;
  });
  const petals=cherryPetals(T,group,grove,height);
  if (group.children.length) scene.add(group);
  stats.trees=grove.length;
  stats.lawns=lawns.length;
  stats.walkSegments=walks.length;
  stats.petals=petals?.count??0;
  return {landcoverData,stats,update:petals?.update};
}
