// Original UW character rig, inspired by articulated campus RPG avatars.
const assets = new WeakMap();

export function createStudent(T, jacket=0x4b2e83, {skin=0xe9ba98, hair=0x302622, bag=0xa78f67, pants=0x293340, accessory=null}={}){
 const root=new T.Group(), body=new T.Group(); root.add(body);
 if(!assets.has(T))assets.set(T,{mats:new Map(),geo:new Map()});
 const {mats,geo}=assets.get(T);
 function mesh(key,make,color,parent,x,y,z){
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.82}));
  if(!geo.has(key))geo.set(key,make());
  const m=new T.Mesh(geo.get(key),mats.get(color));m.position.set(x,y,z);parent.add(m);return m;
 }
 const ball=(r)=>()=>new T.SphereGeometry(r,12,8), capsule=(r,l)=>()=>new T.CapsuleGeometry(r,l,4,8);
 mesh('torso',capsule(.25,.38),jacket,body,0,1.07,0);
 mesh('head',ball(.19),skin,body,0,1.62,0);
 mesh('hair',()=>new T.SphereGeometry(.20,12,8,0,Math.PI*2,0,Math.PI*.55),hair,body,0,1.66,0);
 mesh('bag',()=>new T.BoxGeometry(.36,.43,.19),bag,body,0,1.12,.24);
 for(const x of [-.075,.075])mesh('eye',ball(.023),0x322a2b,body,x,1.65,-.174);
 // Optional fictional role props; reuse cached low-poly geometry/materials.
 // Default player and other crowd meshes are unchanged.
 if(accessory==='apron'){
  const apron=mesh('apron',()=>new T.BoxGeometry(.35,.43,.065),0x534538,body,0,1.01,-.24);
  apron.name='role apron';
 }else if(accessory==='cap'){
  const cap=mesh('cap',()=>new T.SphereGeometry(.205,12,6,0,Math.PI*2,0,Math.PI*.46),jacket,body,0,1.67,0);
  const brim=mesh('cap-brim',()=>new T.BoxGeometry(.29,.025,.17),jacket,body,0,1.69,-.19);
  cap.name='role cap';brim.name='role cap brim';
 }
 const limbs=[];
 for(const side of [-1,1]){
  const leg=new T.Group();leg.position.set(side*.13,.76,0);body.add(leg);
  mesh('leg',capsule(.095,.40),pants,leg,0,-.29,0);
  mesh('shoe',()=>new T.BoxGeometry(.18,.13,.31),0xeee8df,leg,0,-.69,-.06);
  const arm=new T.Group();arm.position.set(side*.29,1.38,0);body.add(arm);
  mesh('arm',capsule(.09,.35),jacket,arm,0,-.23,0);
  mesh('hand',ball(.075),skin,arm,0,-.46,0);
  limbs.push({leg,arm,side});
 }
 // Low-cost role gestures use the existing joints, with no new geometry.
 root.userData.animate=(phase,amount,gesture=null)=>{
  const swing=Math.sin(phase)*.65*amount;
  for(const {leg,arm,side} of limbs){leg.rotation.x=swing*side;arm.rotation.x=-swing*side*.8}
  body.rotation.y=0;
  if(gesture==='check'){
   // Hold a fictional note/order in front of the chest; no extra mesh.
   for(const {arm,side} of limbs){arm.rotation.x=-.95;arm.rotation.z=side*.16;}
  }else if(gesture==='rest'){
   for(const {arm,side} of limbs){arm.rotation.x=-.25;arm.rotation.z=-side*.20;}
  }else if(gesture==='scan'){
   body.rotation.y=Math.sin(phase*.12)*.30;
  }
  if(gesture!=='check'&&gesture!=='rest')for(const {arm} of limbs)arm.rotation.z=0;
  body.position.y=Math.abs(Math.sin(phase))*.045*amount;
 };
 return root;
}
