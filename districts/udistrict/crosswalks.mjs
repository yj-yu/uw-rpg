// SDOT point inventory + mapped OSM road alignment. Only painted markings,
// no new colliders or road topology. Geometry is illustrative, not a survey.
// Use the existing KAIST/SNU-derived UW pavement width, including OSM units.
import {terrainClip} from '../../systems/landcover.js';
import * as streets from '../../systems/streets.js';
const {streetVisualWidth,exteriorStreet,appendStreetTriangles}=streets;
// Main now exports the KAIST-derived dense path guard. Keep the older
// district branch usable until integration, with the same strict contract.
export const validStreetPath=streets.validStreetPath??(points=>{
 if(!Array.isArray(points)||points.length<2)return false;
 for(const p of points)if(!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))return false;
 return true;
});
const motor=/^(primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
export function crosswalkPlan(world,inventory){
 if(!Array.isArray(world?.origin)||world.origin.length!==2||!world.origin.every(Number.isFinite)||!Array.isArray(inventory?.features))return {sites:[],rejected:0};
 const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
 const segments=[];
 for(const road of Array.isArray(world.roads)?world.roads:[]){
  const t=road?.tags||{},layer=String(t.layer??'0');
  if(!motor.test(t.highway)||!exteriorStreet(t)||!['bridge','tunnel','indoor','area'].every(k=>!t[k]||t[k]==='no')||!/^[+-]?\d+$/.test(layer)||Number(layer)!==0||['underground','underwater','roof','rooftop'].includes(t.location)||!validStreetPath(road.points))continue;
  const w=streetVisualWidth(t);
  if(!Number.isFinite(w)||w<3||w>30)continue;
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i];
   const [x,z]=a,dx=b[0]-x,dz=b[1]-z,l=Math.hypot(dx,dz);
   if(Number.isFinite(l)&&l>=.5)segments.push({x,z,ux:dx/l,uz:dz/l,l,w,id:road.id,name:t.name||''});
  }
 }
 const sites=[],ids=new Set();let rejected=0;
 for(const f of inventory.features){
  const a=f?.properties||{},p=f?.geometry?.coordinates,id=String(a.UNITID||a.OBJECTID||'');
  if(!id||ids.has(id)||f?.geometry?.type!=='Point'||!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||!['XWK','XWK-STBR'].includes(a.CATEGORY)||a.CURRENT_STATUS!=='INSVC'){rejected++;continue;}
  ids.add(id);const px=(p[0]-lon)*scale,pz=(lat-p[1])*110574;
  const approach=String(a.APPROACH||'').toUpperCase(),ns=/^(N|S|NB|SB)$/.test(approach),ew=/^(E|W|EB|WB)$/.test(approach);
  const candidates=[];
  for(const s of segments){if(ns&&Math.abs(s.uz)<.75||ew&&Math.abs(s.ux)<.75)continue;
   const t=Math.max(0,Math.min(s.l,(px-s.x)*s.ux+(pz-s.z)*s.uz)),x=s.x+t*s.ux,z=s.z+t*s.uz,d=Math.hypot(px-x,pz-z);
   if(d<=Math.min(4,s.w/2+.5))candidates.push({...s,x,z,d});
  }
  candidates.sort((a,b)=>a.d-b.d);const s=candidates[0];
  // Reject ambiguous perpendicular roads at intersections, not parallel duplicates.
  if(!s||candidates.some(q=>q.d<s.d+1.2&&Math.abs(q.ux*s.ux+q.uz*s.uz)<.8)){rejected++;continue;}
  if(sites.some(q=>Math.hypot(q.x-s.x,q.z-s.z)<1.2)){rejected++;continue;}
  const depth=3; // inventory WIDTH units are not documented here; use a conservative render approximation.
  const mark=String(a.MARKING_TYPE||'').trim().toUpperCase();
  sites.push({id,x:s.x,z:s.z,ux:s.ux,uz:s.uz,width:s.w,depth,roadId:s.id,roadName:s.name,style:mark==='LADER'||mark==='LADDER'?'ladder':/ZEBRA|CONTINENTAL|HIGH VIS|HV/.test(mark)?'bars':'edges',sourcePoint:[px,pz],mark});
 }
 return {sites,rejected};
}
// SDOT's inventory uses LADER and PARSL, not the English display labels.
// Two transverse edge lines plus longitudinal rungs form a Seattle ladder.
// Dimensions are render approximations, not measured paint polygons.
export function markingRectangles(s){
 const w=s.width-.22,l=s.depth,edge=.15,out=[];
 if(!Number.isFinite(w)||!Number.isFinite(l)||w<=0||l<=edge*2)return out;
 if(s.style==='ladder'||s.style==='edges'){
  for(const side of [-1,1])out.push({across:0,along:side*(l-edge)/2,w,l:edge});
 }
 if(s.style==='ladder'||s.style==='bars'){
  const spacing=1.52,bar=Math.min(.61,w*.22),n=Math.floor((w-bar)/2/spacing);
  for(let j=-n;j<=n;j++)out.push({across:j*spacing,along:0,w:bar,l:s.style==='ladder'?l-edge*2:l});
 }
 return out;
}
// Prefer a single existing shared OSM paint layer when a *complete* mapped
// straight footway crossing agrees with the SDOT position, span and style.
// Do not infer a crossing from an ordinary footway, merge divided roads,
// suppress special markings, or remove navigation geometry. This is opt-in:
// callers must pass only the roads actually painted by the shared renderer.
export function mappedPaintMatch(s,roads){
 const styles={ladder:'ladder',bars:'zebra',edges:'lines'};
 if(!styles[s.style]||!Array.isArray(roads))return false;
 return roads.some(r=>{
  const t=r?.tags||{},mark=t['crossing:markings']||(t.crossing==='zebra'?'zebra':null);
  if(t.highway!=='footway'||t.footway!=='crossing'||mark!==styles[s.style]||
     !exteriorStreet(t)||!['bridge','tunnel','indoor','area','covered'].every(k=>!t[k]||t[k]==='no')||
     !/^[+-]?0+$/.test(String(t.layer??'0'))||['underground','underwater','roof','rooftop'].includes(t.location))return false;
  const w=streetVisualWidth(t),p=r.points;
  if(!Number.isFinite(w)||Math.abs(w-s.depth)>.35||!validStreetPath(p))return false;
  const across=[],along=[];
  for(const v of p){
   const dx=v[0]-s.x,dz=v[1]-s.z;
   across.push(-s.uz*dx+s.ux*dz);along.push(s.ux*dx+s.uz*dz);
  }
  // Require the mapped way to cover both carriageway edges, with small
  // map-alignment tolerances; partial crossings and doglegs stay independent.
  if(along.some(v=>Math.abs(v)>.30))return false;
  const first=across[0],last=across.at(-1),sign=Math.sign(last-first);
  if(!sign||Math.abs(Math.min(first,last)+s.width/2)>.45||
     Math.abs(Math.max(first,last)-s.width/2)>.45)return false;
  for(let i=1;i<across.length;i++){
   const step=(across[i]-across[i-1])*sign;
   if(step<.001||Math.abs(along[i]-along[i-1])>step*.15)return false;
  }
  return true;
 });
}

