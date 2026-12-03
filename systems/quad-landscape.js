import {drapeTriangles} from './landcover.js';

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

function flowerTexture(T) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const random = randomSource(19362);
  function disc(cx, cy, radius, color) {
    for (let y = Math.max(0, Math.floor(cy-radius)); y <= Math.min(size-1,Math.ceil(cy+radius)); y++) {
      for (let x = Math.max(0, Math.floor(cx-radius)); x <= Math.min(size-1,Math.ceil(cx+radius)); x++) {
        const distance = Math.hypot(x - cx, y - cy);
        if (distance > radius) continue;
        const i = 4 * (y * size + x);
        pixels.set([...color, Math.round(Math.min(1, radius-distance) * 255)], i);
      }
    }
  }
  const palettes = [[250,242,239], [248,222,228], [231,196,206], [255,239,240], [237,223,220]];
  for (let i = 0; i < 290; i++) {
    const w = random() * Math.PI * 2;
    const dist = Math.sqrt(random()) * (40 + 13 * Math.cos(w * 5) ** 2);
    const x = 64 + Math.cos(w) * dist, y = 64 + Math.sin(w) * dist;
    const radius = 1.25 + random() * 2.2;
    const color = palettes[Math.floor(random() * palettes.length)];
    const start = random() * Math.PI * 2;
    for (let j = 0; j < 5; j++) {
      const a = start + j * Math.PI * 2 / 5;
      disc(x + radius * .79 * Math.cos(a), y + radius * .79 * Math.sin(a), radius, color);
    }
    if (radius > 2.3) disc(x, y, radius * .35, [199,148,153]);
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
  const source = new T.BufferGeometry();
  source.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
  source.setIndex(indices);
  const draped = ground ? drapeTriangles(T,source,ground,height) : source;
  if (ground) source.dispose();
  const p = draped.attributes.position, uv = [], shade = [];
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

function yoshinoTree(node) {
  if (!Array.isArray(node?.point) || node.point.length !== 2 || !node.point.every(Number.isFinite)) return false;
  const [u,v]=toQuad(node.point);
  const species=[node.tags?.species,node.tags?.['species:en']].filter(Boolean).join(' ');
  return u>17 && u<160 && v>-7 && v<50 && /yoshino|yedoensis/i.test(species);
}

function cherryGrove(T,group,trees,height) {
  if (!trees.length) return;
  const tubes = [], blossoms = [];
  for (const [index,node] of trees.entries()) {
    const [x,z]=node.point, [u,v]=toQuad(node.point);
    const random=randomSource(Number(node.id) || 27901+index);
    const trunkHeight=1.5 + random()*.63;
    const scale=(v>0 && v<41 && u<49 ? .69 : .95) + random()*.28;
    const ground=height(x,z);
    const local=(a,b,c)=>new T.Vector3(x+a*scale,ground+b*scale,z+c*scale);
    const root=local(0,-.04,0), trunk=local(-.09,.68,.1), fork=local(-.19,trunkHeight,.17);
    const tube=(a,b,r)=>tubes.push({a,b,r:r*scale,tone:.78+random()*.3});
    tube(root,trunk,.35);
    tube(trunk,fork,.265);
    for (let r=0;r<4;r++) {
      const a = r*Math.PI/2 + random()*.39;
      tube(local(Math.cos(a)*.66,.02,Math.sin(a)*.66),trunk,.12);
    }
    const startAngle=random()*Math.PI*2;
    for (let main=0;main<7;main++) {
      const angle=startAngle+main*Math.PI*2/7+(random()-.5)*.43;
      const radial=(distance,y,a=angle)=>local(Math.cos(a)*distance,y,Math.sin(a)*distance);
      const forkY=trunkHeight+1.18+random()*1.74;
      const reach=3.5+random()*1.15;
      const a=radial(1.32,trunkHeight+.49+random()*.46);
      const b=radial(reach*.69,forkY);
      tube(fork,a,.15);
      tube(a,b,.10);
      const chosen=main%3===0;
      for (let j=0;j<4;j++) {
        const tipAngle=angle+(j-1.5)*.28+(random()-.5)*.14;
        const length=reach+random()*.90;
        const tip=radial(length,forkY+.34+random()*1.45,tipAngle);
        tube(b,tip,.035+random()*.02);
        for (let k=0;k<7;k++) {
          const angle2=random()*Math.PI*2, r=Math.sqrt(random())*1.28*scale;
          const cx=tip.x+Math.cos(angle2)*r, cz=tip.z+Math.sin(angle2)*r;
          const cy=tip.y+(random()-.38)*1.55*scale;
          blossoms.push({x:cx,y:cy,z:cz,k:scale*(.54+random()*.74),a:random()*Math.PI*2,t:.87+random()*.15});
        }
        if (chosen) {
          const inner=radial(1.85+random(),forkY+.75+random()*1.35,tipAngle);
          tube(a,inner,.037);
          for(let k=0;k<5;k++) {
            blossoms.push({x:inner.x+(random()-.5)*1.4*scale,y:inner.y+(random()-.5)*1.41*scale,
              z:inner.z+(random()-.5)*1.4*scale,k:scale*(1.05+random()*.48),a:random()*Math.PI*2,t:.87+random()*.15});
          }
        }
      }
    }
  }
  const fixture=new T.Object3D(), tint=new T.Color();
  const wood=new T.InstancedMesh(new T.CylinderGeometry(.64,1,1,7,1,true),
    new T.MeshStandardMaterial({color:0x4b3a34,roughness:1}),tubes.length);
  const vertical=new T.Vector3(0,1,0);
  tubes.forEach(({a,b,r,tone},i)=>{
    fixture.position.copy(a).lerp(b,.5);
    const axis=b.clone().sub(a);
    fixture.scale.set(r,axis.length()+.035,r);
    fixture.quaternion.setFromUnitVectors(vertical,axis.normalize());
    fixture.updateMatrix();
    wood.setMatrixAt(i,fixture.matrix);
    wood.setColorAt(i,tint.setRGB(tone,tone,tone));
  });
  wood.name='Yoshino cherry trunks, roots and branches';
  wood.computeBoundingSphere();
  group.add(wood);
  const blooming=new T.InstancedMesh(new T.PlaneGeometry(1,1),
    new T.MeshStandardMaterial({map:flowerTexture(T),alphaTest:.38,side:T.DoubleSide,roughness:1}),
    blossoms.length*3);
  blossoms.forEach(({x,y,z,k,a,t},i)=>{
    for(let plane=0;plane<3;plane++) {
      fixture.position.set(x,y,z);
      fixture.rotation.set(plane===2 ? Math.PI/2.8 : (plane===1 ? .23 : -.21),
        a+plane*Math.PI/3,plane*.51,'YXZ');
      fixture.scale.set(k*1.48,k*1.45,1);
      fixture.updateMatrix();
      const instance=i*3+plane;
      blooming.setMatrixAt(instance,fixture.matrix);
      blooming.setColorAt(instance,tint.setRGB(t,t*.976,t*.994));
    }
  });
  blooming.name='Yoshino cherry bloom clusters';
  blooming.computeBoundingSphere();
  group.add(blooming);
}

/**
 * Author the Quad at its OSM position and give the stock landcover renderer
 * only the tree/lawn records it still needs to draw.
 */
export function addQuadLandscape(T,scene,data,height,blocked=()=>false,ground=null) {
  const stats={trees:0,replacedTreeNodes:0,lawns:0,walkSegments:0};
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
    if (!LAWN_IDS.has(Number(area.id)) || area.tags?.landuse!=='grass' || area.points?.length<4) return true;
    lawns.push(area.points);
    return false;
  });
  const walks=walkPolygons(data.roads);
  const group=new T.Group();
  group.name='Liberal Arts Quad landscape';
  groundCover(T,group,lawns,height,ground,false);
  groundCover(T,group,walks,height,ground,true);
  cherryGrove(T,group,grove,height);
  if (group.children.length) scene.add(group);
  stats.trees=grove.length;
  stats.lawns=lawns.length;
  stats.walkSegments=walks.length;
  return {landcoverData,stats};
}
