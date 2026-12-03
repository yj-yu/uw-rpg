import {drapeTriangles} from './landcover.js';
import {footprintShape,insideRing} from './landmark-sites.js';
import {crownGeometry,stemGeometry} from './tree-geometry.js';

const GROVE = 272676285;
const STAGE = 54024506;
const STAIRS = new Set([272677120,272677122]);
const NAMES = ['Loyalty','Industry','Faith','Efficiency'];

function addSurface(T,group,points,height,ground,material) {
  let geometry = new T.ShapeGeometry(footprintShape(T,points)).rotateX(-Math.PI/2);
  if (ground) {
    const flat=geometry;
    geometry=drapeTriangles(T,flat,ground,height);
    flat.dispose();
  }
  const p=geometry.attributes.position;
  const color=[],uv=[],base=new T.Color(0x79945a);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,height(x,z)+.083);
    uv.push(x*.29,z*.29);
    const tone=.94+.052*Math.sin(x*.93-z*.72)+.035*Math.cos(z*1.21);
    color.push(base.r*tone,base.g*tone,base.b*tone);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  group.add(new T.Mesh(geometry,material));
}

function turfTexture(T){
  const size=128,pixels=new Uint8Array(size*size*4);
  let state=27147;
  for(let i=0;i<size*size;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    const x=i%size,y=Math.floor(i/size);
    const grass=224+(state%23)+8*Math.sin(x*.59+y*.18)*Math.cos(y*1.7-x*.12);
    pixels.set([grass,grass,grass,255],i*4);
  }
  const mat=new T.DataTexture(pixels,size,size);
  mat.wrapS=mat.wrapT=T.RepeatWrapping;
  mat.magFilter=T.LinearFilter;
  mat.minFilter=T.LinearMipmapLinearFilter;
  mat.generateMipmaps=true;
  mat.needsUpdate=true;
  return mat;
}

function columnGeometry(T){
  const count=144, sides=[], taper=[[0,.37],[.54,.345],[3.44,.313],[6.29,.272],[6.59,.267]];
  for (const [y,r] of taper) {
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count;
      const flute=.021*Math.max(0,Math.sin(24*a/2)**2);
      const radius=r-flute;
      sides.push(Math.cos(a)*radius,y+.42,Math.sin(a)*radius);
    }
  }
  const faces=[];
  for(let j=0;j<taper.length-1;j++){
    for(let i=0;i<count;i++){
      const p=j*count+i, q=j*count+(i+1)%count;
      faces.push(p,p+count,q,q,p+count,q+count);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(sides,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

function columnModel(T,materials) {
  const {paint,base,cap,shadow}=materials;
  const column=new T.Group();
  const box=(w,h,d,x,y,z,mat) => {
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);
    column.add(mesh);
  };
  box(1.06,.13,1.06,0,.066,0,base);
  const profile=[
    [0,.13],[.49,.13],[.49,.166],[.455,.190],[.422,.217],[.422,.256],
    [.390,.299],[.390,.360],[.416,.39],[.408,.444],[.362,.46],[0,.46],
  ].map(([r,y])=>new T.Vector2(r,y));
  column.add(new T.Mesh(new T.LatheGeometry(profile,48),paint));
  column.add(new T.Mesh(columnGeometry(T),paint));
  const upper=[
    [0,6.95],[.264,6.95],[.275,7.00],[.318,7.035],[.320,7.098],[.288,7.14],
    [.288,7.22],[.36,7.26],[.395,7.31],[0,7.31],
  ].map(([r,y])=>new T.Vector2(r,y));
  column.add(new T.Mesh(new T.LatheGeometry(upper,40),cap));
  box(.98,.16,.68,0,7.33,0,cap);
  box(1.10,.090,.73,0,7.455,0,cap);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      const centerX=side*.356, centerY=7.256;
      const face=new T.Mesh(new T.CylinderGeometry(.157,.157,.062,32),cap);
      face.rotation.x=Math.PI/2;
      face.position.set(centerX,centerY,end*.321);
      column.add(face);
      const spiral=[];
      for(let i=0;i<=48;i++){
        const t=i/48,r=.136*(1-t)+.012*t,a=2.45*Math.PI*t+Math.PI/6;
        spiral.push(new T.Vector3(centerX+side*Math.cos(a)*r,centerY+Math.sin(a)*r,end*.36));
      }
      const scroll=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(spiral),48,.011,5,false),shadow);
      column.add(scroll);
    }
  }
  return column;
}

