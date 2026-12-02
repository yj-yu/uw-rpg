// Original vehicle models and driving parameters for the UW preview.
export const VEHICLES={
 hatchback:{name:"Hatchback",width:1.68,length:3.65,height:1.48,maxSpeed:21,accel:5.4,turn:1.75},
 sedan:{name:"Sedan",width:1.84,length:4.55,height:1.44,maxSpeed:33,accel:6.2,turn:1.45},
 suv:{name:"SUV",width:1.98,length:4.80,height:1.84,maxSpeed:26,accel:5.0,turn:1.22},
 shuttle:{name:"Campus Shuttle",width:2.38,length:6.6,height:2.62,maxSpeed:18,accel:3.3,turn:1.05}
};

// Wheel shoulder, recessed rim and spoke geometry directly reused from
// yj-yu/kaist-rpg fleet-models.js (blob bf9f1feb68272539593c306c5f7378d69ff7d2b3),
// maintainer-authorized source reuse. No model downloads or third-party textures.
// UW keeps its own tyre radius, track, wheelbase and -Z-forward chassis.
const wheelCache=new WeakMap();
function wheelVisual(T,type,side){
 let cache=wheelCache.get(T);
 if(!cache){cache={material:new T.MeshStandardMaterial({vertexColors:true,metalness:.17,roughness:.43,side:T.DoubleSide}),geometries:new Map()};wheelCache.set(T,cache)}
 const style={hatchback:"ray",sedan:"sonata",suv:"sorento",shuttle:"shuttle"}[type]||"sonata",key=style+":"+side;
 if(!cache.geometries.has(key)){
  const s={p:[],c:[]},colors=new Map();
  function tri(s,col,a,b,c){s.p.push(...a,...b,...c);if(!colors.has(col))colors.set(col,new T.Color(col));const v=colors.get(col);for(let i=0;i<3;i++)s.c.push(v.r,v.g,v.b);}
  function quad(s,col,a,b,c,d){tri(s,col,a,b,c);tri(s,col,a,c,d);}
  function wheel(s,x,y,z,r,thick,side,style){
    const n=style==="roadster"?20:style==="cybertruck"?10:style==="grandeur"?18:16,rx=x+side*(thick/2+.002), ring=(xx,rr,i)=>[xx,y+rr*Math.sin(i*Math.PI*2/n),z+rr*Math.cos(i*Math.PI*2/n)];
    for(let i=0;i<n;i++){
      const j=i+1,inner=x-side*thick/2,mid=rx-side*.025;
      quad(s,0x202328,ring(inner,r*.96,i),ring(inner,r*.96,j),ring(mid,r,j),ring(mid,r,i));
      quad(s,0x303238,ring(mid,r,i),ring(mid,r,j),ring(rx,r*.91,j),ring(rx,r*.91,i));
      quad(s,0x25282d,ring(rx,r*.91,i),ring(rx,r*.91,j),ring(rx,r*.66,j),ring(rx,r*.66,i));
      quad(s,0xb6bec3,ring(rx+side*.002,r*.675,i),ring(rx+side*.002,r*.675,j),ring(rx+side*.002,r*.63,j),ring(rx+side*.002,r*.63,i));
      const disk=style==="cybercab"?0xb99a65:style==="cybertruck"?0x30363b:style==="modely"?0x343b41:0x40484e;
      tri(s,disk,[rx,y,z],ring(rx,r*.63,i),ring(rx,r*.63,j));
      if(style==="ioniq5police")continue; // The cut aero spokes are part of its dedicated wheel face.
      if(style==="roadster"){
        if(i%4===0){
          const face=rx+side*.013;
          quad(s,0xb3b7bc,ring(face,r*.16,i),ring(face,r*.80,i+.1),ring(face,r*.75,i+.98),ring(face,r*.23,i+.74));
          quad(s,0x505962,ring(face,r*.23,i+.74),ring(face,r*.75,i+.98),ring(face,r*.57,i+1.29),ring(face,r*.19,i+1.05));
        }
        continue;
      }
      if(style==="grandeur"||style==="sonata"||style==="ray"){
        const split=style==="ray"?2:1;
        if(i%split===0){
          quad(s,0xa6b1ba,ring(rx+side*.005,r*.21,i),ring(rx+side*.005,r*.61,i+.43),ring(rx+side*.005,r*.58,i+1.01),ring(rx+side*.005,r*.22,i+.41));
        }
        continue;
      }
      if(style!=="cybercab"&&i%2===0){
        quad(s,style==="roadster"?0x777e83:style==="cybertruck"?0x454b51:0x9da6ac,ring(rx+side*.003,r*.18,i),ring(rx+side*.003,r*.61,i-.15),ring(rx+side*.003,r*.62,i+(style==="modely"?1.65:.82)),ring(rx+side*.003,r*.17,i+.47));
      }
    }
  }
  const r=.34,thick=.23;
  wheel(s,0,0,0,r,thick,side,style);
  // UW wheels are exposed from both sides in the orbit view. Close the donor's
  // inner shoulder with a dark disk, without extending the contact radius.
  const n=16,inner=-side*thick/2;
  const p=i=>[inner,r*.96*Math.sin(i*Math.PI*2/n),r*.96*Math.cos(i*Math.PI*2/n)];
  for(let i=0;i<n;i++)tri(s,0x202328,[inner,0,0],p(i),p(i+1));
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(s.p,3));
  g.setAttribute("color",new T.Float32BufferAttribute(s.c,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  cache.geometries.set(key,g);
 }
 const mesh=new T.Mesh(cache.geometries.get(key),cache.material);
 mesh.name="Detailed wheel";return mesh;
}

// Layered lens, grille and reflector geometry directly adapted from KAIST RPG
// fleet-models.js blob bf9f1feb68272539593c306c5f7378d69ff7d2b3 (maintainer-authorized reuse).
// Keep UW chassis dimensions, wheel pivots and -Z forward. No photo-derived claims.
function addVehicleFascia(T,root,type,color,w,l,h,low){
 const trim=0x20252b,windowEdge=0x212e39,chrome=0xb7c4c9,red=0xdd323c;
 const body={p:[],c:[]},lights={p:[],c:[]},colors=new Map();
 function tri(s,col,a,b,c){
   const target=col===0xe5f4fd||col===red?lights:s;
   target.p.push(...a,...b,...c);
   if(!colors.has(col))colors.set(col,new T.Color(col));const v=colors.get(col);
   for(let i=0;i<3;i++)target.c.push(v.r,v.g,v.b);
 }
 function quad(s,col,a,b,c,d){tri(s,col,a,b,c);tri(s,col,a,c,d);}
 function uwFascia(id,s,W,L,h,t,paint){
  const dark=0x161a1f, graphite=0x373d43, smoke=0x53616d, sil=0x9fadb6, ice=0xe5f4fd;
  const square=["ray","tucson","sorento"].includes(id);
  let back=false,depth=.043;
  const point=(x,y)=>{
    const sign=back?-1:1,top=back?t:h;
    // UW's existing chassis is flat at each end, and faces -Z.
    return [x*W,.35+y*top,-sign*(L+.004+depth*.42)];
  };
  function polygon(c,points){
    const v=points.map(([x,y])=>point(x,y));for(let i=1;i<v.length-1;i++)tri(s,c,v[0],v[i],v[i+1]);
  }
  // Ruled strips follow the bumper curve even when almost two metres wide.
  function band(c,x0,x1,bot,top,z=0){
    const previous=depth;depth+=z;
    const steps=Math.max(1,Math.ceil(Math.abs(x1-x0)/.115));
    for(let i=0;i<steps;i++){
      const a=x0+(x1-x0)*i/steps,b=x0+(x1-x0)*(i+1)/steps;
      const val=(v,x)=>typeof v==="function"?v(x):v;
      polygon(c,[[a,val(bot,a)],[b,val(bot,b)],[b,val(top,b)],[a,val(top,a)]]);
    }
    depth=previous;
  }
  function trace(c,points,thick,z=0){
    depth+=z;
    for(let i=1;i<points.length;i++){
      const [ax,ay]=points[i-1],[bx,by]=points[i],n=Math.max(1,Math.ceil(Math.abs(ax-bx)/.14));
      const dx=(bx-ax)*W,dy=(by-ay)*(back?t:h),len=Math.hypot(dx,dy)||1;
      const nx=-dy/len*thick*.5/W,ny=dx/len*thick*.5/(back?t:h);
      for(let j=0;j<n;j++){
        const x=ax+(bx-ax)*j/n,y=ay+(by-ay)*j/n,xx=ax+(bx-ax)*(j+1)/n,yy=ay+(by-ay)*(j+1)/n;
        quad(s,c,point(x-nx,y-ny),point(xx-nx,yy-ny),point(xx+nx,yy+ny),point(x+nx,y+ny));
      }
    }
    depth-=z;
  }
  function mirrored(fn){for(const side of [-1,1])fn(side);}
  function flank(k,c,points,z=0){depth+=z;polygon(c,points.map(([x,y])=>[k*x,y]));depth-=z;}
  function lamps(k,points,width=.026){
    trace(0x7b95a6,points.map(([x,y])=>[k*x,y]),width*1.6,.063);
    trace(ice,points.map(([x,y])=>[k*x,y]),width,.069);
  }
  // Blank generic plate, no source badges or registration data.
  function plate(y){band(trim,-.22,.22,y-.045,y+.045,.06);band(0xe0e4df,-.20,.20,y-.035,y+.035,.075);}
  function grille(w,low,high,pattern){
    const shrink=x=>(Math.max(0,Math.abs(x)/w-.80)/.20)**2;
    band(dark,-w,w,x=>low+.048*shrink(x),x=>high-.044*shrink(x),.007);
    depth+=.023;
    if(pattern==="mesh"){
      const dx=.095,dy=.056;
      for(let j=0;j<Math.floor((high-low-.06)/dy);j++){
        const y=low+.035+dy*j;
        for(let i=0;i<Math.floor(2*w/dx)-1;i++){
          const x=-w+.065+i*dx+(j%2)*dx*.46;
          if(y<low+.035+.045*shrink(x)||y>high-.035-.045*shrink(x))continue;
          polygon(j%2?0x87919a:0x6b7680,[[x,y+dy*.44],[x+dx*.45,y],[x+dx*.87,y+dy*.44],[x+dx*.44,y+dy*.22]]);
        }
      }
    }else if(pattern==="vanes"){
      for(let j=1;j<=3;j++)band(graphite,-w*.92,w*.92,low+(high-low)*j/4,low+(high-low)*j/4+.014);
    }
    depth-=.023;
  }
  if(id==="avante"){
    // Upper brow and dark corner pods read independently of the trapezoid below.
    band(0x253044,-.79,.79,.845,.881,.013);
    grille(.77,.30,.752,"vanes");
    mirrored(k=>{
      flank(k,graphite,[[.58,.75],[.79,.88],[.87,.73],[.83,.43],[.69,.44],[.57,.62]],.038);
      flank(k,0x141c29,[[.61,.728],[.79,.832],[.82,.77],[.79,.53],[.67,.54]],.042);
      lamps(k,[[.43,.866],[.705,.868],[.863,.952]],.024);
      lamps(k,[[.67,.708],[.752,.729]],.023);
      flank(k,paint,[[.56,.30],[.83,.31],[.84,.49],[.69,.49]],.042);
    });
    plate(.55);
  }else if(id==="grandeur"){
    // GN7's wide oval diamond intake, low bright lip and uninterrupted horizon lamp.
    const limit=x=>Math.max(0,(Math.abs(x)-.69)/.15)**2;
    band(sil,-.85,.85,x=>.26+.115*limit(x),x=>.751-.122*limit(x),.008);
    depth+=.018;grille(.828,.284,.73,"mesh");depth-=.018;
    band(dark,-.86,.86,x=>.852+.035*limit(x),x=>.896+.035*limit(x),.017);
    trace(ice,[[-.86,.912],[-.61,.866],[0,.858],[.61,.866],[.86,.912]],.021,.038);
    plate(.51);
  }else if(id==="sonata"){
    trace(windowEdge,[[-.91,.97],[-.71,.91],[0,.873],[.71,.91],[.91,.97]],.037,.023);
    trace(ice,[[-.91,.97],[-.71,.91],[0,.873],[.71,.91],[.91,.97]],.018,.043);
    grille(.77,.29,.79,"vanes");
    mirrored(k=>{
      flank(k,0x293038,[[.55,.78],[.78,.841],[.88,.77],[.86,.52],[.74,.48]],.042);
      for(let n=0;n<3;n++)flank(k,smoke,[[.631+n*.047,.727],[.65+n*.046,.758],[.68+n*.046,.743],[.652+n*.046,.704]],.054);
      trace(sil,[[k*.57,.78],[k*.73,.45],[k*.835,.329]],.039,.063);
      flank(k,paint,[[.62,.314],[.85,.30],[.88,.35],[.72,.438]],.055);
    });plate(.57,true);
  }else if(id==="tucson"){
    // Long body-colour plinth above the skid plate, DRLs turning vertically at the corners.
    band(0x453f38,-.85,.85,.844,.875,.015);
    band(0x605f58,-.81,.81,.740,.760,.017);
    grille(.84,.56,.698,"plain");
    grille(.69,.267,.449,"vanes");
    mirrored(k=>{
      flank(k,trim,[[.59,.695],[.77,.90],[.86,.944],[.88,.79],[.814,.48],[.726,.48]],.034);
      lamps(k,[[.12,.863],[.63,.866],[.806,.899],[.74,.672]],.025);
      flank(k,sil,[[.49,.56],[.77,.56],[.84,.337],[.69,.352],[.61,.462]],.048);
      flank(k,0x38434c,[[.72,.595],[.82,.642],[.806,.49],[.72,.484]],.058);
    });plate(.59);
  }else if(id==="sorento"){
    grille(.73,.59,.894,"mesh");
    grille(.63,.27,.47,"vanes");
    mirrored(k=>{
      flank(k,0x191f26,[[.604,.907],[.844,.931],[.856,.538],[.797,.456],[.64,.516]],.040);
      for(let j=0;j<3;j++)flank(k,smoke,[[.681,.827-j*.095],[.755,.844-j*.095],[.755,.775-j*.095],[.683,.764-j*.095]],.056);
      lamps(k,[[.43,.887],[.799,.898],[.793,.555],[.757,.494]],.030);
      flank(k,sil,[[.44,.28],[.78,.288],[.81,.416],[.70,.405],[.655,.344],[.47,.339]],.045);
    });plate(.52);
  }else if(id==="ray"){
    // Rounded blank upper panel and two separate graphite, C-shaped lamp housings.
    const v=x=>Math.max(0,(Math.abs(x)-.46)/.18);
    band(0x373e40,-.67,.67,x=>.611+.038*v(x),x=>.898-.026*v(x),.015);
    band(paint,-.644,.644,x=>.631+.044*v(x),x=>.882-.039*v(x),.028);
    for(const y of [.686,.735,.782])band(0x7e8c87,-.48,.48,y,y+.011,.043);
    mirrored(k=>{
      flank(k,dark,[[.57,.895],[.759,.97],[.853,.912],[.855,.641],[.734,.571],[.572,.572],[.615,.712]],.038);
      flank(k,smoke,[[.642,.857],[.746,.914],[.795,.859],[.779,.727],[.654,.727]],.054);
      lamps(k,[[.605,.598],[.744,.622],[.808,.706],[.815,.849],[.763,.919]],.031);
      trace(chrome,[[k*.621,.665],[k*.749,.688]],.022,.061);
    });
    grille(.71,.28,.466,"mesh");plate(.535);
  }else{
    // Bongo's narrow cab face, tall wrapped lenses and full-width grey bumper.
    band(0x747a7c,-.88,.88,.29,.456,.02);
    grille(.49,.456,.61,"vanes");
    mirrored(k=>{
      flank(k,trim,[[.55,.91],[.72,.997],[.855,.908],[.826,.64],[.728,.55],[.587,.599]],.026);
      flank(k,chrome,[[.608,.883],[.728,.941],[.794,.864],[.762,.69],[.657,.636],[.59,.689]],.043);
      flank(k,ice,[[.618,.84],[.728,.915],[.76,.85],[.712,.723],[.627,.703]],.055);
      flank(k,0xe4a548,[[.603,.674],[.751,.73],[.73,.661],[.611,.633]],.059);
      lamps(k,[[.663,.371],[.788,.383]],.041);
    });plate(.47,true);
  }
  back=true;depth=.038;
  if(id==="bongo")return;
  if(id==="ray"){
    mirrored(k=>{
      flank(k,0x292b31,[[.59,.99],[.81,.98],[.90,.90],[.89,.77],[.81,.60],[.60,.59]],.018);
      const hook=[[.61,.95],[.74,.95],[.781,.916],[.781,.669],[.744,.624],[.61,.624]];
      trace(red,hook.map(([x,y])=>[k*x,y]),.032,.047);
      for(const y of [.66,.826])flank(k,0xa82e35,[[.633,y],[.716,y],[.731,y+.081],[.638,y+.081]],.044);
      for(const y of [.757,.782])trace(sil,[[k*.603,y],[k*.81,y],[k*.856,y+.014]],.014,.052);
    });
  }else if(id==="sorento"){
    mirrored(k=>{
      flank(k,0x392c34,[[.56,.979],[.83,.968],[.858,.938],[.851,.61],[.76,.60],[.75,.872],[.686,.87],[.68,.591],[.59,.595]],.024);
      trace(red,[[k*.60,.945],[k*.676,.934],[k*.672,.619]],.032,.051);
      trace(red,[[k*.707,.944],[k*.81,.931],[k*.812,.626]],.034,.051);
    });
    band(0x3c4145,-.83,.83,.29,.37,.022);
    band(sil,-.72,.72,.295,.319,.035);
  }else if(id==="tucson"||id==="avante"){
    mirrored(k=>{
      const x=id==="avante"?.70:.74;
      flank(k,0x452d33,[[x-.11,.94],[x+.10,.92],[x+.105,.66],[x+.015,.583],[x-.06,.65]],.012);
      trace(red,[[k*(x-.07),.92],[k*(x+.066),.904],[k*(x+.059),.641]],.037,.04);
    });
  }else{
    trace(0x482c32,[[-.84,.89],[-.72,.84],[0,.817],[.72,.84],[.84,.89]],.063,.018);
    trace(red,[[-.84,.89],[-.72,.84],[0,.817],[.72,.84],[.84,.89]],.026,.043);
    if(id==="sonata")mirrored(k=>trace(red,[[k*.79,.868],[k*.79,.686]],.031,.04));
  }
  // The tailgate recess, low reflectors and badge should still read at a rear quarter angle.
  if(square)band(graphite,-.272,.272,.47,.641,.016);
  mirrored(k=>trace(0x9b3034,[[k*.66,.343],[k*.80,.350]],.020,.042));
  plate(.57,id==="sonata");
}
 const id={hatchback:"ray",sedan:"sonata",suv:"sorento",shuttle:"ray"}[type]||"sonata";
 uwFascia(id,body,w/2,l/2,h*low,h*low,new T.Color(color).getHex());
 for(const [name,s,glow] of [["Layered vehicle fascia",body,false],["Vehicle lens strips",lights,true]]){
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(s.p,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(s.c,3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  const mat=glow?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.22,side:T.DoubleSide});
  const mesh=new T.Mesh(geo,mat);mesh.name=name;root.add(mesh);
 }
}

// Tapered glazing and three-ring side mirror housings adapted from authorized
// yj-yu/kaist-rpg fleet-models.js, blob bf9f1feb68272539593c306c5f7378d69ff7d2b3.
// No photo-derived claim. The UW chassis, envelope, wheelbase and -Z-forward convention remain unchanged.
export function buildVehicleUpperBody(w,l,h,cab,type){
 const parts={paint:[],glass:[],trim:[],mirror:[]};
 function tri(s,col,a,b,c){s[col].push(...a,...b,...c);}
 function quad(s,col,a,b,c,d){tri(s,col,a,b,c);tri(s,col,a,c,d);}
 // The loft triangulation is copied from KAIST fleet-models.js.
 function loft(s,col,rings,cap=true){
  for(let i=1;i<rings.length;i++){
    const a=rings[i-1],b=rings[i];
    for(let k=0;k<a.length;k++){const j=(k+1)%a.length;quad(s,col,a[k],b[k],b[j],a[j]);}
  }
  if(cap)for(const [i,reverse] of [[0,true],[rings.length-1,false]]){
    const r=rings[i];for(let k=1;k<r.length-1;k++)tri(s,col,r[0],r[reverse?k+1:k],r[reverse?k:k+1]);
  }
 }
 const bus=type==="shuttle",y0=h*(1-cab),y1=h;
 const mid=l*.04,half=l*(bus?.42:.26),bottomF=mid-half,bottomR=mid+half;
 const topF=bottomF+l*(bus?.025:.095),topR=bottomR-l*(bus?.025:.055);
 const x0=w*.445,x1=w*(bus?.425:.365);
 const ring=(y,x,f,r)=>[[-x,y,f],[x,y,f],[x,y,r],[-x,y,r]];
 loft(parts,"glass",[ring(y0,x0,bottomF,bottomR),ring(y1,x1,topF,topR)]);
 // Tapered painted roof, within the original roof height and width.
 loft(parts,"paint",[ring(y1,x1+.009,topF-.012,topR+.012),ring(h+.07,x1*.97,topF+.025,topR-.025)]);
 for(const side of [-1,1]){
  // Belt line, A/B/C pillars and additional shuttle window mullions follow the actual glazing surface.
  const sidePoint=(t,v)=>[side*(x0+(x1-x0)*v+.002),y0+(y1-y0)*v,bottomF+(bottomR-bottomF)*t+v*((topF-bottomF)+(topR-bottomR-topF+bottomF)*t)];
  const strip=(col,a,b,v0,v1)=>quad(parts,col,sidePoint(a,v0),sidePoint(b,v0),sidePoint(b,v1),sidePoint(a,v1));
  strip("trim",0,1,0,.045);
  strip("trim",0,1,.955,1);
  for(const t of (bus?[0,.25,.5,.75,1]:[0,.49,1]))strip("paint",Math.max(0,t-.023),Math.min(1,t+.023),0,1);
  // Adapt KAIST's three-ring mirror housing to the UW -Z-forward body.
  const mx=side*w*.55,my=h*.68,mz=-l*.16;
  const mirrorRing=(z,x,y)=>[[mx-x,my-y,mz+z],[mx-x,my+y,mz+z],[mx+x,my+y,mz+z],[mx+x,my-y,mz+z]];
  loft(parts,"paint",[-.073,.008,.070].map((off,i)=>mirrorRing(off,i===1?.108:.077,i===1?.073:.046)));
  // A small rear-facing insert is the reflective surface, not a camera or a decal.
  quad(parts,"mirror",...mirrorRing(.073,.066,.035));
  const stem=(x,y,z)=>[[x,y-.018,z-.021],[x,y+.018,z-.021],[x,y+.018,z+.021],[x,y-.018,z+.021]];
  const mountV=Math.max(0,Math.min(1,(my-.025-y0)/(y1-y0)));
  const mountX=x0+(x1-x0)*mountV-.006;
  loft(parts,"trim",[stem(side*mountX,my-.025,mz),stem(side*(w*.55-.060),my-.025,mz)]);
 }
 return parts;
}

function addVehicleUpperBody(T,root,type,color,w,l,h,cab){
 const data=buildVehicleUpperBody(w,l,h,cab,type);
 const styles={paint:{color,roughness:.32,metalness:.38},glass:{color:0x344d60,roughness:.13,metalness:.2},trim:{color:0x20252b,roughness:.7},mirror:{color:0xa9b6bd,metalness:.65,roughness:.14}};
 const names={paint:"Sculpted roof and pillars",glass:"Tapered cabin glazing",trim:"Window seals and mirror mounts",mirror:"Rear-facing mirror glass"};
 for(const [key,p] of Object.entries(data)){
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({...styles[key],side:T.DoubleSide}));mesh.name=names[key];root.add(mesh);
 }
}

