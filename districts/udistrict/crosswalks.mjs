// SDOT point inventory + mapped OSM road alignment. Only painted markings,
// no new colliders or road topology. Geometry is illustrative, not a survey.
const widths={primary:11,secondary:9,tertiary:7,residential:6,unclassified:6,living_street:5,service:4.2};
const motor=/^(primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
export function crosswalkPlan(world,inventory){
 if(!world.origin||!Array.isArray(inventory?.features))return {sites:[],rejected:0};
 const [lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
 const segments=[];
 for(const road of world.roads||[]){
  const t=road.tags||{};if(!motor.test(t.highway)||t.bridge==='yes'||t.tunnel==='yes'||Number(t.layer||0)!==0)continue;
  const tagged=parseFloat(t.width),w=Number.isFinite(tagged)&&tagged>=3&&tagged<=30?tagged:widths[t.highway.replace(/_link$/,'')]||6;
  for(let i=1;i<road.points.length;i++){const [x,z]=road.points[i-1],dx=road.points[i][0]-x,dz=road.points[i][1]-z,l=Math.hypot(dx,dz);if(l>=.5)segments.push({x,z,ux:dx/l,uz:dz/l,l,w,id:road.id,name:t.name||''});}
 }
 const sites=[],ids=new Set();let rejected=0;
 for(const f of inventory.features){
  const a=f.properties||{},p=f.geometry?.coordinates,id=String(a.UNITID||a.OBJECTID||'');
  if(!id||ids.has(id)||f.geometry?.type!=='Point'||!p?.slice(0,2).every(Number.isFinite)||!['XWK','XWK-STBR'].includes(a.CATEGORY)||a.CURRENT_STATUS!=='INSVC'){rejected++;continue;}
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
  const mark=String(a.MARKING_TYPE||'').toUpperCase();
  sites.push({id,x:s.x,z:s.z,ux:s.ux,uz:s.uz,width:s.w,depth,roadId:s.id,roadName:s.name,style:/LADDER|ZEBRA|CONTINENTAL|HIGH VIS|HV/.test(mark)?'bars':'edges',sourcePoint:[px,pz],mark});
 }
 return {sites,rejected};
}
export function paintCrosswalks(T,scene,plan,height=()=>0){
 const positions=[],indices=[];
 function rect(s,across,along,w,l){
  const base=positions.length/3;
  for(const [a,b] of [[across-w/2,along-l/2],[across+w/2,along-l/2],[across+w/2,along+l/2],[across-w/2,along+l/2]]){
   const x=s.x-s.uz*a+s.ux*b,z=s.z+s.ux*a+s.uz*b;
   positions.push(x,height(x,z)+.14,z);
  }
  indices.push(base,base+1,base+2,base,base+2,base+3);
 }
 for(const s of plan.sites){
  // Short strips across the road follow the DEM independently; no floating slab.
  const w=s.width-.22,n=Math.ceil(w/.7);
  if(s.style==='bars'){for(let j=0;j<n;j+=2)rect(s,-w/2+(j+.5)*w/n,0,w/n*.8,s.depth);}
  else for(const edge of [-1,1])for(let j=0;j<n;j++)rect(s,-w/2+(j+.5)*w/n,edge*(s.depth-.15)/2,w/n,.15);
 }
 const group=new T.Group();group.name='U District SDOT marked crosswalks';group.userData={count:plan.sites.length,rejected:plan.rejected,source:'City of Seattle SDOT Marked Crosswalks'};
 if(positions.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();group.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0xf2efe7,roughness:.95,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}))); }
 scene.add(group);return group;
}
export async function addUDistrictCrosswalks(T,scene,world,height=()=>0){
 if(!world.origin)return null;
 const r=await fetch(new URL('./crosswalks.geojson',import.meta.url),{signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Optional SDOT crosswalk inventory unavailable');
 return paintCrosswalks(T,scene,crosswalkPlan(world,await r.json()),height);
}
