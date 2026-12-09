// SDOT mapped detectable warning surfaces. Original geometry; no inferred ramp cut or changed collision.
import {terrainClip} from '../../systems/landcover.js';
import {appendStreetTriangles} from '../../systems/streets.js';

export function warningPlan(world,crossings,inventory){
 const out=[],rejected={invalid:0,unmatched:0,ambiguous:0,duplicate:0};
 if(!Array.isArray(world?.origin)||!Array.isArray(inventory?.features))return {sites:out,rejected};
 const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180),ids=new Set();
 const code=v=>String(v??'').trim().toUpperCase();
 const colors={YELLOW:0xe7b731,YEL:0xe7b731,YLW:0xe7b731,Y:0xe7b731,'FL-YLW':0xece53c,RED:0x994a3d,BLACK:0x363636,BLK:0x363636,GRAY:0x777777,GREY:0x777777,GRY:0x777777,WHT:0xe2dfd6,BRN:0x735442,BLU:0x456989,GRN:0x52754b,ORG:0xd78139,AMBER:0xd8a342};
 const directions={N:[0,-1],NE:[1,-1],E:[1,0],SE:[1,1],S:[0,1],SW:[-1,1],W:[-1,0],NW:[-1,-1]};
 for(const f of inventory.features){
  const a=f.properties||{},p=f.geometry?.coordinates,id=String(a.UNITID||a.OBJECTID||'');
  if(!id||f.geometry?.type!=='Point'||!Array.isArray(p)||p.length<2||!p.slice(0,2).every(Number.isFinite)||code(a.CURRENT_STATUS)!=='INSVC'||code(a.CATEGORY)!=='SINGLE'||!['Y','YES'].includes(code(a.DETWARN_EXISTS))){rejected.invalid++;continue;}
  if(ids.has(id)){rejected.duplicate++;continue;}ids.add(id);
  const x=(p[0]-lon)*scale,z=(lat-p[1])*110574;
  // SDOT direction is the pedestrian's direction when leaving the sidewalk.
  // Its width field is in inches; only credible positive widths are used.
  const directionCode=code(a.DIRECTION),dir=directions[directionCode];
  const inches=Number(a.RAMP_WIDTH),measuredWidth=Number.isFinite(inches)&&inches>=24&&inches<=144;
  const width=measuredWidth?inches*.0254:1.22;
  const candidates=[];
  for(const s of crossings.sites||[]){
   const dx=x-s.x,dz=z-s.z,across=-s.uz*dx+s.ux*dz,along=s.ux*dx+s.uz*dz;
   const delta=Math.abs(across)-s.width/2;
   if(Math.abs(along)>Math.min(1.25,s.depth/2)||delta<.32||delta>2.25)continue;
   // Reject known directions pointing away from or along the carriageway.
   const side=Math.sign(across);
   if(dir&&(-side*(-s.uz*dir[0]+s.ux*dir[1]))/Math.hypot(...dir)<.64)continue;
   // Width should fit the crossing, with 0.5 m tolerance for point/OSM uncertainty.
   if(measuredWidth&&Math.abs(along)+width/2>s.depth/2+.5)continue;
   candidates.push({s,d:Math.hypot(delta,along),side:Math.sign(across)});
  }
  candidates.sort((a,b)=>a.d-b.d);
  if(!candidates.length){rejected.unmatched++;continue;}
  if(candidates[1]&&candidates[1].d-candidates[0].d<.75){rejected.ambiguous++;continue;}
  const {s,side}=candidates[0];
  if(out.some(r=>Math.hypot(r.x-x,r.z-z)<.55)){rejected.duplicate++;continue;}
  const colorCode=code(a.DETWARN_COLOR);
  out.push({id,x,z,ux:s.ux,uz:s.uz,side,crossingId:s.id,roadId:s.roadId,roadName:s.roadName,width,widthSource:measuredWidth?'SDOT ramp width (inches)':'illustrative fallback',directionCode,depth:.61,color:colors[colorCode]??0x88837a,colorCode});
 }
 return {sites:out,rejected};
}

