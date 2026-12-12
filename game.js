import {pose,contains,vehicleClear,sweepPose,slideFoot,exitPoints} from './systems/ground-contact.js';
import {createRainier} from './systems/rainier.js';
import {mountSurveyedStorefronts} from './districts/udistrict/storefronts.mjs';
import {partitionVillageRoads,addVillagePaving,addVillageFurniture,inVillage,addVillageTurf,addVillageGardenGround} from './districts/village/promenades.mjs';
import {mountMobileBrake,brakeSpeed} from './systems/ui/gwanak-mobile-brake.mjs';
import {loadMappedWorld} from './systems/world-loader.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js';
import {GLTFLoader} from 'https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/loaders/GLTFLoader.js';
import {demoWorld,landmarks} from './demo-world.js';
import {createStudent,advanceStudent} from './systems/student.js';
import {addCampusPedestrians} from './systems/campus-pedestrians.js';
import {addCampusShuttle} from './systems/campus-shuttle.js';
import {createVehicle,placeVehicleOnGround} from './systems/vehicles.js';
import {createCityLife} from './systems/city-life.js';
import {createProgress,createWanted} from './systems/progression.js';
import {orbitControls,chasePose} from './systems/camera.js';
import {buildStreets,n22CrossingProfile} from './systems/streets.js';
import {createBridgeDecks,advanceBridgeWalk} from './systems/bridge-decks.js';
import {createLandmark,rejectedLandmarkAlias} from './systems/landmark-buildings.js';
import {addLandmarkSites,allenLibraryPassage,footprintShape,insideBuilding} from './systems/landmark-sites.js';
import {createResearchBuilding,researchProfile} from './assets/buildings/research/cse-facades.mjs';
import {createBuildingBatches} from './systems/building-batches.js';
import {appendCodexTargets,appendSeattleCultureTargets} from './systems/codex-targets.js';
import {appendAi2DiscoveryTargets} from './districts/ai2/discovery.mjs';
import {addSeattleTraffic} from './systems/seattle-traffic.js';
import {mountCampusUI} from './systems/ui/uw-bridge.js';
import {mountTouchStick,readMovement} from './systems/touch-stick.js';
import {makeTerrain,verifyWorldTerrainCompatibility} from './systems/terrain.js';
import {addLandcover} from './systems/landcover.js';
import {brockmanTrees} from './systems/brockman-trees.js';
import {createSeattleSky,bindLandmarkCloudShadow} from './systems/seattle-sky.js';
import {createSeattleRain} from './systems/seattle-rain.js';
import {createSeattleSnow} from './systems/seattle-snow.js';
import {createStreetWetness} from './systems/street-wetness.js';
import {addRedSquare} from './systems/red-square.js';
import {addDrumhellerLandscape} from './systems/drumheller-landscape.js';
import {addQuadLandscape} from './systems/quad-landscape.js';
import {addNorthlakeLandscape} from './systems/northlake-landscape.js';
import {addMemorialWay} from './systems/memorial-way.js';
import {addSylvanGrove} from './systems/sylvan-grove.js';
import {addFloweringCherryGrove} from './systems/flowering-cherry.js';
import {mountOptionalWayfinding} from './systems/optional-wayfinding.js';
const streetWetness=createStreetWetness();
let campusUI=null,worldData=null,terrain=null,landcoverStats=null,landmarkGlbCount=0,furniturePlacements=0,aveWayfindingCount=0,landscapeStats=null;
let outdoorEffects=[];
let campusShuttle=null,seattleTraffic=null,campusPedestrians=null;
const height=(x,z)=>terrain?terrain.height(x,z):0;
let raisedCrossing=null;
const movementHeight=(x,z)=>height(x,z)+(raisedCrossing?.lift(x,z)??0);
let bridgeDecks=new Map(),walkingBridge=null;
const status=document.querySelector('#status');
const scene=new THREE.Scene();scene.background=new THREE.Color(0xb5c8dc);scene.fog=new THREE.Fog(0xb5c8dc,250,1600);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.5,2500);
const reviewMode=new URLSearchParams(location.search).get('review')==='1';
// CI review renders only on demand; normal gameplay retains its animation loop.
const renderer=new THREE.WebGLRenderer({antialias:!reviewMode,preserveDrawingBuffer:reviewMode});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));document.querySelector('#world').append(renderer.domElement);
const hemi=new THREE.HemisphereLight(0xffffff,0x65745b,2);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffffff,2);scene.add(sun);
const skyParam=new URLSearchParams(location.search).get('sky');
let weatherPreset=['overcast','rain','snow'].includes(skyParam)?skyParam:'clear';
let rainSeed=20260321;
const rainFX=createSeattleRain(THREE,scene,{mobile:matchMedia('(pointer: coarse)').matches,random:reviewMode?()=>{rainSeed=(Math.imul(rainSeed,1664525)+1013904223)>>>0;return rainSeed/4294967296;}:Math.random});
let snowSeed=20260322;
const snowFX=createSeattleSnow(THREE,scene,{mobile:matchMedia('(pointer: coarse)').matches,random:reviewMode?()=>{snowSeed=(Math.imul(snowSeed,1664525)+1013904223)>>>0;return snowSeed/4294967296;}:Math.random});
const sky=createSeattleSky(THREE,scene,camera,sun,hemi,{review:reviewMode,overcast:weatherPreset!=='clear',quality:new URLSearchParams(location.search).get('skyQuality')||'mid',onClock:(clock,day)=>{document.querySelector('#clock').textContent=clock;document.querySelector('#day').textContent=day;}});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(6000,6000),new THREE.MeshStandardMaterial({color:0x728d61}));ground.rotation.x=-Math.PI/2;scene.add(ground);
const player=new THREE.Group();const student=createStudent(THREE);student.position.y=-.85;player.add(student);scene.add(player);
let aveWayfindingSites=[];
const keys=new Set();let yaw=0,drag=false,loaded=false;const obstacles=[];const reviewBuildings=[];const buildingLabels=[];let reviewTarget=null;
function addObstacle(ring,holes){
 const obstacle={ring,holes,minX:Math.min(...ring.map(v=>v[0])),maxX:Math.max(...ring.map(v=>v[0])),minZ:Math.min(...ring.map(v=>v[1])),maxZ:Math.max(...ring.map(v=>v[1]))};
 obstacles.push(obstacle);
 return obstacle;
}
function local(lon,lat){return [(lon+122.308)*111320*Math.cos(47.655*Math.PI/180),(47.655-lat)*110574]}
let spawn=[0,-245]; let active=null,speed=0; const cars=[]; const wanted=createWanted(),progress=createProgress(landmarks);let city=null,previewMode=false;let mapBounds=[-950,-550,950,420];
// PR #7: explain why exiting a moving vehicle is blocked, using the existing HUD.
let exitFeedback='',exitFeedbackUntil=0;
function vehicleExitHint(now){if(!active||now>=exitFeedbackUntil||(exitFeedback==='Slow down to exit.'&&Math.abs(speed)<=2)){exitFeedback='';return '';}return exitFeedback;}
function reset(){progress.cancelJob();exitFeedback='';exitFeedbackUntil=0;walkingBridge=null;active=null;speed=0;wanted.reset();player.visible=true;player.position.set(spawn[0],height(...spawn)+.85,spawn[1]);}reset();
document.querySelector('#reset').onclick=reset;
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!campusUI?.paused&&!e.target.matches?.('input,textarea,select,button,[contenteditable=true]')&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k)}});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
const touchContacts=new Map(),touchKeys=new Set();
const stick=mountTouchStick(renderer.domElement,()=>!loaded||!!campusUI?.paused);
function syncTouch(){touchKeys.clear();for(const k of touchContacts.values())touchKeys.add(k);}
function clearTouch(){touchContacts.clear();syncTouch();stick.reset();}
for(const b of document.querySelectorAll('#touch [data-key]')){
 b.style.touchAction='none';
 b.onpointerdown=e=>{if(!loaded||campusUI?.paused||e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);touchContacts.set(e.pointerId,b.dataset.key);syncTouch();};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{touchContacts.delete(e.pointerId);syncTouch();};
}
for(const event of ['blur','pagehide'])addEventListener(event,clearTouch);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTouch()});
const orbit=orbitControls(renderer.domElement);
const mobileBrake=mountMobileBrake();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
async function loadLandmarkAssets(){
 try{
  const directories=['./assets/buildings/campus/','./assets/generated/'];
  const manifests=await Promise.allSettled(directories.map(async directory=>{
   const response=await fetch(directory+'landmarks.json',{signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw Error('Landmark manifest HTTP '+response.status);
   const manifest=await response.json();
   return (manifest.models||[]).map(item=>({item,directory}));
  }));
  const loader=new GLTFLoader();
  const entries=new Map(reviewBuildings.map(entry=>[String(entry.id),entry]));
  const candidates=new Map();
  for(const asset of manifests.flatMap(result=>result.status==='fulfilled'?result.value:[])){
   const id=String(asset.item.osm_id),entry=entries.get(id);
   if(!entry)continue;
   if(entry.source==='research-facade'&&!(id==='522343055'&&asset.directory===directories[0]&&asset.item.file==='life-sciences-building.glb'))continue;
   if(!candidates.has(id))candidates.set(id,[]);
   candidates.get(id).push(asset);
  }
  async function load(entry,{item,directory}){
   try{
    // Generated assets are optional. Bound the network wait and keep the mapped
    // procedural replacement if the self-contained GLB is missing or invalid.
    if(!/^[a-z0-9-]+\.glb$/i.test(item.file)||!Array.isArray(item.center)||item.center.length!==2||!item.center.every(Number.isFinite)||!Number.isFinite(item.height))throw Error('Invalid landmark manifest');
    const asset=await fetch(directory+item.file,{signal:AbortSignal.timeout(15000)});
    if(!asset.ok)throw Error('Landmark asset HTTP '+asset.status);
    const bytes=await asset.arrayBuffer();
    const gltf=await loader.parseAsync(bytes,directory),model=gltf.scene;
    const bounds=new THREE.Box3().setFromObject(model);
    if(bounds.isEmpty()||![...bounds.min.toArray(),...bounds.max.toArray()].every(Number.isFinite))throw Error('Invalid landmark bounds');
    const anchor=item.groundAnchor??item.center;
    if(!Array.isArray(anchor)||anchor.length!==2||!anchor.every(Number.isFinite))throw Error('Invalid landmark ground anchor');
    model.name=item.name;model.position.set(item.center[0],height(...anchor),item.center[1]);
    // The GLB replaces the facade, not the OSM collision polygon. Retain a
    // footprint-shaped plinth below the asset datum on sloping ground.
    const {footprint,holes,foundationBottom}=entry,datum=model.position.y;
    const passage=item.file==='allen-library.glb'&&String(entry.id)==='222831554'
      ?allenLibraryPassage(worldData.roads):null;
    if(!passage&&footprint&&Number.isFinite(foundationBottom)&&datum>foundationBottom){
      const shape=footprintShape(THREE,footprint,holes);
      const geo=new THREE.ExtrudeGeometry(shape,{depth:datum-foundationBottom+.08,bevelEnabled:false});geo.rotateX(-Math.PI/2);
      const plinth=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x85837b,roughness:.95}));
      plinth.name='Mapped footprint foundation (visual approximation)';
      plinth.position.set(-model.position.x,foundationBottom-datum,-model.position.z);model.add(plinth);
    }
    bindLandmarkCloudShadow(THREE,model,sky.uniforms);
    scene.remove(entry.mesh);entry.mesh=model;entry.glbFile=item.file;scene.add(model);
    if(passage)entry.obstacle.holes=[...(holes??[]),passage];
    const label=buildingLabels.find(b=>b.name===entry.name);if(label)label.sprite.position.y=datum+item.height+2;
    landmarkGlbCount++;
    return true;
   }catch(e){console.warn('Landmark GLB unavailable:',item.file,e.message);return false;}
  }
  // Keep the campus manifest ahead of generated fallbacks for each building
  // while fetching independent buildings in parallel.
  const queue=[...candidates];
  let next=0;
  async function worker(){
   while(next<queue.length){
    const [id,choices]=queue[next++];
    for(const candidate of choices)if(await load(entries.get(id),candidate))break;
   }
  }
  await Promise.all(Array.from({length:Math.min(4,queue.length)},worker));
 }catch(e){console.info('Using procedural landmark meshes:',e.message)}
 return landmarkGlbCount;
}
function makeBuildingLabel(name,x,y,z){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d');
 ctx.fillStyle='rgba(20,31,43,.88)';ctx.beginPath();ctx.roundRect(8,8,496,80,18);ctx.fill();
 ctx.strokeStyle='#d9b66e';ctx.lineWidth=4;ctx.stroke();
 ctx.font='bold 36px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff4dc';ctx.fillText(name.slice(0,38),256,49,460);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
 sprite.position.set(x,y,z);sprite.scale.set(Math.max(6,Math.min(21,name.length*.43+4)),2.8,1);scene.add(sprite);
 buildingLabels.push({name,x,z,sprite,texture});
}
function build(data,dem=null){
 // Remove rejected aliases from the runtime copy, including the imported
 // Gwanak HUD/minimap. Preserve source OSM tags and every footprint.
 data={...data,buildings:data.buildings.map(b=>rejectedLandmarkAlias(b.id)?{...b,landmark:null}:b)};
 worldData=data;if(data.bounds&&data.origin){const [south,west,north,east]=data.bounds;const a=local(west,north),b=local(east,south);mapBounds=[a[0],a[1],b[0],b[1]];}bridgeDecks=terrain?createBridgeDecks(data.roads,height):new Map();
 raisedCrossing=terrain?n22CrossingProfile(data.roads):null;
 const village=dem?partitionVillageRoads(data):null;
 const paving=village&&addVillagePaving(THREE,scene,village.promenades,height,terrain.ground.geometry,sky.uniforms);
 if(reviewMode)window.__villagePaving=paving;
 buildStreets(THREE,scene,paving?village.remaining:data.roads,height,terrain?.ground.geometry,streetWetness,bridgeDecks,raisedCrossing,sky.uniforms);
 const batchedIds=new Set();
const batches=createBuildingBatches(THREE,scene,height,sky.uniforms);for(const b of data.buildings){const p=b.points;if(p.length<4)continue;const h=parseFloat(b.tags.height)||((parseFloat(b.tags['building:levels'])||3)*3.2);const cx=p.reduce((a,q)=>a+q[0]/p.length,0),cz=p.reduce((a,q)=>a+q[1]/p.length,0);const base=height(cx,cz);let foundation=0;
// Follow the original footprint: extend the shell down to its lowest sampled edge.
// This is a visual plinth, not a surveyed foundation or a collision expansion.
if(data.origin)for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length],n=Math.max(1,Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/4));for(let j=0;j<n;j++){const t=j/n;foundation=Math.max(foundation,base-height(a[0]+t*(q[0]-a[0]),a[1]+t*(q[1]-a[1])));}}
const obstacle=addObstacle(p,b.holes);const special=data.origin?(createResearchBuilding(THREE,b,h,foundation+.25)??createLandmark(THREE,b,h,foundation+.25)):null;let displayHeight=h;if(special){special.position.y=height(cx,cz);displayHeight=special.userData.height||h;scene.add(special);reviewBuildings.push({id:b.id,name:b.landmark?.name||b.tags.name||special.name,mesh:special,source:researchProfile(b)?'research-facade':'landmark',footprint:p,holes:b.holes,obstacle,foundationBottom:base-foundation-.25});console.info('Landmark model:',b.id,b.landmark?.name||b.tags.name||special.userData.landmarkType);}else{batches.add(b,h);batchedIds.add(b.id);}obstacle.topY=base+displayHeight;const buildingName=(!rejectedLandmarkAlias(b.id)&&b.landmark?.name)||b.tags.name||b.tags['name:en']||b.tags.official_name;if(buildingName)makeBuildingLabel(buildingName,cx,height(cx,cz)+displayHeight+2,cz);}
console.info('Batched building cells:',batches.finish());
if(dem&&terrain)try{
 const frontage=mountSurveyedStorefronts(THREE,scene,data,terrain,dem,batchedIds,sky.uniforms);
 console.info('Mapped Ave storefronts:',frontage.count);
}catch(error){console.warn('Ave frontage unavailable:',error.message)}
const groundGeometry=terrain?.ground.geometry;
const fountain=data.origin?addDrumhellerLandscape(THREE,scene,data,height,groundGeometry):null;
if(fountain)addObstacle(fountain.ring);
const quad=addQuadLandscape(THREE,scene,data,height,blocked,groundGeometry,sky.uniforms);
outdoorEffects=[quad.update,fountain?.update].filter(Boolean);
const treeGuide=data.origin?brockmanTrees(local,blocked):[];
let cover=quad.landcoverData,gardenCount=0;
if(dem){
 const turf=addVillageTurf(THREE,scene,cover,height,groundGeometry,sky.uniforms);
 const garden=addVillageGardenGround(THREE,scene,turf.landcoverData,height,groundGeometry,undefined,sky.uniforms);
 cover=garden.landcoverData;gardenCount=garden.meshes.length;
 if(reviewMode){window.__villageTurf=turf.meshes;window.__villageGardenGround=garden.meshes;}
 const rainier=createRainier(THREE,scene,local(-122.307805,47.653810));
 outdoorEffects.push((dt,view)=>rainier(view,(active??player).position));
}
landcoverStats=addLandcover(THREE,scene,cover,height,blocked,groundGeometry,treeGuide,sky.uniforms);
if(gardenCount)landcoverStats.areas.garden=(landcoverStats.areas.garden||0)+gardenCount;
landcoverStats.trees+=quad.stats.trees;
landcoverStats.treeNodeInventory+=quad.stats.replacedTreeNodes;
if(quad.stats.lawns)landcoverStats.areas.grass=(landcoverStats.areas.grass||0)+quad.stats.lawns;
const plaza=data.origin?addRedSquare(THREE,scene,height,groundGeometry):null;
const northlake=data.origin?addNorthlakeLandscape(THREE,scene,data,height):null;
const memorial=data.origin?addMemorialWay(THREE,scene,data,height,groundGeometry):null;
const sylvan=data.origin?addSylvanGrove(THREE,scene,data,height,groundGeometry,blocked):null;
for(const ring of sylvan?.columnBounds??[])addObstacle(ring);
const districtAnchors=data.origin&&terrain?[]:null;
if(districtAnchors)appendSeattleCultureTargets(districtAnchors,data,blocked,spawn);
const pedestrians=campusPedestrians=data.origin?addCampusPedestrians(THREE,scene,data.roads,movementHeight,blocked,districtAnchors):null;
if(pedestrians)outdoorEffects.push((dt,view)=>pedestrians.update(dt,view,(active??player).position,Boolean(active)));
campusShuttle=data.origin?addCampusShuttle(THREE,scene,data.roads,movementHeight):null;
if(campusShuttle)outdoorEffects.push((dt,view)=>campusShuttle.update(dt,view,(active??player).position));
landscapeStats={redSquare:Boolean(plaza),quad:quad.stats,northlake,memorialWay:Boolean(memorial),sylvan,n22Crossing:Boolean(raisedCrossing),pedestrians:pedestrians?.count??0,shuttle:campusShuttle?.stats(),drumheller:fountain&&{jets:fountain.jetCount,shrubs:fountain.shrubs,spray:fountain.spray}};
console.info('OSM landcover and mapped trees:',landcoverStats);loaded=true;status.textContent='Seattle map loaded · OSM buildings/roads/landcover · '+(terrain?'USGS 3DEP terrain / WA NHD water':'flat terrain fallback');const a=document.createElement('a');a.href='https://www.openstreetmap.org/copyright';a.textContent='© OpenStreetMap contributors';document.querySelector('#hud').append(a)}

