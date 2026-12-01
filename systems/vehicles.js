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

export function createVehicle(T,type='sedan',color=0x4b2e83){
 const spec=VEHICLES[type]||VEHICLES.sedan,{width:w,length:l,height:h}=spec,root=new T.Group();
 const paint=new T.MeshStandardMaterial({color,roughness:.32,metalness:.38});
 const dark=new T.MeshStandardMaterial({color:0x20272e,roughness:.8});
 const glass=new T.MeshStandardMaterial({color:0x344d60,roughness:.13,metalness:.2});
 const chrome=new T.MeshStandardMaterial({color:0xa9b6bd,metalness:.7,roughness:.3});
 const lamp=new T.MeshStandardMaterial({color:0xfff3d5,emissive:0xffdfa0,emissiveIntensity:.3});
 const tail=new T.MeshStandardMaterial({color:0xd52b43,emissive:0x99182b,emissiveIntensity:.35});
 function box(name,sizes,position,material,parent=root){const o=new T.Mesh(new T.BoxGeometry(...sizes),material);o.name=name;o.position.set(...position);parent.add(o);return o}
 const low=type==='shuttle'?.36:.43, cab=type==='shuttle'?.84:.49;
 box('Body',[w,h*low,l],[0,.35+h*low/2,0],paint);
 box('Lower trim',[w*.99,.16,l*.99],[0,.36,0],dark);
 box('Cabin',[w*.89,h*cab,l*(type==='shuttle'?.84:.52)],[0,h*(1-cab/2),l*.04],glass);
 box('Roof',[w*.91,.10,l*(type==='shuttle'?.86:.54)],[0,h+.02,l*.04],paint);
 for(const side of [-1,1]){
  box('Side pillar',[.09,h*cab,.13],[side*w*.445,h*(1-cab/2),l*.03],paint);
  box('Mirror',[.23,.15,.15],[side*w*.55,h*.68,-l*.16],paint);
  box('Headlight',[w*.29,.16,.08],[side*w*.32,.67,-l*.505],lamp);
  box('Tail light',[w*.28,.15,.08],[side*w*.32,.70,l*.505],tail);
 }
 box('Front grille',[w*.50,.15,.06],[0,.57,-l*.51],dark);
 box('License plate',[.34,.14,.04],[0,.48,l*.515],chrome);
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
