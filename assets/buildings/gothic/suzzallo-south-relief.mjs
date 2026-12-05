// Original visual relief on one verified OSM south-facing edge of relation 2955450.
// The 1935 wing faces Grant Lane (UW Facilities). Bay count and dimensions are
// estimates, not a measured elevation. No second building or collision geometry.
import {matchesSuzzalloFoundation} from './suzzallo-foundation.mjs';
import {createSuzzalloSouthRoof} from './suzzallo-south-roof.mjs';
const ends=[[-11.97,-57.61],[-48.17,-40.57]];
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.012;
function inside(p,ring){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}
export function planSuzzalloSouthRelief(b,detail='high'){
  if(detail!=='high'&&detail!=='low')throw RangeError('Invalid south relief detail');
  if(!matchesSuzzalloFoundation(b))return null;
  const ring=b.points.slice(0,-1),n=ring.length;
  const i=ring.findIndex(p=>near(p,ends[0]));
  if(i<0)return null;
  const a=ring[i],c=[ring[(i+1)%n],ring[(i+n-1)%n]].find(p=>near(p,ends[1]));
  if(!c)return null;
  const L=Math.hypot(c[0]-a[0],c[1]-a[1]),ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L;
  if(L<39||L>41)return null;
  let nx=uz,nz=-ux;
  const at=(t,out)=>[a[0]+ux*t+nx*out,a[1]+uz*t+nz*out];
  const solid=p=>inside(p,ring)&&!b.holes.some(h=>inside(p,h));
  if(solid(at(L/2,.5))){nx=-nx;nz=-nz;}
  for(let t=1;t<L-1;t+=.5)if(!solid(at(t,-.3))||solid(at(t,.3)))return null;
  const angle=Math.atan2(nx,nz), rows=[];
  const add=(role,mat,t,y,w,h,d,out,kind='box')=>{
    const [x,z]=at(t,out);
    rows.push({role,mat,t,y,w,h,d,out,x,z,angle,kind});
  };
  const margin=1.1,pitch=(L-2*margin)/7;
  // Shallow stone belts and pilasters; all elements remain below the existing eave.
  for(const y of [1.0,5.45,13.05,19.2])add('belt','stone',L/2,y,L-2*margin,.20,.15,.08);
  for(let k=0;k<=7;k++){
    const t=margin+k*pitch;
    add('pier','stone',t,10.1,.37,18.0,.32,.13);
    add('pier-cap','stone',t,19.2,.65,.43,.40,.17);
  }
  // A stepped cornice casts a real shadow at the otherwise flat roof edge.
  // Original estimated stone profiles, not a surveyed south-wing parapet.
  for(const [y,w,h,d,out] of [[19.78,L-2*margin,.24,.34,.12],[20.09,L-2*margin,.18,.44,.17],[20.31,L-2*margin,.26,.39,.14]])
    add('cornice','stone',L/2,y,w,h,d,out);
  for(let k=0;k<=7;k++){
    const t=margin+k*pitch;
    add('pier-base','stone',t,1.18,.69,.34,.42,.16);
    add('pier-neck','stone',t,18.88,.51,.24,.40,.16);
    // The 1935 elevation notes confirm cast-stone pinnacles, not their exact
    // spacing on this edge. Continue the eight illustrative pier axes only.
    // Both LODs retain the same roofline; dimensions and count are estimates.
    add('finial-base','stone',t,20.59,.58,.32,.42,.12);
    // The UW Facilities roof close-up shows a stepped shoulder, narrow
    // upright shaft and short pointed cap, rather than a single long taper.
    // Keep the existing estimated axis and maximum height in both LODs.
    add('finial-shoulder','stone',t,20.83,.48,.16,.36,.12);
    add('finial-shaft','stone',t,21.18,.30,.54,.24,.12);
    add('finial-tip','stone',t,21.57,.30,.24,.24,.12,'pinnacle');
  }
  for(let k=0;k<7;k++){
    const t=margin+(k+.5)*pitch;
    for(const [y,w,h] of [[3.35,2.7,3.0],[9.25,3.25,6.2],[16.2,2.7,4.4]]){
      // Four separate stone jamb/head/sill bars, not a solid backing slab.
      // The glazing is visually recessed behind the projecting surround.
      // Dimensions remain illustrative; the underlying OSM shell is uncut.
      for(const dt of [-w/2-.055,w/2+.055])
        add('surround-jamb','stone',t+dt,y,.17,h+.28,.25,.135,detail==='high'?'surround':'box');
      for(const dy of [-h/2-.055,h/2+.055])
        add('surround-crossbar','stone',t,y+dy,w-.06,.17,.25,.135,detail==='high'?'surround':'box');
      add('glazing','glass',t,y,w,h,.075,.07);
      // Share the chamfered surround profile with the central stone mullion.
      // The far LOD retains its box and the glazing position is unchanged.
      add('mullion','stone',t,y,.13,h,.13,.135,detail==='high'?'surround':'box');
      if(detail==='high'){
        // Stagger crossing lead faces by 3 mm to avoid coplanar shimmer.
        for(const dt of [-w/4,w/4])add('lead','lead',t+dt,y,.045,h,.04,.118);
        for(const dy of [-h/4,0,h/4])add('lead','lead',t,y+dy,w,.045,.04,.115);
        add('sill','stone',t,y-h/2-.13,w+.45,.18,.32,.13,'sill');
      }
    }
  }
  return {rows,L,edge:[a,c],normal:[nx,nz]};
}
export function createSuzzalloSouthRelief(T,b,detail='high'){
  const p=planSuzzalloSouthRelief(b,detail);if(!p)return null;
  const group=new T.Group();group.name='Suzzallo Grant Lane relief';
  group.userData={osmId:2955450,detail,visualOnly:true};
  const cube=new T.BoxGeometry(1,1,1),dummy=new T.Object3D();
  // Reuse the west-wing tapered square pinnacle geometry technique.
  const pinnacle=new T.CylinderGeometry(.07,Math.SQRT1_2,1,4,1,false);
  pinnacle.rotateY(Math.PI/4);
  // One shared wedge-like sill: the top falls toward the street by 45 mm
  // at the illustrative 0.18 m height. The bottom and rear stay fixed.
  const sill=new T.BoxGeometry(1,1,1),sp=sill.attributes.position;
  for(let i=0;i<sp.count;i++)if(sp.getY(i)>.0)sp.setY(i,.5-.25*(sp.getZ(i)+.5));
  sp.needsUpdate=true;sill.computeVertexNormals();sill.computeBoundingBox();sill.computeBoundingSphere();
  // One original stone profile, extruded along the bar. Chamfer only the
  // two outward-facing longitudinal corners; keep the rear and aperture
  // boundary at their existing positions. Rotate crossbars in the facade
  // plane so jambs and heads share one geometry/material batch.
  const profile=new T.Shape();
  const outline=[[-.5,-.5],[.5,-.5],[.5,.28],[.35,.5],[-.35,.5],[-.5,.28]];
  outline.forEach(([x,z],i)=>i?profile.lineTo(x,z):profile.moveTo(x,z));
  profile.closePath();
  const surround=new T.ExtrudeGeometry(profile,{depth:1,steps:1,bevelEnabled:false});
  surround.rotateX(Math.PI/2);surround.translate(0,.5,0);
  surround.computeBoundingBox();surround.computeBoundingSphere();
  // Same instanced box technique and palette as the existing Gothic model.
  for(const [key,color] of Object.entries({stone:0xc2b39d,glass:0x334b53,lead:0x77817b})){
    if(!p.rows.some(r=>r.mat===key))continue;
    const mat=new T.MeshStandardMaterial({color,roughness:key==='glass'?.38:.85,metalness:key==='glass'?.12:0});
    for(const [kind,geometry] of [['box',cube],['pinnacle',pinnacle],['sill',sill],['surround',surround]]){
    const rows=p.rows.filter(r=>r.mat===key&&r.kind===kind);if(!rows.length)continue;
    const batch=new T.InstancedMesh(geometry,mat,rows.length);batch.name='South relief '+kind+' '+key;
    rows.forEach((r,i)=>{dummy.position.set(r.x,r.y,r.z);dummy.rotation.set(0,r.angle,0);if(r.kind==='surround'&&r.role==='surround-crossbar'){
        dummy.rotateZ(Math.PI/2);dummy.scale.set(r.h,r.w,r.d);
      }else dummy.scale.set(r.w,r.h,r.d);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);});
    batch.computeBoundingBox();batch.computeBoundingSphere();group.add(batch);
    }
  }
  if(detail==='low')surround.dispose();
  const roof=createSuzzalloSouthRoof(T,b,p,detail);
  if(roof)group.add(roof);
  return group;
}