async function loadHubTransitKiosk(){
  // Metro 75403, offset from the boarding coordinate to the outside of the mapped walk.
  const [stopX,z]=local(-122.30513,47.6545029),x=stopX-1.6;
  if(blocked(x,z,.4))return;
  const model=await new GLTFLoader().loadAsync('./assets/streets/hub-transit-kiosk.glb');
  model.scene.name='HUB NightRide timetable kiosk';
  model.scene.position.set(x,height(x,z),z);
  model.scene.rotation.y=1.39;
  scene.add(model.scene);
  landscapeStats.hubTransitKiosk=true;
}

async function loadShuttleBody(){
  if(!campusShuttle)return;
  const model=await new GLTFLoader().loadAsync('./assets/streets/nightride-shuttle.glb');
  campusShuttle.setBody(model.scene);
  landscapeStats.shuttle.authoredBody=true;
}

async function loadDennyPewen(){
  const [x,z]=local(-122.3080931,47.6581488);
  if(blocked(x,z,.52))return;
  const model=await new GLTFLoader().loadAsync('./assets/vegetation/denny-yard-pewen.glb');
  model.scene.name='Denny Yard Pewen';
  model.scene.position.set(x,height(x,z),z);
  outdoorEffects.push((_,view)=>{ model.scene.visible=Math.hypot(view.x-x,view.z-z)<260; });
  scene.add(model.scene);
  landscapeStats.dennyPewen=true;
}