export function warningGeometry(s,height,ground=null){
 // Reject an entire panel if any of its DEM samples is invalid. A single
 // NaN otherwise poisons the bounding sphere of every panel in its color batch.
 if(!s||![s.x,s.z,s.ux,s.uz,s.width,s.depth].every(Number.isFinite)||
    s.width<.5||s.width>4||s.depth<.1||s.depth>2||
    Math.abs(Math.hypot(s.ux,s.uz)-1)>1e-6)return null;
 const panel=[],panelIndex=[],domes=[],domeIndex=[];
 let valid=true;
 const world=(u,v,h)=>{
  const x=s.x+s.ux*u-s.uz*v,z=s.z+s.uz*u+s.ux*v,y=height(x,z);
  if(!Number.isFinite(y)||![x,y+.14+h,z].every(n=>Number.isFinite(Math.fround(n))))valid=false;
  return [x,y+.14+h,z];
 };
 // Reuse the shared DEM triangle clipper for the panel backing. Vertex-only
 // tessellation can bridge a sharp DEM crease, leaving the small domes buried
 // or detached. Keep the exact inventory center, orientation and footprint.
 const gp=ground?.attributes?.position;
 if(gp){
  const bounds=[gp.getX(0),gp.getZ(0),gp.getX(gp.count-1),gp.getZ(gp.count-1)];
  const corner=(u,v)=>[s.x+s.ux*u-s.uz*v,s.z+s.uz*u+s.ux*v];
  const ring=[corner(-s.width/2,-s.depth/2),corner(s.width/2,-s.depth/2),
    corner(s.width/2,s.depth/2),corner(-s.width/2,s.depth/2)];
  if(!bounds.every(Number.isFinite)||ring.some(([x,z])=>x<bounds[0]||x>bounds[2]||z<bounds[1]||z>bounds[3]))return null;
  const dest={position:panel,uv:[],index:panelIndex};
  appendStreetTriangles(dest,ring,height,.14,terrainClip(bounds,ground));
  if(!panelIndex.length||!panel.every(n=>Number.isFinite(Math.fround(n))))return null;
 }else{
  // Backward-compatible height-only API for callers without terrain geometry.
  const nx=Math.ceil(s.width/.2),nz=Math.ceil(s.depth/.2);
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)panel.push(...world(-s.width/2+i*s.width/nx,-s.depth/2+j*s.depth/nz,0));
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*(nx+1)+i;panelIndex.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);}
 }
 // Truncated domes, batched; no individual meshes or additional colliders.
 const spacing=.061,nU=Math.floor(s.width/spacing),nV=Math.floor(s.depth/spacing),sides=6;
 for(let j=0;j<nV;j++)for(let i=0;i<nU;i++){
  const u=(i-(nU-1)/2)*spacing,v=(j-(nV-1)/2)*spacing,base=domes.length/3;
  for(let ring=0;ring<2;ring++)for(let k=0;k<sides;k++){const angle=k*2*Math.PI/sides,r=ring?.008:.013;domes.push(...world(u+Math.cos(angle)*r,v+Math.sin(angle)*r,ring?.005:0));}
  for(let k=0;k<sides;k++){const n=(k+1)%sides;domeIndex.push(base+k,base+k+sides,base+n,base+n,base+k+sides,base+n+sides);}
  for(let k=1;k<sides-1;k++)domeIndex.push(base+sides,base+sides+k+1,base+sides+k);
 }
 return valid?{panel,panelIndex,domes,domeIndex}:null;
}

export function paintWarnings(T,scene,plan,height,ground=null){
 const group=new T.Group();group.name='SDOT mapped detectable warning panels';group.userData={count:0,planned:plan.sites.length,rejectedTerrainOrGeometry:0,renderedIds:[],rejected:plan.rejected,source:'City of Seattle SDOT Curb Ramps'};
 const bins=new Map();
 for(const s of plan.sites){const g=warningGeometry(s,height,ground);
  if(!g){group.userData.rejectedTerrainOrGeometry++;continue;}
  let b=bins.get(s.color);if(!b){b={p:[],i:[],d:[],di:[]};bins.set(s.color,b);}
  group.userData.count++;group.userData.renderedIds.push(s.id);
  const bp=b.p.length/3,bd=b.d.length/3;
  for(const v of g.panel)b.p.push(v);for(const v of g.panelIndex)b.i.push(v+bp);
  for(const v of g.domes)b.d.push(v);for(const v of g.domeIndex)b.di.push(v+bd);
 }
 for(const [color,b] of bins)for(const [p,i,c] of [[b.p,b.i,color],[b.d,b.di,color]]){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(i);geo.computeVertexNormals();geo.computeBoundingSphere();
  group.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.9,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})));
 }
 scene.add(group);return group;
}
