import {streetVisualWidth,exteriorStreet} from '../../systems/streets.js';
import {validParcelRing} from '../../systems/landcover.js';
// SDOT street-name signs: actual point, text and facing, never inferred poles
// at intersections. The SNU streetscape.js sign front convention (+Z) and
// canvas-lettering approach are retained; geometry and US data are new.
const headings={N:Math.PI,NE:3*Math.PI/4,E:Math.PI/2,SE:Math.PI/4,S:0,SW:-Math.PI/4,W:-Math.PI/2,NW:-3*Math.PI/4};
// Keep placement clearance on the actual KAIST/SNU-derived UW road widths.
const supported=/^(primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
export function streetNamePlan(world,inventory){
 const sites=[],rejected={invalid:0,duplicate:0,offStreet:0};
 if(!Array.isArray(world?.origin)||!Array.isArray(inventory?.features))return {sites,rejected};
 const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180),ids=new Set(),segments=[],areas=[];
 for(const r of world.roads||[]){
  const t=r?.tags||{},layer=String(t.layer??'0');
  if(!supported.test(t.highway)||!exteriorStreet(t)||!['bridge','tunnel','indoor'].every(k=>!t[k]||t[k]==='no')||!/^[+-]?\d+$/.test(layer)||Number(layer)!==0||['underground','underwater','roof','rooftop'].includes(t.location)||!Array.isArray(r.points))continue;
  // Ground-level motor areas are actual OSM polygons, not wide centerlines.
  // Keep mapped sign points off these surfaces without moving them or treating
  // pedestrian plazas as carriageways. Reuse UW's shared ring validator.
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
   if(Number.isFinite(l)&&l>=.001)segments.push({x,z,dx:dx/l,dz:dz/l,l,width,roadId:r.id});
  }
 }
 // SDOT signs must also avoid explicit carriageway polygons retained by the
 // importer in world.areas. Match the existing district signal adapter's
 // grade/ring guards, but reserve only motor surfaces for street-name signs.
 for(const a of Array.isArray(world.areas)?world.areas:[]){
  const t=a?.tags||{},layer=String(t.layer??'0');
  if(!supported.test(t['area:highway'])||!exteriorStreet(t)||
     !['bridge','tunnel','indoor'].every(k=>!t[k]||t[k]==='no')||
     !/^[+-]?\d+$/.test(layer)||Number(layer)!==0||
     ['underground','underwater','roof','rooftop'].includes(t.location)||
     !validParcelRing(a.points))continue;
  areas.push(a.points);
 }
 // Same curb clearance as the centerline rule; concave rings retain their notches.
 const areaBlocks=(x,z,ring)=>{
  let inside=false;
  for(let i=1;i<ring.length;i++){
   const [ax,az]=ring[i-1],[bx,bz]=ring[i],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);
   if(l>0){const ux=dx/l,uz=dz/l,u=Math.max(0,Math.min(l,(x-ax)*ux+(z-az)*uz));
    if(Math.hypot(x-ax-u*ux,z-az-u*uz)<.15)return true;
   }
   if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }
  return inside;
 };
 for(const f of inventory.features){
  const a=f.properties||{},p=f.geometry?.coordinates,id=String(a.UNITID||a.OBJECTID||'');
  const text=String(a.TEXT||'').trim().replace(/\s+/g,' '),face=String(a.FACING||'').trim().toUpperCase();
  if(!id||a.CATEGORY!=='SNS'||a.CURRENT_STATUS!=='INSVC'||!text||text.length>80||!Object.hasOwn(headings,face)||f.geometry?.type!=='Point'||!Array.isArray(p)||p.length<2||!p.slice(0,2).every(Number.isFinite)){rejected.invalid++;continue;}
  if(ids.has(id)){rejected.duplicate++;continue;}ids.add(id);
  const x=(p[0]-lon)*scale,z=(lat-p[1])*110574;
  let road=null,clearance=Infinity;
  for(const s of segments){
   const u=Math.max(0,Math.min(s.l,(x-s.x)*s.dx+(z-s.z)*s.dz)),d=Math.hypot(x-s.x-u*s.dx,z-s.z-u*s.dz)-s.width/2;
   if(d<clearance){clearance=d;road=s;}
  }
  // Reject points inside any mapped carriageway, or far from the road.
  // The inventory is a block-face event, not a surveyed pole footprint.
  if(!road||clearance<.15||clearance>7||areas.some(r=>areaBlocks(x,z,r))){rejected.offStreet++;continue;}
  if(sites.some(s=>s.text===text&&s.face===face&&Math.hypot(s.x-x,s.z-z)<.35)){rejected.duplicate++;continue;}
  const size=String(a.SIGNSZ||'').match(/^\s*(\d{1,3})\s*[xX]\s*(\d{1,3})\s*$/);
  const dims=size?size.slice(1).map(Number).sort((a,b)=>b-a):[];
  const measured=dims.length===2&&dims[0]>=18&&dims[0]<=72&&dims[1]>=4&&dims[1]<=24;
  sites.push({id,x,z,text,face,yaw:headings[face],roadId:road.roadId,width:measured?dims[0]*.0254:Math.min(1.25,Math.max(.65,text.length*.057)),panelHeight:measured?dims[1]*.0254:.20,measuredSize:measured,support:String(a.SUPPORTID||'')});
 }
 return {sites,rejected};
}
// Illustrative 12 mm metal blade mounted just outside the existing pole.
// Retain the SDOT anchor and front direction; do not mirror the legend.
const bladeDepth=.012,bladeCenter=.044,faceOffset=bladeCenter+bladeDepth/2+.001;
export function signPanelVertices(site,height,offset=0){
 const y=site.mountY??(height(site.x,site.z)+2.6),c=Math.cos(site.yaw),s=Math.sin(site.yaw),w=site.width/2,h=site.panelHeight/2;
 return [-w,-h,w,-h,w,h,-w,h].reduce((out,v,i,a)=>i%2?out:[...out,site.x+c*v+s*offset,y+a[i+1],site.z-s*v+c*offset],[]);
}
// Use one sampled DEM datum for both the support and the panel. A missing
// height must not create NaN instance transforms or poison atlas bounds.
// SDOT support IDs may be reused at separated block-face points; check all
// accepted supports for the same ID, not only the last encountered point.
export function streetNameRenderPlan(plan,height){
 const sites=[],poles=[],brackets=[],poleKeys=new Map();
 let rejectedTerrain=0,rejectedGeometry=0;
 for(const s of plan.sites){
  if(!s||![s.x,s.z,s.yaw,s.width,s.panelHeight].every(Number.isFinite)||
     s.width<=0||s.panelHeight<=0){rejectedGeometry++;continue;}
  const base=height(s.x,s.z);
  if(!Number.isFinite(base)||!Number.isFinite(Math.fround(base+2.6))){rejectedTerrain++;continue;}
  // Co-located records on the same support lack surveyed mounting levels.
  // Use illustrative vertical tiers without changing anchors or headings.
  const key=s.support?'support:'+s.support:'sign:'+s.id;
  const prior=poleKeys.get(key)||[];
  const pole=prior.find(p=>Math.hypot(p.x-s.x,p.z-s.z)<=.4);
  const mountY=Math.max(base+2.6,pole?pole.stackTop+.04+s.panelHeight/2:-Infinity);
  const stackTop=mountY+s.panelHeight/2;
  const poleHeight=mountY-(pole?.base??base);
  const site={...s,base,mountY};
  if(![mountY,stackTop,poleHeight].every(n=>Number.isFinite(Math.fround(n)))||poleHeight<=0){
   rejectedGeometry++;continue;
  }
  // Three.js stores both atlas vertices and instance matrices in Float32.
  // Reject an invalid panel before allocating its pole or atlas slot.
  if(![s.x,s.z,...signPanelVertices(site,()=>base,faceOffset)].every(n=>Number.isFinite(Math.fround(n)))){
   rejectedGeometry++;continue;
  }
  // Nearby SDOT records sharing a support can have distinct mapped points.
  // Keep the blade at its recorded anchor and bridge the visual gap with
  // an illustrative metal mounting arm, rather than moving the pole or sign.
  if(pole){
   const dx=s.x-pole.x+Math.sin(s.yaw)*bladeCenter;
   const dz=s.z-pole.z+Math.cos(s.yaw)*bladeCenter;
   const length=Math.hypot(dx,dz);
   if(length>.06)brackets.push({x:pole.x+dx/2,z:pole.z+dz/2,y:mountY,
    yaw:Math.atan2(dx,dz),length:length+.025});
  }
  sites.push(site);
  if(pole){
   pole.stackTop=stackTop;
   pole.poleHeight=Math.max(pole.poleHeight,poleHeight);
  }else{
   const support={...site,stackTop,poleHeight};
   poles.push(support);prior.push(support);poleKeys.set(key,prior);
  }
 }
 return {sites,poles,brackets,rejectedTerrain,rejectedGeometry};
}
export function paintStreetNames(T,scene,plan,height,canvasFactory=()=>document.createElement('canvas')){
 const {sites,poles,brackets,rejectedTerrain,rejectedGeometry}=streetNameRenderPlan(plan,height);
 const group=new T.Group();group.name='U District SDOT street-name signs';group.userData={count:sites.length,planned:plan.sites.length,poleCount:poles.length,bracketCount:brackets.length,rejectedTerrain,rejectedGeometry,renderedIds:sites.map(s=>s.id),rejected:plan.rejected};
 if(!sites.length){scene.add(group);return group;}
 // One atlas per 128 panels; one pole batch, one metal blade batch, one face batch per atlas, and an optional mounting-arm batch.
 const pm=new T.InstancedMesh(new T.CylinderGeometry(.037,.045,2.6,8),new T.MeshStandardMaterial({color:0x79878b,metalness:.65,roughness:.58}),poles.length),o=new T.Object3D();
 // Extend the existing tapered support below the DEM, as in UW's signal mast.
 // Keep the blade mounting level and mapped support anchor unchanged. The
 // 0.12 m visual embedment is not a surveyed SDOT foundation dimension.
 poles.forEach((s,i)=>{
  const embed=.12,length=s.poleHeight+embed;
  o.position.set(s.x,s.base+(s.poleHeight-embed)/2,s.z);
  o.scale.set(1,length/2.6,1);o.updateMatrix();pm.setMatrixAt(i,o.matrix);
 });pm.instanceMatrix.needsUpdate=true;pm.computeBoundingSphere();group.add(pm);
 // Solid backing and edges remain visible from the reverse side. Keep the
 // legend clear of both the metal and the pole to avoid z-fighting.
 const blades=new T.InstancedMesh(new T.BoxGeometry(1,1,bladeDepth),new T.MeshStandardMaterial({color:0x929b9d,metalness:.55,roughness:.55}),sites.length);
 blades.name='SDOT street-name metal blades';
 sites.forEach((s,i)=>{
  o.position.set(s.x+Math.sin(s.yaw)*bladeCenter,s.mountY,s.z+Math.cos(s.yaw)*bladeCenter);
  o.rotation.set(0,s.yaw,0);o.scale.set(s.width,s.panelHeight,1);
  o.updateMatrix();blades.setMatrixAt(i,o.matrix);
 });
 blades.instanceMatrix.needsUpdate=true;blades.computeBoundingSphere();group.add(blades);
 for(let start=0;start<sites.length;start+=128){
  const rows=sites.slice(start,start+128),cv=canvasFactory();cv.width=2048;cv.height=2048;const ctx=cv.getContext('2d'),p=[],uv=[],idx=[];
  // Opaque, matching green in every gutter and unused slot keeps filtered
  // samples from mixing with transparent black, especially on a sparse page.
  // Preserve the existing mipmaps, UV inset and physical-aspect lettering.
  ctx.fillStyle='#205b46';ctx.fillRect(0,0,cv.width,cv.height);
  rows.forEach((s,i)=>{
   const col=i%4,row=Math.floor(i/4),x=col*512,y=row*64;
   // The fixed atlas slot is wider than many real SDOT blades. Draw the
   // legend and border in a physical-aspect layout, then stretch into the
   // slot; the mesh UV mapping cancels this stretch. The admitted inventory
   // sizes have aspect ratios from 1 to 18 (fallbacks also fit this range).
   const layoutWidth=60*Math.max(1,Math.min(18,s.width/s.panelHeight));
   ctx.save();
   ctx.translate(x+256,y+32);ctx.scale(508/layoutWidth,1);
   ctx.strokeStyle='#f0f2ed';ctx.lineWidth=2;
   ctx.strokeRect(-layoutWidth/2+3,-27,layoutWidth-6,54);
   ctx.font='bold 36px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffffff';
   ctx.fillText(s.text,0,0,layoutWidth-12);
   ctx.restore();
   const base=p.length/3;p.push(...signPanelVertices(s,()=>s.base,faceOffset));const u0=(x+2)/2048,u1=(x+510)/2048,v0=1-(y+62)/2048,v1=1-(y+2)/2048;
   uv.push(u0,v0,u1,v0,u1,v1,u0,v1);idx.push(base,base+1,base+2,base,base+2,base+3);
  });
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  group.add(new T.Mesh(geo,new T.MeshStandardMaterial({map:tex,roughness:.85,side:T.FrontSide})));
 }
 // One optional batch connects off-center blades to their shared pole.
 if(brackets.length){
  const arms=new T.InstancedMesh(new T.BoxGeometry(.035,.035,1),pm.material,brackets.length);
  arms.name='SDOT street-name mounting arms';
  brackets.forEach((b,i)=>{
   o.position.set(b.x,b.y,b.z);o.rotation.set(0,b.yaw,0);o.scale.set(1,1,b.length);
   o.updateMatrix();arms.setMatrixAt(i,o.matrix);
  });
  arms.instanceMatrix.needsUpdate=true;arms.computeBoundingSphere();group.add(arms);
 }
 scene.add(group);return group;
}