const real=new URLSearchParams(location.search).get('map')!=='demo';
const info=document.createElement('p');document.querySelector('#hud').append(info);
const action=document.createElement('button');action.textContent='Enter / exit vehicle (E)';document.querySelector('#hud').append(action);
const mini=document.createElement('div');mini.style.cssText='position:fixed;right:16px;bottom:16px;background:#241a39dd;padding:12px;border:1px solid #b7a57a;border-radius:10px;font:13px system-ui';document.body.append(mini);
const stats=document.createElement('p');stats.setAttribute('aria-live','off');document.querySelector('#hud').append(stats);const notice=document.createElement('p');notice.setAttribute('role','status');document.querySelector('#hud').append(notice);
const mat=(color)=>new THREE.MeshStandardMaterial({color});
function box(w,h,d,color,x,y,z,parent=scene){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);parent.add(m);return m}
function car(x,z,color,type='sedan'){const g=createVehicle(THREE,type,color);placeVehicleOnGround(g,x,z,0,height);scene.add(g);cars.push(g);return g;}
function blocked(x,z,r=.4){return (terrain?.wet(x,z)||false)||x<mapBounds[0]||z<mapBounds[1]||x>mapBounds[2]||z>mapBounds[3]||obstacles.some(b=>x+r>=b.minX&&x-r<=b.maxX&&z+r>=b.minZ&&z-r<=b.maxZ&&[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(([px,pz])=>insideBuilding(px,pz,b.ring,b.holes)))}
function fleet(){return [...cars,...(city?.traffic??[]).map(v=>v.obj),...(seattleTraffic?.vehicles??[])].filter(v=>v?.userData?.spec);}
function footBlocked(x,z){return blocked(x,z)||fleet().some(v=>contains(pose(v),x,z,.4));}
function interact(){if(!loaded||campusUI?.paused)return;if(active){const a=active;const p=exitPoints(pose(a)).map(({x,z})=>[x,z]).find(p=>!footBlocked(...p));if(Math.abs(speed)>2){exitFeedback='Slow down to exit.';exitFeedbackUntil=performance.now()+2500;return;}if(!p){exitFeedback='No clear exit here. Move to an open spot.';exitFeedbackUntil=performance.now()+2500;return;}exitFeedback='';player.position.set(p[0],movementHeight(...p)+.85,p[1]);player.visible=true;active=null;speed=0;return}const near=cars.reduce((best,c)=>{const d=c.position.distanceTo(player.position);return d<5&&(!best||d<best.position.distanceTo(player.position))?c:best;},null);if(near){if(near.userData.borrowed!==true){wanted.report('Unauthorized vehicle use');near.userData.borrowed=true;}walkingBridge=null;active=near;player.visible=false;speed=0;orbit.yaw=near.rotation.y;yaw=orbit.yaw;}}
action.onclick=interact;addEventListener('keydown',e=>{if(!campusUI?.paused&&!e.target.matches?.('input,textarea,select,button')&&e.key.toLowerCase()==='e'&&!e.repeat)interact()});
function preview(){previewMode=true;mapBounds=[-950,-550,950,420];build(demoWorld());status.textContent='Hand-built Seattle preview · not surveyed geography';const cherries=[];for(let z=-330;z<-155;z+=13){cherries.push({point:[-19,z]},{point:[19,z]});}addFloweringCherryGrove(THREE,scene,cherries,height,()=>.8);for(const [x,z,c] of [[110,-245,0x9b294d],[-170,-350,0x4b2e83],[650,-350,0xdaa84a],[-850,310,0x3c708a],[3,-245,0x663399]])car(x,z,c,['sedan','hatchback','suv','shuttle','sedan'][cars.length%5]);for(let x=-850;x<700;x+=35){box(.18,4,.18,0x555555,x,2,-94);box(.8,.25,.5,0xffe5a4,x,4,-94)}city=createCityLife(THREE,scene,blocked);}
const loading=window.UWLoading;
async function initializeWorld(){
  loading?.progress(20,'Initializing Seattle renderer');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(real){
    spawn=local(-122.3078,47.6572);reset();
    loading?.progress(35,'Fetching OpenStreetMap geometry');
    let data,validatedDem=null;
    try{
      data=await loadMappedWorld();
    }catch(error){
      data=undefined;
      console.warn('Mapped world fallback:',error?.message||'Map unavailable');
      spawn=[0,-245];reset();
    }
    loading?.progress(65,data?'Building Seattle streets':'Preparing hand-built preview');
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(data){
      const sites=fetch('./data/landmark-sites.json',{signal:AbortSignal.timeout(8000)})
        .then(response=>response.ok?response.json():null).catch(()=>null);
      try{const res=await fetch('./data/terrain.json',{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('Terrain unavailable');const dem=await res.json();verifyWorldTerrainCompatibility(data,dem);
      terrain=makeTerrain(THREE,scene,dem,sky.uniforms,data.waterways);validatedDem=dem;ground.visible=false;}catch(e){console.warn('DEM fallback:',e.message);}
      try{const supplements=await sites;if(supplements)data=addLandmarkSites(data,supplements);}catch(e){console.warn('Supplemental landmarks unavailable:',e.message);}
      build(data,validatedDem);
      await loadLandmarkAssets();
      const transitKiosk=loadHubTransitKiosk().catch(error=>console.warn('HUB timetable asset unavailable:',error.message));
      const shuttleBody=loadShuttleBody().catch(error=>console.warn('NightRide shuttle asset unavailable:',error.message));
      const dennyPewen=loadDennyPewen().catch(error=>console.warn('Denny Yard pewen asset unavailable:',error.message));
      // Spawn on a clear pedestrian area near the Quad rather than inside a footprint.
      const origin=local(-122.3078,47.6572);
      const spots=[origin];
      for(let r=4;r<=64;r+=4)for(let i=0;i<16;i++){const a=i*Math.PI/8;spots.push([origin[0]+Math.cos(a)*r,origin[1]+Math.sin(a)*r]);}
      spawn=spots.find(p=>!blocked(p[0],p[1],1))||origin;reset();
      // Reuse the district worker's OSM sign layer before allocating optional CC0 furniture.
      // Keep its reservation out of player/vehicle collision and skip it on DEM fallback.
      const furniture=mountOptionalWayfinding({T:THREE,scene,world:data,terrain,dem:validatedDem,blocked,skyUniforms:sky.uniforms}).then(mount=>{
        aveWayfindingCount=mount.count;
        if(reviewMode)aveWayfindingSites=(mount.sites||[]).map(({x,y,z,aveId,crossId,junction,aveLabel,crossName,crossLabel,aveYaw})=>({x,y,z,aveId,crossId,junction:[...junction],aveLabel,crossName,crossLabel,aveYaw}));
        console.info('Ave wayfinding signs:',mount.count);
        const reserved=validatedDem?(x,z,r)=>inVillage(data,x,z)||mount.furnitureBlocked(x,z,r):mount.furnitureBlocked;
        const village=validatedDem?addVillageFurniture(THREE,scene,data,mount.furnitureBlocked,height,sky.uniforms).catch(()=>0):Promise.resolve(0);
        if(reviewMode)window.__villageFurniture=village;
        const campus=import('./systems/campus-furniture.js').then(m=>m.addCampusFurniture(THREE,scene,data,reserved,spawn,height,sky.uniforms));
        return Promise.all([campus,village]).then(([a,b])=>a+b);
      }).then(n=>{furniturePlacements=n;console.info('CC0 campus furniture placements:',n)}).catch(()=>console.warn('Optional campus assets unavailable'));
      // Review must include the same CC0 geometry as Pages; normal play remains nonblocking.
      if(reviewMode)await Promise.all([furniture,transitKiosk,shuttleBody,dennyPewen]);
      // Use mapped road segments for parked starter vehicles, not the dummy grid.
      const roads=data.roads.filter(r=>['residential','service','unclassified','tertiary','secondary'].includes(r.tags?.highway)&&r.tags?.access!=='private'&&r.tags?.tunnel!=='yes');
      const slots=[];
      for(const r of roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<8)continue;const x=(a[0]+b[0])/2-dz/l*2,z=(a[1]+b[1])/2+dx/l*2;if(!blocked(x,z,2.5))slots.push({x,z,yaw:Math.atan2(-dx,-dz),d:Math.hypot(x-spawn[0],z-spawn[1])});}
      slots.sort((a,b)=>a.d-b.d);
      for(const p of slots){if(cars.length>=12)break;if(cars.some(c=>Math.hypot(c.position.x-p.x,c.position.z-p.z)<35))continue;const c=car(p.x,p.z,[0x4b2e83,0x967b55,0x4e7490][cars.length%3],['sedan','hatchback','suv'][cars.length%3]);placeVehicleOnGround(c,p.x,p.z,p.yaw,height);}
    }else preview();
  }else{
    loading?.progress(65,'Planting cherry blossoms and building streets');
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    preview();
  }
  if(!previewMode&&reviewBuildings.length){const targets=reviewBuildings.map(b=>{const box=new THREE.Box3().setFromObject(b.mesh);const c=box.getCenter(new THREE.Vector3());return {name:b.name,x:c.x,z:c.z}});const unique=new Map(targets.map(p=>[p.name,p]));landmarks.splice(0,landmarks.length,{name:'The Quad',x:spawn[0],z:spawn[1]},...unique.values());}
  if(!previewMode&&terrain){appendCodexTargets(landmarks,worldData,blocked);appendSeattleCultureTargets(landmarks,worldData,blocked,spawn);
    // Reuse the merged Ai2 adapter after other map targets reserve their positions.
    // Only validated Seattle terrain is passed; the flat preview never earns field notes.
    try{const added=appendAi2DiscoveryTargets(landmarks,worldData,blocked,terrain);console.info('Mapped Ai2 research discoveries:',added.length)}catch(e){console.warn('Optional Ai2 research discoveries unavailable:',e.message)}
    if(!reviewMode)try{seattleTraffic=addSeattleTraffic(THREE,scene,worldData.roads,spawn,movementHeight,blocked,cars);console.info('Mapped road traffic:',seattleTraffic.count)}catch(e){console.warn('Optional road traffic unavailable:',e.message)}}
  // Approximate game arrival area at the shared endpoint of OSM paths 50779401 and 343397334.
  if(!previewMode&&worldData?.origin&&!landmarks.some(l=>l.name==='Red Square')&&!blocked(-89.64,-102.29)){
    landmarks.push({name:'Red Square',x:-89.64,z:-102.29});
  }
  if(worldData){campusUI=mountCampusUI({world:worldData,player,orbit,keys,progress,landmarks,renderer,reset,interact,T:THREE,scene,height,blocked,weather:()=>weatherPreset});mini.hidden=true;}
  loading?.progress(90,'Rendering the first frame');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(reviewMode){
    window.__uwReview={ai2Discoveries:()=>landmarks.filter(p=>p.observation&&p.elevationEvidence).map(p=>({name:p.name,x:p.x,z:p.z,osmId:p.osmId,observation:p.observation})),vehiclePoses:()=>cars.map(c=>({type:c.userData.type,position:c.position.toArray(),pitch:c.rotation.x,yaw:c.rotation.y,roll:c.rotation.z,order:c.rotation.order,ground:height(c.position.x,c.position.z)})),focusSlopeVehicle(){const c=cars.reduce((best,c)=>!best||Math.abs(c.rotation.x)+Math.abs(c.rotation.z)>Math.abs(best.rotation.x)+Math.abs(best.rotation.z)?c:best,null);if(!c)return false;reviewTarget={center:c.position.clone().add(new THREE.Vector3(0,.65,0)),r:9};frame(true);return true;},bridges:()=>[...bridgeDecks.values()].map(d=>({id:d.id,name:d.name,length:d.length,start:d.start,end:d.end,width:d.width})),focusBridge(id){const d=bridgeDecks.get(String(id));if(!d)return false;const x=(d.first[0]+d.last[0])/2,z=(d.first[1]+d.last[1])/2;reviewTarget={center:new THREE.Vector3(x,d.deck(x,z),z),r:d.length*.9};frame(true);return true;},streetWetness:()=>streetWetness.stats(),advanceWetness(seconds){if(!reviewMode||!Number.isFinite(seconds)||seconds<0||seconds>120)return false;streetWetness.update(seconds,weatherPreset==='rain'?.65:0);frame(true);return true;},weather(preset){if(!['clear','overcast','rain','snow'].includes(preset))return false;weatherPreset=preset;sky.setOvercast(preset!=='clear');frame(true);return true;},snow:()=>({visible:snowFX.mesh.visible,opacity:snowFX.mesh.material.opacity,flakes:snowFX.mesh.geometry.attributes.position.count,anchor:snowFX.mesh.position.toArray(),camera:camera.position.toArray()}),rain:()=>({visible:rainFX.mesh.visible,opacity:rainFX.mesh.material.opacity,streaks:rainFX.mesh.geometry.attributes.position.count/2,anchor:rainFX.mesh.position.toArray(),camera:camera.position.toArray()}),sky:()=>({name:sky.sky.name,shader:sky.sky.material.isShaderMaterial,centered:sky.sky.position.distanceTo(camera.position)<.001,solar:sky.uniforms.sunDir.value.toArray(),lunar:sky.uniforms.uMoonDir.value.toArray(),cloud:sky.uniforms.uCloud.value.toArray(),fog:[scene.fog.near,scene.fog.far],clock:document.querySelector('#clock').textContent}),models:()=>reviewBuildings.map(({id,name,source,glbFile})=>({id,name,source,glbFile})),terrain:terrain?{nx:terrain.grid?.nx,nz:terrain.grid?.nz,water:terrain.polygons?.map(p=>p.name),flowlines:terrain.flowlines}:null,landcover:landcoverStats,landscapes:landscapeStats,buildingLabels:buildingLabels.length,landmarkGlbs:landmarkGlbCount,furniturePlacements,aveWayfindingCount,aveWayfindingSites,focusGround(x,z,r,azimuth,elevation){
      if(![x,z,r,azimuth,elevation].every(Number.isFinite)||r<=0)return false;
      reviewTarget={center:new THREE.Vector3(x,height(x,z)+1,z),r,offset:[Math.sin(azimuth),elevation,Math.cos(azimuth)]};frame(true);return true;
    },focus(id){
      const entry=reviewBuildings.find(b=>b.id===id);if(!entry)return false;
      const box=new THREE.Box3().setFromObject(entry.mesh),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
      const r=Math.max(size.x,size.z,size.y,16);reviewTarget={center,r};frame(true);return true;
    }};
  }
  if(reviewMode)frame(true);
  if(!reviewMode)window.EtaversePhoto?.install({school:'uw',world:()=>({renderer,scene,camera}),ready:()=>!campusUI?.paused,place:'UW Seattle campus'});
  window.dispatchEvent(new Event('uw-ready'));
}
initializeWorld().catch(error=>{console.error(error);loading?.fail()});
const clock=new THREE.Clock();function frame(force=false){if(!reviewMode)requestAnimationFrame(()=>frame());else if(!force)return;const dt=reviewMode||campusUI?.paused?0:Math.min(clock.getDelta(),.05);if(campusUI?.paused){clock.getDelta();keys.clear();clearTouch();}const {f,s}=readMovement(keys,touchKeys,stick.axes);let target=player;yaw=orbit.yaw;
mobileBrake.update(!!active,reviewMode||!!campusUI?.paused||!!document.querySelector('dialog[open]'));
if(active){const spec=active.userData.spec;if(mobileBrake.held)speed=brakeSpeed(speed,dt,spec?.brake??15);else{speed=THREE.MathUtils.clamp(speed+f*dt*(spec?.accel||6),-8,spec?.maxSpeed||30);if(!f)speed*=Math.exp(-dt*1.6);}if(dt>0){
 const start=pose(active),heading=start.yaw-(Math.abs(speed)>.2?s*dt*(spec?.turn||1.5)*Math.sign(speed):0);
 const end={...start,yaw:heading,x:start.x-Math.sin(heading)*speed*dt,z:start.z-Math.cos(heading)*speed*dt};
 const others=fleet().filter(v=>v!==active).map(pose);
 const step=sweepPose(start,end,p=>vehicleClear(p,(x,z)=>terrain?.wet(x,z)||x<mapBounds[0]||z<mapBounds[1]||x>mapBounds[2]||z>mapBounds[3],obstacles,others));
 placeVehicleOnGround(active,step.pose.x,step.pose.z,step.pose.yaw,movementHeight);
 if(step.hit)speed=0;
}
active.userData.animate?.(dt,speed,s);target=active;}
else{const oldX=player.position.x,oldZ=player.position.z;const norm=Math.max(1,Math.hypot(f,s));const {x,z}=slideFoot(oldX,oldZ,(s*Math.cos(yaw)-f*Math.sin(yaw))*dt*9/norm,(-s*Math.sin(yaw)-f*Math.cos(yaw))*dt*9/norm,footBlocked);if(!blocked(x,z)){const step=advanceBridgeWalk(bridgeDecks,walkingBridge,[player.position.x,player.position.z],[x,z],movementHeight);if(!step.blocked){walkingBridge=step.id;player.position.x=x;player.position.z=z;player.position.y=step.y+.85}}
 advanceStudent(student,dt,player.position.x-oldX,player.position.z-oldZ);
}
const view=chasePose(orbit,target.position,movementHeight,obstacles,active?.userData.spec);
camera.position.set(view.eye.x,view.eye.y,view.eye.z);camera.lookAt(view.focus.x,view.focus.y,view.focus.z);
let nearestBuilding=null,nearestBuildingDistance=Infinity;for(const label of buildingLabels){const d=Math.hypot(label.x-target.position.x,label.z-target.position.z);label.sprite.visible=d<95;if(d<nearestBuildingDistance){nearestBuildingDistance=d;nearestBuilding=label}}info.textContent=active?(active.userData.spec?.name||'Vehicle')+' · '+Math.round(Math.abs(speed)*3.6)+' km/h':'On foot · E to enter a nearby vehicle';const exitHint=vehicleExitHint(performance.now());if(exitHint)info.textContent+=' · '+exitHint;if(nearestBuilding&&nearestBuildingDistance<55)info.textContent+=' · '+nearestBuilding.name;const nearest=landmarks.reduce((a,b)=>Math.hypot(b.x-target.position.x,b.z-target.position.z)<Math.hypot(a.x-target.position.x,a.z-target.position.z)?b:a);mini.textContent=!previewMode?'OSM mode':nearest.name+' · '+Math.round(Math.hypot(nearest.x-target.position.x,nearest.z-target.position.z))+' m';if(previewMode){city?.update(dt,target.position,active);}else seattleTraffic?.update(dt,target.position);if(loaded&&dt>0){progress.update(dt,target.position);wanted.update(dt);stats.textContent='Level '+progress.rank+' · '+progress.state.xp+' XP · '+String.fromCharCode(36)+progress.state.cash+' · '+('★'.repeat(wanted.level)+'☆'.repeat(3-wanted.level));notice.textContent=progress.notice||wanted.notice||(!active?campusPedestrians?.banter(target.position)||'':'');}if(reviewTarget){const {center,r,offset=[-.95,.48,.70]}=reviewTarget;camera.position.set(center.x+r*offset[0],center.y+r*offset[1],center.z+r*offset[2]);camera.lookAt(center);}for(const update of outdoorEffects)update(dt,camera.position);sky.update(dt);rainFX.update(dt,weatherPreset==='rain'?.65:0,camera.position,height);snowFX.update(dt,weatherPreset==='snow'?.65:0,camera.position,height,.2,.125);streetWetness.update(dt,weatherPreset==='rain'?.65:0);campusUI?.update(performance.now());renderer.render(scene,camera);if(reviewMode)renderer.getContext().finish()}frame();
