// University Village pedestrian realm. OSM centerlines remain authoritative.
// The zone is a review window, NOT the legal retail parcel boundary.
import {flowlineSides} from '../../systems/terrain.js';
const CENTER=[-122.29892,47.66309], RADIUS=230;
const pedestrian=new Set(['footway','pedestrian','path']);
const paved=new Set(['paved','paving_stones','sett','concrete','concrete:plates','bricks']);
const width={footway:2.1,pedestrian:4,path:1.4};
export function villageCenter(world){
 if(!Array.isArray(world?.origin)||world.origin.length!==2)return null;
 const [lon,lat]=world.origin;
 if(Math.abs(lon+122.308)>.1||Math.abs(lat-47.655)>.1)return null;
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
  const eligible=pedestrian.has(t.highway)&&paved.has(t.surface)&&!t.bridge&&!t.tunnel&&!t.layer&&!t.crossing&&t.footway!=='crossing'&&t.footway!=='sidewalk'&&t.access!=='private'&&t.foot!=='no'&&t.area!=='yes'&&p.length>=2&&p.every(q=>inVillage(world,...q))&&p.some((q,i)=>i&&Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.05);
  (eligible?promenades:remaining).push(road);
 }
 return {remaining,promenades};
}
export function promenadeWidth(road){
 const v=Number(road.tags?.width);return Number.isFinite(v)&&v>0&&v<50?v:width[road.tags.highway]||2.1;
}
// Extracted from Village PR #35 (9a6fb943); donor flowlineSides is the
// current KAIST-derived UW implementation in systems/terrain.js (52f9ab97).
// Keep the main preview's tint, width, edge strips and height callback.
// Reuse the KAIST bounded join in the shared UW terrain module (#103).
// A closed OSM loop supplies its actual neighboring stations at both ends;
// padding is only for the tangent calculation, never new rendered segments.
export function promenadeSides(rows,width){
 const last=rows.length-1;
 const closed=last>2&&Math.hypot(rows[0][0]-rows[last][0],rows[0][1]-rows[last][1])<.001;
 const points=rows.map(([x,z])=>[x,z]);
 const sides=flowlineSides(closed?[points[last-1],...points,points[1]]:points,width);
 return closed?sides.slice(1,-1):sides;
}

// Share the existing KAIST-derived ribbon stations with scenery clearance.
// Keep the original 2 m subdivision and OSM endpoint coordinates.
function promenadePoints(road){
  // Shared KAIST appendPedestrianArea requires the exact closed OSM ring.
  // Do not run a centreline simplifier over a mapped area outline.
  if(road.tags?.area==='yes')return road.points;
  const p=[];
  for(const q of road.points)if(!p.length||Math.hypot(q[0]-p.at(-1)[0],q[1]-p.at(-1)[1])>.001)p.push(q);
  // The KAIST bounded-mitre adapter must receive both mapped endpoints.
  // A submillimetre trailing station can otherwise replace the true end,
  // leaving a closed walkway with mismatched start/end cross sections.
  const end=road.points.at(-1);
  if(end&&p.length){
   // Remove any trailing stations now within the existing 1 mm tolerance.
   // Keep the start; otherwise flowlineSides may discard a newly tiny leg
   // while the cumulative UV stations still include it.
   while(p.length>1&&Math.hypot(end[0]-p.at(-1)[0],end[1]-p.at(-1)[1])<=.001)p.pop();
   if(end[0]!==p.at(-1)[0]||end[1]!==p.at(-1)[1])p.push(end);
  }
  return p;
}
function promenadeRows(p){
  const rows=[[...p[0],0]];let distance=0;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),n=Math.ceil(len/2);
   for(let j=1;j<=n;j++)rows.push([a[0]+dx*j/n,a[1]+dz*j/n,distance+len*j/n]);
   distance+=len;
  }
 return rows;
}

// Use the actual Float32 position precision for both donor plaza triangles
// and clipped path strips. Double-precision slivers can collapse at the
// buffer boundary even after the KAIST clipper removes duplicate nodes.
function pavingBufferWinding(a,b,c){
 const ax=Math.fround(a[0]),az=Math.fround(a[1]);
 return (Math.fround(b[0])-ax)*(Math.fround(c[1])-az)-(Math.fround(b[1])-az)*(Math.fround(c[0])-ax);
}
export function pavingGeometry(T,roads,height){
 const pos=[],colors=[],color=new T.Color();
 function tri(a,b,c,tint){
  const winding=pavingBufferWinding(a,b,c);if(!winding)return;
  color.set(tint);
  for(const [x,z] of winding<0?[a,b,c]:[a,c,b]){pos.push(x,height(x,z)+.065,z);colors.push(color.r,color.g,color.b)}
 }
 for(const road of roads){
  const w=promenadeWidth(road),edge=Math.min(.16,w*.12),p=promenadePoints(road);
  const tint=road.tags.surface==='sett'||road.tags.surface==='bricks'?0xada095:0xbab5aa;
  if(p.length<2)continue;
  const rows=promenadeRows(p);
  // Interpolate the existing three color strips inside the shared miter.
  const sections=promenadeSides(rows,w).map(([right,left])=>[0,edge/w,1-edge/w,1].map(f=>[left[0]+(right[0]-left[0])*f,left[1]+(right[1]-left[1])*f]));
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
