import {drapeTriangles} from './landcover.js';

// OpenStreetMap relation 7779519, Central Plaza. Its three inner ways
// are occupied by the garage exhaust stacks. Coordinates use UW local metres.
const plazaOutline = [
  [-83.46,-47.4],[-70.35,-53.2],[-67.38,-54.84],[-65.93,-57.61],[-63.79,-64.07],
  [-58.83,-64.02],[-56.23,-79.33],[-61.71,-80],[-66.2,-86.47],[-63.87,-96.93],
  [-61.88,-106.35],[-56.79,-110.12],[-53.46,-109.31],[-51.49,-119.92],[-47.68,-133.5],
  [-53.35,-138.16],[-61.22,-144.64],[-67.52,-137.97],[-74.78,-139.41],[-73.33,-147.16],
  [-76.42,-147.57],[-79.6,-141.4],[-82.78,-135.21],[-104.91,-146.44],[-125.1,-157.05],
  [-121.79,-163.3],[-118.47,-169.55],[-117.98,-170.47],[-122.97,-173.09],[-122.85,-183.74],
  [-123.85,-183.75],[-129.14,-183.76],[-131.7,-183.76],[-134.72,-183.77],[-139.9,-183.79],
  [-143.21,-183.82],[-143.45,-166.85],[-151.62,-166.96],[-151.75,-157.19],[-151.94,-144.32],
  [-151.92,-129.9],[-158.25,-123.63],[-162.78,-123.63],[-162.92,-117.54],[-162.98,-110.25],
  [-163.13,-92.46],[-163.41,-58.94],[-150.93,-58.15],[-135.68,-55.44],[-90.14,-47.36],
  [-89.93,-48.55],
];
const stackFootprints = [
  [[-140.25,-134.49],[-137.64,-134.5],[-137.62,-130.93],[-140.24,-130.92]],
  [[-132.07,-135.97],[-136.82,-137.23],[-136.8,-133.58],[-132.06,-133.61]],
  [[-142.25,-139.09],[-137.6,-139.11],[-137.57,-135.96],[-142.24,-135.94]],
];
const lift = .09;

function ringsToShape(T, outline, holes = []) {
  function path(points, target) {
    points.forEach(([x,z], i) => i ? target.lineTo(x,-z) : target.moveTo(x,-z));
    target.closePath();
    return target;
  }
  const shape = path(outline, new T.Shape());
  shape.holes = holes.map(points => path(points, new T.Path()));
  return shape;
}

function redPavers(T) {
  const size = 256, tile = new Uint8Array(size*size*4), variation = [];
  let state = 7779519;
  function random() {
    state = (Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  }
  for (let i=0; i<128; i++) variation.push((random()-.5)*31);
  for (let y=0; y<size; y++) {
    const row = y>>4, course = y%16;
    for (let x=0; x<size; x++) {
      const u = (x + (row%2)*16)%256, col = u>>5, joint = u%32;
      const index = 4*(x+size*y), speckle = (random()-.5)*12;
      const edge = course===1 || joint===1;
      if (course===0 || joint===0) {
        tile.set([77+speckle,60+speckle,55+speckle,255],index);
      } else {
        const shade = variation[row*8+col]+speckle+(edge?9:0);
        tile.set([139+shade,89+shade*.76,72+shade*.60,255],index);
      }
    }
  }
  const texture = new T.DataTexture(tile,size,size);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function plazaGeometry(T, outline, holes, height, ground, offset) {
  const flat = new T.ShapeGeometry(ringsToShape(T,outline,holes));
  flat.rotateX(-Math.PI/2);
  const geometry = ground ? drapeTriangles(T,flat,ground,height) : flat;
  if (ground) flat.dispose();
  const positions = geometry.attributes.position;
  const uv = new Float32Array(positions.count*2);
  const c = Math.cos(.175), s = Math.sin(.175);
  for (let i=0; i<positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    positions.setY(i,height(x,z)+offset);
    uv[2*i] = (x*c+z*s)/1.75;
    uv[2*i+1] = (-x*s+z*c)/1.64;
  }
  geometry.setAttribute('uv', new T.BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  return geometry;
}

function concreteJoint(start, end) {
  const dx=end[0]-start[0], dz=end[1]-start[1], scale=.11/Math.hypot(dx,dz);
  const x=dz*scale, z=-dx*scale;
  return [[start[0]+x,start[1]+z],[end[0]+x,end[1]+z],[end[0]-x,end[1]-z],[start[0]-x,start[1]-z]];
}

export function addRedSquare(T, scene, height, ground=null) {
  const group = new T.Group();
  group.name = 'Red Square · OpenStreetMap relation 7779519';
  const geometry = plazaGeometry(T,plazaOutline,stackFootprints,height,ground,lift);
  const material = new T.MeshStandardMaterial({map:redPavers(T),roughness:.94});
  const pavement = new T.Mesh(geometry,material);
  pavement.name = 'Red Square brick paving';
  group.add(pavement);

  // Thin concrete inlays are visible across the plaza. Endpoints are visual estimates.
  const concrete = new T.MeshStandardMaterial({color:0x96938a,roughness:.99});
  for (const [start,end] of [[[-135,-59],[-112,-132]],[[-117,-55],[-91,-129]],[[-100,-51],[-68,-113]]]) {
    const seam = new T.Mesh(plazaGeometry(T,concreteJoint(start,end),[],height,ground,lift+.004),concrete);
    seam.name = 'Red Square radial concrete inlay';
    group.add(seam);
  }
  scene.add(group);
  return group;
}
