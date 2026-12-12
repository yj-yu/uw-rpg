import * as streets from '../../systems/streets.js';
import {validParcelRing} from '../../systems/landcover.js';
// SDOT point inventory + shared Seattle road/terrain contracts. No surveyed yaw claimed.
const point2=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
const list=v=>Array.isArray(v)?v:[];
// Respect mapped tree nodes and continuous mapped tree-row corridors. The
// clearance is a conservative visual allowance, not a measured trunk radius.
export function createRackTreeGuard(world, clearance=.45){
 const valid=point2;
 const nodes=list(world.trees).map(t=>t?.point).filter(valid);
 const edges=[];
 for(const row of list(world.treeRows)){
  const p=row?.points;
  if(!Array.isArray(p))continue;
  for(let i=1;i<p.length;i++)if(valid(p[i-1])&&valid(p[i]))edges.push([p[i-1],p[i]]);
 }
 return s=>{
  const c=Math.cos(s.yaw),q=Math.sin(s.yaw),a=s.halfLength,b=s.halfDepth;
  const local=p=>{const dx=p[0]-s.x,dz=p[1]-s.z;return [c*dx-q*dz,q*dx+c*dz];};
  // Circle versus oriented rectangle: inspect the whole footprint, not nine probes.
  if(nodes.some(p=>{const [u,v]=local(p);return Math.hypot(Math.max(0,Math.abs(u)-a),Math.max(0,Math.abs(v)-b))<=clearance;}))return true;
  // Use the same exact segment-to-footprint distance as road clearance.
  // A row is a capsule, not a square-cornered expanded rectangle.
  return edges.some(([p0,p1])=>rackSegmentDistance(s,p0,p1)<=clearance);
 };
}

// Exact distance from a mapped segment to the oriented rack rectangle.
// A thin crossing between the old nine probes must still reserve clearance.
export function rackSegmentDistance(site,p0,p1){
 const c=Math.cos(site.yaw),s=Math.sin(site.yaw),a=site.halfLength,b=site.halfDepth;
 const local=p=>{const x=p[0]-site.x,z=p[1]-site.z;return [c*x-s*z,s*x+c*z];};
 const p=local(p0),q=local(p1),d=[q[0]-p[0],q[1]-p[1]];
 let lo=0,hi=1;
 for(const [k,limit] of [[0,a],[1,b]]){
  if(Math.abs(d[k])<1e-12){if(Math.abs(p[k])>limit){lo=1;hi=0;break;}continue;}
  const t0=(-limit-p[k])/d[k],t1=(limit-p[k])/d[k];
  lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
 }
 if(lo<=hi)return 0;
 const rectDistance=v=>Math.hypot(Math.max(0,Math.abs(v[0])-a),Math.max(0,Math.abs(v[1])-b));
 let best=Math.min(rectDistance(p),rectDistance(q));
 const len=d[0]*d[0]+d[1]*d[1];
 for(const x of [-a,a])for(const z of [-b,b]){
  const t=len?Math.max(0,Math.min(1,((x-p[0])*d[0]+(z-p[1])*d[1])/len)):0;
  best=Math.min(best,Math.hypot(x-p[0]-t*d[0],z-p[1]-t*d[1]));
 }
 return best;
}

