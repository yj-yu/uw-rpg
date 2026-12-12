import {vehicleGroundPose,placeVehicleOnGround,createVehicle,VEHICLES,buildVehicleUpperBody,buildVehicleLowerBody,buildVehicleSideDetails} from '../systems/vehicles.js';
const seatVehicleOnRoad=(mesh,height)=>placeVehicleOnGround(mesh,mesh.position.x,mesh.position.z,mesh.rotation.y,height);
function verifyGrounding(poseFn,seatFn){
  let count=0;const near=(a,b,name)=>{if(!Number.isFinite(a)||Math.abs(a-b)>1e-9)throw Error(name+": "+a+" != "+b);count++};
  const spec={width:1.84,length:4.55},p=(yaw,h)=>poseFn(10,20,yaw,spec,h);
  let a=p(0,()=>12);near(a.y,12.035,"flat clearance");near(a.pitch,0,"flat pitch");near(a.roll,0,"flat roll");
  a=p(0,(x,z)=>100-z*.12);near(a.y,97.635,"north grade center");near(a.pitch,Math.atan(.12),"north-facing uphill");near(a.roll,0,"no cross slope");
  a=p(Math.PI,(x,z)=>100-z*.12);near(a.pitch,-Math.atan(.12),"south-facing downhill");
  a=p(Math.PI/2,(x,z)=>x*.2);near(a.pitch,-Math.atan(.2),"west-facing downhill");near(a.roll,0,"west cross slope");
  a=p(0,(x,z)=>x*.08);near(a.roll,Math.atan(.08),"right-side uphill");near(a.pitch,0,"pure cross slope");
  a=p(0,(x,z)=>x*.08-z*.12);near(a.roll,Math.atan(.08),"compound grade");
  a=p(0,(x,z)=>x===10&&z===20?4:NaN);near(a.y,4,"invalid contact fallback");near(a.pitch,0,"invalid contact no pitch");near(a.roll,0,"invalid contact no roll");
  const mesh={position:{x:10,y:0,z:20,set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{y:.3,set(x,y,z,order){this.x=x;this.y=y;this.z=z;this.order=order}},userData:{spec}};
  seatFn(mesh,()=>8);near(mesh.position.x,10,"preserve x");near(mesh.position.z,20,"preserve z");near(mesh.rotation.y,.3,"preserve heading");near(mesh.position.y,8.035,"actual mesh height");
  if(mesh.rotation.order!=="YXZ")throw Error("rotation order");count++;
  return count;
}
console.log(verifyGrounding(vehicleGroundPose,seatVehicleOnRoad)+' vehicle ground contact checks passed');

function verifyWheelGeometry(T,createVehicle,VEHICLES){
 let count=0;
 const check=(ok,msg)=>{if(!ok)throw Error(msg);count++};
 const near=(a,b,msg)=>check(Math.abs(a-b)<1e-6,msg);
 for(const type of Object.keys(VEHICLES)){
  const root=createVehicle(T,type),spec=VEHICLES[type],wheels=[];
  root.traverse(o=>{if(o.name==="Tyre and alloy rim")wheels.push(o)});
  check(wheels.length===4,type+" replaces four wheel assemblies");
  for(const wheel of wheels){
   const pivot=wheel.parent.parent,g=wheel.geometry,p=g.attributes.position,c=g.attributes.color;
   near(Math.abs(pivot.position.x),spec.width*.49,type+" unchanged track");
   near(Math.abs(pivot.position.z),spec.length*.32,type+" unchanged axle");
   near(pivot.position.y,.35,type+" unchanged axle height");
   check(p.count===c.count&&p.count>200,type+" vertex-colour mesh");
   check(p.array.every(Number.isFinite)&&c.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite),type+" finite geometry");
   let radius=0,halfWidth=0;
   for(let i=0;i<p.count;i++){radius=Math.max(radius,Math.hypot(p.getY(i),p.getZ(i)));halfWidth=Math.max(halfWidth,Math.abs(p.getX(i)));}
   near(radius,.34,type+" unchanged rolling radius");
   check(halfWidth<=.12501,type+" fits old hub width");
  }
  const other=createVehicle(T,type),otherWheels=[];
  other.traverse(o=>{if(o.name==="Tyre and alloy rim")otherWheels.push(o)});
  check(wheels.every((w,i)=>w.geometry===otherWheels[i].geometry),type+" shared geometry");
  root.userData.animate(.1,3.4,1);
  for(const w of wheels){
   near(w.parent.rotation.x,-1,type+" wheel rolls");
   near(w.parent.parent.rotation.y,w.parent.parent.position.z<0?-.42:0,type+" steering unchanged");
  }
 }
 return count;
}

