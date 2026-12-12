// Detached fail-closed instance batch; no scene writes. OSM contributors, ODbL 1.0.
import {makePinnacle} from './suzzallo-south-pinnacle.mjs';
export function planPinnacleBatch(entry,site,origin,anchors,probeSupport){
  // World X east, Z south, Y absolute scene height. No invented anchors.
  if(entry?.id!=='relation/2955450'||entry.name!=='Suzzallo Library'||entry.glbFile!=='suzzallo-library.glb'||entry.source!=='landmark'||entry.hasPinnacleBatch!==false||site?.id!==entry.id||
    !Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||!Array.isArray(anchors)||anchors.length!==7||typeof probeSupport!=='function')return null;
  const project=([lon,lat])=>[(lon-origin[0])*111320*Math.cos(origin[1]*Math.PI/180),-(lat-origin[1])*110574];
  const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  if(!Array.isArray(site.rings)||site.rings.length!==2||site.rings.some((r,i)=>!Array.isArray(r)||r.length!==[36,12][i]||!r.every(point)||r[0].some((v,k)=>v!==r.at(-1)[k])))return null;
  const rings=site.rings.map(r=>r.map(project));
  const same=(p,q)=>point(p)&&Math.hypot(p[0]-q[0],p[1]-q[1])<.015;
  const match=(a,b)=>{
    if(!Array.isArray(a)||a.length!==b.length||!same(a[0],a.at(-1)))return false;
    const n=b.length-1,j=b.slice(0,n).findIndex(p=>same(a[0],p));
    return j>=0&&[1,-1].some(d=>a.slice(0,n).every((p,k)=>same(p,b[(j+d*k+n)%n])));
  };
  if(!match(entry.footprint,rings[0])||entry.holes?.length!==1||!match(entry.holes[0],rings[1]))return null;
  const raw=[[-122.3081596,47.655521],[-122.3086424,47.6553669]];
  const eq=(p,q)=>p.every((v,k)=>v===q[k]);
  if(!site.rings[0].slice(0,-1).some((p,i)=>eq(p,raw[0])&&eq(site.rings[0][i+1],raw[1])||eq(p,raw[1])&&eq(site.rings[0][i+1],raw[0])))return null;
  const [a,b]=raw.map(project),dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  if(L<39.9||L>40.2)return null;
  const inside=(p,ring)=>{
    let result=false;
    for(let i=1;i<ring.length;i++){
      const [x,z]=ring[i-1],[u,v]=ring[i];
      if((z>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-z)/(v-z)+x)result=!result;
    }return result;
  };
  const distance=(p,a,b)=>{
    const x=b[0]-a[0],z=b[1]-a[1],n=x*x+z*z;
    const t=n?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/n)):0;
    return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z);
  };
  const result=[],grids=new Set();
  for(const q of anchors){
    if(!Number.isInteger(q?.grid)||q.grid<40||q.grid>46||grids.has(q.grid)||q.status!=='verified'||typeof q.evidenceId!=='string'||!q.evidenceId.trim()||!point(q.lonLat)||!Number.isFinite(q.y)||!Number.isFinite(q.yaw))return null;
    grids.add(q.grid);
    const [x,z]=project(q.lonLat),t=((x-a[0])*dx+(z-a[1])*dz)/L;
    if(t<.6||t>L-.6||Math.abs((x-a[0])*dz-(z-a[1])*dx)/L>4||!inside([x,z],rings[0])||inside([x,z],rings[1]))return null;
    // Conservative circular clearance encloses the entire chamfered base.
    for(const ring of rings)for(let i=1;i<ring.length;i++)if(distance([x,z],ring[i-1],ring[i])<=.60)return null;
    if(result.some(p=>Math.hypot(x-p.x,z-p.z)<=1.20))return null;
    const c=Math.cos(q.yaw),s=Math.sin(q.yaw);
    const base=[[0,0],[.42,.3276],[.3276,.42],[-.3276,.42],[-.42,.3276],[-.42,-.3276],[-.3276,-.42],[.3276,-.42],[.42,-.3276]];
    // Production caller must raycast the actual existing native geometry.
    for(const [u,v] of base){
      const hit=probeSupport(x+c*u+s*v,z-s*u+c*v);
      if(hit?.id!==entry.id||hit?.source!=='native-landmark'||!Number.isFinite(hit.y)||Math.abs(hit.y-q.y)>.015)return null;
    }
    result.push({grid:q.grid,x,y:q.y,z,yaw:q.yaw,t});
  }
  result.sort((a,b)=>a.grid-b.grid);
  if(![1,-1].some(d=>result.slice(1).every((p,i)=>d*(p.t-result[i].t)>0)))return null;
  return result.map(({t,...p})=>p);
}
export function makePinnacleBatch(entry,site,origin,anchors,probeSupport,detail='high'){
  const plan=planPinnacleBatch(entry,site,origin,anchors,probeSupport);
  if(!plan)return null;
  const geometry=makePinnacle(detail),matrices=new Float32Array(plan.length*16);
  for(const [i,p] of plan.entries()){
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
    matrices.set([c,0,-s,0,0,1,0,0,s,0,c,0,p.x,p.y,p.z,1],i*16);
  }
  return {id:entry.id,name:'Suzzallo 1935 south pinnacles',detail,geometry,matrices,count:plan.length};
}
