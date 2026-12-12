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
 const head=new T.Group();head.name='student head';head.position.set(0,1.62,0);body.add(head);
 mesh('head',ball(.19),skin,head,0,0,0);
 mesh('hair',()=>new T.SphereGeometry(.20,12,8,0,Math.PI*2,0,Math.PI*.55),hair,head,0,.04,0);
 mesh('bag',()=>new T.BoxGeometry(.36,.43,.19),bag,body,0,1.12,.24);
 for(const x of [-.075,.075])mesh('eye',ball(.023),0x322a2b,head,x,.03,-.174);
 // Optional fictional role props; reuse cached low-poly geometry/materials.
 // Default player and other crowd meshes are unchanged.
 if(accessory==='apron'){
  const apron=mesh('apron',()=>new T.BoxGeometry(.35,.43,.065),0x534538,body,0,1.01,-.24);
  apron.name='role apron';
 }else if(accessory==='cap'){
  const cap=mesh('cap',()=>new T.SphereGeometry(.205,12,6,0,Math.PI*2,0,Math.PI*.46),jacket,head,0,.05,0);
  const brim=mesh('cap-brim',()=>new T.BoxGeometry(.29,.025,.17),jacket,head,0,.07,-.19);
  cap.name='role cap';brim.name='role cap brim';
 }
 const limbs=[];
 for(const side of [-1,1]){
  const leg=new T.Group();leg.position.set(side*.13,.76,0);body.add(leg);
  const shin=new T.Group(),foot=new T.Group();
  shin.position.set(0,-.35,0);leg.add(shin);
  foot.position.set(0,-.35,0);shin.add(foot);
  mesh('thigh',capsule(.098,.23),pants,leg,0,-.165,0);
  mesh('shin',capsule(.085,.24),pants,shin,0,-.165,0);
  const shoe=mesh('shoe',()=>new T.BoxGeometry(.18,.13,.31),0xeee8df,foot,0,0,-.06);
  shoe.name='student shoe';
  const arm=new T.Group();arm.position.set(side*.29,1.38,0);body.add(arm);
  mesh('arm',capsule(.09,.35),jacket,arm,0,-.23,0);
  mesh('hand',ball(.075),skin,arm,0,-.46,0);
  limbs.push({leg,shin,foot,arm,side});
 }
 // The stance foot travels back by exactly half a walking cycle. Solve the two
 // 35 cm segments in the sagittal plane and counter-rotate the shoe at the ankle.
 root.userData.animate=(phase,amount,gesture=null,glanceYaw=0,nodPitch=0)=>{
  const stride=Math.min(1,amount/.61),run=Math.max(0,(amount-.7)/.3);
  const u=((phase/(2*Math.PI)+.75)%1+1)%1,half=(u*2)%1;
  const range=(.34+.075*run)*stride,reach=range*(1-2*half);
  const drop=Math.sqrt(.695*.695-reach*reach);
  body.position.y=stride?drop-.695:0;
  head.rotation.y=Math.max(-.85,Math.min(.85,glanceYaw));
  head.rotation.x=Math.max(-.35,Math.min(.35,nodPitch));
  const swing=Math.sin(phase)*.65*amount;
  for(const {leg,shin,foot,arm,side} of limbs){
   const planted=(u<.5)===(side>0);
   const forward=planted?reach:-range*Math.cos(Math.PI*half);
   const lift=planted?0:stride*(.12+.10*run)*Math.sin(Math.PI*half)**2;
   const pitch=Math.atan2(forward,drop-lift);
   const bend=Math.acos(Math.min(1,Math.hypot(forward,drop-lift)/.7));
   leg.rotation.x=pitch+bend;shin.rotation.x=-2*bend;foot.rotation.x=bend-pitch;
   arm.rotation.x=-swing*side*.8;
  }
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

 };
 root.userData.animate(0,0);
 return root;
}

// Feed the displacement accepted by both collision and bridge checks.
// At the game's accelerated top speed, limit cadence to 2.2 cycles/s.
export function advanceStudent(student,dt,dx,dz){
 if(dt<=0)return;
 const distance=Math.hypot(dx,dz),speed=distance/dt,data=student.userData;
 const target=speed<.001?0:.61+.39*Math.min(1,Math.max(0,(speed-2)/5));
 data.stride=target+((data.stride||0)-target)*Math.exp(-dt*24);
 if(data.stride<.001)data.stride=0;
 data.phase=((data.phase||0)+Math.min(distance/1.36,dt*2.2)*Math.PI*2)%(Math.PI*2);
 if(target)student.rotation.y=Math.atan2(-dx,-dz);
 data.animate(data.phase,data.stride);
}
