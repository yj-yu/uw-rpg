import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPinnacleRenderLOD} from '../../../assets/buildings/gothic/suzzallo-pinnacle-render.mjs';
function runRenderTests(site,create,THREE,check){
  const origin=[-122.308,47.655],sx=111320*Math.cos(origin[1]*Math.PI/180),sz=110574;
  const project=([x,z])=>[(x-origin[0])*sx,-(z-origin[1])*sz],unproject=([x,z])=>[origin[0]+x/sx,origin[1]-z/sz];
  const rings=site.rings.map(r=>r.map(project));
  const entry={id:site.id,name:'Suzzallo Library',glbFile:'suzzallo-library.glb',source:'landmark',hasPinnacleBatch:false,footprint:rings[0],holes:[rings[1]]};
  const [a,b]=[[-122.3081596,47.655521],[-122.3086424,47.6553669]].map(project);
  const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
  const anchors=Array.from({length:7},(_,i)=>{const t=(i+1)/8;return {grid:40+i,status:'verified',evidenceId:'TEST-ONLY',lonLat:unproject([a[0]+dx*t-2*dz/L,a[1]+dz*t+2*dx/L]),y:20.4,yaw:.35};});
  let probes=0;const support=()=>{probes++;return {id:site.id,source:'native-landmark',y:20.4};};
  const result=create(THREE,entry,site,origin,anchors,support,{castShadow:false});
  check(result!==null,'valid fixture');check(probes===63,'single support pass');
  const {object,high,low}=result;
  check(object.parent===null,'detached root');
  check(object.levels.length===2 && object.levels[1].distance===65 && object.levels[1].hysteresis===.12,'LOD distances');
  check(high.visible && !low.visible,'exclusive initial LOD');
  check(high.count===7 && low.count===7,'instance count');
  check(high.geometry.index.array.length===224*3 && low.geometry.index.array.length===144*3,'existing geometry reused');
  check(high.geometry.attributes.color.normalized && high.geometry.attributes.color.itemSize===4,'normalized RGBA');
  check(high.material.vertexColors && !low.material.vertexColors && !low.geometry.attributes.color,'per-LOD color contract');
  check(!high.castShadow && !low.castShadow && high.receiveShadow && low.receiveShadow,'shadow policy');
  for(const mesh of [high,low]){
    check(!!mesh.boundingBox && !!mesh.boundingSphere,'instance bounds');
    check(mesh.material.roughness===.8 && mesh.material.metalness===0,'GLB PBR');
    check(Math.abs(mesh.material.color.r-.61)<1e-7 && Math.abs(mesh.material.color.g-.55)<1e-7 && Math.abs(mesh.material.color.b-.46)<1e-7,'linear material color');
    for(let i=0;i<7;i++){
      const matrix=new THREE.Matrix4();mesh.getMatrixAt(i,matrix);
      const [x,z]=project(anchors[i].lonLat);
      check(Math.abs(matrix.elements[12]+object.position.x-x)<1e-5,'world X unchanged');
      check(Math.abs(matrix.elements[13]+object.position.y-anchors[i].y)<1e-5,'world Y unchanged');
      check(Math.abs(matrix.elements[14]+object.position.z-z)<1e-5,'world Z unchanged');
      check(Math.abs(matrix.elements[0]*matrix.elements[10]-matrix.elements[2]*matrix.elements[8]-1)<1e-6,'rotation determinant');
    }
  }
  check(create(THREE,{...entry,hasPinnacleBatch:true},site,origin,anchors,support)===null,'duplicate rejected');
  check(create(THREE,entry,site,origin,anchors,()=>null)===null,'missing support rejected');
  check(create(THREE,entry,site,origin,anchors,support,{distance:NaN})===null,'invalid LOD rejected');
  if (typeof THREE.PerspectiveCamera === 'function') {
    // Native CPU tests use the actual camera distance/hysteresis and raycast APIs.
    const scene = new THREE.Scene(); scene.add(object);
    const camera = new THREE.PerspectiveCamera(55, 1, .1, 1000);
    scene.updateMatrixWorld(true);
    const atDistance = (d) => {
      camera.position.set(object.position.x, object.position.y, object.position.z + d);
      camera.updateMatrixWorld(true); object.update(camera);
    };
    atDistance(64); check(high.visible && !low.visible, 'near camera uses high');
    atDistance(66); check(!high.visible && low.visible, 'far camera uses low');
    atDistance(60); check(!high.visible && low.visible, 'hysteresis retains low');
    atDistance(56); check(high.visible && !low.visible, 'hysteresis returns high');
    const [x,z]=project(anchors[0].lonLat);
    const ray = new THREE.Raycaster(new THREE.Vector3(x, anchors[0].y+10, z), new THREE.Vector3(0,-1,0));
    const before=[]; object.raycast(ray,before);
    check(before.length>0,'native ray intersects existing instance');
    result.dispose();
    check(scene.children.length===0,'dispose detaches scene root');
    check(object.levels.length===0,'dispose removes LOD level references');
    check(object.autoUpdate===false,'dispose disables automatic LOD updates');
    object.update(camera);
    check(!high.visible&&!low.visible,'disposed meshes cannot become visible');
    const after=[]; object.raycast(ray,after);
    check(after.length===0,'disposed root cannot raycast released instance');
  }
  result.dispose();result.dispose();check(object.children.length===0,'idempotent cleanup');
}
function makeTestThree(){
  class BufferAttribute{constructor(array,itemSize,normalized=false){Object.assign(this,{array,itemSize,normalized});}}
  class BufferGeometry{constructor(){this.attributes={};}setAttribute(k,v){this.attributes[k]=v;}setIndex(v){this.index=v;}computeBoundingBox(){this.boundingBox={};}computeBoundingSphere(){this.boundingSphere={};}dispose(){this.disposed=true;}}
  class Matrix4{constructor(){this.elements=new Array(16).fill(0);}fromArray(a,o){this.elements=Array.from(a.slice(o,o+16));return this;}}
  class Color{setRGB(r,g,b){Object.assign(this,{r,g,b});return this;}}
  class MeshStandardMaterial{constructor(v){Object.assign(this,v);}dispose(){this.disposed=true;}}
  class InstancedMesh{constructor(geometry,material,count){Object.assign(this,{geometry,material,count,instanceMatrix:{},matrices:[]});}setMatrixAt(i,m){this.matrices[i]=Float32Array.from(m.elements);}getMatrixAt(i,m){m.fromArray(this.matrices[i],0);}computeBoundingBox(){this.boundingBox={};}computeBoundingSphere(){this.boundingSphere={};}dispose(){this.disposed=true;}}
  class LOD{constructor(){this.parent=null;this.levels=[];this.children=[];this.position={set(x,y,z){Object.assign(this,{x,y,z});}};}addLevel(object,distance,hysteresis=0){this.levels.push({object,distance,hysteresis});this.children.push(object);object.parent=this;}removeFromParent(){}remove(o){this.children=this.children.filter(x=>x!==o);o.parent=null;}}
  return {BufferAttribute,BufferGeometry,Matrix4,Color,MeshStandardMaterial,InstancedMesh,LOD};
}
const site=JSON.parse(readFileSync(new URL('../../../data/landmark-sites.json',import.meta.url))).buildings.find(b=>b.id==='relation/2955450');
const THREE=process.argv[2]?await import(process.argv[2]):makeTestThree();
let count=0;runRenderTests(site,createPinnacleRenderLOD,THREE,(ok,label)=>{assert.ok(ok,label);count++;});
console.log(`${count} pinnacle renderer checks passed (${process.argv[2]?'native Three.js':'interface doubles'})`);