function addStepRun(T,group,points,height,material,rail) {
  const a=points[0],b=points.at(-1);
  const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  if(length<.6)return false;
  const ux=dx/length,uz=dz/length,normal=[-uz,ux];
  const count=5,width=1.55, run=length/count;
  const railSide=.66;
  const railTop=[];
  for(let i=0;i<count;i++){
    const f=(i+.5)/count,x=a[0]+dx*f,z=a[1]+dz*f;
    const bump=.094;
    const y=height(x,z);
    const tread=new T.Mesh(new T.BoxGeometry(width,.18,run+.018),material);
    tread.rotation.y=Math.atan2(dx,dz);
    tread.position.set(x,y+bump-.09,z);
    group.add(tread);
    if(i!==0&&i!==count-1)continue;
    const rx=x+normal[0]*railSide,rz=z+normal[1]*railSide,ry=y+bump+.68;
    const post=new T.Mesh(new T.CylinderGeometry(.022,.022,.68,8),rail);
    post.position.set(rx,ry-.34,rz);
    group.add(post);
    railTop.push(new T.Vector3(rx,ry,rz));
  }
  const pipe=new T.Mesh(new T.TubeGeometry(new T.LineCurve3(...railTop),1,.021,8,false),rail);
  group.add(pipe);
  return true;
}

function closeToSegment(p,a,b,tolerance){
  const dx=b[0]-a[0],dz=b[1]-a[1],squared=dx*dx+dz*dz;
  if(!squared)return false;
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/squared));
  return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t)<tolerance;
}

function roadClearance(data){
  const segments=[];
  for (const road of data.roads||[]) {
    if(road.tags?.tunnel==='yes'||road.tags?.highway==='corridor')continue;
    const width=road.tags?.highway==='footway'||road.tags?.highway==='steps'?2.4:5.2;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i];
      if(Math.max(a[0],b[0])<102||Math.min(a[0],b[0])>170||
         Math.max(a[1],b[1])<208||Math.min(a[1],b[1])>277)continue;
      segments.push({a,b,width});
    }
  }
  return (p,gap=0)=>segments.every(({a,b,width})=>!closeToSegment(p,a,b,width/2+gap));
}

function batch(T,group,geometry,mat,name,items){
  if(!items.length) return;
  const mesh=new T.InstancedMesh(geometry,mat,items.length),dummy=new T.Object3D(),color=new T.Color();
  for(const [i,o] of items.entries()){
    dummy.position.set(o.x,o.y,o.z);
    dummy.scale.set(o.sx,o.sy,o.sz);
    dummy.rotation.y=o.yaw||0;
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    if(o.tint)mesh.setColorAt(i,color.setHex(o.tint));
  }
  mesh.name=name;
  mesh.computeBoundingSphere();
  group.add(mesh);
}

