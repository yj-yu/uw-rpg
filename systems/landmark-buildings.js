import {footprintShape} from './landmark-sites.js';

// First-pass landmark geometry on real OSM footprints.
// Reference: https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/
// https://www.northlakecommonsseattle.com/ and Guardian Glass Northlake Commons project.
// Architectural details are approximations, not a surveyed or photogrammetric reconstruction.
// The legacy manifest maps these two aliases onto different named OSM
// features. Do not render or label them as the proposed landmarks. See
// UW PRs #19/#31 (Suzzallo relation 2955450) and #28 (Northlake identity).
export function rejectedLandmarkAlias(id){return ['222831554','238213605'].includes(String(id))}
export function landmarkType(tags={},landmark=null,osmId=null){
 // The live map drops the old Suzzallo alias before accepting the actual Allen way.
 if(String(osmId)==='222831554'&&!landmark&&tags.name==='Allen Library')return 'modern';
 if(rejectedLandmarkAlias(osmId))return null;
 if(landmark?.type)return landmark.type;
 const name=[tags.name,tags['name:en'],tags.official_name].filter(Boolean).join(' ');
 if(/suzzallo/i.test(name))return 'suzzallo';
 if(/northlake commons|allen institute for artificial intelligence/i.test(name)||(String(tags['addr:housenumber'])==='3800'&&/latona/i.test(tags['addr:street']||'')))return 'timber';
 if(/\b(raitt|savery|miller|smith|gowen|denny|guggenheim|anderson|hansee|gerberding|bagley|parrington|lewis|hutchinson|thomson) hall\b|\bcommunications building\b/i.test(name))return 'gothic';
 if(/\b(kane hall|husky union building|odegaard undergraduate library|meany hall|mary gates hall|architecture hall|paccar hall)\b/i.test(name))return 'modern';
 if(/^Marine Studies Building$/i.test(tags.name||''))return 'marine';
 if(/paul g\.? allen center|gates center|bill.*melinda gates/i.test(name))return 'research';
 return null;
}
export function createLandmark(T,b,baseHeight,foundationDepth=0){
 const type=landmarkType(b.tags,b.landmark,b.id);if(!type||type==='marine'&&String(b.id)!=='53533396')return null;
 const p=b.points.slice();if(p.length>2&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])p.pop();
 if(p.length<3)return null;
 let area=0;for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length];area+=a[0]*q[1]-q[0]*a[1]}
 if(Math.abs(area)<2)return null;if(area<0)p.reverse();
 const gothic=type==='suzzallo'||type==='gothic',timber=type==='timber',marine=type==='marine';
 const tagged=parseFloat(b.tags.height),levels=parseFloat(b.tags['building:levels']);
 const h=Math.max(5,Math.min(80,Number.isFinite(tagged)&&tagged>0?tagged:Number.isFinite(levels)&&levels>0?levels*(gothic?4.6:3.9):type==='suzzallo'?28:timber?20:Math.max(12,baseHeight)));
 const group=new T.Group();group.name=b.landmark?.name||b.tags.name||type;group.userData.landmarkType=type;group.userData.height=h;
 const material=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const stone=material(0xc5b69b),brick=material(0x886453),roof=material(0x53606a),glass=material(gothic?0x263e50:marine?0x63888a:0x517687,.32,.2),trim=material(gothic?0xe1d3b8:marine?0xc7c9c6:0x303940),wood=material(0xb98a59),concrete=material(marine?0xb8b4a8:0xa6a6a1);
 const shape=footprintShape(T,p,b.holes);
 const footing=Number.isFinite(foundationDepth)?Math.max(0,foundationDepth):0;
 const shell=new T.ExtrudeGeometry(shape,{depth:h+footing,bevelEnabled:false});shell.rotateX(-Math.PI/2);shell.translate(0,-footing,0);
 const core=new T.Mesh(shell,[roof,gothic?brick:timber?trim:concrete]);group.add(core);
 // Shared geometry per landmark to limit allocations.
 const cube=new T.BoxGeometry(1,1,1);const batches=new Map();
 function block(m,x,y,z,w,v,d,angle){if(w<=0||v<=0||d<=0)return;if(!batches.has(m))batches.set(m,[]);batches.get(m).push([x,y,z,w,v,d,angle]);}
 const archCache=new Map();
 function rod(a,b,r,m){const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va);const mesh=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),6),m);mesh.position.copy(va.add(vb).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());group.add(mesh)}
 function arch(w,ht,depth,m,x,y,z,angle){
  const key=[w.toFixed(2),ht.toFixed(2),depth].join(':');let g=archCache.get(key);
  if(!g){const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,ht*.65);s.quadraticCurveTo(w/2,ht*.86,0,ht);s.quadraticCurveTo(-w/2,ht*.86,-w/2,ht*.65);s.closePath();g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:5});archCache.set(key,g)}
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.rotation.y=angle;group.add(mesh);
 }
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<2)continue;
  const ux=dx/l,uz=dz/l,nx=uz,nz=-ux,angle=Math.atan2(uz,-ux);
  // Local +Z points outwards; x axis follows the wall up to sign.
  const at=(t,offset)=>[a[0]+ux*t+nx*offset,a[1]+uz*t+nz*offset];
  function panel(m,t,y,w,ht,d,offset){const [x,z]=at(t,offset);block(m,x,y,z,w,ht,d,angle)}
  if(gothic){
   const n=Math.max(1,Math.floor(l/(type==='suzzallo'?5.5:4.4))),bay=l/n;
   panel(stone,l/2,.65,l,1.3,.22,.09);
   panel(stone,l/2,h*.37,l,.28,.26,.12);panel(stone,l/2,h-.22,l,.45,.35,.12);
   for(let j=0;j<n;j++){
    const t=(j+.5)*bay,w=Math.min(bay*.66,3.7),base=h*.40,wh=h*.49;
    if(w<.55)continue;
    let [x,z]=at(t,.06);arch(w+.34,wh+.22,.14,stone,x,base-.12,z,angle);
    [x,z]=at(t,.22);arch(w,wh,.075,glass,x,base,z,angle);
    for(const off of [-w*.21,0,w*.21])panel(trim,t+off,base+wh*.32,.075,wh*.64,.10,.31);
    panel(trim,t,base+wh*.60,w*.72,.075,.11,.32);
    panel(stone,t,base-.12,w+.45,.24,.38,.14);
    const rose=new T.Mesh(new T.TorusGeometry(Math.min(.22,w*.09),.045,5,12),stone);const rp=at(t, .34);rose.position.set(rp[0],base+wh*.88,rp[1]);rose.rotation.y=angle;group.add(rose);
    if(h>10){[x,z]=at(t,.09);arch(w*.72,h*.24,.12,stone,x,1.6,z,angle);[x,z]=at(t,.23);arch(w*.62,h*.215,.07,glass,x,1.7,z,angle)}
    const end=j*bay+.18;
    panel(stone,end,h*.48,.62,h*.91,.72,.20);
    panel(trim,end,h-.25,.78,.5,.78,.22);
    const [px,pz]=at(end,.23);
    const pin=new T.Mesh(new T.ConeGeometry(.36,1.3,4),trim);pin.position.set(px,h+.57,pz);pin.rotation.y=angle;group.add(pin);
   }
  }else if(marine){
   // Mapillary photo 273565434473017 (cmiles, 2020-11-07, CC BY-SA 4.0):
   // GPS [-122.31542767673,47.652186234615], heading 20.612 degrees.
   // Also reviewed Mapillary 701571962990786 (julievu, 2025-10-29, CC BY-SA 4.0),
   // GPS [-122.31564475873,47.652317756719], spherical heading 100.985 degrees.
   // https://www.mapillary.com/app/?pKey=273565434473017
   // https://www.mapillary.com/app/?pKey=701571962990786
   // observed facade has a deep blank parapet, upper ribbon glazing,
   // substantial concrete spandrels, stepped projecting piers and tall lower glazing.
   // Repeat the architectural vocabulary around the OSM shell; unseen sides are approximate.
   // Keep collision footprint and ground elevation unchanged. No image pixels are used.
   const n=Math.max(1,Math.round(l/5.6)),bay=l/n;
   panel(concrete,l/2,h*.87,l,h*.26,.12,.07);
   panel(concrete,l/2,h*.46,l,h*.17,.19,.12);
   // Recess-like shadow under the upper concrete spandrel; pale sill above.
   const reveal=material(0x555953),joint=material(0x96948d);
   panel(reveal,l/2,h*.367,l,.065,.12,.17);
   panel(trim,l/2,h*.375,l,.085,.16,.20);
   for(let j=0;j<n;j++){
    const t=(j+.5)*bay,w=bay*.88;
    panel(glass,t,h*.65,w,h*.15,.10,.09);
    panel(glass,t,h*.22,w,h*.31,.10,.09);
    for(const off of [-w/3,0,w/3]){
     panel(trim,t+off,h*.65,.045,h*.15,.12,.17);
     panel(trim,t+off,h*.22,.055,h*.31,.12,.17);
    }
    panel(trim,t,h*.22,w,.055,.12,.17);
    // Visible precast seams in the parapet and the three-step pier crown.
    panel(joint,t,h*.87,.028,h*.24,.025,.145);
    // The two reviewed street views show broader projecting lower pier bases
    // and pale horizontal glazing rails. Dimensions are visual estimates.
    const pier=j*bay+.12,pw=Math.min(.62,bay*.15);
    panel(concrete,pier,h*.44,pw,h*.88,.34,.20);
    panel(concrete,pier,h*.20,pw*1.18,h*.40,.43,.245);
    panel(trim,t,h*.14,w,.065,.12,.17);
    panel(trim,t,h*.61,w,.055,.12,.17);
    panel(joint,t,h*.46,.025,h*.14,.025,.225);
    panel(concrete,pier,h*.895,pw*.80,h*.03,.32,.20);
    panel(concrete,pier,h*.918,pw*.58,h*.016,.30,.20);
    panel(concrete,pier,h*.932,pw*.38,h*.012,.28,.20);
   }
  }else{
   const floors=Math.max(2,Math.round(h/3.9)),fh=h/floors,n=Math.max(1,Math.ceil(l/2.8)),bay=l/n;
   for(let f=0;f<floors;f++){
    const y=f*fh;
    panel(timber?wood:concrete,l/2,y+.18,l,.36,.35,.12);
    for(let j=0;j<n;j++){
     const t=(j+.5)*bay;panel(glass,t,y+fh*.53,bay*.91,fh*.80,.11,.09);
     panel(trim,t+bay*.48,y+fh*.53,.09,fh*.83,.20,.16);
     if(timber&&j%3===0)panel(wood,j*bay+.15,y+fh*.48,.24,fh*.9,.34,.20);
     if(timber&&j%4===1){const p1=at(t-bay*.34,.28),p2=at(t+bay*.34,.28);rod([p1[0],y+.25,p1[1]],[p2[0],y+fh-.25,p2[1]],.075,trim);rod([p1[0],y+fh-.25,p1[1]],[p2[0],y+.25,p2[1]],.075,trim);}
     if(timber&&(f===1||f===3)&&j%3===1){panel(glass,t,y+fh*.16,bay*.74,.5,.08,.28);panel(wood,t,y+fh*.34,bay*.74,.09,.12,.30);}
    }
   }
   panel(trim,l/2,h-.12,l,.24,.45,.18);
  }
 }
 if(gothic){
  // The street-photo evidence shows a deep arched entry with brick/stone returns.
  let best=-1,edge=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>best){best=l;edge=i}}
  if(best>8){const a=p[edge],b=p[(edge+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],ux=dx/best,uz=dz/best,nx=uz,nz=-ux,angle=Math.atan2(uz,-ux),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
   arch(4.8,5.8,.24,stone,x,0.2,z,.0+angle);
   arch(3.8,5.2,.12,glass,x,0.3,z+nz*.20,angle);
   block(trim,x,2.55,z+nz*.34,.10,4.35,.12,angle);
   block(stone,x,5.95,z+nz*.22,5.3,.34,.48,angle);
  }
 }
 if(timber&&!b.holes?.length){
  // Northlake Commons uses a prominent exposed mass-timber roof/eave.
  const cx=p.reduce((a,q)=>a+q[0]/p.length,0),cz=p.reduce((a,q)=>a+q[1]/p.length,0);
  const roofShape=new T.Shape();p.map(([x,z])=>[cx+(x-cx)*1.045,cz+(z-cz)*1.045]).forEach(([x,z],i)=>i?roofShape.lineTo(x,-z):roofShape.moveTo(x,-z));roofShape.closePath();
  const roofGeo=new T.ExtrudeGeometry(roofShape,{depth:.42,bevelEnabled:false});roofGeo.rotateX(-Math.PI/2);
  const eave=new T.Mesh(roofGeo,wood);eave.position.y=h-.2;group.add(eave);
 }
 const o=new T.Object3D();
 for(const [mat,rows] of batches){const inst=new T.InstancedMesh(cube,mat,rows.length);rows.forEach(([x,y,z,w,ht,d,a],i)=>{o.position.set(x,y,z);o.rotation.y=a;o.scale.set(w,ht,d);o.updateMatrix();inst.setMatrixAt(i,o.matrix)});inst.computeBoundingSphere();group.add(inst)}
 return group;
}
