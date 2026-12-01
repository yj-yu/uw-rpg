import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {demoWorld,landmarks} from './demo-world.js';
import {createStudent} from './systems/student.js';
import {createVehicle} from './systems/vehicles.js';
import {createCityLife} from './systems/city-life.js';
import {createProgress,createWanted} from './systems/progression.js';
const status=document.querySelector('#status');
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb5c8dc);scene.fog=new THREE.Fog(0xb5c8dc,250,1600);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.5,2500);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.querySelector('#world').append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff,0x65745b,2));const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(100,250,80);scene.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(6000,6000),new THREE.MeshStandardMaterial({color:0x728d61}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const player=new THREE.Group();const student=createStudent(THREE);student.position.y=-.85;player.add(student);scene.add(player);let gait=0;
const keys=new Set();let yaw=0,drag=false,loaded=false;const obstacles=[];
function local(lon,lat){return [(lon+122.308)*111320*Math.cos(47.655*Math.PI/180),(47.655-lat)*110574]}
let spawn=[0,-245]; let active=null,speed=0; const cars=[]; const wanted=createWanted(),progress=createProgress(landmarks);let city=null,previewMode=false;let mapBounds=[-950,-550,950,420];
function reset(){active=null;speed=0;wanted.reset();player.visible=true;player.position.set(spawn[0],.85,spawn[1]);}reset();
document.querySelector('#reset').onclick=reset;
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k)}});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
for(const b of document.querySelectorAll('[data-key]')){b.style.touchAction='none';b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key)}
renderer.domElement.onpointerdown=e=>{drag=true;renderer.domElement.setPointerCapture(e.pointerId)};renderer.domElement.onpointerup=renderer.domElement.onpointercancel=()=>drag=false;renderer.domElement.onpointermove=e=>{if(drag)yaw-=e.movementX*.005};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
function inside(x,z,ring){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit}return hit}
function build(data){if(data.bounds&&data.origin){const [south,west,north,east]=data.bounds;const a=local(west,north),b=local(east,south);mapBounds=[a[0],a[1],b[0],b[1]];}const roadMat=new THREE.MeshStandardMaterial({color:0x45494d}),pathMat=new THREE.MeshStandardMaterial({color:0xb4a998});const segments=[];for(const r of data.roads){const foot=['footway','path','cycleway','steps','pedestrian'].includes(r.tags.highway);const w=foot?2: ['primary','secondary'].includes(r.tags.highway)?12:6;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len>.01)segments.push({a,b,dx,dz,len,w,foot})}}for(const foot of [false,true]){const list=segments.filter(s=>s.foot===foot);const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.04,1),foot?pathMat:roadMat,list.length);const o=new THREE.Object3D();list.forEach((s,i)=>{o.position.set((s.a[0]+s.b[0])/2,.03,(s.a[1]+s.b[1])/2);o.rotation.y=Math.atan2(s.dx,s.dz);o.scale.set(s.w,1,s.len+.2);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});scene.add(mesh)}
const palette=[0xb4a394,0x9e6655,0xe4d1ae,0x8b929b];for(const b of data.buildings){const p=b.points;if(p.length<4)continue;const shape=new THREE.Shape();p.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));const h=parseFloat(b.tags.height)||((parseFloat(b.tags['building:levels'])||3)*3.2);const g=new THREE.ExtrudeGeometry(shape,{depth:Math.max(2,Math.min(h,150)),bevelEnabled:false});g.rotateX(-Math.PI/2);scene.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:palette[b.id%4]||palette[0]})));obstacles.push({ring:p,minX:Math.min(...p.map(v=>v[0])),maxX:Math.max(...p.map(v=>v[0])),minZ:Math.min(...p.map(v=>v[1])),maxZ:Math.max(...p.map(v=>v[1]))})}
loaded=true;status.textContent='Seattle map loaded · OSM footprints · estimated heights · flat terrain';const a=document.createElement('a');a.href='https://www.openstreetmap.org/copyright';a.textContent='© OpenStreetMap contributors';document.querySelector('#hud').append(a)}