function plantGrove(T,group,data,grove,stage,height,transform,clear,blocked){
  // Hand-placed photographs guided a leafy frame and a fir screen. Positions are illustrative.
  const trees=[];
  const candidate=[
    [-9.6,-1.8,.88,'fir'],[-4.9,-2.65,1.0,'fir'],[.40,-2.84,.83,'fir'],[4.8,-2.65,1.0,'fir'],[9.4,-1.58,.79,'fir'],
    [-12.8,3.5,.98,'leaf'],[-12.2,9.0,.79,'leaf'],[11.8,3.0,.82,'fir'],[11.85,8.6,.88,'leaf'],
    [-13.3,17.3,1.10,'leaf'],[12.4,18.6,1.12,'leaf'],[-14.0,24.7,.90,'leaf'],[13.3,26.1,1.04,'leaf'],
    [-10.8,33.3,1.1,'leaf'],[12.7,34.9,1.11,'leaf'],[-9.2,39.7,1.05,'leaf'],[8.3,43.1,.89,'fir'],
    [-8.95,25.4,1.20,'leaf',true],[9.1,26.5,1.15,'leaf',true],
  ];
  for(const [u,v,s,kind,lawnEdge] of candidate){
    const point=transform(u,v);
    if(!clear(point,.8)||blocked(...point,.8)||insideRing(...point,stage)||!lawnEdge&&insideRing(...point,grove))continue;
    const overlap=(data.trees||[]).some(n=>Array.isArray(n.point)&&Math.hypot(n.point[0]-point[0],n.point[1]-point[1])<3.4)||
      trees.some(t=>Math.hypot(t.x-point[0],t.z-point[1])<3.5);
    if(overlap)continue;
    const [x,z]=point, y=height(x,z);trees.push({x,y,z,s,kind});
  }
  const wood=new T.MeshStandardMaterial({color:0x55473a,roughness:1});
  const broad=new T.MeshStandardMaterial({color:0x8baa67,vertexColors:true,roughness:1});
  const needles=new T.MeshStandardMaterial({color:0x547a56,vertexColors:true,roughness:1});
  const shrubMat=new T.MeshStandardMaterial({color:0x648955,vertexColors:true,roughness:1});
  const leaf=tree=>tree.kind==='leaf';
  const deciduous=trees.filter(leaf),conifers=trees.filter(t=>!leaf(t));
  const instance=(x,y,z,sx,sy,sz,yaw,tint)=>({x,y,z,sx,sy,sz,yaw,tint});
  batch(T,group,stemGeometry(T,false),wood,'Grove broadleaf trunks',deciduous.map(({x,y,z,s},i)=>instance(x,y,z,s*1.5,s*1.62,s*1.5,i*2.4)));
  batch(T,group,crownGeometry(T,false),broad,'Grove broadleaf crowns',deciduous.flatMap(({x,y,z,s},i)=>[
    instance(x,y+8.0*s,z,3.38*s,3.45*s,3.28*s,i*2.4,[0xf1ddce,0xddecd5,0xeaf4df][i%3]),
    ...Array.from({length:7},(_,j)=>{
      const a=i*2.4+j*Math.PI*2/7, r=(1.8+.39*Math.sin(j*2.1+i))*s;
      const cy=y+(7.05+.88*Math.cos(j*2.6+i))*s;
      return instance(x+Math.sin(a)*r,cy,z+Math.cos(a)*r,2.54*s,1.87*s,2.68*s,a,
        [0xdad6bf,0xdce9c8,0xbecda7,0xcdd7ab][j%4]);
    }),
  ]));
  const stump=new T.CylinderGeometry(.15,.34,1,7);
  batch(T,group,stump,wood,'Grove evergreen trunks',conifers.map(({x,y,z,s})=>instance(x,y+4.8*s,z,s,9.6*s,s,0)));
  const boughs=[];
  conifers.forEach(({x,y,z,s},i)=>{
    for(let tier=0;tier<9;tier++){
      const f=tier/9, r=(2.6-2.1*f)*s;
      for(let j=0;j<7;j++){
        const a=i*1.4+tier*.65+j*Math.PI*2/7;
        const reach=r*(.44+.11*Math.sin(tier+j*4.1));
        boughs.push(instance(x+Math.sin(a)*reach,y+(3.15+8.75*f+.27*Math.sin(j*2.5+i))*s,
          z+Math.cos(a)*reach,r*.44,s*(.69-.25*f),r*.81,a,
          [0xd7decf,0xabbca2,0xd0ded0,0xcbd8bd][(tier+j)%4]));
      }
    }
    boughs.push(instance(x,y+11.95*s,z,.43*s,1.01*s,.42*s,i*1.4,0xd8e4ca));
  });
  batch(T,group,crownGeometry(T,true),needles,'Grove irregular fir boughs',boughs);

  const shrubs=[];
  for(let i=0;i<44;i++){
    const u=-12+i*.55, v=-.9-.31*Math.cos(i*1.92);
    const p=transform(u,v);
    if(!clear(p,.42)||blocked(...p,.35))continue;
    if(trees.some(t=>Math.hypot(t.x-p[0],t.z-p[1])<.6))continue;
    const [x,z]=p, r=.66+.25*Math.sin(i*3.45);
    shrubs.push(instance(x,height(x,z)+r*.63,z,r,r*.71,r*1.09,i*2.1,[0xbfcba9,0xd3ded2,0xb5caaf][i%3]));
  }
  batch(T,group,crownGeometry(T,true),shrubMat,'Wooded backdrop understory',shrubs);
  return {trees:trees.length,shrubs:shrubs.length};
}