// Wheel arch arc sampling and sculpted side sections adapted directly from
// KAIST fleet-models.js blob bf9f1feb68272539593c306c5f7378d69ff7d2b3 (authorized).
// Keep the UW axle centers, rolling radius, collision envelope and -Z forward.
export function buildVehicleLowerBody(w,l,h,low){
 const paint=[],trim=[],L=l/2,W=w/2,R=.34,axleY=.35,rocker=.35,rad=R+.060,top=.35+h*low;
 const rearAxle=-l*.32,frontAxle=l*.32;
 // Donor low(z) and cosine cuts, expressed in UW metres rather than normalized z.
 function lower(z){
  for(const axle of [rearAxle,frontAxle]){
   const dx=Math.abs(z-axle);
   if(dx<rad)return Math.max(rocker,axleY+Math.sqrt(Math.max(0,rad*rad-dx*dx)));
  }
  return rocker;
 }
 const cuts=[-L,-L*.9,-L*.78,0,L*.78,L*.9,L];
 for(const axle of [frontAxle,rearAxle])for(let i=0;i<=12;i++)cuts.push(axle+Math.cos(Math.PI*i/12)*rad);
 const zz=[...new Set(cuts.filter(z=>z>=-L&&z<=L).map(z=>+z.toFixed(9)))].sort((a,b)=>a-b);
 const stations=zz.map(z=>({z,bottom:lower(z)}));
 // A full-width shoulder supports the existing fascia; the inset rocker gives
 // the wheel a real cutout instead of overlaying a tyre onto a solid box.
 function ring(z){
  const y=lower(z),mid=y+(top-y)*.35;
  return [[-W*.94,y,z],[-W,mid,z],[-W,top-.045,z],[-W*.96,top,z],
          [W*.96,top,z],[W,top-.045,z],[W,mid,z],[W*.94,y,z]];
 }
 const tri=(s,a,b,c)=>s.push(...a,...b,...c);
 const quad=(s,a,b,c,d)=>{tri(s,a,b,c);tri(s,a,c,d);};
 for(let i=1;i<zz.length;i++){
  const a=ring(zz[i-1]),b=ring(zz[i]);
  for(let k=0;k<8;k++){
   const j=(k+1)%8;
   quad(k===0||k===6||k===7?trim:paint,a[k],b[k],b[j],a[j]);
  }
 }
 for(const z of [-L,L]){
  const r=ring(z),center=[0,(lower(z)+top)/2,z];
  for(let k=0;k<8;k++){const j=(k+1)%8;tri(paint,center,r[k],r[j]);}
 }
 return {paint,trim,stations};
}
function addVehicleLowerBody(T,root,w,l,h,low,paint,dark){
 const data=buildVehicleLowerBody(w,l,h,low);
 for(const [key,name,mat] of [["paint","Sculpted chassis with wheel arches",paint],["trim","Wheel arch and rocker trim",dark]]){
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(data[key],3));
  geo.computeVertexNormals();geo.computeBoundingSphere();
  mat.side=T.DoubleSide;
  const mesh=new T.Mesh(geo,mat);mesh.name=name;root.add(mesh);
 }
 return data.stations;
}

