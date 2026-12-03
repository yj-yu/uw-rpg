import {drapeTriangles} from './landcover.js';
import {footprintShape} from './landmark-sites.js';

// OSM way 932383032 and monument/WWI memorial nodes. Local metres.
const median = [
  [-124.62,-672.95],[-126.36,-671.91],[-127.05,-668.54],[-127.11,-661.98],
  [-127.16,-656.46],[-127.23,-648.77],[-126.65,-645.52],[-124.74,-643.42],
  [-123.65,-642.57],[-122.25,-643.02],[-121.46,-644.41],[-121.43,-648.72],
  [-121.36,-656.28],[-121.31,-661.85],[-121.25,-668.49],[-121.59,-670.66],[-122.64,-672.48],
];
const sculpture = [-124.25,-657.94];
const pylons = [[8643121460,-135.05,-650.75],[11270433826,-111.47,-650.29]];
const outerPosts = [[-144.46,-650.92],[-102.07,-650.10]];
const walkWays = new Set([343405384,607203029,272711575,272711580,607208683]);

function clipZ(points, z, side) {
  const out = [];
  let prior = points.at(-1);
  for (const next of points) {
    const a = (prior[1]-z)*side, b = (next[1]-z)*side;
    if ((a>=0)!==(b>=0)) out.push([prior[0]+(next[0]-prior[0])*a/(a-b),z]);
    if (b>=0) out.push(next);
    prior = next;
  }
  return out;
}

function terrainSurface(T, name, points, surface, height, ground, lift) {
  const flat = new T.ShapeGeometry(footprintShape(T,points));
  flat.rotateX(-Math.PI/2);
  const geometry = ground ? drapeTriangles(T,flat,ground,height) : flat;
  if (ground) flat.dispose();
  const positions = geometry.attributes.position, uv = new Float32Array(positions.count*2);
  for (let i=0; i<positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    positions.setY(i,height(x,z)+lift);
    uv[i*2] = x/.85;
    uv[i*2+1] = z/.85;
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry,surface);
  mesh.name = name;
  return mesh;
}

function aggregateMaterial(T, rgb, seed, strength, roughness=.96) {
  const size = 64, rgba = new Uint8Array(size*size*4);
  for (let i=0; i<rgba.length; i+=4) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const grain = (seed/4294967296-.5)*strength;
    rgba.set([rgb[0]+grain,rgb[1]+grain,rgb[2]+grain,255],i);
  }
  const map = new T.DataTexture(rgba,size,size);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({map,roughness});
}

function strip(a,b,width) {
  const dx=b[0]-a[0], dz=b[1]-a[1], scale=width*.5/Math.hypot(dx,dz);
  const x=-dz*scale, z=dx*scale;
  return [[a[0]+x,a[1]+z],[b[0]+x,b[1]+z],[b[0]-x,b[1]-z],[a[0]-x,a[1]-z]];
}

function addWalks(T, entrance, roads, height, ground, asphalt, concrete) {
  for (const way of roads) {
    if (!walkWays.has(way.id)) continue;
    const isAsphalt = way.tags.surface==='asphalt';
    for (let i=1; i<way.points.length; i++) {
      const a=way.points[i-1], b=way.points[i], dz=b[1]-a[1];
      if (Math.min(a[1],b[1])>-608 || Math.max(a[1],b[1])<-684) continue;
      const crop=([x,z])=>{
        const clipped=Math.min(-608,Math.max(-684,z));
        return [x+(dz===0?0:(b[0]-a[0])*(clipped-z)/dz),clipped];
      };
      const start=crop(a), end=crop(b);
      if (Math.hypot(end[0]-start[0],end[1]-start[1])<.05) continue;
      entrance.add(terrainSurface(T,isAsphalt?'Memorial Way asphalt sidewalk':'Memorial Way concrete entrance walk',
        strip(start,end,isAsphalt?2.20:2.36),isAsphalt?asphalt:concrete,height,ground,.084));
    }
  }
}