// Run with Three.js r160 installed (npm install --no-save --no-package-lock three@0.160.1).
const T=await import('three');
console.log(verifyWheelGeometry(T,createVehicle,VEHICLES)+' vehicle wheel geometry checks passed');

function verifyFascia(T,createVehicle,VEHICLES,seatVehicleOnRoad){
 let count=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);count++};
 for(const type of Object.keys(VEHICLES)){
  const root=createVehicle(T,type),spec=VEHICLES[type];
  const meshes=root.children.filter(o=>["Layered vehicle fascia","Vehicle lens strips","Tail light strips"].includes(o.name));
  check(meshes.length===3,type+" independent front and rear light meshes");
  check(!root.children.some(o=>["Headlight","Tail light","Front grille","License plate"].includes(o.name)),type+" old meshes removed");
  for(const m of meshes){
   const p=m.geometry.attributes.position,c=m.geometry.attributes.color;
   check(p.count>30&&p.count===c.count,type+" vertex counts");
   check(p.array.every(Number.isFinite)&&m.geometry.attributes.normal.array.every(Number.isFinite)&&c.array.every(Number.isFinite),type+" finite geometry");
   let front=0,rear=0;
   for(let i=0;i<p.count;i++){
    const z=p.getZ(i),x=p.getX(i),y=p.getY(i);
    if(z<0)front++;else rear++;
    if(Math.abs(x)>spec.width/2+.002||Math.abs(z)>spec.length/2+.065||y<.35||y>.35+spec.height*(type==="shuttle"?.36:.43)+.05)throw Error(type+" fascia outside chassis bounds");
   }
   if(m.name==="Vehicle lens strips")check(front>0&&rear===0,type+" headlamps at front");
   else if(m.name==="Tail light strips"){
     check(rear>0&&front===0,type+" brake lamps at rear");
     check(m.material.emissive.isColor && m.material.emissiveIntensity>0,type+" brake-lamp material");
   }else check(front>0&&rear>0,type+" both ends");
  }
  check(root.userData.spec===spec,type+" collision dimensions");
  root.position.set(7,0,9);root.rotation.y=.25;
  seatVehicleOnRoad(root,(x,z)=>2+x*.04-z*.1);
  check(root.position.x===7&&root.position.z===9&&root.rotation.y===.25,type+" road coordinates");
  root.userData.animate(.1,3.4,1);
  check(root.children.filter(o=>o.isGroup).every(w=>Math.abs(w.children[0].rotation.x+1)<1e-8),type+" wheel animation");
 }
 return count;
}
console.log(verifyFascia(T,createVehicle,VEHICLES,seatVehicleOnRoad)+' vehicle fascia checks passed');

// Numerical checks use exactly the geometry data consumed by the Three.js meshes.
function verifyUpperBodyData(fn,specs){
 let count=0;const check=(b,m)=>{if(!b)throw Error(m);count++};
 for(const [type,[w,l,h]] of Object.entries(specs)){
  const cab=type==="shuttle"?.84:.49,parts=fn(w,l,h,cab,type);
  for(const [part,p] of Object.entries(parts)){
   check(p.length>=18&&p.length%9===0,type+" "+part+" triangle count");
   check(p.every(Number.isFinite),type+" "+part+" finite");
   let inBounds=true,nondegenerate=true;
   for(let i=0;i<p.length;i+=3)if(Math.abs(p[i])>w*.55+.115+1e-8||p[i+1]<0||p[i+1]>h+.07+1e-8||Math.abs(p[i+2])>l*.5)inBounds=false;
   for(let i=0;i<p.length;i+=9){const a=p.slice(i,i+3),b=p.slice(i+3,i+6),c=p.slice(i+6,i+9),u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-10)nondegenerate=false;}
   check(inBounds,type+" "+part+" original overall envelope");
   check(nondegenerate,type+" "+part+" nondegenerate triangles");
  }
  const p=parts.mirror;
  check(p.length===36,type+" two mirror faces");
  check(p.filter((_,i)=>i%3===0).some(x=>x<0)&&p.filter((_,i)=>i%3===0).some(x=>x>0),type+" bilateral mirrors");
  const g=parts.glass;let lower=0,upper=0;
  for(let i=0;i<g.length;i+=3){if(Math.abs(g[i+1]-h)<1e-8)upper=Math.max(upper,Math.abs(g[i]));else lower=Math.max(lower,Math.abs(g[i]));}
  check(upper<lower,type+" tapered glass");
 }
 return count;
}
console.log(verifyUpperBodyData(buildVehicleUpperBody,Object.fromEntries(Object.entries(VEHICLES).map(([k,s])=>[k,[s.width,s.length,s.height]])))+' upper body geometry checks passed');
for(const type of Object.keys(VEHICLES)){
 const root=createVehicle(T,type);
 const names=["Sculpted roof and pillars","Tapered cabin glazing","Window seals and mirror mounts","Rear-facing mirror glass"];
 for(const name of names){const m=root.children.find(o=>o.name===name);if(!m?.isMesh||!m.geometry.attributes.normal.array.every(Number.isFinite))throw Error(type+" missing/invalid "+name);}
 if(root.children.some(o=>["Cabin","Roof","Side pillar","Mirror"].includes(o.name)))throw Error(type+" old upper body retained");
}

