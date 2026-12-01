// UW-only, metric OSM shells and material-batched facade details.
// No image textures or external model dependencies. See docs/RESEARCH_BUILDINGS.md.
export function researchProfile(b) {
 const id=String(b?.id), ref=b?.tags?.ref;
 if(id==="222825541" && ref==="CSE") return {kind:"allen",name:"Paul G. Allen Center",floors:6,estimatedHeight:22.2};
 if(id==="1491155067" && ref==="CSE2") return {kind:"gates",name:"Bill & Melinda Gates Center",floors:5,estimatedHeight:19.5};
 if(id==="1256658649" && ref==="IEB") return {kind:"ieb",name:"Interdisciplinary Engineering Building",floors:5,estimatedHeight:19.5};
 if(id==="522343055" && ref==="LSB") return {kind:"lsb",name:"Life Sciences Building",floors:6,estimatedHeight:23.4};
 return null;
}

export function researchPlan(b) {
 const profile=researchProfile(b);
 if(!profile || !Array.isArray(b.points)) return null;
 const ring=b.points.map(p=>[p[0],p[1]]);
 if(ring.some(p=>!p.every(Number.isFinite))) return null;
 if(ring.length>2&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1])ring.pop();
 if(ring.length<3)return null;
 let area=0;for(let i=0;i<ring.length;i++){const a=ring[i],q=ring[(i+1)%ring.length];area+=a[0]*q[1]-q[0]*a[1];}
 if(Math.abs(area)<2)return null;
 if(area<0)ring.reverse();
 // Canonical first vertex: facade patterns stay stable when OSM reverses or rotates a closed ring.
 const start=ring.reduce((best,p,i)=>p[0]<ring[best][0]||(p[0]===ring[best][0]&&p[1]<ring[best][1])?i:best,0);
 if(start)ring.push(...ring.splice(0,start));
 const tagHeight=Number(b.tags.height);
 const h=Number.isFinite(tagHeight)&&tagHeight>=8&&tagHeight<=70?tagHeight:profile.estimatedHeight;
 const gates=profile.kind==="gates",ieb=profile.kind==="ieb",lsb=profile.kind==="lsb",fh=h/profile.floors,panels=[];
 const edges=ring.map((a,i)=>{const q=ring[(i+1)%ring.length],dx=q[0]-a[0],dz=q[1]-a[1],len=Math.hypot(dx,dz);
  return {a,q,len,ux:len?dx/len:0,uz:len?dz/len:0,nx:len?dz/len:0,nz:len?-dx/len:0};});
 // Exact shared vertices with ECE in the pinned Seattle world. No projecting fixtures on party walls.
 const joint=new Set(["140.3,172.41","143.78,166.61","173.94,177.56","175.1,174.75"]);
 const visible=edges.filter(e=>e.len>=1.4&&(profile.kind!=="allen"||!(joint.has(e.a.join(","))&&joint.has(e.q.join(",")))));
 const entry=visible.filter(e=>e.len>=4).sort((a,b)=>(b.len*(profile.kind==="allen"?b.nx:-b.nx))-(a.len*(profile.kind==="allen"?a.nx:-a.nx)))[0];
 let column=0;
 for(const e of visible){
  const {a,len,ux,uz,nx,nz}=e,angle=Math.atan2(nx,nz);
  const add=(mat,t,y,w,ht,d,offset,rotation=angle)=>{if(w<=0||ht<=0||d<=0)return;panels.push({mat,x:a[0]+ux*t+nx*offset,y,z:a[1]+uz*t+nz*offset,w,ht,d,angle:rotation});};
  const solar=lsb&&nx<-.30&&nz>.30;
  // Align the thin photovoltaic glass fins with the more closely spaced solar curtain-wall bays.
  // Pitch is an estimate, not a surveyed count or exact facade layout.
  const n=Math.max(1,Math.round(len/(solar?1.0:lsb?1.45:ieb?3.25:gates?2.35:3.15))),bay=len/n,margin=Math.min(.12,bay*.07);
  add(gates?"black":"plinth",len/2,.28,len-margin*2,.56,.12,.06);
  add(gates?"black":"metal",len/2,h-.18,len-margin*2,.36,.18,.09);
  for(let j=0;j<n;j++,column++){
   const t=(j+.5)*bay;
   for(let f=0;f<profile.floors;f++){
    const y=f*fh,door=f===0&&e===entry&&j===Math.floor(n/2);
    if(ieb){
     const broad=(column+2*f)%5===0, pop=broad&&f>1&&(column+f)%3===0;
     const w=Math.min(bay-.24,door?bay*.9:broad?bay*.78:bay*(.19+.11*((column+f)%3)));
     const ht=door?fh*.88:fh*(broad?.78:.70), cy=y+fh*.52;
     const depth=pop?.48:.12;
     add("iebTrim",t,cy,w+.08,ht+.08,depth,depth/2+.02);
     add("glass",t,cy,w,ht,.055,depth+.025);
     if(pop){
      // The UW exterior photo shows glazed returns on the projecting black window box,
      // with slim front mullions. Keep the opaque shell/collision behind the decorative glazing.
      for(const side of [-1,1]){
       add("glass",t+side*((w+.08)/2+.018),cy,.40,ht-.08,.035,.275,angle+Math.PI/2);
       add("iebTrim",t+side*w/2,cy,.045,ht,.075,depth+.065);
       add("iebTrim",t+side*w/6,cy,.045,ht,.075,depth+.065);
      }
      add("iebTrim",t,cy+ht/2,w+.13,.10,.55,.29);
      add("iebTrim",t,cy-ht/2,w+.13,.10,.55,.29);
     }else if(broad||door)add("iebTrim",t,cy,.045,ht,.07,depth+.065);
     // Sparse darker honed brick accents; not a measured brick-by-brick survey.
     for(let k=0;k<3;k++){const yy=y+fh*(.15+.29*k);if((column*7+f*3+k)%4===0)add("iebAccent",t-bay*.39,yy,Math.min(.22,bay*.09),.075,.035,.026);}
    }else if(lsb){
     const podium=f===0,glassHeight=fh*(podium?.66:.88),w=bay-2*margin;
     const copper=!solar&&nx<-.35&&((column%5)===0||column%5===1)&&f>0;
     if(copper){add("lsbCopper",t,y+fh*.5,w,fh-.06,.12,.08);}
     else{add(podium?"lobby":"lsbGlass",t,y+fh*.52,w,glassHeight,.11,.07);add("metal",t,y+fh*.52,.055,glassHeight,.16,.14);}
     add("lsbSilver",t,y+fh-.065,bay-.04,.13,.20,.11);
     if(solar&&f>=2){add("pv",t-bay*.5+margin*.5,y+fh*.51,.028,fh*.90,.52,.29);}
     if(door)add("metal",t,y+fh*.48,.06,fh*.76,.18,.16);
    }else if(gates){
     // Pair consecutive stories into vertical rainscreen strips. Four finish variants
     // approximate the documented flat/grooved matte/gloss terracotta, not timber.
     const tier=Math.floor((f-1)/2),solid=f>0&&((column+tier)%3===0||(column+tier)%7===1);
     if(solid){
      const w=bay-2*margin,finish=(column+tier)%4,mat="clay"+finish;
      const depth=finish>=2?.23:.15;
      add(mat,t,y+fh*.5,w,fh-.14,depth,depth/2+.045);
      for(const k of (finish%2===0?[0]:[-1,0,1]))add("clayJoint",t+k*w/4,y+fh*.5,.018,fh-.22,.018,depth+.052);
      for(const k of [.34,.67])add("clayJoint",t,y+fh*k,w-.035,.016,.016,depth+.052);
     }else{
      const w=bay-2*margin;
      add(f===0?"lobby":"glass",t,y+fh*(f===0?.51:.57),w,fh*(f===0?.88:.68),.085,.065);
      if(f>0)add("black",t,y+fh*.13,w,fh*.24,.12,.08);
      add("black",t,y+fh*.53,.055,fh*.87,.13,.12);
      if(door){
       const dh=Math.min(2.55,fh*.84),dw=Math.min(1.9,w*.9);
       add("lobby",t,dh/2+.06,dw,dh,.09,.135);
       for(const k of [-1,0,1])add("black",t+k*dw/2,dh/2+.06,.055,dh,.15,.19);
       for(const k of [-1,1])add("metal",t+k*.12,dh*.48,.045,Math.min(.55,dh*.32),.075,.29);
       add("black",t,dh+.09,dw+.08,.09,.19,.18);
      }
     }
     add("black",t,y+fh-.045,bay-margin,.09,.18,.10);
    }else{
     const w=Math.min(bay*.72,2.35);
     if(door){
      add("metal",t,y+1.65,w+.22,3.1,.13,.075);add("lobby",t,y+1.65,w,2.95,.10,.13);
      add("metal",t,y+1.58,.075,2.9,.18,.19);
     }else if(e===entry&&j===Math.floor(n/2)){
      // The Allen facade has a tall metal-framed glazed entrance bay. Position
      // is a street-facing approximation, not a surveyed atrium reconstruction.
      const aw=bay*.86;
      add("glass",t,y+fh*.5,aw,fh-.10,.11,.10);
      for(const k of [-1,0,1])add("metal",t+k*aw/2,y+fh*.5,.075,fh-.05,.22,.18);
      add("metal",t,y+fh*.5,aw,.06,.20,.18);
      add("metal",t,y+fh-.055,aw,.11,.22,.18);
     }else{
      add("metal",t,y+fh*.56,w+.10,fh*.62,.10,.065);
      add("glass",t,y+fh*.56,w,fh*.57,.11,.12);
      add("metal",t,y+fh*.56,.055,fh*.57,.16,.18);
      if(f>0&&f<profile.floors-1){
       add("shade",t,y+fh*.91,w+.16,.13,.60,.29);
       for(const k of [-1,1])add("metal",t+k*w*.43,y+fh*.88,.09,.12,.56,.29);
       add("metal",t,y+fh*.91,w+.18,.10,.08,.59);
      }
      add("plinth",t,y+fh*.24,w+.14,.13,.20,.12);
     }
     if(f===profile.floors-1){
      add("metal",t,h-.52,bay-margin,.96,.16,.09);
      for(const k of [-.3,0,.3])add("shade",t+k*bay,h-.52,.035,.88,.045,.19);
     }
    }
   }
  }
  if(e===entry){
   const t=(Math.floor(n/2)+.5)*bay;
   add(gates||ieb?"black":"shade",t,Math.min(3.32,fh-.12),Math.min(len-.2,bay*1.8),.22,.72,.34);
  }
 }
 return {profile,ring,h,panels};
}

