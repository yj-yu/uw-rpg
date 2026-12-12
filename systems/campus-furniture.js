import {validParcelRing} from './landcover.js';
import {insideBuilding} from './landmark-sites.js';
import {bindLandmarkCloudShadow} from './seattle-sky.js';
import {exteriorStreet,validStreetPath,streetVisualWidth,sidewalkSigns} from './streets.js';

// Preserve SNU-style procedural spacing; share the existing SNU/KAIST-derived
// rendered road widths instead of maintaining a divergent width table.
export function planCampusFurniture(world,blocked,origin){
 const slots=[],segments=[],pedestrianAreas=[],grid=new Map(),cell=20;
 // Match the integrated Ave wayfinding and buildStreets sidewalk envelope.
 const motor=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
 const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
 for(const r of world.roads){const t=r.tags||{};
  // Same at-grade eligibility as the integrated Ave wayfinding layer.
  if(!t.highway||!exteriorStreet(t)||t.bridge&&t.bridge!=='no'||t.tunnel&&t.tunnel!=='no'||
     t.layer!=null&&(!/^[+-]?\d+$/.test(String(t.layer))||Number(t.layer)!==0)||
     ['underground','underwater','roof','rooftop'].includes(t.location)||!validStreetPath(r.points))continue;
  // Use the same valid closed pedestrian areas as appendPedestrianArea in
  // streets.js, and the existing footprint ray test (landmark-sites.js).
  // Reserving only the boundary would allow props inside paved plazas.
  if(t.area==='yes'&&['pedestrian','footway'].includes(t.highway)&&t.footway!=='crossing'&&validParcelRing(r.points)){
   let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(const [x,z] of r.points){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
   pedestrianAreas.push({ring:r.points,minX,maxX,minZ,maxZ});
  }
  const w=streetVisualWidth(t);
  // SNU streetscape reserves travel space; reuse UW's existing sidewalkSigns.
  // As in Ave wayfinding, conservatively reserve both sides when either is
  // rendered, including joins. These are modeled, not surveyed, widths.
  const clearance=w/2+1.1+(motor.test(t.highway)&&sidewalkSigns(t,/primary|secondary|tertiary|residential/.test(t.highway)).length?1.7:0);
  for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.1)continue;
  const s={a,b,dx,dz,l,w,clearance,type:t.highway,anchor:t.area!=='yes'&&t.footway!=='crossing'};
  segments.push(s);
  const pad=clearance;
  for(let x=Math.floor((Math.min(a[0],b[0])-pad)/cell);x<=Math.floor((Math.max(a[0],b[0])+pad)/cell);x++)for(let z=Math.floor((Math.min(a[1],b[1])-pad)/cell);z<=Math.floor((Math.max(a[1],b[1])+pad)/cell);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s)}
 }}
 function clear(x,z){if(blocked(x,z,1.4)||pedestrianAreas.some(a=>x>=a.minX&&x<=a.maxX&&z>=a.minZ&&z<=a.maxZ&&insideBuilding(x,z,a.ring)))return false;return !(grid.get(key(x,z))||[]).some(s=>{const f=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/(s.l*s.l)));return Math.hypot(x-s.a[0]-f*s.dx,z-s.a[1]-f*s.dz)<s.clearance;});}
 const types=['bench_wood','trash_bin','planter','bike_rack','bicycle','bench_park','flower_stand','bush'];
 const paths=segments.filter(s=>s.anchor&&['footway','pedestrian','path'].includes(s.type)&&s.l>=12).sort((a,b)=>Math.hypot(a.a[0]-origin[0],a.a[1]-origin[1])-Math.hypot(b.a[0]-origin[0],b.a[1]-origin[1]));
 // Limit scenery and spread it across the walkable map.
 for(const s of paths){if(slots.length>=96)break;for(const side of [-1,1]){if(slots.length>=96)break;const off=s.w/2+2.2,x=(s.a[0]+s.b[0])/2-s.dz/s.l*off*side,z=(s.a[1]+s.b[1])/2+s.dx/s.l*off*side;if(!clear(x,z)||slots.some(p=>Math.hypot(x-p.x,z-p.z)<12))continue;const type=types[slots.length%types.length];
  // KAIST campus-street-furniture.js (blob 73bd31ded6ddd02f4a7ed6dd06ce2417f2ce19b0):
  // its bench yaw is atan2(-nx,-nz), facing the path. SNU CC0 library.json
  // stores both benches and the 3.7 m bike rack along local X; keep X
  // parallel to the path, rather than projecting the rack into it.
  const nx=-s.dz/s.l*side,nz=s.dx/s.l*side;
  const yaw=['bench_wood','bench_park','bike_rack'].includes(type)
   ?Math.atan2(-nx,-nz):Math.atan2(s.dx,s.dz);
  // KAIST checks both bench ends (campus-street-furniture.js, blob
  // 73bd31ded6ddd02f4a7ed6dd06ce2417f2ce19b0). Adapt its along-path
  // probes to the pinned SNU CC0 model lengths in assets/cc0/library.json.
  // Reuse clear() so the ends respect the same building, district and
  // modeled road/sidewalk reservations as the center.
  const halfLength={bench_wood:.8,bench_park:.9,bike_rack:1.85,bicycle:.86}[type];
  if(halfLength&&[-1,1].some(sign=>!clear(x+sign*s.dx/s.l*halfLength,z+sign*s.dz/s.l*halfLength)))continue;
  slots.push({x,z,yaw,type});}}
 return slots;
}

// Reuse the pinned, CC0-licensed SNU Online assets shipped by Pages.
// Placement is procedural scenery, not a claim about surveyed furniture.
export async function addCampusFurniture(T,scene,world,blocked,origin,height=()=>0,skyUniforms=null){
 const response=await fetch('./assets/cc0/library.json');if(!response.ok)return 0;
 const {items}=await response.json();
 const {GLTFLoader}=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/loaders/GLTFLoader.js');
 const loader=new GLTFLoader(),group=new T.Group();group.name='SNU CC0 campus furniture';scene.add(group);
 const slots=planCampusFurniture(world,blocked,origin);
 const types=[...new Set(slots.map(p=>p.type))];
 let count=0;
 await Promise.all(types.map(async id=>{
  const entry=items[id],sites=slots.filter(p=>p.type===id);if(!entry||entry.license!=='CC0-1.0'||!sites.length)return;
  try{const gl=await loader.loadAsync('./assets/cc0/'+entry.file);gl.scene.updateMatrixWorld(true);
   let renderedMeshes=0;
   gl.scene.traverse(src=>{if(!src.isMesh||!src.geometry?.attributes?.position?.count)return;const inst=new T.InstancedMesh(src.geometry,src.material,sites.length),o=new T.Object3D(),m=new T.Matrix4();
    sites.forEach((p,i)=>{o.position.set(p.x,height(p.x,p.z)+.05,p.z);o.rotation.y=p.yaw;o.updateMatrix();m.multiplyMatrices(o.matrix,src.matrixWorld);inst.setMatrixAt(i,m)});inst.computeBoundingSphere();group.add(inst);renderedMeshes++;});if(renderedMeshes)count+=sites.length;
  }catch(e){console.warn('Optional CC0 model unavailable:',id);}
 }));
 // Reuse SNU's existing projected cloud shade on the actual CC0 instances.
 // Keep unlit, blended and transmissive materials unchanged, as with landmarks.
 if(skyUniforms)bindLandmarkCloudShadow(T,group,skyUniforms);
 return count;
}