// Side door shut lines and pull handles adapt KAIST fleet-models.js (blob
// bf9f1feb68272539593c306c5f7378d69ff7d2b3, authorized source reuse).
// These are cosmetic closed door details, not simulated opening doors.
export function buildVehicleSideDetails(w,l,h,low,stations,type){
 const seam=[],handles=[],W=w/2,top=.35+h*low;
 const tri=(s,a,b,c)=>s.push(...a,...b,...c);
 const quad=(s,a,b,c,d)=>{tri(s,a,b,c);tri(s,a,c,d);};
 // KAIST fleet-models.js box() topology, directly reused for the pull handles.
 function box(s,x,y,z,w,h,d){
  const p=[];for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1])p.push([x+i*w/2,y+j*h/2,z+k*d/2]);
  for(const [a,b,c,d] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])quad(s,p[a],p[b],p[c],p[d]);
 }
 // Use the exact same sampled lower shell edge, rather than painting through an arch.
 function bottom(z){
  let i=1;while(i<stations.length-1&&stations[i].z<z)i++;
  const a=stations[i-1],b=stations[i],t=(z-a.z)/(b.z-a.z);
  return a.bottom+(b.bottom-a.bottom)*t;
 }
 const edges=type==="hatchback"?[-.19,0,.19]:type==="shuttle"?[-.18,0,.18]:[-.20,0,.20];
 const half=.006;
 for(const side of [-1,1]){
  for(const f of edges){
   const z=f*l;
   // Split at the actual shell's rocker shoulder, so each seam stays on its surface.
   const point=(zz,v)=>{
    const y=bottom(zz),mid=y+(top-y)*.35;
    const yy=v===0?y+.035:v===1?mid:top-.060;
    const x=yy<mid?W*(.94+.06*(yy-y)/(mid-y)):W;
    return [side*(x+.003),yy,zz];
   };
   for(let k=0;k<2;k++)quad(seam,point(z-half,k),point(z+half,k),point(z+half,k+1),point(z-half,k+1));
  }
  for(let i=1;i<edges.length;i++){
   const a=edges[i-1]*l,b=edges[i]*l;
   // The original donor places handles at 17% of the door span; reverse along Z for UW.
   const z=b-.17*(b-a);
   box(handles,side*(W+.007),top-.118,z,.026,.031,Math.min(.16,(b-a)*.26));
  }
 }
 return {seam,handles};
}
function addVehicleSideDetails(T,root,w,l,h,low,type,stations){
 const data=buildVehicleSideDetails(w,l,h,low,stations,type);
 for(const [key,name,style] of [["seam","Door shut lines",{color:0x42484c,roughness:.85}],["handles","Door pull handles",{color:0xb7c4c9,roughness:.35,metalness:.55}]]){
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(data[key],3));geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({...style,side:T.DoubleSide}));mesh.name=name;root.add(mesh);
 }
}

