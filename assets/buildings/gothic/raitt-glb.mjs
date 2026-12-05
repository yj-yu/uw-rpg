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
// Visual terrain closure: sample only the verified perimeter, in campus metres.
// Densify long edges so the skirt tracks the existing DEM rather than a flat plinth.
// Split at the rendered DEM's X/Z grid lines and NE/SW diagonals.
// The terrain sampler is affine between these breakpoints (see systems/terrain.js).
export function raittTerrainSections(a,b,grid){
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
  const cuts=Array.from({length:n+1},(_,i)=>i/n);
  if(grid!==undefined){
    const {x,z,dx,dz,nx,nz}=grid??{};
    if(![x,z,dx,dz].every(Number.isFinite)||dx<=0||dz<=0||
       !Number.isInteger(nx)||!Number.isInteger(nz)||nx<2||nz<2)throw RangeError('Invalid Raitt DEM grid');
    const uv=p=>[(p[0]-x)/dx,(p[1]-z)/dz];
    const [u,v]=uv(a),[U,V]=uv(b);
    if([u,U].some(k=>k<0||k>nx-1)||[v,V].some(k=>k<0||k>nz-1))throw RangeError('Raitt perimeter outside DEM');
    const cross=(p,q)=>{
      if(Math.abs(q-p)<1e-10)return;
      for(let k=Math.floor(Math.min(p,q))+1;k<Math.max(p,q);k++){
        const t=(k-p)/(q-p);if(t>1e-9&&t<1-1e-9)cuts.push(t);
      }
    };
    cross(u,U);cross(v,V);cross(u+v,U+V);
  }
  return cuts.sort((a,b)=>a-b).filter((t,i,all)=>!i||t-all[i-1]>1e-9);
}
export function createRaittTerrainSkirt(T,baseHeight,terrainHeightAt,terrainGrid){
  if(!Number.isFinite(baseHeight)||typeof terrainHeightAt!=='function')throw RangeError('Invalid terrain sampler');
  const samples=[];
  let area=0;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],cuts=raittTerrainSections(a,b,terrainGrid);
    area+=a[0]*b[1]-b[0]*a[1];
    for(const t of cuts.slice(0,-1)){
      const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=terrainHeightAt(x,z);
      if(!Number.isFinite(y))throw RangeError('Missing Raitt perimeter terrain height');
      samples.push([x-anchor[0],Math.min(-.02,y-baseHeight-.08),z-anchor[1]]);
    }
  }
  const positions=[],tri=(a,b,c)=>positions.push(...a,...b,...c);
  for(let i=0;i<samples.length;i++){
    const a=samples[i],b=samples[(i+1)%samples.length],ta=[a[0],.08,a[2]],tb=[b[0],.08,b[2]];
    if(area>0){tri(ta,tb,b);tri(ta,b,a);}else{tri(ta,b,tb);tri(ta,a,b);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  const skirt=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x85837b,roughness:.95}));
  skirt.name='Mapped Raitt terrain foundation';skirt.userData.perimeterSamples=samples.length;
  return skirt;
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
export function createRaittGLBLOD(T,b,high,low,{baseHeight=0,foundationDepth=0,terrainHeightAt,terrainGrid}={}){
  if(!matchesRaittGLB(b))return null;
  if(!Number.isFinite(baseHeight)||!Number.isFinite(foundationDepth)||foundationDepth<0)throw RangeError('Invalid terrain datum');
  // Build and validate before attaching either GLB scene. A failed DEM sample
  // leaves both parsed scenes detached and the old visual available.
  const sampled=terrainHeightAt===undefined?null:createRaittTerrainSkirt(T,baseHeight,terrainHeightAt,terrainGrid);
  const h=checkedScene(T,high,'high',1075),l=checkedScene(T,low,'low',406);
  if(h===l)throw Error('LOD scenes must be distinct');
  const root=new T.Group();root.name='Raitt Hall';root.position.set(anchor[0],baseHeight,anchor[1]);
  root.userData={landmarkType:'raitt',osmType:'way',osmId:26447626,height:21.2,source:'gothic-glb-lod'};
  const lod=new T.LOD();lod.name='Raitt detail levels';lod.addLevel(h,0);lod.addLevel(l,95,.15);l.visible=false;root.add(lod);
  // Same footprint extrusion technique as the shared landmark loader. One skirt
  // outside the LOD, so both detail levels meet the same sloping terrain.
  if(sampled)root.add(sampled);
  else if(foundationDepth>0){
    const s=new T.Shape();ring.forEach(([x,z],i)=>i?s.lineTo(x-anchor[0],-(z-anchor[1])):s.moveTo(x-anchor[0],-(z-anchor[1])));s.closePath();
    const geo=new T.ExtrudeGeometry(s,{depth:foundationDepth+.08,bevelEnabled:false});geo.rotateX(-Math.PI/2);
    const skirt=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x85837b,roughness:.95}));
    skirt.position.y=-foundationDepth;skirt.name='Mapped Raitt terrain foundation';root.add(skirt);
  }
  return root;
}
