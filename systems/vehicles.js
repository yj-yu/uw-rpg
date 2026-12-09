// Original vehicle models and driving parameters for the UW preview.
export const VEHICLES={
 hatchback:{name:"Hatchback",width:1.68,length:3.65,height:1.48,maxSpeed:21,accel:5.4,turn:1.75},
 sedan:{name:"Sedan",width:1.84,length:4.55,height:1.44,maxSpeed:33,accel:6.2,turn:1.45},
 suv:{name:"SUV",width:1.98,length:4.80,height:1.84,maxSpeed:26,accel:5.0,turn:1.22},
 shuttle:{name:"Campus Shuttle",width:2.38,length:6.6,height:2.62,maxSpeed:18,accel:3.3,turn:1.05}
};
// Maintainer-authorized adaptation of KAIST fleet-models.js wheel()/geometry(),
// blob bf9f1feb68272539593c306c5f7378d69ff7d2b3. Original UW axle, tyre
// radius and width are retained. Vertex colours replace separate hub meshes.
const wheelAssets=new WeakMap();
function wheelMeshAssets(T){
 if(wheelAssets.has(T))return wheelAssets.get(T);
 const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.17,roughness:.43,side:T.DoubleSide});
 const geometries=new Map();
 for(const side of [-1,1]){
  const p=[],c=[],n=16,r=.34,thick=.23,rx=side*(thick/2+.002),inner=-side*thick/2,mid=rx-side*.025;
  const ring=(xx,rr,i)=>[xx,rr*Math.sin(i*Math.PI*2/n),rr*Math.cos(i*Math.PI*2/n)];
  const tri=(col,a,b,d)=>{const v=new T.Color(col);p.push(...a,...b,...d);for(let i=0;i<3;i++)c.push(v.r,v.g,v.b)};
  const quad=(col,a,b,d,e)=>{tri(col,a,b,d);tri(col,a,d,e)};
  for(let i=0;i<n;i++){
   const j=i+1;
   quad(0x202328,ring(inner,r*.96,i),ring(inner,r*.96,j),ring(mid,r,j),ring(mid,r,i));
   quad(0x303238,ring(mid,r,i),ring(mid,r,j),ring(rx,r*.91,j),ring(rx,r*.91,i));
   quad(0x25282d,ring(rx,r*.91,i),ring(rx,r*.91,j),ring(rx,r*.66,j),ring(rx,r*.66,i));
   quad(0xb6bec3,ring(rx+side*.002,r*.675,i),ring(rx+side*.002,r*.675,j),ring(rx+side*.002,r*.63,j),ring(rx+side*.002,r*.63,i));
   tri(0x40484e,[rx,0,0],ring(rx,r*.66,i),ring(rx,r*.66,j));
   // Close the hidden inboard face; no change to the contact radius.
   tri(0x202328,[inner,0,0],ring(inner,r*.96,j),ring(inner,r*.96,i));
   if(i%2===0){
    const face=rx+side*.003;
    quad(0x9da6ac,ring(face,r*.18,i),ring(face,r*.61,i-.15),ring(face,r*.62,i+.82),ring(face,r*.17,i+.47));
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.computeVertexNormals();g.computeBoundingSphere();geometries.set(side,g);
 }
 const assets={material,geometries};wheelAssets.set(T,assets);return assets;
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
 const wheels=[];const rims=wheelMeshAssets(T);
 for(const x of [-1,1])for(const z of [-1,1]){
  const pivot=new T.Group();pivot.position.set(x*w*.49,.35,z*l*.32);root.add(pivot);
  const spin=new T.Group();pivot.add(spin);
  const rim=new T.Mesh(rims.geometries.get(x),rims.material);rim.name='Tyre and alloy rim';spin.add(rim);
  wheels.push({pivot,spin,front:z<0});
 }
 root.userData.spec=spec;root.userData.type=type;
 root.userData.animate=(dt,speed,steer)=>{for(const w of wheels){w.spin.rotation.x-=speed*dt/.34;w.pivot.rotation.y=w.front?-steer*.42:0}};
 return root;
}

// Maintainer-authorized reuse: KAIST vehicles.js blob 99dafefe20460c7aabde114fa58ea81396c28a6f, lines 175–188.
// Four contact samples use the actual UW wheel placement (.49 width, .32 length).
// The donor axle average and roll formula are retained; pitch sign is reversed for the UW -Z vehicle front.
export function vehicleGroundPose(x,z,yaw,spec,height){
  const half=spec.width*.49,front=spec.length*.32,rear=-front;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  // UW's model faces local -Z; KAIST's donor faces +Z.
  const axleHeight=(side,along)=>height(x+side*cos-along*sin,z-side*sin-along*cos);
  const fl=axleHeight(-half,front),rl=axleHeight(-half,rear);
  const fr=half?axleHeight(half,front):fl,rr=half?axleHeight(half,rear):rl;
  const frontY=(fl+fr)/2,rearY=(rl+rr)/2,wheelbase=front-rear;
  return {x,z,y:rearY+(frontY-rearY)*(-rear/wheelbase)+.035,
    pitch:Math.atan2(frontY-rearY,wheelbase),roll:half?Math.atan2(fr+rr-fl-rl,4*half):0};
}
export function placeVehicleOnGround(mesh,x,z,yaw,height){
  const pose=vehicleGroundPose(x,z,yaw,mesh.userData.spec,height);
  mesh.position.set(pose.x,pose.y,pose.z);
  mesh.rotation.set(pose.pitch,yaw,pose.roll,'YXZ');
  return pose;
}
