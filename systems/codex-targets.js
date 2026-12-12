// Seattle-specific adapters for the Gwanak tour.js location/stamp pattern.
// Public mapped walking-path points, not surveyed entrances.
export const CODEX_SITES=[
 {id:26447602,name:'Odegaard Undergraduate Library'},
 {id:222822705,name:'Husky Union Building'},
 {id:222825541,name:'Paul G. Allen Center'},
 {id:1491155067,name:'Bill & Melinda Gates Center'},
 {"id":222831554,"name":"Allen Library"},
 {"id":1491155057,"name":"Mary Gates Hall"},
 {"id":26447608,"name":"Meany Hall"},
 {id:26447635,name:'Art Building'},
 {id:522343055,name:'Life Sciences Building'},
 {id:37119927,name:'Hitchcock Hall'},
 {id:160546421,name:'IMA Building'},
 {id:54457682,name:'Conibear Shellhouse'}
];
// Reuse the existing UW campus-pedestrians.js publicPath access/surface
// guards (blob 09ce929ef69163b52ee1a194cc1efd6dde2464ca), without its
// NPC-only direction/crossing rules. KAIST campus-roads.js likewise
// excludes underground/indoor ways. These are discovery points, not routes.
export function publicGroundStop(tags){
 const {access,foot,bridge,tunnel,layer,level,indoor}=tags;
 return [access,foot].every(v=>v==null||['yes','designated','permissive','public'].includes(v)) &&
  (!bridge||bridge==='no')&&(!tunnel||tunnel==='no')&&
  [layer,level].every(v=>v==null||v===0||typeof v==='string'&&/^[+-]?0+(?:\.0+)?$/.test(v))&&
  (!indoor||indoor==='no')&&(!tags.ford||tags.ford==='no')&&
  (!tags.opening_hours||tags.opening_hours==='24/7')&&(!tags.seasonal||tags.seasonal==='no')&&
  (!tags.construction||tags.construction==='no')&&tags.smoothness!=='impassable'&&tags.status!=='closed'&&
  !Object.keys(tags).some(k=>/^(?:disused|abandoned|demolished|razed|removed):highway$|^(?:access|foot):(?:conditional|forward|backward)(?::|$)/.test(k))&&
  !['construction','proposed','abandoned','disused','razed','demolished','removed'].includes(tags.highway);
}
function finiteSegment(a,b){
 return [a,b].every(p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
}
function segmentDistance(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],q=dx*dx+dz*dz;
 const t=q?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/q)):0;
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
function perimeterDistance(x,z,ring){
 let d=Infinity;
 for(let i=0;i<ring.length;i++)d=Math.min(d,segmentDistance(x,z,ring[i],ring[(i+1)%ring.length]));
 return d;
}
// Keep KAIST campus-roads.js's local spatial sampling invariant (blob
// 5cb227c85e1e7312c2d4a200917fa165273721f0), but retain UW's original
// two-metre sample lattice. Clip the index range, not the mapped geometry.
function localSampleRange(a,b,n,minX,maxX,minZ,maxZ){
 if(!Number.isSafeInteger(n)||n<1)return null;
 let lo=0,hi=1;
 for(const [start,end,min,max] of [[a[0],b[0],minX,maxX],[a[1],b[1],minZ,maxZ]]){
  const delta=end-start;
  if(delta===0){if(start<min||start>max)return null;continue;}
  const t0=(min-start)/delta,t1=(max-start)/delta;
  lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
  if(lo>hi)return null;
 }
 // Include one adjacent index at either end for floating-point boundary error;
 // the existing coordinate bounds check remains authoritative.
 return [Math.max(0,Math.floor(lo*n)-1),Math.min(n,Math.ceil(hi*n)+1)];
}
export function appendCodexTargets(landmarks,world,blocked){
 if(!world?.origin||!Array.isArray(world.buildings)||!Array.isArray(world.roads)||typeof blocked!=='function')return [];
 const paths=world.roads.filter(r=>/^(footway|path|pedestrian|living_street)$/.test(r.tags?.highway||'')&&publicGroundStop(r.tags||{})&&Array.isArray(r.points));
 const added=[];
 for(const site of CODEX_SITES){
  const building=world.buildings.find(b=>String(b.id)===String(site.id)&&b.tags?.name===site.name);
  const ring=building?.points;
  if(!Array.isArray(ring)||ring.length<3||!ring.every(p=>finiteSegment(p,p)))continue;
  // A collapsed footprint is not a reliable landmark perimeter.
  const area2=ring.reduce((sum,p,i)=>{const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-q[0]*p[1]},0);
  if(!Number.isFinite(area2)||Math.abs(area2)<1e-8)continue;
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),minX=Math.min(...xs)-22,maxX=Math.max(...xs)+22,minZ=Math.min(...zs)-22,maxZ=Math.max(...zs)+22;
  let best=null;
  for(const road of paths)for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i];if(!finiteSegment(a,b))continue;
   if(Math.max(a[0],b[0])<minX||Math.min(a[0],b[0])>maxX||Math.max(a[1],b[1])<minZ||Math.min(a[1],b[1])>maxZ)continue;
   const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(!Number.isFinite(length)||length===0)continue;
   const n=Math.max(1,Math.ceil(length/2));
   const range=localSampleRange(a,b,n,minX,maxX,minZ,maxZ);if(!range)continue;
   for(let j=range[0];j<=range[1];j++){
    const t=j/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
    const d=perimeterDistance(x,z,ring);
    if(d<2||d>20||best&&best.d<=d||blocked(x,z,1))continue;
    best={name:site.name,x,z,d,osmId:site.id,roadId:road.id};
   }
  }
  if(!best)continue;
  const previous=landmarks.findIndex(p=>p.name===site.name);
  const {d,...target}=best;
  if(previous<0)landmarks.push(target);else landmarks[previous]=target;
  added.push(target);
 }
 return added;
}

// Only map real named ways; no fallback to fictional preview coordinates.
export function appendSeattleCultureTargets(landmarks,world,blocked,origin){
 const added=[];
 for(const site of [{name:'The Ave',match:/^University Way (NE|Northeast)$/i,walk:false},{name:'Burke-Gilman Trail',match:/Burke[-– ]Gilman Trail/i,walk:true},{name:'University Village Promenade',match:/^University Village Place (NE|Northeast)$/i,walk:true}]){
  let best=null;
  for(const r of world.roads||[]){const t=r.tags||{};if(!site.match.test(t.name||'')||!publicGroundStop(t)||!Array.isArray(r.points))continue;
   if(site.walk&&!['cycleway','path','footway','pedestrian'].includes(t.highway))continue;
   for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i];if(!finiteSegment(a,b))continue;const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<4)continue;
    for(const off of site.walk?[0]:[5,-5]){const x=(a[0]+b[0])/2-dz/l*off,z=(a[1]+b[1])/2+dx/l*off,d=Math.hypot(x-origin[0],z-origin[1]);if(blocked(x,z,1)||best&&d>=best.d)continue;best={name:site.name,x,z,d,roadId:r.id};}
   }
  }
  if(best){const {d,...target}=best;const i=landmarks.findIndex(l=>l.name===site.name);if(i<0)landmarks.push(target);else landmarks[i]=target;added.push(target)}
 }
 return added;
}