export function createVehicle(T,type='sedan',color=0x4b2e83){
 const spec=VEHICLES[type]||VEHICLES.sedan,{width:w,length:l,height:h}=spec,root=new T.Group();
 const paint=new T.MeshStandardMaterial({color,roughness:.32,metalness:.38});
 const dark=new T.MeshStandardMaterial({color:0x20272e,roughness:.8});
 const low=type==='shuttle'?.36:.43, cab=type==='shuttle'?.84:.49;
 const stations=addVehicleLowerBody(T,root,w,l,h,low,paint,dark);
 addVehicleSideDetails(T,root,w,l,h,low,type,stations);
 addVehicleUpperBody(T,root,type,color,w,l,h,cab);
 addVehicleFascia(T,root,type,color,w,l,h,low);
 const wheels=[];
 for(const x of [-1,1])for(const z of [-1,1]){
  const pivot=new T.Group();pivot.position.set(x*w*.49,.35,z*l*.32);root.add(pivot);
  const spin=new T.Group();pivot.add(spin);
  spin.add(wheelVisual(T,type,x));
  wheels.push({pivot,spin,front:z<0});
 }
 root.userData.spec=spec;root.userData.type=type;
 root.userData.animate=(dt,speed,steer)=>{for(const w of wheels){w.spin.rotation.x-=speed*dt/.34;w.pivot.rotation.y=w.front?-steer*.42:0}};
 return root;
}