export const SDOT_PAINT_OFFSET=.095;
export function paintCrosswalks(T,scene,plan,height=()=>0,ground=null,existingRoads=null){
 // Use the exact same DEM triangle boundaries as the shared street renderer.
 // The optional geometry preserves compatibility with legacy height-only callers.
 const gp=ground?.attributes?.position;
 const bounds=gp?[gp.getX(0),gp.getZ(0),gp.getX(gp.count-1),gp.getZ(gp.count-1)]:null;
 const drape=bounds?terrainClip(bounds,ground):null;
 const positions=[],indices=[];
 const renderedIds=[],mappedPaintIds=[];let rejectedTerrainOrGeometry=0;
 function rect(s,across,along,w,l,sitePositions,siteIndices){
  if(drape){
   const corner=(a,b)=>[s.x-s.uz*a+s.ux*b,s.z+s.ux*a+s.uz*b];
   const ring=[corner(across-w/2,along-l/2),corner(across+w/2,along-l/2),
     corner(across+w/2,along+l/2),corner(across-w/2,along+l/2)];
   // A partially off-grid crossing is not a complete matched marking.
   if(ring.some(([x,z])=>x<bounds[0]||x>bounds[2]||z<bounds[1]||z>bounds[3]))return false;
   const dest={position:[],uv:[],index:[]};
   appendStreetTriangles(dest,ring,height,SDOT_PAINT_OFFSET,drape);
   if(!dest.index.length||!dest.position.every(n=>Number.isFinite(Math.fround(n))))return false;
   const base=sitePositions.length/3;
   for(const v of dest.position)sitePositions.push(v);
   for(const i of dest.index)siteIndices.push(base+i);
   return true;
  }
  // Subdivide both axes so long edge lines and rungs follow nonlinear DEM
  // changes. Match UW's draped white paint (.071 + .02 m), with a 4 mm
  // separation. Keep matched location and road collision unchanged.
  const nx=Math.max(1,Math.ceil(w/.65)),nz=Math.max(1,Math.ceil(l/.65));
  const base=sitePositions.length/3;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const a=across-w/2+w*i/nx,b=along-l/2+l*j/nz;
   const x=s.x-s.uz*a+s.ux*b,z=s.z+s.ux*a+s.uz*b;
   const y=height(x,z);
   if(!Number.isFinite(y)||![x,y+SDOT_PAINT_OFFSET,z].every(n=>Number.isFinite(Math.fround(n))))return false;
   sitePositions.push(x,y+SDOT_PAINT_OFFSET,z);
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
   const k=base+j*(nx+1)+i;siteIndices.push(k,k+1,k+nx+2,k,k+nx+2,k+nx+1);
  }
  return true;
 }
 for(const s of plan.sites){
  // Publish an entire marking or none; invalid DEM must not poison the batch.
  if(!s||![s.x,s.z,s.ux,s.uz,s.width,s.depth].every(Number.isFinite)||
     s.width<3||s.width>30||s.depth<.3||s.depth>10||
     Math.abs(Math.hypot(s.ux,s.uz)-1)>1e-6){rejectedTerrainOrGeometry++;continue;}
  const rectangles=markingRectangles(s),sitePositions=[],siteIndices=[];
  if(!rectangles.length||!rectangles.every(r=>rect(s,r.across,r.along,r.w,r.l,sitePositions,siteIndices))){
   rejectedTerrainOrGeometry++;continue;
  }
  // Validate the full SDOT geometry first; never count a bad DEM site as covered.
  if(mappedPaintMatch(s,existingRoads)){mappedPaintIds.push(s.id);continue;}
  const base=positions.length/3;
  for(const n of sitePositions)positions.push(n);
  for(const i of siteIndices)indices.push(base+i);
  renderedIds.push(s.id);
 }
 const group=new T.Group();group.name='U District SDOT marked crosswalks';group.userData={count:renderedIds.length,planned:plan.sites.length,rejectedTerrainOrGeometry,renderedIds,mappedPaintIds,rejected:plan.rejected,source:'City of Seattle SDOT Marked Crosswalks'};
 if(positions.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();group.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0xf2efe7,roughness:.95,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))); }
 scene.add(group);return group;
}
export async function addUDistrictCrosswalks(T,scene,world,height=()=>0,ground=null,existingRoads=null){
 if(!world.origin)return null;
 const r=await fetch(new URL('./crosswalks.geojson',import.meta.url),{signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Optional SDOT crosswalk inventory unavailable');
 return paintCrosswalks(T,scene,crosswalkPlan(world,await r.json()),height,ground,existingRoads);
}
