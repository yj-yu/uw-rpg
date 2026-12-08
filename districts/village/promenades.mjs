// University Village pedestrian realm. OSM centerlines remain authoritative.
// The zone is a review window, NOT the legal retail parcel boundary.
const CENTER=[-122.29892,47.66309], RADIUS=230;
const pedestrian=new Set(['footway','pedestrian','path']);
const paved=new Set(['paved','paving_stones','sett','concrete','concrete:plates','bricks']);
const width={footway:2.1,pedestrian:4,path:1.4};
// Extracted from PR #35 (blob ef6e7ec53c14d7c15034941c15ba6106c5b79c6a).
// KAIST crossing classification; Seattle traffic islands stay in shared streets.
function villagePublicFootAccess(t){
 return t.access!=='private'&&t.access!=='no'&&t.foot!=='no'&&t.foot!=='private';
}
// Reuse KAIST campus-roads.js makeWay's footway/cycleway crossing predicate
// (blob 5cb227c85e1e7312c2d4a200917fa165273721f0) and SNU notRoad clearance.
// Seattle's mapped traffic-island footways are crossing approaches, not plazas.
// Reserve their existing way geometry for shared streets; do not infer paint.
function villageCrossing(t){
 return t.highway==='crossing'||t.footway==='crossing'||t.cycleway==='crossing'||
  t.footway==='traffic_island'||!!(t.crossing&&t.crossing!=='no');
}
// Match the shared KAIST-derived validParcelRing coordinate checks: Array.every
// skips missing slots. A broken centerline must not bridge a missing point.
const validVillagePoint=q=>Array.isArray(q)&&q.length===2&&Number.isFinite(q[0])&&Number.isFinite(q[1]);
function validVillageCenterline(points){
 if(!Array.isArray(points)||points.length<2)return false;
 for(const point of points)if(!validVillagePoint(point))return false;
 return true;
}
function isGroundTagged(t){
 return t.location!=='underground'&&t.parking!=='underground'&&
  (!t.indoor||t.indoor==='no')&&(!t.bridge||t.bridge==='no')&&
  (!t.tunnel||t.tunnel==='no')&&(!t.layer||String(t.layer)==='0')&&
  (!t.level||String(t.level)==='0');
}
export function villageCenter(world){
 if(!Array.isArray(world?.origin)||world.origin.length!==2)return null;
 const [lon,lat]=world.origin;
 if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon+122.308)>.1||Math.abs(lat-47.655)>.1)return null;
 return [(CENTER[0]-lon)*111320*Math.cos(lat*Math.PI/180),(lat-CENTER[1])*110574];
}
export function inVillage(world,x,z){
 const c=villageCenter(world);return !!c&&Math.hypot(x-c[0],z-c[1])<=RADIUS;
}
export function partitionVillageRoads(world){
 const remaining=[],promenades=[];
 for(const road of world.roads||[]){
  const t=road.tags||{},p=road.points||[];
  // Explicit paved materials only: unknown surfaces keep the existing street.
  // No bridges, stairs, crossings, tunnels, elevated ways or private access.
  const eligible=pedestrian.has(t.highway)&&paved.has(t.surface)&&isGroundTagged(t)&&!villageCrossing(t)&&t.footway!=='sidewalk'&&villagePublicFootAccess(t)&&t.area!=='yes'&&validVillageCenterline(p)&&p.every(q=>inVillage(world,...q))&&p.some((q,i)=>i&&Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.05);
  (eligible?promenades:remaining).push(road);
 }
 return {remaining,promenades};
}
export function promenadeWidth(road){
 const v=Number(road.tags?.width);return Number.isFinite(v)&&v>0&&v<50?v:width[road.tags.highway]||2.1;
}
export function pavingGeometry(T,roads,height){
 const pos=[],colors=[],color=new T.Color();
 function tri(a,b,c,tint){
  color.set(tint);
  for(const [x,z] of [a,b,c]){pos.push(x,height(x,z)+.065,z);colors.push(color.r,color.g,color.b)}
 }
 for(const road of roads){
  const w=promenadeWidth(road),edge=Math.min(.16,w*.12),p=road.points;
  const tint=road.tags.surface==='sett'||road.tags.surface==='bricks'?0xada095:0xbab5aa;
  // Sample at <= 2m to follow the same DEM as the player and street meshes.
  const rows=[];
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue;
   const n=Math.ceil(len/2);
   for(let j=0;j<n;j++){
    if(!rows.length||Math.hypot(rows.at(-1)[0]-a[0]-dx*j/n,rows.at(-1)[1]-a[1]-dz*j/n)>.001)rows.push([a[0]+dx*j/n,a[1]+dz*j/n]);
   }
   if(i===p.length-1)rows.push(b);
  }
  if(rows.length<2)continue;
  // Continuous joined cross sections, with bounded mitre at bends.
  const sections=rows.map((a,i)=>{
   const prev=rows[Math.max(0,i-1)],next=rows[Math.min(rows.length-1,i+1)];
   const dx=next[0]-prev[0],dz=next[1]-prev[1],l=Math.hypot(dx,dz)||1;
   return [-w/2,-w/2+edge,w/2-edge,w/2].map(off=>[a[0]-dz/l*off,a[1]+dx/l*off]);
  });
  for(let i=1;i<sections.length;i++)for(let j=0;j<3;j++){
   const a=sections[i-1][j],b=sections[i-1][j+1],c=sections[i][j],d=sections[i][j+1],t=j===1?tint:0x858179;
   tri(a,c,b,t);tri(b,c,d,t);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();if(pos.length)g.computeBoundingSphere();return g;
}
export function addVillagePaving(T,scene,promenades,height=()=>0){
 if(!promenades.length)return null;
 const g=pavingGeometry(T,promenades,height);if(!g.attributes.position.count){g.dispose();return null}
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide}));mesh.name='University Village mapped paved promenades';scene.add(mesh);return mesh;
}
// Reuse the existing SNU CC0 loader and placement algorithm without copying assets or code.
export async function addVillageFurniture(T,scene,world,blocked,height=()=>0){
 const center=villageCenter(world);if(!center)return 0;
 const nearby={...world,roads:world.roads.filter(r=>r.points.some(([x,z])=>Math.hypot(x-center[0],z-center[1])<RADIUS+60))};
 const {addCampusFurniture}=await import('../../systems/campus-furniture.js');
 return addCampusFurniture(T,scene,nearby,(x,z,r)=>!inVillage(world,x,z)||blocked(x,z,r),center,height);
}