export function addSylvanGrove(T,scene,data,height,ground=null,blocked=()=>false){
  const theatre=data.areas?.find(a=>Number(a.id)===STAGE)?.points;
  const grove=data.areas?.find(a=>Number(a.id)===GROVE)?.points;
  if(!data.origin||!theatre||theatre.length<6||!grove||grove.length<6)return null;
  // The longest straight boundary of the stage is its southeast edge.
  const [a,b]=theatre.slice(0,-1).reduce((longest,p,i)=>{
    const q=theatre[i+1],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
    return len>longest[2]?[p,q,len]:longest;
  },[null,null,0]);
  const len=Math.hypot(a[0]-b[0],a[1]-b[1]), ux=(a[0]-b[0])/len, uz=(a[1]-b[1])/len;
  const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2], normal=[uz,-ux];
  const site=(u,v)=>[mid[0]+ux*u+normal[0]*v,mid[1]+uz*u+normal[1]*v];
  const center=site(0,3.1), clear=roadClearance(data);
  const group=new T.Group();
  group.name='Sylvan Grove Theater and the Four Columns';
  const material=(color,roughness=.86)=>new T.MeshStandardMaterial({color,roughness});
  const grass=new T.MeshStandardMaterial({vertexColors:true,map:turfTexture(T),roughness:1,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  addSurface(T,group,grove,height,ground,grass);
  addSurface(T,group,theatre,height,ground,grass);
  const columns=columnModel(T,{paint:material(0xeae8e1,.75),base:material(0xc1c0b9),
    cap:material(0xf1eee4,.56),shadow:material(0xb0ada2,.69)});
  const columnBounds=[];
  for(const [i,name] of NAMES.entries()){
    const u=(i-1.5)*3.78, point=site(u,3.1);
    if(!insideRing(...point,theatre)||!clear(point,.65)||blocked(...point,.56)) continue;
    const column=columns.clone();
    const [x,z]=point;
    column.position.set(x,height(x,z)+.093,z);
    column.rotation.y=Math.atan2(-uz,ux);
    column.name=name+' Ionic column';
    group.add(column);
    const r=.54;
    const ring=[site(u-r,3.1-r),site(u+r,3.1-r),site(u+r,3.1+r),site(u-r,3.1+r)];
    columnBounds.push(ring);
  }
  const stepsMat=material(0x928d7d),rail=material(0x333934,.65);
  let steps=0;
  for(const road of data.roads||[]){
    if(STAIRS.has(Number(road.id))&&addStepRun(T,group,road.points,height,stepsMat,rail))steps++;
  }
  const {trees,shrubs}=plantGrove(T,group,data,grove,theatre,height,site,clear,blocked);
  scene.add(group);
  return {columns:columnBounds.length,steps,trees,shrubs,center,columnBounds};
}