export function planRacks(world, inventory, {wet=()=>false}={}){
 const sites=[],rejected={invalid:0,offAve:0,clearance:0,duplicate:0,trees:0};
 if(!point2(world?.origin)||!Array.isArray(inventory?.features))return {sites,rejected};
 const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
 const treeConflict=createRackTreeGuard(world);
 const widths={motorway:14,trunk:12,primary:11,secondary:9,tertiary:7,residential:6,unclassified:6,living_street:5,service:4.2,footway:2.1,pedestrian:4,path:1.4,cycleway:2.8,track:3,steps:1.8};
 const motor=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)$/;
 const segments=[];
 for(const r of list(world.roads)){
  const t=r?.tags||{},k=String(t.highway||'').replace(/_link$/,'');
  // Ground-level line features only, following the existing Ave storefront
  // adapter and KAIST campus-roads indoor exclusion. An area outline is
  // not a centerline, and indoor ways cannot anchor outdoor furniture.
  if(!Object.hasOwn(widths,k)||(t.bridge&&t.bridge!=='no')||(t.tunnel&&t.tunnel!=='no')||Number(t.layer||0)!==0||
     (t.indoor&&t.indoor!=='no')||t.area==='yes'||['underground','underwater','roof','rooftop'].includes(t.location))continue;
  // Reuse the current renderer's KAIST-derived width policy, including
  // imperial tags, one-way lane widths and mapped sidewalk subtypes. The
  // current-main integration requires the shared width export; do not
  // silently substitute the stale branch's local width parser.
  const width=streets.streetVisualWidth(t);
  if(!Number.isFinite(width)||width<=0)continue;
  for(let i=1;i<list(r.points).length;i++){
   let a=r.points[i-1],b=r.points[i];
   if(!point2(a)||!point2(b))continue;
   // Racks are symmetric along the road, not directional traffic signs.
   // Canonicalize endpoints so reversing an OSM way cannot flip the mesh.
   if(a[0]>b[0]||(a[0]===b[0]&&a[1]>b[1]))[a,b]=[b,a];
   const [x,z]=a,dx=b[0]-x,dz=b[1]-z,l=Math.hypot(dx,dz);
   // Match the actual DEM-draped street renderer's 1 mm segment cutoff.
   // Even a short mapped crossing or connector can reserve rack clearance.
   // The previous 20 cm cutoff left rendered surface fragments unprotected.
   if(Number.isFinite(l)&&l>=.001)segments.push({x,z,ux:dx/l,uz:dz/l,l,width,motor:motor.test(k),ave:/^University Way (NE|Northeast)$/i.test(t.name||''),id:r.id});
  }
 }
 function distance(x,z,s){const u=Math.max(0,Math.min(s.l,(x-s.x)*s.ux+(z-s.z)*s.uz));return Math.hypot(x-s.x-u*s.ux,z-s.z-u*s.uz);}
 const buildings=list(world.buildings).map(b=>b?.points).filter(p=>Array.isArray(p)&&p.length>=3&&Array.from(p).every(point2)).map(p=>({p,minX:Math.min(...p.map(q=>q[0])),maxX:Math.max(...p.map(q=>q[0])),minZ:Math.min(...p.map(q=>q[1])),maxZ:Math.max(...p.map(q=>q[1]))}));
 function inBuilding(x,z){return buildings.some(b=>{
  if(x<b.minX-.3||x>b.maxX+.3||z<b.minZ-.3||z>b.maxZ+.3)return false;
  let inside=false;const p=b.p;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[i],q=p[j],dx=q[0]-a[0],dz=q[1]-a[1],l=Math.hypot(dx,dz);
   if(l>.01&&distance(x,z,{x:a[0],z:a[1],ux:dx/l,uz:dz/l,l})<.3)return true;
   if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])inside=!inside;
  }return inside;
 });}
 // Reuse UW's KAIST-derived closed-ring validator and the existing Ave
 // storefront travel-area policy (PR #139). A mapped cycle surface or
 // explicit pedestrian crossing/access/junction is not rack storage.
 // Ordinary sidewalk/plaza adjacency is intentionally still eligible.
 const travelAreas=[];
 for(const [items,areaTag] of [[list(world.areas),true],[list(world.roads),false]]){
  for(const feature of items){
   const t=feature?.tags||{},kind=areaTag?t['area:highway']:t.highway;
   if(!areaTag&&t.area!=='yes')continue;
   const reserved=kind==='cycleway'||['footway','pedestrian','path'].includes(kind)&&
    (t.bicycle==='designated'||['crossing','access_aisle'].includes(t.footway)||t.junction==='yes');
   if(!reserved||['bridge','tunnel','indoor'].some(k=>t[k]&&t[k]!=='no')||
      Number(t.layer||0)!==0||['underground','underwater','roof','rooftop'].includes(t.location)||
      !validParcelRing(feature?.points))continue;
   const p=feature.points.slice(0,-1);
   let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(const [x,z] of p){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
   travelAreas.push({p,minX,maxX,minZ,maxZ});
  }
 }
 function travelConflict(site){
  const margin=.18,radius=Math.hypot(site.halfLength,site.halfDepth)+margin;
  const {x,z}=site;
  return travelAreas.some(({p,minX,maxX,minZ,maxZ})=>{
   if(x+radius<minX||x-radius>maxX||z+radius<minZ||z-radius>maxZ)return false;
   let inside=false;
   for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[j],b=p[i];
    if(rackSegmentDistance(site,a,b)<=margin)return true;
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
   }
   return inside;
  });
 }
 const seen=new Set();
 for(const f of inventory.features){
  const a=f?.properties||{},id=String(a.UNITID||a.OBJECTID||''),p=f?.geometry?.coordinates;
  if(!id||a.CURRENT_STATUS!=='INSVC'||f?.geometry?.type!=='Point'||!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])){rejected.invalid++;continue;}
  if(seen.has(id)){rejected.duplicate++;continue;}seen.add(id);
  const x=(p[0]-lon)*scale,z=(lat-p[1])*110574;
  if(!Number.isFinite(x)||!Number.isFinite(z)){rejected.invalid++;continue;}
  // The shared width contract accepts carriageways up to 50 m. A wide
  // segment beyond the old 25 m centerline search can still intersect
  // the rack rectangle. Expand only its broad phase; keep exact clearance.
  const local=segments.filter(s=>distance(x,z,s)<=Math.max(25,s.width/2+Math.hypot(1.85,.344)+.18));
  const near=local.filter(s=>s.ave&&s.motor).sort((a,b)=>{
   const d=distance(x,z,a)-distance(x,z,b);
   // Stable geometric tie break at joints and overlapping named ways.
   // Do not change the nearest-road distance or the mapped inventory point.
   if(Math.abs(d)>1e-8)return d;
   return a.x-b.x||a.z-b.z||a.ux-b.ux||a.uz-b.uz||a.l-b.l||
    (String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);
  })[0];
  if(!near||distance(x,z,near)>18){rejected.offAve++;continue;}
  const cap=Number(a.RACK_CAPACITY),known=Number.isFinite(cap)&&cap>0?cap:null;
  // Pinned SNU rack is five hoops (3.7m wide). Do not substitute it for a two-space rack.
  const model=known!==null&&known>=8&&known<=12?'snu-five-hoop':'single-hoop';
  const halfLength=model==='snu-five-hoop'?1.85:.45,halfDepth=model==='snu-five-hoop'?.344:.07;
  // Local +X lies along the road; this is an inferred orientation, not surveyed.
  const yaw=Math.atan2(-near.uz,near.ux),points=[];
  for(const u of [-halfLength,0,halfLength])for(const v of [-halfDepth,0,halfDepth])points.push([x+near.ux*u-near.uz*v,z+near.uz*u+near.ux*v]);
  const footprint={x,z,yaw,halfLength,halfDepth};
  // The road strip uses the same centerline and width as before, but test its
  // entire capsule against the rectangle. For buildings test every mapped
  // boundary edge, plus center containment (a footprint wholly inside a ring).
  const radius=Math.hypot(halfLength,halfDepth)+.3;
  const buildingConflict=inBuilding(x,z)||buildings.some(b=>
   x+radius>=b.minX&&x-radius<=b.maxX&&z+radius>=b.minZ&&z-radius<=b.maxZ&&
   b.p.some((p,i)=>rackSegmentDistance(footprint,p,b.p[(i+1)%b.p.length])<=.3));
  const roadConflict=local.some(s=>rackSegmentDistance(footprint,[s.x,s.z],[s.x+s.ux*s.l,s.z+s.uz*s.l])<s.width/2+.18);
  // The wet callback exposes point samples, not polygon topology.
  if(buildingConflict||roadConflict||travelConflict(footprint)||points.some(([px,pz])=>wet(px,pz))){rejected.clearance++;continue;}
  if(treeConflict(footprint)){rejected.trees++;continue;}
  // Preserve distinct side-by-side mapped racks; use the actual oriented footprints.
  if(sites.some(s=>rackFootprintsOverlap(s,footprint,.25))){rejected.duplicate++;continue;}
  sites.push({id,x,z,yaw,model,capacity:known,modelType:a.MODEL_TYPE||null,roadId:near.id,halfLength,halfDepth,placement:'inventory point; inferred road-parallel orientation'});
 }
 return {sites,rejected};
}
// Fit a local support plane over the actual rack footprint using the shared DEM.
// The inventory point is never moved. The rigid rack follows the local grade;
// non-planar ground remains an approximation.
export function rackGrounding(s,height){
 const c=Math.cos(s.yaw),q=Math.sin(s.yaw),a=s.halfLength,b=s.halfDepth;
 if(!(a>0&&b>0))return null;
 const y=height(s.x,s.z);
 const sample=(u,v)=>height(s.x+c*u+q*v,s.z-q*u+c*v);
 const left=sample(-a,0),right=sample(a,0),back=sample(0,-b),front=sample(0,b);
 if(![y,left,right,back,front].every(Number.isFinite))return null;
 return {y,along:(right-left)/(2*a),across:(front-back)/(2*b)};
}
// Raise a rigid single hoop only enough to keep both actual tube endpoints
// above the sampled DEM. On a planar grade this adds zero; no X/Z is moved.
export function singleRackLift(s,height){
 const c=Math.cos(s.yaw),q=Math.sin(s.yaw),n=Math.hypot(1,s.along);
 let lift=0;
 for(const u of [-.4,.4]){
  const x=s.x+c*u/n,z=s.z-q*u/n,tip=s.y+s.along*u/n+.02;
  const ground=height(x,z);
  if(!Number.isFinite(ground))return null;
  lift=Math.max(lift,ground+.02-tip);
 }
 return lift;
}
// Base plates and short sleeves bridge the small gap between a rigid hoop
// and the actual DEM at each foot. No change to the inventory origin or yaw.
// Foot coordinates are the transformed tube endpoints, not a second estimate.
export function rackFootSupport(x,y,z,height){
 const ground=height(x,z);
 if(![x,y,z,ground].every(Number.isFinite))return null;
 // Reuse the rack's existing plane sampler at the actual 50 mm mount radius.
 // A plate follows its own local surface, independently of the rigid hoop.
 // If adjacent samples are unavailable, retain the previous flat mount;
 // the center itself must still be valid.
 const grade=rackGrounding({x,z,yaw:0,halfLength:.05,halfDepth:.05},height);
 const along=grade?.along??0,across=grade?.across??0;
 const n=Math.hypot(1,along,across);
 const plateNormal=[-along/n,1/n,-across/n];
 // The bottom plane, not the cylinder center, meets the sampled ground.
 // Preserve the mounting X/Z; the vertical sleeve bridges to the tube.
 // The DEM or sidewalk may change grade within the mount (triangle seam or
 // pavement edge). Sample the actual lower disk vertices, using the same
 // shortest-arc Y-to-normal rotation and ten-sided cylinder as paintRacks.
 // Translate vertically only; the sleeve still reaches the center ground.
 const [nx,ny,nz]=plateNormal,den=1+ny,baseY=ground+.012*n;
 let plateLift=0;
 // The center and rim alone can miss a raised sidewalk seam inside the
 // disk. Also sample the midpoints of its triangle-fan spokes. Keep the
 // same decagonal geometry, local orientation and inventory coordinates.
 const samples=[[0,0]];
 for(let i=0;i<10;i++){
  const theta=i*2*Math.PI/10,u=.05*Math.sin(theta),v=.05*Math.cos(theta);
  samples.push([u,v],[u*.5,v*.5]);
 }
 for(const [u,v] of samples){
  const px=x-.012*nx+(1-nx*nx/den)*u-nx*nz/den*v;
  const pz=z-.012*nz-nx*nz/den*u+(1-nz*nz/den)*v;
  const py=baseY-.012*ny-nx*u-nz*v;
  const surface=height(px,pz);
  if(Number.isFinite(surface))plateLift=Math.max(plateLift,surface-py);
 }
 const plateY=baseY+plateLift,top=Math.max(ground+.024*n+plateLift,y+.018);
 return {x,z,ground,plateY,plateNormal,plateLift,top,sleeveY:(ground+top)/2,sleeveHeight:top-ground};
}
// The pinned SNU CC0 rack footprint is 3.7 x 0.688 m (library.json).
export function rackFootprintsOverlap(a,b,margin=.1){
 const axes=r=>{const c=Math.cos(r.yaw),s=Math.sin(r.yaw);return [[c,-s],[s,c]];};
 const aa=axes(a),bb=axes(b),dx=b.x-a.x,dz=b.z-a.z;
 const radius=(r,rs,u)=>r.halfLength*Math.abs(rs[0][0]*u[0]+rs[0][1]*u[1])+r.halfDepth*Math.abs(rs[1][0]*u[0]+rs[1][1]*u[1]);
 return [...aa,...bb].every(u=>Math.abs(dx*u[0]+dz*u[1])<=radius(a,aa,u)+radius(b,bb,u)+margin);
}
export function replaceOverlappingGenericRacks(T,scene,rendered,asset){
 if(!rendered.length||!asset)return 0;
 // Match only the exact CC0 rack primitive(s) in the existing campus layer.
 // No shared generator changes; fail closed if its layout changes.
 const groups=scene.children.filter(g=>g.name==='SNU CC0 campus furniture');
 if(groups.length!==1)return 0;
 const group=groups[0],sources=[];
 asset.updateMatrixWorld(true);
 asset.traverse(o=>{if(o.isMesh&&o.geometry?.attributes?.position?.count)sources.push(o);});
 if(!sources.length)return 0;
 function sameAttribute(a,b){
  if(!a||!b)return a===b;
  if(a.count!==b.count||a.itemSize!==b.itemSize||a.normalized!==b.normalized)return false;
  for(let i=0;i<a.count;i++)for(let k=0;k<a.itemSize;k++){
   const getter=['getX','getY','getZ','getW'][k];
   if(!getter||a[getter](i)!==b[getter](i))return false;
  }
  return true;
 }
 function sameGeometry(a,b){
  return sameAttribute(a.attributes.position,b.attributes.position)&&
   sameAttribute(a.attributes.normal,b.attributes.normal)&&sameAttribute(a.index,b.index);
 }
 const pairs=[];
 for(const src of sources){
  const matches=group.children.filter(o=>o.isInstancedMesh&&!o.instanceColor&&sameGeometry(o.geometry,src.geometry));
  if(matches.length!==1||pairs.some(p=>p.mesh===matches[0]))return 0;
  pairs.push({mesh:matches[0],inverse:new T.Matrix4().copy(src.matrixWorld).invert()});
 }
 const n=pairs[0].mesh.count;
 if(!n||pairs.some(p=>p.mesh.count!==n))return 0;
 scene.updateMatrixWorld(true);
 const raw=new T.Matrix4(),placed=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3(),kept=[];
 const sites=[];
 // Shared generator stores placement * source matrix in the same slot order.
 // Verify matching origins and headings across primitives before touching any.
 for(let i=0;i<n;i++){
  let ref=null;
  for(const {mesh,inverse} of pairs){
   mesh.getMatrixAt(i,raw);
   placed.multiplyMatrices(mesh.matrixWorld,raw).multiply(inverse);
   placed.decompose(pos,q,scale);
   if(![pos.x,pos.y,pos.z,q.x,q.y,q.z,q.w,scale.x,scale.y,scale.z].every(Number.isFinite)||
      Math.abs(q.x)>1e-4||Math.abs(q.z)>1e-4||
      [scale.x,scale.y,scale.z].some(v=>Math.abs(v-1)>1e-4))return 0;
   const yaw=Math.atan2(-placed.elements[2],placed.elements[0]);
   const site={x:pos.x,z:pos.z,yaw,halfLength:1.85,halfDepth:.344};
   if(ref&&(Math.hypot(ref.x-site.x,ref.z-site.z)>1e-4||Math.abs(Math.sin((ref.yaw-site.yaw)/2))>1e-4))return 0;
   ref=site;
  }
  sites.push(ref);
 }
 for(let i=0;i<n;i++)if(!rendered.some(s=>rackFootprintsOverlap(s,sites[i])))kept.push(i);
 if(kept.length===n)return 0;
 for(const {mesh} of pairs){
  kept.forEach((old,i)=>{mesh.getMatrixAt(old,raw);mesh.setMatrixAt(i,raw);});
  mesh.count=kept.length;mesh.instanceMatrix.needsUpdate=true;
  mesh.computeBoundingBox();mesh.computeBoundingSphere();
 }
 return n-kept.length;
}
// Use the existing rendered sidewalk top rather than burying a rack's feet in
// the raised pavement. Raw USGS terrain remains the fallback off sidewalks.
// The shared street renderer emits these names; no duplicate road geometry,
// width inference, or change to Seattle coordinates is required.
export function rackSurfaceHeight(T,scene,terrainHeight){
 // Curb tops are part of the same shared renderer and can rise above the
 // adjacent walk at a corner or seam. Never sample unrelated road/roof meshes.
 const walks=scene.children.filter(o=>o.isMesh&&['DEM-draped street walk','Street walk','DEM-draped street curb','Street curb'].includes(o.name));
 if(!walks.length)return terrainHeight;
 scene.updateMatrixWorld(true);
 const ray=new T.Raycaster(),origin=new T.Vector3(),down=new T.Vector3(0,-1,0);
 ray.near=0;ray.far=.25;
 const cache=new Map();
 return (x,z)=>{
  const key=x+','+z;
  if(cache.has(key))return cache.get(key);
  const ground=terrainHeight(x,z);
  if(!Number.isFinite(ground))return ground;
  // Only the surface immediately above this DEM sample is eligible.
  ray.set(origin.set(x,ground+.25,z),down);
  const hits=ray.intersectObjects(walks,false);
  const y=hits.reduce((h,p)=>Number.isFinite(p.point.y)&&p.point.y<=ground+.25?Math.max(h,p.point.y):h,ground);
  cache.set(key,y);return y;
 };
}
// Ground the pinned rigid model using its actual lower GLB vertices. Reuse
// the same orthonormal frame as paintRacks; never move the inventory point.
export function rackModelLift(s,height,basePoints){
 const c=Math.cos(s.yaw),q=Math.sin(s.yaw),a=s.along,b=s.across;
 const tLen=Math.hypot(1,a),nLen=Math.hypot(1,a,b);
 const t=[c/tLen,a/tLen,-q/tLen];
 const n=[(-c*a-q*b)/nLen,1/nLen,(q*a-c*b)/nLen];
 const z=[t[1]*n[2]-t[2]*n[1],t[2]*n[0]-t[0]*n[2],t[0]*n[1]-t[1]*n[0]];
 let lift=0;
 for(const [u,v,w] of basePoints){
  const x=s.x+t[0]*u+n[0]*v+z[0]*w;
  const y=s.y+.02+t[1]*u+n[1]*v+z[1]*w;
  const zz=s.z+t[2]*u+n[2]*v+z[2]*w;
  const surface=height(x,zz);
  if(![surface,y].every(Number.isFinite))return null;
  lift=Math.max(lift,surface-y);
 }
 return lift;
}
export function paintRacks(T,scene,plan,height,asset=null){
 height=rackSurfaceHeight(T,scene,height);
 const group=new T.Group();group.name='The Ave SDOT bicycle racks';
 // Extract the lowest 25 mm of the original asset once, in its own root
 // coordinates, including every primitive's source transform.
 const basePoints=[];
 if(asset){
  asset.updateMatrixWorld(true);
  const v=new T.Vector3();let low=Infinity;
  asset.traverse(src=>{
   const p=src.isMesh&&src.geometry?.attributes?.position;
   if(!p)return;
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(src.matrixWorld);
    if([v.x,v.y,v.z].every(Number.isFinite)){
     basePoints.push([v.x,v.y,v.z]);low=Math.min(low,v.y);
    }
   }
  });
  for(let i=basePoints.length-1;i>=0;i--)if(basePoints[i][1]>low+.025)basePoints.splice(i,1);
 }
 // Sample the actual existing tube's lower 50 mm, including the rim around
 // each foot. Centerline endpoints alone miss narrow raised pavement seams.
 const curve=new T.CatmullRomCurve3([new T.Vector3(-.4,0,0),new T.Vector3(-.4,.58,0),new T.Vector3(-.3,.77,0),new T.Vector3(0,.82,0),new T.Vector3(.3,.77,0),new T.Vector3(.4,.58,0),new T.Vector3(.4,0,0)],false,'centripetal');
 const singleGeometry=new T.TubeGeometry(curve,24,.035,8,false);
 const singleBase=[],tube=singleGeometry.attributes.position;
 for(let i=0;i<tube.count;i++)if(tube.getY(i)<=.05)
  singleBase.push([tube.getX(i),tube.getY(i),tube.getZ(i)]);
 const valid=plan.sites.map(s=>{
  const g=rackGrounding(s,height);if(!g)return null;
  const row={...s,...g};
  const centerLift=s.model==='single-hoop'?singleRackLift(row,height):0;
  const rimLift=rackModelLift(row,height,s.model==='single-hoop'?singleBase:basePoints);
  if(centerLift===null||rimLift===null)return null;
  return {...row,lift:Math.max(centerLift,rimLift)};
 }).filter(Boolean);
 const single=valid.filter(s=>s.model==='single-hoop'),multi=valid.filter(s=>s.model==='snu-five-hoop');
 const dummy=new T.Object3D(),m=new T.Matrix4(),basis=new T.Matrix4();
 const tangent=new T.Vector3(),normal=new T.Vector3(),cross=new T.Vector3();
 const feet=[],foot=new T.Vector3();
 function batch(name,geometry,material,rows,offset=0,sourceMatrix=null){
  if(!rows.length)return;
  const mesh=new T.InstancedMesh(geometry,material,rows.length);mesh.name=name;
  rows.forEach((s,i)=>{dummy.position.set(s.x,s.y+offset+s.lift,s.z);const c=Math.cos(s.yaw),q=Math.sin(s.yaw);
   tangent.set(c,s.along,-q).normalize();
   normal.set(-c*s.along-q*s.across,1,q*s.along-c*s.across).normalize();
   cross.crossVectors(tangent,normal).normalize();
   basis.makeBasis(tangent,normal,cross);dummy.quaternion.setFromRotationMatrix(basis);dummy.updateMatrix();if(sourceMatrix){m.multiplyMatrices(dummy.matrix,sourceMatrix);mesh.setMatrixAt(i,m);}else mesh.setMatrixAt(i,dummy.matrix);
   if(name==='Original single hoop')for(const u of [-.4,.4]){
    foot.set(u,0,0).applyMatrix4(dummy.matrix);
    const support=rackFootSupport(foot.x,foot.y,foot.z,height);
    if(support)feet.push({...support,yaw:s.yaw});
   }
  });
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
 }
 // A single inverted-U loop is an original generic approximation; exact model unknown.
 const steel=new T.MeshStandardMaterial({color:0x687176,metalness:.7,roughness:.42});
 batch('Original single hoop',singleGeometry,steel,single,.02);
 if(!single.length)singleGeometry.dispose();
 // Illustrative steel surface mounts; their exact finish/fasteners are not surveyed.
 // Keep their radius within the planner's reserved single-hoop footprint.
 if(feet.length){
  const plate=new T.InstancedMesh(new T.CylinderGeometry(.05,.05,.024,10),steel,feet.length);
  plate.name='Single hoop ground plates';
  const sleeve=new T.InstancedMesh(new T.CylinderGeometry(.042,.042,1,10),steel,feet.length);
  sleeve.name='Single hoop ground sleeves';
  const o=new T.Object3D(),up=new T.Vector3(0,1,0),mountNormal=new T.Vector3();
  feet.forEach((f,i)=>{
   o.position.set(f.x,f.plateY,f.z);o.scale.set(1,1,1);
   o.quaternion.setFromUnitVectors(up,mountNormal.fromArray(f.plateNormal));
   o.updateMatrix();plate.setMatrixAt(i,o.matrix);
   o.position.y=f.sleeveY;o.scale.y=f.sleeveHeight;o.quaternion.identity();
   o.updateMatrix();sleeve.setMatrixAt(i,o.matrix);
  });
  for(const mesh of [plate,sleeve]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);}
 }

 let imported=0;
 if(asset&&multi.length){
  asset.updateMatrixWorld(true);
  asset.traverse(src=>{if(src.isMesh&&src.geometry?.attributes?.position?.count){batch('SNU CC0 five-hoop rack',src.geometry,src.material,multi,.02,src.matrixWorld);imported++;}});
 }
 const replacedGeneric=replaceOverlappingGenericRacks(T,scene,imported?[...single,...multi]:single,asset);
 group.userData={replacedGeneric,count:single.length+(imported?multi.length:0),single:single.length,snu:imported?multi.length:0,missingSnu:imported?0:multi.length,invalidGround:plan.sites.length-valid.length,groundPlates:feet.length,rejected:plan.rejected};
 scene.add(group);return group;
}
