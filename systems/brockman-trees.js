import {crownGeometry,stemGeometry} from './tree-geometry.js';

// Coordinates from the public UW Brockman tour map. Crown and trunk dimensions
// are visual estimates for each species.
const guide = [
  ['Deodar cedar',-122.3083134,47.6519585,'conifer',1.37,2.18,5.3,0x436b59],
  ['Coast redwood',-122.3071366,47.6519349,'conifer',1.90,2.10,6.0,0x375743],
  ['English elm',-122.3065970,47.6530123,'broadleaf',1.66,3.9,3.7,0x638254],
  ['Pin oak',-122.3052237,47.6536782,'broadleaf',1.32,3.0,3.6,0x65794a],
  ['American white elm',-122.3051571,47.6545567,'broadleaf',1.64,4.2,3.6,0x668350],
  ['Vine maple',-122.3054962,47.6547406,'broadleaf',.68,2.1,1.49,0x7b8e51],
  ['Atlas cedar',-122.3064070,47.6558548,'conifer',1.39,2.9,4.0,0x54705b],
  ['Red oak',-122.3069059,47.6560843,'broadleaf',1.48,4.1,3.43,0x59774d],
  ['Paper birch',-122.3057338,47.6563137,'broadleaf',1.39,2.25,3.25,0x789254],
  ['Japanese maple',-122.3058514,47.6574727,'broadleaf',.57,2.05,1.22,0x748640],
  ['Black walnut',-122.3081179,47.6579758,'broadleaf',1.88,4.7,3.67,0x608141],
  ['Bur oak',-122.3092276,47.6583999,'broadleaf',1.47,4.2,3.41,0x597d4f],
  ['Eastern white pine',-122.3098311,47.6570684,'conifer',1.65,2.3,5.1,0x4c6b56],
  ['Western white pine',-122.3094664,47.6570558,'conifer',1.76,2.25,5.63,0x3e6252],
  ['Bigleaf maple',-122.3076398,47.6524269,'broadleaf',1.60,4.7,3.9,0x6b8849],
  ['Garry oak',-122.3092058,47.6528555,'broadleaf',1.35,4.0,2.92,0x678052],
];

export function brockmanTrees(local,blocked){
  return guide.flatMap(([name,lon,lat,form,stem,spread,depth,tone])=>{
    const point=local(lon,lat);
    return blocked(point[0],point[1],.5)?[]:[{name,point,form,stem,spread,depth,tone}];
  });
}

export function addBrockmanTreeMeshes(T,scene,entries,height,trunk,foliage){
  if(!entries.length)return;
  const group=new T.Group();
  group.name='Brockman Tree Tour specimens';
  const stem=stemGeometry(T,false);
  const deciduous=crownGeometry(T,false);
  const conifer=crownGeometry(T,false,false,true);
  const birch=new T.MeshStandardMaterial({color:0xb4a68c,roughness:.93});
  for(const [i,tree] of entries.entries()){
    const [x,z]=tree.point;
    const site=new T.Group();
    site.name=tree.name;
    site.position.set(x,height(x,z),z);
    site.rotation.y=i*2.39996;
    const wood=new T.Mesh(stem,tree.name==='Paper birch'?birch:trunk);
    wood.scale.set(tree.stem,tree.stem,tree.stem);
    site.add(wood);
    const evergreen=tree.form==='conifer';
    const leaves=new T.InstancedMesh(evergreen?conifer:deciduous,foliage,1);
    const matrix=new T.Matrix4().makeScale(tree.spread,tree.depth,tree.spread*(evergreen?.86:.93));
    matrix.setPosition(0,4.50*tree.stem+tree.depth*.26,0);
    leaves.setMatrixAt(0,matrix);
    leaves.setColorAt(0,new T.Color(tree.tone));
    leaves.computeBoundingSphere();
    site.add(leaves);
    group.add(site);
  }
  scene.add(group);
}