const real=new URLSearchParams(location.search).get('map')!=='demo';
const info=document.createElement('p');document.querySelector('#hud').append(info);
const action=document.createElement('button');action.textContent='Enter / exit vehicle (E)';document.querySelector('#hud').append(action);
const mini=document.createElement('div');mini.style.cssText='position:fixed;right:16px;bottom:16px;background:#241a39dd;padding:12px;border:1px solid #b7a57a;border-radius:10px;font:13px system-ui';document.body.append(mini);
const stats=document.createElement('p');stats.setAttribute('aria-live','off');document.querySelector('#hud').append(stats);const notice=document.createElement('p');notice.setAttribute('role','status');document.querySelector('#hud').append(notice);
const mat=(color)=>new THREE.MeshStandardMaterial({color});
function box(w,h,d,color,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);parent.add(m);return m}
function tree(x,z){const t=new THREE.Group();t.position.set(x,0,z);scene.add(t);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.23,.4,4,7),mat(0x614337));trunk.position.y=2;t.add(trunk);for(let i=0;i<6;i++){const a=i*2.4;const c=new THREE.Mesh(new THREE.IcosahedronGeometry(2.5,1),mat(i%2?0xf5bbd4:0xffdce8));c.position.set(Math.cos(a)*1.8,4.5+i%3*.6,Math.sin(a)*1.8);t.add(c)}}
function car(x,z,color,type='sedan'){const g=createVehicle(THREE,type,color);g.position.set(x,0,z);scene.add(g);cars.push(g);return g;}
function blocked(x,z,r=.4){return x<mapBounds[0]||z<mapBounds[1]||x>mapBounds[2]||z>mapBounds[3]||obstacles.some(b=>x+r>=b.minX&&x-r<=b.maxX&&z+r>=b.minZ&&z-r<=b.maxZ&&[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(p=>inside(...p,b.ring)))}
function interact(){if(active){const a=active;const options=[2.2,-2.2,3.1,-3.1].map(d=>[a.position.x+Math.cos(a.rotation.y)*d,a.position.z-Math.sin(a.rotation.y)*d]);const p=options.find(p=>!blocked(...p));if(!p||Math.abs(speed)>2)return;player.position.set(p[0],.85,p[1]);player.visible=true;active=null;speed=0;return}const near=cars.find(c=>c.position.distanceTo(player.position)<5);if(near){if(near.userData.borrowed!==true){wanted.report('Unauthorized vehicle use');near.userData.borrowed=true;}active=near;player.visible=false;speed=0;yaw=near.rotation.y;}}
action.onclick=interact;addEventListener('keydown',e=>{if(e.key.toLowerCase()==='e'&&!e.repeat)interact()});
function addQuadWayfinding(direction) {
  const face = document.createElement('canvas');
  face.width = 768;
  face.height = 320;
  const ink = face.getContext('2d');
  ink.fillStyle = '#302344';
  ink.fillRect(0, 0, face.width, face.height);
  ink.fillStyle = '#cfb685';
  ink.fillRect(0, 0, face.width, 12);
  ink.font = 'bold 46px system-ui';
  ink.fillText(direction, 32, 78);
  ink.fillStyle = '#fffaf1';
  ink.font = 'bold 78px system-ui';
  ink.fillText('Red Square', 32, 180);
  ink.font = '66px system-ui';
  ink.fillText('Suzzallo Library', 32, 275);

  const texture = new THREE.CanvasTexture(face);
  texture.colorSpace = THREE.SRGBColorSpace;
  const board = box(4.2, 1.75, 0.12, 0x302344, spawn[0] + 4, 2.65, spawn[1] - 3);
  box(0.18, 2, 0.18, 0x655b54, spawn[0] + 4, 1, spawn[1] - 3);
  const lettering = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 1.75),
    new THREE.MeshBasicMaterial({map: texture})
  );
  lettering.position.z = 0.065;
  board.add(lettering);
}
function preview(){previewMode=true;mapBounds=[-950,-550,950,420];build(demoWorld());addQuadWayfinding('↓  SOUTH');status.textContent='Hand-built Seattle preview · not surveyed geography';for(let z=-330;z<-155;z+=13){tree(-19,z);tree(19,z)}for(const [x,z,c] of [[110,-245,0x9b294d],[-170,-350,0x4b2e83],[650,-350,0xdaa84a],[-850,310,0x3c708a],[3,-245,0x663399]])car(x,z,c,['sedan','hatchback','suv','shuttle','sedan'][cars.length%5]);for(let x=-850;x<700;x+=35){box(.18,4,.18,0x555555,x,2,-94);box(.8,.25,.5,0xffe5a4,x,4,-94)}city=createCityLife(THREE,scene,blocked);}
const loading=window.UWLoading;
async function initializeWorld(){
  loading?.progress(20,'Initializing Seattle renderer');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(real){
    spawn=local(-122.3078,47.6572);reset();
    loading?.progress(35,'Fetching OpenStreetMap geometry');
    let data;
    try{
      const response=await fetch('./data/world.json',{signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error('Map unavailable');
      data=await response.json();
      if(!Array.isArray(data.roads)||!Array.isArray(data.buildings))throw Error('Invalid map');
    }catch{
      spawn=[0,-245];reset();
    }
    loading?.progress(65,data?'Building Seattle streets':'Preparing hand-built preview');
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(data){
      build(data);
      // Spawn on a clear pedestrian area near the Quad rather than inside a footprint.
      const origin=local(-122.3078,47.6572);
      const spots=[origin];
      for(let r=4;r<=64;r+=4)for(let i=0;i<16;i++){const a=i*Math.PI/8;spots.push([origin[0]+Math.cos(a)*r,origin[1]+Math.sin(a)*r]);}
      spawn=spots.find(p=>!blocked(p[0],p[1],1))||origin;reset();
      addQuadWayfinding('↙  SOUTHWEST');
      // Use mapped road segments for parked starter vehicles, not the dummy grid.
      const roads=data.roads.filter(r=>['residential','service','unclassified','tertiary','secondary'].includes(r.tags?.highway)&&r.tags?.access!=='private'&&r.tags?.tunnel!=='yes');
      const slots=[];
      for(const r of roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<8)continue;const x=(a[0]+b[0])/2-dz/l*2,z=(a[1]+b[1])/2+dx/l*2;if(!blocked(x,z,2.5))slots.push({x,z,yaw:Math.atan2(-dx,-dz),d:Math.hypot(x-spawn[0],z-spawn[1])});}
      slots.sort((a,b)=>a.d-b.d);
      for(const p of slots){if(cars.length>=12)break;if(cars.some(c=>Math.hypot(c.position.x-p.x,c.position.z-p.z)<35))continue;const c=car(p.x,p.z,[0x4b2e83,0x967b55,0x4e7490][cars.length%3],['sedan','hatchback','suv'][cars.length%3]);c.rotation.y=p.yaw;}
    }else preview();
  }else{
    loading?.progress(65,'Planting cherry blossoms and building streets');
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    preview();
  }
  loading?.progress(90,'Rendering the first frame');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  window.dispatchEvent(new Event('uw-ready'));
}
initializeWorld().catch(error=>{console.error(error);loading?.fail()});
const clock=new THREE.Clock();function frame(){requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05);let f=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown')),s=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));let target=player;
if(active){const spec=active.userData.spec;speed=THREE.MathUtils.clamp(speed+f*dt*(spec?.accel||6),-8,spec?.maxSpeed||30);if(!f)speed*=Math.exp(-dt*1.6);if(Math.abs(speed)>.2)active.rotation.y-=s*dt*(active.userData.spec?.turn||1.5)*Math.sign(speed);const x=active.position.x-Math.sin(active.rotation.y)*speed*dt,z=active.position.z-Math.cos(active.rotation.y)*speed*dt;if(!blocked(x,z,2)){active.position.x=x;active.position.z=z}else speed=0;active.userData.animate?.(dt,speed,s);target=active;yaw=active.rotation.y;}
else{const norm=Math.hypot(f,s)||1;const x=player.position.x+(s*Math.cos(yaw)-f*Math.sin(yaw))*dt*9/norm,z=player.position.z+(-s*Math.sin(yaw)-f*Math.cos(yaw))*dt*9/norm;if(!blocked(x,z)){player.position.x=x;player.position.z=z}}
if(!active){const moving=Math.hypot(f,s)>0;gait+=dt*(moving?11:0);student.userData.animate(gait,moving?1:0);if(moving)student.rotation.y=Math.atan2(-(s*Math.cos(yaw)-f*Math.sin(yaw)),-(-s*Math.sin(yaw)-f*Math.cos(yaw)));}
camera.position.set(target.position.x+Math.sin(yaw)*(active?15:11),target.position.y+(active?8:7),target.position.z+Math.cos(yaw)*(active?15:11));camera.lookAt(target.position.x,target.position.y+1,target.position.z);
info.textContent=active?(active.userData.spec?.name||'Vehicle')+' · '+Math.round(Math.abs(speed)*3.6)+' km/h':'On foot · E to enter a nearby vehicle';const nearest=landmarks.reduce((a,b)=>Math.hypot(b.x-target.position.x,b.z-target.position.z)<Math.hypot(a.x-target.position.x,a.z-target.position.z)?b:a);mini.textContent=!previewMode?'OSM mode':nearest.name+' · '+Math.round(Math.hypot(nearest.x-target.position.x,nearest.z-target.position.z))+' m';if(previewMode){city?.update(dt,target.position,active);progress.update(dt,target.position);wanted.update(dt);stats.textContent='Level '+progress.rank+' · '+progress.state.xp+' XP · '+String.fromCharCode(36)+progress.state.cash+' · '+('★'.repeat(wanted.level)+'☆'.repeat(3-wanted.level));notice.textContent=progress.notice||(wanted.level?wanted.reason+' · heat cooling down':'');}renderer.render(scene,camera)}frame();