function verifyLowerBody(T,createVehicle,VEHICLES,buildVehicleLowerBody){
 let count=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);count++};
 for(const [type,spec] of Object.entries(VEHICLES)){
  const {width:w,length:l,height:h}=spec,low=type==="shuttle"?.36:.43;
  const {paint,trim,stations}=buildVehicleLowerBody(w,l,h,low);
  for(const p of [paint,trim]){
   check(p.length>90&&p.length%9===0,type+" triangle data");
   check(p.every(Number.isFinite),type+" finite positions");
   let bounds=true,nondegenerate=true;
   for(let i=0;i<p.length;i+=3)if(Math.abs(p[i])>w/2+1e-8||Math.abs(p[i+2])>l/2+1e-8||p[i+1]<.35-1e-8||p[i+1]>.35+h*low+1e-8)bounds=false;
   for(let i=0;i<p.length;i+=9){
    const a=p.slice(i,i+3),b=p.slice(i+3,i+6),c=p.slice(i+6,i+9),u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
    if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-12)nondegenerate=false;
   }
   check(bounds,type+" unchanged chassis bounds");check(nondegenerate,type+" nondegenerate shell");
  }
  const edge=z=>{let i=1;while(i<stations.length-1&&stations[i].z<z)i++;const a=stations[i-1],b=stations[i],t=(z-a.z)/(b.z-a.z);return a.bottom+(b.bottom-a.bottom)*t;};
  // Conservative projected radius includes the original hub half-width, even
  // when the front wheels steer. Check the rendered piecewise-linear arch.
  const r=Math.hypot(.34,.125);
  for(const axle of [-l*.32,l*.32]){
   let gap=Infinity;
   for(let i=0;i<=120;i++){
    const dx=-r+2*r*i/120;
    gap=Math.min(gap,edge(axle+dx)-(.35+Math.sqrt(Math.max(0,r*r-dx*dx))));
   }
   check(gap>.02,type+" wheel clearance, including steering");
  }
  const root=createVehicle(T,type);
  check(!root.children.some(o=>o.name==="Body"||o.name==="Lower trim"),type+" original box removed");
  for(const name of ["Sculpted chassis with wheel arches","Wheel arch and rocker trim"]){
   const m=root.children.find(o=>o.name===name);
   check(m?.isMesh&&m.geometry.attributes.normal.array.every(Number.isFinite),type+" actual mesh and normals");
  }
  check(root.userData.spec===spec,type+" collision identity unchanged");
 }
 return count;
}
console.log(verifyLowerBody(T,createVehicle,VEHICLES,buildVehicleLowerBody)+' lower body and wheel clearance checks passed');

function checkSideDetails(fn,lower,specs){
 let count=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);count++};
 for(const [type,{width:w,length:l,height:h}] of Object.entries(specs)){
  const low=type==="shuttle"?.36:.43,top=.35+h*low,stations=lower(w,l,h,low).stations;
  const {seam,handles}=fn(w,l,h,low,stations,type);
  check(seam.length===216,type+" six segmented door seams");
  check(handles.length===432,type+" four cuboid pull handles");
  for(const [name,p] of [["seam",seam],["handles",handles]]){
   check(p.every(Number.isFinite),type+" "+name+" finite");
   for(let i=0;i<p.length;i+=3){
    if(Math.abs(p[i])>w/2+.021||p[i+1]<.35||p[i+1]>top||Math.abs(p[i+2])>l*.23)throw Error(type+" "+name+" envelope");
   }count++;
   for(let i=0;i<p.length;i+=9){
    const a=p.slice(i,i+3),b=p.slice(i+3,i+6),c=p.slice(i+6,i+9),u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
    if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1e-10)throw Error(type+" "+name+" degenerate");
   }count++;
  }
 }return count;
}
console.log(checkSideDetails(buildVehicleSideDetails,buildVehicleLowerBody,VEHICLES)+' door detail geometry checks passed');
for(const type of Object.keys(VEHICLES)){
 const root=createVehicle(T,type);
 for(const name of ['Door shut lines','Door pull handles']){const m=root.children.find(o=>o.name===name);if(!m?.isMesh||!m.geometry.attributes.normal.array.every(Number.isFinite))throw Error(type+' missing '+name);}
}