function localBox(T,parent,name,position,dimensions,material) {
  const mesh = new T.Mesh(new T.BoxGeometry(...dimensions),material);
  mesh.name = name;
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function layeredCurb(T,entrance,height,material) {
  const positions=[], uv=[], indices=[];
  for (let i=0; i<median.length; i++) {
    const [x,z]=median[i], [nx,nz]=median[(i+1)%median.length];
    const y=height(x,z), ny=height(nx,nz);
    const first=positions.length/3;
    positions.push(x,y+.025,z,nx,ny+.025,nz,nx,ny+.19,nz,x,y+.19,z);
    uv.push(0,0,1,0,1,.21,0,.21);
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const curb=new T.Mesh(geometry,material);
  curb.name='Mapped raised Memorial Way island curb';
  entrance.add(curb);
}

function addPylon(T,parent,name,x,z,height,scale,stone,shadow,bronze,cap) {
  const piece=new T.Group();
  piece.name=name;
  piece.position.set(x,height(x,z)+.04,z);
  piece.scale.setScalar(scale);
  parent.add(piece);
  localBox(T,piece,'Spread granite plinth',[0,.15,0],[1.45,.30,1.39],stone);
  localBox(T,piece,'Square lower course',[0,.39,0],[1.31,.19,1.28],stone);
  localBox(T,piece,'Deep mortar and dark recessed core',[0,2.04,0],[.89,3.20,.87],shadow);
  const courseGeometry=new T.BoxGeometry();
  const blocks=new T.InstancedMesh(courseGeometry,stone,12);
  const joints=new T.InstancedMesh(courseGeometry,shadow,12);
  blocks.name='Stacked stone courses';joints.name='Narrow vertical mortar joints';
  const transform=new T.Object3D();
  for(let course=0; course<12; course++) {
    const y=.54+course*.265, width=1.25-course*.028;
    transform.position.set(0,y,0);transform.scale.set(width,.252,width*.96);transform.updateMatrix();
    blocks.setMatrixAt(course,transform.matrix);
    transform.position.set((course%2-.5)*.38,y,-width*.481);transform.scale.set(.009,.247,.009);transform.updateMatrix();
    joints.setMatrixAt(course,transform.matrix);
  }
  blocks.computeBoundingSphere();joints.computeBoundingSphere();piece.add(blocks,joints);
  const roof=[[-.49,0],[.49,0],[.47,.36],[.36,.75],[.22,1.00],[0,1.10],[-.22,1.00],[-.36,.75],[-.47,.36]];
  const top=new T.Mesh(new T.ExtrudeGeometry(footprintShape(T,roof.map(([a,b])=>[a,-b])),
    {depth:.80,bevelEnabled:true,bevelSegments:1,bevelSize:.048,bevelThickness:.048}),stone);
  top.position.set(0,3.61,-.40);
  top.name='Shaped formal pylon crown';
  piece.add(top);
  localBox(T,piece,'Dark protective cap',[0,4.73,0],[.41,.085,.76],cap);
  if(scale===1) {
    const shield=new T.Shape();
    shield.moveTo(-.18,.23);shield.lineTo(.18,.23);shield.lineTo(.17,-.04);
    shield.quadraticCurveTo(.14,-.22,0,-.26);shield.quadraticCurveTo(-.14,-.22,-.17,-.04);shield.closePath();
    const cartouche=new T.Mesh(new T.ExtrudeGeometry(shield,{depth:.025,bevelEnabled:false}),shadow);
    cartouche.name='Pylon shield cartouche';cartouche.position.set(0,3.12,-.50);piece.add(cartouche);
    localBox(T,piece,'Stone frame for the bronze honor roll',[0,1.18,-.574],[.44,.71,.12],shadow);
    localBox(T,piece,'Bronze World War I memorial plaque',[0,1.18,-.644],[.35,.61,.04],bronze);
  }
  return piece;
}

function addSculpture(T,parent,height,stone,bronze) {
  const group = new T.Group();
  group.name = 'Bronze campus W on sandstone base';
  group.userData.osmId = 8643067011;
  group.position.set(sculpture[0],height(...sculpture)+.20,sculpture[1]);
  parent.add(group);
  localBox(T,group,'Low sandstone base course',[0,.152,0],[3.78,.304,1.43],stone);
  localBox(T,group,'Recessed bronze plaque',[1.32,.40,-.655],[.43,.12,.039],bronze);
  localBox(T,group,'Sandstone coping course',[0,.408,0],[3.60,.218,1.30],stone);
  const outline = [
    [-1.57,2.13],[-.61,2.13],[-.61,1.85],[-.84,1.85],[-.52,.71],[-.21,1.63],
    [-.36,1.85],[-.36,2.13],[.38,2.13],[.38,1.85],[.24,1.64],[.59,.71],
    [.93,1.85],[.68,1.85],[.68,2.13],[1.59,2.13],[1.59,1.85],[1.38,1.85],
    [.85,0],[.30,0],[-.05,1.06],[-.41,0],[-.97,0],[-1.42,1.85],[-1.57,1.85],
  ];
  const geometry=new T.ExtrudeGeometry(footprintShape(T,outline.map(([a,b])=>[a,-b])),
    {depth:.40,bevelEnabled:true,bevelSegments:1,bevelSize:.016,bevelThickness:.016});
  const letter=new T.Mesh(geometry,bronze);
  letter.name='Cast bronze W';letter.position.set(0,.525,-.20);
  group.add(letter);
}

export function addMemorialWay(T, scene, world, height, ground=null) {
  const entrance=new T.Group();entrance.name='Memorial Way · North Campus Entrance';
  const asphalt=aggregateMaterial(T,[105,106,104],342,23);
  const concrete=aggregateMaterial(T,[157,151,142],190,15);
  const stone=aggregateMaterial(T,[156,150,139],1928,32);
  const grass=aggregateMaterial(T,[87,116,57],1920,20);
  const groundcover=aggregateMaterial(T,[69,98,42],321,36);
  const shadow=new T.MeshStandardMaterial({color:0x5e5b52,roughness:1});
  const bronze=new T.MeshStandardMaterial({color:0x524332,metalness:.57,roughness:.50});
  const cap=new T.MeshStandardMaterial({color:0x45483e,roughness:.91});
  concrete.side=T.DoubleSide;
  entrance.add(terrainSurface(T,'Memorial Way entrance island',median,grass,height,ground,.18));
  entrance.add(terrainSurface(T,'Light paved sculpture terrace',clipZ(clipZ(median,-661.1,1),-655.6,-1),
    concrete,height,ground,.19));
  entrance.add(terrainSurface(T,'Low island groundcover behind the sculpture',clipZ(median,-655.6,1),
    groundcover,height,ground,.186));
  layeredCurb(T,entrance,height,concrete);
  addWalks(T,entrance,world.roads,height,ground,asphalt,concrete);
  addSculpture(T,entrance,height,stone,bronze);
  for(const [id,x,z] of pylons) {
    const pylon=addPylon(T,entrance,'World War I memorial stone pylon',x,z,height,1,stone,shadow,bronze,cap);
    pylon.userData.osmId=id;
  }
  for(const [x,z] of outerPosts) addPylon(T,entrance,'Outer pedestrian portal post',x,z,height,.72,stone,shadow,bronze,cap);
  scene.add(entrance);
  return entrance;
}