// Four-contact roadPose/place adapted from yj-yu/kaist-rpg vehicles.js
// blob 99dafefe20460c7aabde114fa58ea81396c28a6f, lines 176–199;
// maintainer-authorized reuse. UW uses -Z forward and its own vehicle geometry/DEM.
export function vehicleRoadPose(x,z,yaw,spec,height) {
  const half=spec.width*.49, front=-spec.length*.32, rear=spec.length*.32;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const axleHeight=(side,along)=>height(x+side*c+along*s,z-side*s+along*c);
  const fl=axleHeight(-half,front),fr=axleHeight(half,front);
  const rl=axleHeight(-half,rear),rr=axleHeight(half,rear);
  if(![fl,fr,rl,rr].every(Number.isFinite)){
    const y=height(x,z);
    return {y:Number.isFinite(y)?y:0,pitch:0,roll:0};
  }
  const frontY=(fl+fr)/2,rearY=(rl+rr)/2,wheelbase=rear-front;
  // UW's nose is -Z (KAIST's is +Z), and all four wheels share one rigid chassis.
  // Derive an orthonormal plane fit in YXZ order; no collision X/Z or yaw changes.
  const pitch=Math.atan2(frontY-rearY,wheelbase);
  const roll=Math.atan2((fr+rr-fl-rl)/(4*half)*Math.cos(pitch),1);
  return {y:(frontY+rearY)/2+.035,pitch,roll};
}
export function seatVehicleOnRoad(mesh,height) {
  const {x,z}=mesh.position,yaw=mesh.rotation.y;
  const pose=vehicleRoadPose(x,z,yaw,mesh.userData.spec,height);
  mesh.position.y=pose.y;
  mesh.rotation.set(pose.pitch,yaw,pose.roll,"YXZ");
  return pose;
}
