import {streetVisualWidth,exteriorStreet} from '../../systems/streets.js';
import {validParcelRing} from '../../systems/landcover.js';
// SDOT signal assemblies identify signalized locations, not surveyed pole points.
// Original Seattle visual adapter; shared DEM and existing collision remain authoritative.
export function signalPlan(world,crossings,inventory,warnings={sites:[]},names={sites:[]}){
 const sites=[],rejected={invalid:0,noAssembly:0,noClearance:0};
 if(!Array.isArray(world?.origin)||!Array.isArray(inventory?.features))return {sites,rejected};
 const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
 const assemblies=[],ids=new Set();
 for(const f of inventory.features){
  const a=f.properties||{},id=String(a.UNITID||a.OBJECTID||''),g=f.geometry;
  if(!id||ids.has(id)||a.CURRENT_STATUS!=='INSVC'||a.INT_SIGNAL_TYPE_CD!=='CITY'||!['Point','MultiPoint'].includes(g?.type)){rejected.invalid++;continue;}
  const pts=(g.type==='Point'?[g.coordinates]:g.coordinates);
  if(!Array.isArray(pts)||!pts.length||!pts.every(p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite))){rejected.invalid++;continue;}
  ids.add(id);
  assemblies.push({id,points:pts.map(p=>[(p[0]-lon)*scale,(lat-p[1])*110574])});
 }
 // Keep placement clearance on the actual KAIST/SNU-derived UW road widths.
 const supported=/^(primary|secondary|tertiary|residential|unclassified|living_street|service|footway|path|pedestrian|cycleway|steps|track)(?:_link)?$/;
 const segments=[],areas=[];
 for(const r of world.roads||[]){
  const t=r?.tags||{},layer=String(t.layer??'0');
  if(!supported.test(t.highway)||!exteriorStreet(t)||!['bridge','tunnel','indoor'].every(k=>!t[k]||t[k]==='no')||!/^[+-]?\d+$/.test(layer)||Number(layer)!==0||['underground','underwater','roof','rooftop'].includes(t.location)||!Array.isArray(r.points))continue;
  // An OSM highway area is a surface, not a centerline. Reserve its actual
  // polygon and pole-radius clearance, using the shared KAIST-derived ring
  // validator (also used by UW's pedestrian area renderer). Never widen the
  // outline as if it were a way, and never block on a malformed open ring.
  if(t.area==='yes'){
   if(validParcelRing(r.points))areas.push(r.points);
   continue;
  }
  if(t.area&&t.area!=='no')continue;
  const width=streetVisualWidth(t);
  if(!Number.isFinite(width)||width<=0)continue;
  for(let i=1;i<r.points.length;i++){
   const a=r.points[i-1],b=r.points[i];
   const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
   if(!valid(a)||!valid(b))continue;
   const [x,z]=a,dx=b[0]-x,dz=b[1]-z,l=Math.hypot(dx,dz);
   if(Number.isFinite(l)&&l>=.001)segments.push({x,z,ux:dx/l,uz:dz/l,l,width});
  }
 }
 // The importer can also retain explicit OSM area:highway polygons in
 // world.areas instead of world.roads. Use the same ground and ring guards
 // as the closed road surfaces; ordinary landuse/parking parcels are not
 // carriageways and no synthetic centerline or pole relocation is needed.
 for(const a of Array.isArray(world.areas)?world.areas:[]){
  const t=a?.tags||{},layer=String(t.layer??'0');
  if(!supported.test(t['area:highway'])||!exteriorStreet(t)||
     !['bridge','tunnel','indoor'].every(k=>!t[k]||t[k]==='no')||
     !/^[+-]?\d+$/.test(layer)||Number(layer)!==0||
     ['underground','underwater','roof','rooftop'].includes(t.location)||
     !validParcelRing(a.points))continue;
  areas.push(a.points);
 }
 const distance=(x,z,s)=>{const u=Math.max(0,Math.min(s.l,(x-s.x)*s.ux+(z-s.z)*s.uz));return Math.hypot(x-s.x-u*s.ux,z-s.z-u*s.uz);};
 const ringBlocks=(x,z,p,margin)=>{
  let inside=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[i],q=p[j],dx=q[0]-a[0],dz=q[1]-a[1],l=Math.hypot(dx,dz);
   if(l>.01&&distance(x,z,{x:a[0],z:a[1],ux:dx/l,uz:dz/l,l})<margin)return true;
   if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
 };
 const inBuilding=(x,z)=>(world.buildings||[]).some(b=>ringBlocks(x,z,b.points||[],.6));
 const obstacles=[...(warnings.sites||[]),...(names.sites||[])];
 for(const c of crossings.sites||[]){
  if(![c.x,c.z,c.ux,c.uz,c.width,c.depth].every(Number.isFinite)||c.width<3||c.width>30||Math.abs(Math.hypot(c.ux,c.uz)-1)>.01){rejected.invalid++;continue;}
  const near=assemblies.map(a=>({id:a.id,d:Math.min(...a.points.map(p=>Math.hypot(p[0]-c.x,p[1]-c.z)))})).filter(a=>a.d<=22).sort((a,b)=>a.d-b.d);
  // Assembly points identify the intersection, never individual pole locations.
  if(!near.length||(near[1]&&near[1].d-near[0].d<4)){rejected.noAssembly++;continue;}
  for(const side of [-1,1]){
   let chosen=null;
   // Place at the far-side end of the crossing, with curb/path clearance.
   for(const extra of [.9,1.3,1.8]){
    const across=side*(c.width/2+extra),along=side*(c.depth/2+1.15);
    const x=c.x-c.uz*across+c.ux*along,z=c.z+c.ux*across+c.uz*along;
    if(segments.some(s=>distance(x,z,s)<s.width/2+.38)||areas.some(p=>ringBlocks(x,z,p,.38))||inBuilding(x,z)||obstacles.some(s=>Math.hypot(s.x-x,s.z-z)<1.2)||sites.some(s=>Math.hypot(s.x-x,s.z-z)<2.2))continue;
    chosen={id:c.id+':'+side,assemblyId:near[0].id,crossingId:c.id,x,z,roadName:c.roadName,armYaw:Math.atan2(c.uz*side,-c.ux*side),vehicleYaw:Math.atan2(-c.ux*side,-c.uz*side),pedYaw:Math.atan2(c.uz*side,-c.ux*side),sourceDistance:near[0].d,placement:'inferred curb-side visualization'};
    break;
   }
   if(chosen)sites.push(chosen);else rejected.noClearance++;
  }
 }
 return {sites,rejected};
}
// Keep the render and review on exactly the same accepted sites.
export function signalRenderPlan(plan,height){
 const sites=[];let rejectedTerrain=0,rejectedGeometry=0;
 for(const s of plan.sites){
  if(!s||![s.x,s.z,s.armYaw,s.vehicleYaw,s.pedYaw].every(Number.isFinite)){rejectedGeometry++;continue;}
  const base=height(s.x,s.z);
  if(!Number.isFinite(base)){rejectedTerrain++;continue;}
  sites.push({...s,base});
 }
 return {sites,rejectedTerrain,rejectedGeometry};
}
export function paintSignals(T,scene,plan,height){
 const {sites,rejectedTerrain,rejectedGeometry}=signalRenderPlan(plan,height);
 const group=new T.Group();group.name='U District SDOT signalized crossing props';group.userData={count:sites.length,planned:plan.sites.length,rejectedTerrain,rejectedGeometry,renderedIds:sites.map(s=>s.id),rejected:plan.rejected,placement:'inferred; no live phase'};
 if(!sites.length){scene.add(group);return group;}
 const batches=new Map(),dummy=new T.Object3D();
 const part=(key,geo,color,x,y,z,yaw=0,metalness=.1)=>{
  if(!batches.has(key))batches.set(key,{geo:geo(),mat:new T.MeshStandardMaterial({color,metalness,roughness:.65}),rows:[]});
  batches.get(key).rows.push([x,y,z,yaw]);
 };
 const box=(w,h,d)=>()=>new T.BoxGeometry(w,h,d);
 const offset=(s,yaw,d)=>[s.x+Math.sin(yaw)*d,s.z+Math.cos(yaw)*d];
 for(const s of sites){
  const base=s.base;
  // A single lathed footing and tapered mast replaces the bare cylinder.
  // Bury the footing 0.20 m below the sampled grade to reduce visible gaps
  // on slopes; the flange stays within the existing 0.38 m clearance.
  // Dimensions are illustrative, not surveyed SDOT foundation dimensions.
  part('pole',()=>new T.LatheGeometry([
   [0,-3.0],[.23,-3.0],[.23,-2.71],[.18,-2.71],
   [.18,-2.58],[.148,-2.58],[.105,2.8],[0,2.8]
  ].map(([r,y])=>new T.Vector2(r,y)),12),0x858e8e,s.x,base+2.8,s.z,0,.65);
  const arm=offset(s,s.armYaw,1.25),head=offset(s,s.armYaw,2.35);
  // Tapered round mast arm: thick at the pole, narrow at the signal head.
  // Rotate the cylinder axis to +Z, retaining the previous center and span.
  part('arm',()=>new T.CylinderGeometry(.045,.09,2.5,12).rotateX(Math.PI/2),0x858e8e,arm[0],base+5.35,arm[1],s.armYaw,.65);
  part('housing',box(.38,1.04,.24),0x24282b,head[0],base+4.88,head[1],s.vehicleYaw);
  // Recessed flat lenses and open, dark visors replace the protruding
  // spherical bulbs. Approximate hardware, not a surveyed SDOT head model.
  // Cylinder axis +Y is rotated to the same +Z facing as the housing.
  // The 240-degree arc shades the top and sides; leave the lower 120
  // degrees open so the lens is not hidden from street-level viewpoints.
  for(const [i,color] of [0x792724,0x866324,0x245d3e].entries()){
   const lensX=head[0]+Math.sin(s.vehicleYaw)*.138,lensZ=head[1]+Math.cos(s.vehicleYaw)*.138;
   const hoodX=head[0]+Math.sin(s.vehicleYaw)*.21,hoodZ=head[1]+Math.cos(s.vehicleYaw)*.21;
   const y=base+5.18-i*.30;
   part('lens'+i,()=>new T.CylinderGeometry(.125,.125,.034,16).rotateX(Math.PI/2),color,lensX,y,lensZ,s.vehicleYaw);
   part('visor',()=>new T.CylinderGeometry(.145,.145,.18,16,1,true,Math.PI/3,4*Math.PI/3).rotateX(Math.PI/2),0x202427,hoodX,y,hoodZ,s.vehicleYaw);
  }
  const ped=offset(s,s.pedYaw,.19);
  part('ped',box(.34,.43,.23),0x262b2e,ped[0],base+2.45,ped[1],s.pedYaw);
  const face=offset(s,s.pedYaw,.315);
  // Two dark, unlit optical windows and the housing's central divider.
  // This is an illustrative pedestrian head, not a live WALK indication
  // or a claim about the installed SDOT model. Share one existing batch.
  for(const dy of [-.09,.09]){
   part('pedFace',box(.28,.14,.025),0x353b3e,face[0],base+2.45+dy,face[1],s.pedYaw);
  }
 }
 for(const [name,b] of batches){
  if(name==='visor')b.mat.side=T.DoubleSide;
  const m=new T.InstancedMesh(b.geo,b.mat,b.rows.length);m.name=name;
  b.rows.forEach(([x,y,z,yaw],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,yaw,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);
 }
 scene.add(group);return group;
}
