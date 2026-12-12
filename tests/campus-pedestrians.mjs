// Actual UW crowd and shared lightweight student rig; synthetic road and Three.js fixtures.
import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const uri=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const {addCampusPedestrians}=await import(uri(src('../systems/campus-pedestrians.js').replace('./student.js',uri(src('../systems/student.js')))));
function checkPedestrians(addCampusPedestrians){
  let checks=0;
  function check(value,label){if(!value)throw Error(label);checks++;}
  class Group{
    constructor(){this.children=[];this.userData={};this.position={set(x,y,z){Object.assign(this,{x,y,z});}};this.rotation={};this.scale={setScalar(v){this.value=v;}};this.visible=true;}
    add(child){this.children.push(child);}
  }
  class Mesh extends Group{constructor(geometry,material){super();this.geometry=geometry;this.material=material;}}
  class Material{constructor(options){Object.assign(this,options);}}
  class Geometry{}
  const T={Group,Mesh,MeshStandardMaterial:Material,SphereGeometry:Geometry,CapsuleGeometry:Geometry,BoxGeometry:Geometry};
  const scene=new Group(), road=(id,x,z)=>({id,points:[[x,z],[x,z+50]],tags:{highway:'footway'}});
  const roads=[road(1,800,100),road(2,810,100),road(3,41,-280),road(4,1000,100)];
  const bikePath = road(30,41,-280);
  bikePath.tags = {highway:'path',bicycle:'designated'};
  check(addCampusPedestrians(T,new Group(),[bikePath],()=>0,()=>false).count===0,'bike path without pedestrian permission');
  bikePath.tags.foot='designated';
  check(addCampusPedestrians(T,new Group(),[bikePath],()=>0,()=>false).count===1,'shared designated path');
  let obstruct=false;
  const height=(x,z)=>z*.1;
  const blocked=(x,z)=>obstruct&&x===800;
  const crowd=addCampusPedestrians(T,scene,roads,height,blocked,[{name:'The Ave',x:800,z:120},{name:'Burke-Gilman Trail',x:1000,z:120}]);
  const walkers=scene.children[0].children;
  const maya=walkers.find(w=>w.userData.persona?.name==='Maya');
  const eli=walkers.find(w=>w.userData.persona?.name==='Eli');
  const nora=walkers.find(w=>w.userData.persona?.name==='Nora');
  const casey=walkers.find(w=>w.userData.persona?.name==='Casey');
  check(maya&&eli&&nora&&casey,'four stable fictional identities');
  check(maya.userData.persona.role==='Barista'&&casey.userData.persona.role==='Trail runner','distinct roles');
  check(maya.children[0].children[0].material.color!==eli.children[0].children[0].material.color,'distinct jacket material');
  const gait=[],animate=maya.userData.animate;
  maya.userData.animate=(...args)=>{gait.push(args);animate(...args);};
  const camera={x:800,z:120};
  crowd.update(0,camera);
  check(maya.visible&&!casey.visible,'distance culling');
  check(Math.abs(maya.position.y-height(maya.position.x,maya.position.z)-.05)<1e-9,'DEM placement');
  const m0=maya.position.z,e0=eli.position.z;
  crowd.update(.05,camera);
  check(Math.abs(maya.position.z-m0-.048)<1e-9,'barista walking pace');
  check(Math.abs(eli.position.z-e0-.0675)<1e-9,'student walking pace');
  const before=maya.position.z;
  const walkPhase=gait.at(-1)[0];
  check(Math.abs(walkPhase-gait[0][0]-.048*2*Math.PI/(1.36*maya.scale.value))<1e-9,'stride length follows measured distance and stature');
  const approach={x:800,z:before+.9};
  crowd.update(.05,camera,approach);
  check(maya.position.z===before,'yield to approaching player');
  check(crowd.banter(approach).includes('Maya (Barista)')&&crowd.banter(approach).includes('espresso'),'contextual named response');
  check(maya.children[0].position.y===0,'no walking in place');
  crowd.update(0,camera,approach);
  check(maya.position.z===before,'paused walker');
  const calls=gait.length;crowd.update(0,camera,approach);
  check(gait.length===calls,'paused pose is frozen');
  for(let i=0;i<5;i++)crowd.update(.05,camera,{...approach,x:800.35});
  const [phase,amount,gesture,yaw,pitch]=gait.at(-1);
  check(phase===walkPhase&&amount===0&&!gesture,'yielding never advances a footstep');
  check(yaw>0&&yaw<.86&&pitch<-.1,'nearby walker looks and nods at player');
  for(let i=0;i<25;i++)crowd.update(.05,camera,approach,true);
  check(Math.abs(gait.at(-1)[3])<.001&&!gait.at(-1)[4],'vehicle clears social pose');
  crowd.update(.05,camera,{x:800,z:before-0.5});
  check(maya.position.z>before,'clear path when walking away');
  const v=maya.position.z;
  crowd.update(.05,camera,{x:800,z:v+3},true);
  check(maya.position.z===v,'larger vehicle yielding radius');
  crowd.update(.05,camera,{x:850,z:120});
  check(maya.position.z>v,'resumes after vehicle passes');
  const b=maya.position.z;
  obstruct=true;
  crowd.update(.05,camera);
  check(maya.position.z===b,'runtime obstruction stops movement');
  obstruct=false;
  crowd.update(NaN,camera);
  check(maya.position.z===b,'invalid delta ignored');
  crowd.update(.05,camera);
  check(maya.position.z>b,'resumes after obstruction removed');
  crowd.update(.05,{x:1000,z:120});
  check(!maya.visible&&casey.visible,'camera culling keeps district identities');
  check(!crowd.banter({x:NaN,z:0}),'invalid player position safe');
  // Isolated routine fixture: same mapped route, real student rig and clock.
  const routineScene=new Group(), routineCrowd=addCampusPedestrians(T,routineScene,
    [road(11,800,100),road(12,810,100),road(13,1000,100)],height,()=>false,
    [{name:'The Ave',x:800,z:120},{name:'Burke-Gilman Trail',x:1000,z:120}]);
  const roster=routineScene.children[0].children;
  const barista=roster.find(w=>w.userData.persona?.name==='Maya');
  const runner=roster.find(w=>w.userData.persona?.name==='Casey');
  const other=roster.find(w=>w.userData.persona?.name==='Eli');
  check(barista.children[0].children.some(m=>m.name==='role apron'),'barista apron');
  check(runner.children[0].children.some(m=>m.children.some(child=>child.name==='role cap brim')),'runner cap');
  check(!other.children[0].children.some(m=>m.name?.startsWith('role ')),'no extra default role mesh');
  const near={x:800,z:150};
  routineCrowd.update(0,near);
  let reached=false;
  for(let i=0;i<1000;i++){
    routineCrowd.update(.1,near);
    if(Math.abs(barista.position.z-150)<1e-8){reached=true;break;}
  }
  check(reached,'barista reaches mapped endpoint');
  check(routineCrowd.banter(near).includes('Checking my coffee orders'),'routine contextual line');
  check(barista.children[0].position.y===0,'resting feet planted');
  for(let i=0;i<100;i++)routineCrowd.update(0,near);
  check(barista.position.z===150&&routineCrowd.banter(near).includes('Checking my coffee orders'),'pause freezes routine');
  for(let i=0;i<30;i++)routineCrowd.update(.1,near);
  check(barista.position.z===150,'barista rests for more than three simulation seconds');
  for(let i=0;i<25;i++)routineCrowd.update(.1,near);
  check(barista.position.z<150&&barista.position.z>=100,'resumes on original mapped path');
  check(Math.abs(barista.position.y-height(barista.position.x,barista.position.z)-.05)<1e-9,'routine preserves terrain placement');
  // PR #38 long-way coverage: use a local continuous slice of a real-shaped
  // OSM fixture, not a straight shortcut between points.
  const longScene=new Group();
  const longRoad={id:99,tags:{highway:'footway'},points:[[1500,0],[1500,200],[1700,200]]};
  const broken={id:100,tags:{highway:'footway'},points:[[1510,0],[NaN,0],[1510,200]]};
  const longCrowd=addCampusPedestrians(T,longScene,[longRoad,broken],height,()=>false,[{name:'The Ave',x:1500,z:110}]);
  check(longCrowd.count===1,'long OSM way supplies one local pedestrian, invalid way rejected');
  const local=longScene.children[0].children[0];
  check(local.userData.persona.name==='Maya','long way retains district identity');
  let onMapped=true,low=Infinity,high=-Infinity;
  for(let i=0;i<2500;i++){
    longCrowd.update(.1,{x:1500,z:110});
    const {x,z,y}=local.position;
    onMapped&&=Number.isFinite(y)&&Math.abs(x-1500)<1e-8&&z>=0&&z<=400/3+1e-8;
    low=Math.min(low,z);high=Math.max(high,z);
  }
  check(onMapped&&high-low>100,'local slice follows original mapped way and stays in district');
  check(Math.abs(local.position.y-height(local.position.x,local.position.z)-.05)<1e-8,'long way retains DEM placement');
  // Intersecting OSM-shaped footways, with synchronized crossing arrivals.
  const crossScene=new Group();
  const crossCrowd=addCampusPedestrians(T,crossScene,[
    {id:201,tags:{highway:'footway'},points:[[1800,100],[1800,150]]},
    {id:202,tags:{highway:'footway'},points:[[1759,120],[1809,120]]}
  ],height,()=>false,[{name:'The Ave',x:1800,z:120}]);
  const [first,second]=crossScene.children[0].children;
  const view={x:1800,z:120};
  crossCrowd.update(0,view);
  let minimum=Infinity,waited=false,range=[Infinity,-Infinity],mapped=true;
  for(let i=0;i<1800;i++){
    const old=second.position.x;
    crossCrowd.update(.1,view);
    const a=first.position,b=second.position;
    minimum=Math.min(minimum,Math.hypot(a.x-b.x,a.z-b.z));
    waited||=Math.abs(b.x-old)<1e-8&&b.x>1759.01&&b.x<1808.99;
    range[0]=Math.min(range[0],b.x);range[1]=Math.max(range[1],b.x);
    mapped&&=Math.abs(a.x-1800)<1e-8&&Math.abs(b.z-120)<1e-8&&Math.abs(b.y-height(b.x,b.z)-.05)<1e-8;
  }
  check(minimum>=.8-1e-8,'pedestrians maintain crossing clearance: '+minimum);
  check(waited,'lower-priority walker waits at crossing');
  check(range[1]-range[0]>48,'walker eventually continues after crossing');
  check(mapped,'crossing avoidance preserves mapped route and DEM');
  // Duplicate/reversed OSM ways and partially shared narrow corridors
  // must not spawn a second walker who would have nowhere to pass.
  const narrowScene=new Group();
  const narrowCrowd=addCampusPedestrians(T,narrowScene,[
    {id:301,tags:{highway:'footway'},points:[[1900,100],[1900,150]]},
    {id:302,tags:{highway:'footway'},points:[[1900,150],[1900,100]]},
    {id:303,tags:{highway:'footway'},points:[[1900.3,115],[1900.3,165]]},
    {id:304,tags:{highway:'footway'},points:[[1903,100],[1903,150]]}
  ],height,()=>false,[{name:'The Ave',x:1900,z:125}]);
  const [leader,follower]=narrowScene.children[0].children;
  check(narrowCrowd.count===2,'duplicate and partially overlapping ways skipped; alternative route retained');
  narrowCrowd.update(0,{x:1900,z:125});
  check(leader.position.x===1900&&follower.position.x===1903,'walkers stay on distinct mapped corridors');
  check(follower.userData.persona.name==='Eli','alternative path retains named character');
  for(let i=0;i<1800;i++)narrowCrowd.update(.1,{x:1900,z:125});
  check(Math.abs(leader.position.x-follower.position.x)===3,'parallel paths stay separated');
  // Camera culling must not change walking state or obstacle clearance.
  const makeHidden=()=>{const scene=new Group();let closed=false;const c=addCampusPedestrians(T,scene,[road(401,2100,100)],height,()=>closed,[{name:'The Ave',x:2100,z:125}]);return {c,w:scene.children[0].children[0],close:()=>{closed=true;}};};
  const visible=makeHidden(),hidden=makeHidden(),here={x:2100,z:125},away={x:0,z:0};
  visible.c.update(0,here);hidden.c.update(0,here);
  visible.close();hidden.close();
  for(let i=0;i<20;i++){visible.c.update(.1,here);hidden.c.update(.1,away);}
  hidden.c.update(0,here);
  check(Math.abs(visible.w.position.z-hidden.w.position.z)<1e-8,'offscreen walkers respect the same obstruction');
  // The existing rig is also used by the player; gestures must reset cleanly.
  const rig=barista;const arms=rig.children[0].children.filter(m=>m.position.y===1.38);
  rig.userData.animate(0,0,'check');
  check(arms.length===2&&arms.every(a=>a.rotation.x===-.95),'role check raises both arms');
  rig.userData.animate(0,0,'rest');
  check(arms.every(a=>a.rotation.x===-.25),'runner recovery differs from checking notes');
  rig.userData.animate(10,0,'scan');
  check(Math.abs(rig.children[0].rotation.y)>.1,'steward scans surroundings');
  rig.userData.animate(0,.61);
  check(arms.every(a=>a.rotation.z===0&&a.rotation.x===0)&&rig.children[0].rotation.y===0,'normal walk resets role pose');
  return checks;
}
console.log('Campus pedestrian behavior: '+checkPedestrians(addCampusPedestrians)+' checks passed.');
