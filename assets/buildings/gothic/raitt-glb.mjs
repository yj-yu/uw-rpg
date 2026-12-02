// Scoped GLB integration for the verified Raitt Hall OSM way.
// No network or scene mutations: integration owns loading, collision and replacement.
const ring=[[85.86,-335.21],[74.92,-324.48],[41.68,-291.9],[33.62,-300.02],[25.9,-307.79],[35.89,-317.59],[34.06,-319.43],[35.87,-321.17],[38.15,-323.45],[40.23,-321.36],[47.64,-328.61],[43.58,-332.71],[53.14,-342.07],[56.11,-339.09],[60.13,-343.02],[61.61,-341.53],[70.72,-350.45]];
const anchor=[55.88,-321.175],eps=1e-4;
const close=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<eps;
const samePoint=(a,b)=>Array.isArray(a)&&a.length===2&&close(a[0],b[0])&&close(a[1],b[1]);
export function matchesRaittGLB(b){
  if(Number(b?.id)!==26447626||(b.osmType&&b.osmType!=='way')||b.tags?.name!=='Raitt Hall'||b.holes?.length)return false;
  const p=b.points,n=ring.length;
  if(!Array.isArray(p)||p.length!==n+1||!samePoint(p[0],p[n]))return false;
  const start=ring.findIndex(q=>samePoint(p[0],q));
  return start>=0&&[1,-1].some(dir=>p.slice(0,n).every((q,i)=>samePoint(q,ring[(start+dir*i+n)%n])));
}
function checkedScene(T,gltf,detail,count){
  const scene=gltf?.scene;
  if(!scene?.isObject3D||scene.parent||scene.children.length!==1)throw Error('Expected detached Raitt GLB scene');
  const root=scene.children[0],d=root.userData;
  if(d?.osmId!==26447626||d.osmType!=='way'||d.landmarkType!=='raitt'||d.detail!==detail||d.units!=='metres'||d.axes!=='+X east, +Y up, +Z south'||!samePoint(d.anchorXZ,anchor)||!close(d.height,21.2))throw Error('Unexpected Raitt GLB identity or datum');
  if(!close(root.position.x,-anchor[0])||!close(root.position.y,0)||!close(root.position.z,-anchor[1]))throw Error('Missing GLB recentering transform');
  let instances=0;scene.traverse(o=>{if(o.isInstancedMesh)instances+=o.count;});
  const b=new T.Box3().setFromObject(scene);
  if(instances!==count||b.isEmpty()||!close(b.min.y,0)||!close(b.max.y,21.2)||!close(scene.position.length(),0)||!close(scene.scale.x,1)||!close(scene.scale.y,1)||!close(scene.scale.z,1)||!close(scene.quaternion.angleTo(new T.Quaternion()),0)||!b.min.toArray().concat(b.max.toArray()).every(Number.isFinite))throw Error('Invalid Raitt GLB geometry');
  return scene;
}
// Caller supplies two freshly parsed GLTFLoader results. Until this returns, the
// existing procedural visual stays untouched. Use the original terrain datum.
export function createRaittGLBLOD(T,b,high,low,{baseHeight=0,foundationDepth=0}={}){
  if(!matchesRaittGLB(b))return null;
  if(!Number.isFinite(baseHeight)||!Number.isFinite(foundationDepth)||foundationDepth<0)throw RangeError('Invalid terrain datum');
  const h=checkedScene(T,high,'high',1075),l=checkedScene(T,low,'low',406);
  if(h===l)throw Error('LOD scenes must be distinct');
  const root=new T.Group();root.name='Raitt Hall';root.position.set(anchor[0],baseHeight,anchor[1]);
  root.userData={landmarkType:'raitt',osmType:'way',osmId:26447626,height:21.2,source:'gothic-glb-lod'};
  const lod=new T.LOD();lod.name='Raitt detail levels';lod.addLevel(h,0);lod.addLevel(l,95,.15);l.visible=false;root.add(lod);
  // Same footprint extrusion technique as the shared landmark loader. One skirt
  // outside the LOD, so both detail levels meet the same sloping terrain.
  if(foundationDepth>0){
    const s=new T.Shape();ring.forEach(([x,z],i)=>i?s.lineTo(x-anchor[0],-(z-anchor[1])):s.moveTo(x-anchor[0],-(z-anchor[1])));s.closePath();
    const geo=new T.ExtrudeGeometry(s,{depth:foundationDepth+.08,bevelEnabled:false});geo.rotateX(-Math.PI/2);
    const skirt=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x85837b,roughness:.95}));
    skirt.position.y=-foundationDepth;skirt.name='Mapped Raitt terrain foundation';root.add(skirt);
  }
  return root;
}
