// Savery Hall, OSM way 26447622. Campus metres: +X east, +Y up, +Z south.
// Shell and instancing adapted from UW systems/landmark-buildings.js at 557d6ef.
// Original geometry, not surveyed. See docs/buildings/gothic-savery.md.
const ring=[[15.87,-267.41],[-16.05,-236.18],[-27.28,-225.21],[-29.61,-227.55],[-35.6,-221.7],[-33.19,-219.28],[-34.63,-217.86],[-36.54,-216.01],[-19.67,-198.99],[-24.51,-194.26],[-31.97,-186.95],[-54.2,-209.36],[-57.77,-205.87],[-60.47,-208.6],[-62.84,-210.98],[-59.28,-214.46],[-68.49,-223.75],[-55.71,-236.26],[-50.17,-230.67],[-49.53,-231.3],[-47.58,-233.21],[-47.05,-232.68],[-40.99,-238.61],[-42.5,-240.14],[-12.6,-269.38],[-14.52,-271.33],[-12.65,-273.16],[-10.33,-275.43],[-8.84,-273.92],[0.42,-282.99],[7.94,-275.41]];
const near=(a,b)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&Array.isArray(b)&&Math.hypot(a[0]-b[0],a[1]-b[1])<1e-4;
export function matchesSavery(b){
 if(Number(b?.id)!==26447622||b.tags?.name!=='Savery Hall'||(b.osmType&&b.osmType!=='way')||b.holes?.length)return false;
 const p=b.points,n=ring.length;if(!Array.isArray(p)||p.length!==n+1||!near(p[0],p[n]))return false;
 const k=ring.findIndex(q=>near(p[0],q));return k>=0&&[1,-1].some(d=>p.slice(0,n).every((q,i)=>near(q,ring[(k+d*i+n)%n])));
}
const area=ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-b[0]*a[1]},0);
function inside(x,z){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit;}
const eave=16.8,ridge=21.2;
export function saveryPlan(b,detail='high'){
 if(!matchesSavery(b))return null;
 if(!['high','low'].includes(detail))throw RangeError('Invalid Savery detail');
 const rows=[],roofs=[],roofDecks=[],gables=[],portals=[];
 function edge(a,b){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,nx=Math.sign(area)*uz,nz=-Math.sign(area)*ux;return {l,nx,nz,angle:Math.atan2(nx,nz),at:(t,o=0)=>[a[0]+ux*t+nx*o,a[1]+uz*t+nz*o]};}
 function block(e,mat,t,y,w,h,d,o,role){const [x,z]=e.at(t,o);rows.push({mat,x,y,z,w,h,d,angle:e.angle,role});}
 function window(e,t,y,w,h,basement=false,offset=0){
  // Offset the entire window assembly from its supporting wall, not just the glass.
  const face=e; e={...face,at:(t,o=0)=>face.at(t,o+offset)};
  block(e,'stone',t,y,w+.24,h+.27,.16,.09,'surround');block(e,'glass',t,y,w,h,.05,.195,'glazing');
  for(const f of [-1/6,1/6])block(e,'stone',t+f*w,y,.12,h,.13,.23,'mullion');
  if(!basement){block(e,'stone',t,y+h*.28,w,.13,.13,.23,'transom');
   if(detail==='high')for(const f of [-1/3,0,1/3]){block(e,'lead',t+f*w,y-h*.1,.035,h*.72,.035,.255,'came');for(const k of [-.28,-.09,.10])block(e,'lead',t+f*w,y+k*h,w/3-.13,.035,.035,.255,'came');}}
  block(e,'stone',t,y-h/2-.09,w+.33,.15,.27,.15,'sill');
 }
 // Merge only near-collinear facade segments. Full OSM shell is retained.
 const merged=new Map([[0,2],[5,7],[8,10]]);
 for(let i=0;i<ring.length;i++){
  const j=merged.get(i)??i+1,e=edge(ring[i],ring[j%ring.length]),len=e.l;
  if(j>i+1)i=j-1;if(len<2.4)continue;
  for(const [y,h,d] of [[1.35,2.7,.18],[2.8,.22,.28],[14.1,.36,.32],[15.8,1.05,.22],[16.65,.25,.32]])block(e,'stone',len/2,y,len-.08,h,d,.10,'band');
  const n=Math.max(1,Math.round(len/5.25)),spacing=len/n,main=j===2,portalIndex=main?Math.floor(n/2):-1;
  for(let k=0;k<n;k++){
   const t=(k+.5)*spacing,w=Math.min(4.2,spacing-.60);if(w<.75)continue;
   if(k===portalIndex){block(e,'stone',t,8.4,w+.48,11.1,.22,.16,'portal-pavilion');window(e,t,11.0,w*.82,4.5,false,.22);portals.push({origin:e.at(t,.30),angle:e.angle,w:Math.min(3.5,w-.22),h:5.5});
    // UW News 2009 entrance photograph: raised upper window, projecting layered
    // stone cornice and relief panels to each side of the arch. Dimensions estimated.
    for(const [y,h,d,o] of [[6.82,.20,.30,.34],[7.08,.32,.42,.38],[7.35,.16,.48,.39]])block(e,'trim',t,y,w+.48,h,d,o,'portal-cornice');
    for(const sign of [-1,1]){
      const x=t+sign*(w*.5+.01);
      block(e,'stone',x,3.95,.24,4.7,.22,.35,'portal-jamb');
      block(e,'trim',x,6.05,.33,.50,.30,.38,'portal-capital');
      if(detail==='high')for(const y of [3.3,4.15,5.0])block(e,'trim',x,y,.13,.35,.11,.49,'portal-relief');
    }
    // Three small lights in the principal gable, not repeated on minor gables.
    window(e,t,eave+.66,Math.min(1.55,w*.43),.88,true,.18);}
   else{window(e,t,5.4,w,4.25);window(e,t,11.15,w,4.6);window(e,t,1.35,w*.74,1.52,true);block(e,'stone',t,8.23,w+.20,.86,.13,.10,'relief-band');if(detail==='high')for(const f of [-1/3,0,1/3])block(e,'trim',t+f*w,8.23,.29,.42,.08,.19,'relief');}
   block(e,'stone',t,15.75,w*.88,.58,.11,.23,'parapet-panel');
   if(main&&(k%2===0||k===portalIndex))gables.push({origin:e.at(t,-.07),angle:e.angle,w:Math.min(4.4,spacing-.20),h:k===portalIndex?3.35:1.75});
  }
  for(let k=0;k<=n;k++)block(e,'stone',Math.max(.20,Math.min(len-.20,k*spacing)),8.5,.39,10.6,.22,.14,'pier');
 }
 // Steep slate perimeter slopes around broad low-slope centres in both wings.
 // Brian Rich (2016), p.74 describes this roof type; setbacks, elevations and
 // the exact junction are estimates. Reject roof outside the OSM shell.
 const o=ring[0],q=ring[2],l=Math.hypot(q[0]-o[0],q[1]-o[1]),u=[(q[0]-o[0])/l,(q[1]-o[1])/l],v=[-u[1],u[0]];
 const p=(s,d,y)=>[o[0]+s*u[0]+d*v[0],y,o[1]+s*u[1]+d*v[1]];
 function hip(s0,s1,d0,d1,alongS){
  for(let s=s0;s<=s1;s+=.25)for(let d=d0;d<=d1;d+=.25){const a=p(s,d,0);if(!inside(a[0],a[2]))throw Error('Roof outside Savery outline');}
  const A=p(s0,d0,eave),B=p(s1,d0,eave),C=p(s1,d1,eave),D=p(s0,d1,eave);
  for(const a of [A,B,C,D])if(!inside(a[0],a[2]))throw Error('Roof corner outside outline');
  const ds=alongS?5:4,dd=alongS?4:5;
  const E=p(s0+ds,d0+dd,ridge),F=p(s1-ds,d0+dd,ridge),G=p(s1-ds,d1-dd,ridge),H=p(s0+ds,d1-dd,ridge);
  const outside=[A,B,C,D],insideRing=[E,F,G,H];
  function triangle(target,a,b,c){
   const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
   if(Math.abs(ny)<1e-8)throw Error('Degenerate Savery roof triangle');
   target.push(ny>0?[a,b,c]:[a,c,b]);
  }
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   triangle(roofs,outside[i],outside[j],insideRing[j]);
   triangle(roofs,outside[i],insideRing[j],insideRing[i]);
  }
  triangle(roofDecks,E,F,G);triangle(roofDecks,E,G,H);
 }
 hip(1,72,4,18,true);hip(74,89,-22.5,26,false);
 return {rows,roofs,roofDecks,gables,portals,outer:ring.map(p=>p.slice()),eave,ridge};
}
export function createSaveryHall(T,b,{detail='high',foundationDepth=0}={}){
 const p=saveryPlan(b,detail);if(!p)return null;
 if(!Number.isFinite(foundationDepth)||foundationDepth<0)throw RangeError('Invalid foundation depth');
 const root=new T.Group();root.name='Savery Hall';root.userData={landmarkType:'savery',osmType:'way',osmId:26447622,height:ridge,detail};
 const colors={brick:0x886453,stone:0xc5b69b,trim:0xe1d3b8,glass:0x354956,lead:0x68716f,slate:0x526b65,roofDeck:0x4b4e4d,door:0x302924};
 const mats=Object.fromEntries(Object.entries(colors).map(([k,color])=>[k,new T.MeshStandardMaterial({color,roughness:k==='glass'?.36:.83,metalness:k==='glass'?.12:0})]));
 const shape=new T.Shape();p.outer.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
 const shell=new T.ExtrudeGeometry(shape,{depth:eave+foundationDepth,bevelEnabled:false});shell.rotateX(-Math.PI/2);shell.translate(0,-foundationDepth,0);
 const core=new T.Mesh(shell,[mats.slate,mats.brick]);core.name='Mapped OSM shell';root.add(core);
 function roofMesh(faces,mat,name){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(faces.flat(2),3));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mats[mat]);mesh.name=name;root.add(mesh);
 }
 roofMesh(p.roofs,'slate','Two inset hipped roofs');
 roofMesh(p.roofDecks,'roofDeck','Low-slope roof centres');
 const cube=new T.BoxGeometry(1,1,1),o=new T.Object3D();
 for(const mat of new Set(p.rows.map(r=>r.mat))){const rows=p.rows.filter(r=>r.mat===mat),inst=new T.InstancedMesh(cube,mats[mat],rows.length);
 rows.forEach((r,i)=>{o.position.set(r.x,r.y,r.z);o.rotation.set(0,r.angle,0);o.scale.set(r.w,r.h,r.d);o.updateMatrix();inst.setMatrixAt(i,o.matrix)});inst.name='savery:'+mat;inst.computeBoundingBox();inst.computeBoundingSphere();root.add(inst);}
 function solid(s,depth,mat,x,y,z,angle,name){const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:8}),m=new T.Mesh(g,mats[mat]);m.name=name;m.position.set(x,y,z);m.rotation.y=angle;root.add(m);}
 for(const g of p.gables){
  const [x,z]=g.origin,w=g.w,h=g.h;
  const outline=(s,w,h)=>{s.moveTo(-w/2,0);s.lineTo(-w/2,h*.22);s.lineTo(-w*.39,h*.22);s.lineTo(-w*.39,h*.43);s.lineTo(-w*.27,h*.43);s.lineTo(0,h);s.lineTo(w*.27,h*.43);s.lineTo(w*.39,h*.43);s.lineTo(w*.39,h*.22);s.lineTo(w/2,h*.22);s.lineTo(w/2,0);s.closePath();return s};
  solid(outline(new T.Shape(),w,h),.22,'stone',x,eave,z,g.angle,'Stepped gable');
  const n=[Math.sin(g.angle),Math.cos(g.angle)];solid(outline(new T.Shape(),w*.78,h*.78),.05,'brick',x+n[0]*.23,eave+.10,z+n[1]*.23,g.angle,'Gable brick inset');
 }
 function arch(s,w,h,y=0){s.moveTo(-w/2,y);s.lineTo(w/2,y);s.lineTo(w/2,y+h*.78);s.quadraticCurveTo(w*.48,y+h*.92,0,y+h);s.quadraticCurveTo(-w*.48,y+h*.92,-w/2,y+h*.78);s.closePath();return s;}
 for(const r of p.portals){const [x,z]=r.origin,n=[Math.sin(r.angle),Math.cos(r.angle)],s=arch(new T.Shape(),r.w,r.h);s.holes.push(arch(new T.Path(),r.w*.79,r.h-.34,.08));
 // Visual door panel, not an enterable opening.
 solid(s,.22,'trim',x,.65,z,r.angle,'Pointed portal surround');
 // Layered stone reveal, observed on UW News's entrance photograph. Dimensions estimated.
 // All tiers stay within the original visual envelope and retain a closed collision shell.
 const tiers=[
   {outer:.79,outerH:r.h-.34,outerY:.08,inner:.70,innerH:r.h-.55,innerY:.13,offset:.12,depth:.065,mat:'stone',name:'Outer portal reveal'},
   {outer:.70,outerH:r.h-.55,outerY:.13,inner:.61,innerH:r.h-.78,innerY:.18,offset:.06,depth:.06,mat:'trim',name:'Inner portal reveal'}
 ];
 for(const a of tiers){
  const frame=arch(new T.Shape(),r.w*a.outer,a.outerH,a.outerY);
  frame.holes.push(arch(new T.Path(),r.w*a.inner,a.innerH,a.innerY));
  solid(frame,a.depth,a.mat,x+n[0]*a.offset,.65,z+n[1]*a.offset,r.angle,a.name);
 }
 solid(arch(new T.Shape(),r.w*.61,r.h-.78),.04,'door',x+n[0]*.02,.83,z+n[1]*.02,r.angle,'Inset entrance');}
 return root;
}