export function createResearchBuilding(T,b,baseHeight) {
 const plan=researchPlan(b);if(!plan)return null;
 const {profile,ring,h,panels}=plan;
 const group=new T.Group();group.name=profile.name;group.userData.landmarkType="research";group.userData.osmId=String(b.id);group.userData.height=h;
 const palette={iebTrim:[0x303238,.65,.28],iebAccent:[0x493a37,.78,0],iebBrick:[0x785347,.94,0],lsbCopper:[0x986447,.78,.15],lsbGlass:[0x50717e,.28,.24],lsbSilver:[0xa6b2b8,.55,.35],pv:[0x425d59,.30,.22],brick:[0x95613e,.92,0],black:[0x292f33,.72,.22],plinth:[0xa9a7a0,.92,0],metal:[0x69747a,.63,.30],shade:[0xb6b9b6,.58,.23],glass:[0x314c5b,.26,.22],lobby:[0x47656c,.30,.16],clay0:[0xb87848,.82,0],clay1:[0xc48a59,.82,0],clay2:[0xa96842,.46,0],clay3:[0xb98255,.46,0],clayJoint:[0x82583e,.92,0],roof:[0x52595d,.9,0]};
 const materials=new Map();
 const mat=key=>{if(!materials.has(key)){const [color,roughness,metalness]=palette[key];materials.set(key,new T.MeshStandardMaterial({color,roughness,metalness}));}return materials.get(key);};
 const shape=new T.Shape();ring.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
 const shell=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});shell.rotateX(-Math.PI/2);
 group.add(new T.Mesh(shell,[mat("roof"),mat(profile.kind==="gates"?"black":profile.kind==="ieb"?"iebBrick":profile.kind==="lsb"?"lsbSilver":"brick")]));
 const cube=new T.BoxGeometry(1,1,1),rows=new Map();
 for(const p of panels){if(!rows.has(p.mat))rows.set(p.mat,[]);rows.get(p.mat).push(p);}
 const o=new T.Object3D();
 for(const [key,batch] of rows){const m=new T.InstancedMesh(cube,mat(key),batch.length);
  batch.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.rotation.y=p.angle;o.scale.set(p.w,p.ht,p.d);o.updateMatrix();m.setMatrixAt(i,o.matrix);});
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);
 }
 return group;
}
