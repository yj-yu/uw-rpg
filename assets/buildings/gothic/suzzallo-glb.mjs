// Scoped Suzzallo GLB visual replacement. Reuses Savery's detached scene and
// single-swap pattern; the integration owner retains the OSM collision rings.
// OSM contributors, ODbL 1.0. See docs/buildings/gothic-suzzallo.md.
import {createSuzzalloSouthRelief} from './suzzallo-south-relief.mjs';
import {matchesSuzzalloFoundation,createSuzzalloFoundation,isSuzzalloRelation,SUZZALLO_ANCHOR} from './suzzallo-foundation.mjs';
const anchor=SUZZALLO_ANCHOR, EPS=.002;
const near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<EPS;
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&a.every((x,i)=>near(x,b[i]));
const identity=(T,o)=>same(o.scale.toArray(),[1,1,1])&&near(o.quaternion.angleTo(new T.Quaternion()),0);
function checkScene(T,gltf,detail){
  const s=gltf?.scene;
  if(!s?.isObject3D||s.parent||s.children.length!==1||!identity(T,s)||!same(s.position.toArray(),[0,0,0]))throw Error('Expected detached Suzzallo scene');
  const m=s.children[0],d=m.userData;
  if(d.osmId!==2955450||d.osmType!=='relation'||d.landmarkType!=='suzzallo'||d.detail!==detail||
     d.units!=='metres'||d.axes!=='+X east, +Y up, +Z south'||!same(d.anchorXZ,anchor)||
     !identity(T,m)||!same(m.position.toArray(),[-anchor[0],0,-anchor[1]]))throw Error('Invalid Suzzallo identity or datum');
  let instances=0;
  s.traverse(o=>{if(o.isInstancedMesh){instances+=o.count;o.computeBoundingBox();o.computeBoundingSphere();}});
  s.updateMatrixWorld(true);
  // GLTFLoader sanitizes Object3D names for animation binding. The original
  // glTF node name may also be retained in userData.name.
  const coreName='OSM outer shell and open courtyard';
  const core=m.children.find(o=>o.userData?.name===coreName||
    o.name===coreName||o.name===coreName.replace(/\s/g,'_'));
  const box=new T.Box3().setFromObject(s),shell=core&&new T.Box3().setFromObject(core);
  if(instances!==(detail==='high'?1881:650)||!shell||shell.isEmpty()||
     !same(shell.min.toArray(),[-57.78-anchor[0],0,-131.63-anchor[1]])||
     !same(shell.max.toArray(),[46.69-anchor[0],20.5,-40.57-anchor[1]])||
     box.isEmpty()||!box.min.toArray().concat(box.max.toArray()).every(Number.isFinite)||
     box.min.y<-.05||box.max.y<26.29||box.max.y>35)throw Error('Invalid Suzzallo GLB geometry');
  const ray=(x,z)=>new T.Raycaster(new T.Vector3(x-anchor[0],100,z-anchor[1]),new T.Vector3(0,-1,0)).intersectObject(core,true).length;
  if(!ray(-55,-67)||ray(-35,-75))throw Error('Suzzallo shell or courtyard mismatch');
  return s;
}
export function createSuzzalloGLBLOD(T,b,high,low,{baseHeight=0,terrainHeightAt,terrainGrid,distance=95,hysteresis=.15}={}){
  if(!matchesSuzzalloFoundation(b))return null;
  if(!Number.isFinite(baseHeight)||typeof terrainHeightAt!=='function'||
     !Number.isFinite(distance)||distance<=0||!Number.isFinite(hysteresis)||hysteresis<0||hysteresis>=1)throw RangeError('Invalid Suzzallo LOD or terrain datum');
  const h=checkScene(T,high,'high'),l=checkScene(T,low,'low');
  if(h===l)throw Error('LOD scenes must be distinct');
  const skirt=createSuzzalloFoundation(T,b,baseHeight,terrainHeightAt,terrainGrid,{jointLodDistance:distance,jointLodHysteresis:hysteresis});
  if(!skirt)return null;
  // Attach to the original translated GLB root, not to the campus scene.
  for(const [scene,detail] of [[h,'high'],[l,'low']]){
    const relief=createSuzzalloSouthRelief(T,b,detail);
    if(relief)scene.children[0].add(relief);
  }
  const root=new T.Group();root.name='Suzzallo Library';root.position.set(anchor[0],baseHeight,anchor[1]);
  root.userData={landmarkType:'suzzallo',osmType:'relation',osmId:2955450,source:'gothic-glb-lod',
    height:Math.max(new T.Box3().setFromObject(h).max.y,new T.Box3().setFromObject(l).max.y)};
  const lod=new T.LOD();lod.name='Suzzallo detail levels';lod.addLevel(h,0);lod.addLevel(l,distance,hysteresis);l.visible=false;
  root.add(lod,skirt);root.updateMatrixWorld(true);return root;
}
const pending=new WeakMap();
// Count both representations, including ambiguous bare IDs, before selection.
// Never replace an already loaded campus GLB with this alternative model.
const candidateId=id=>id==='relation/2955450'||String(id)==='2955450';
function target({scene,buildings,reviewBuildings}){
  const matches=buildings.filter(b=>candidateId(b?.id));
  const entries=reviewBuildings.filter(e=>candidateId(e?.id));
  if(matches.length!==1||entries.length!==1||!matchesSuzzalloFoundation(matches[0]))return null;
  const b=matches[0],entry=entries[0],old=entry.mesh;
  // Current main registers the supplemental relation with a string ID.
  // A successful campus-manifest GLB is authoritative; use only the fallback.
  if(entry.glbFile||!isSuzzalloRelation(b)||!['landmark','mapped-relation'].includes(entry.source)||entry.name!=='Suzzallo Library'||
     !old?.isObject3D||old.parent!==scene||old.position.x!==0||old.position.z!==0||!Number.isFinite(old.position.y)||
     !matchesSuzzalloFoundation({...b,points:entry.footprint,holes:entry.holes}))return null;
  return {b,entry,old};
}
export function installSuzzalloVisual(T,args){
  const selected=target(args);if(!selected)return null;
  const {b,entry,old}=selected;
  if(!identity(T,old))return null;
  const root=createSuzzalloGLBLOD(T,b,args.high,args.low,{baseHeight:old.position.y,terrainHeightAt:args.terrainHeightAt,terrainGrid:args.terrainGrid});
  if(!root)return null;
  const labels=(args.buildingLabels||[]).filter(l=>l.name===entry.name);
  root.visible=old.visible;
  args.scene.add(root);args.scene.remove(old);entry.mesh=root;entry.source='gothic-glb-lod';
  if(labels.length===1&&labels[0].sprite?.isObject3D)labels[0].sprite.position.y=root.position.y+root.userData.height+2;
  return root;
}
export function loadAndInstallSuzzalloVisual(T,args,loader){
  const selected=target(args);if(!selected)return Promise.resolve(null);
  const {b,entry,old}=selected;if(pending.has(entry))return pending.get(entry);
  const task=Promise.resolve().then(async()=>{
    const [high,low]=await Promise.all(['high','low'].map(detail=>loader.loadAsync(new URL('./suzzallo-'+detail+'.glb',import.meta.url).href)));
    const current=target(args);
    if(!current||current.b!==b||current.entry!==entry||current.old!==old)return null;
    return installSuzzalloVisual(T,{...args,high,low});
  }).finally(()=>pending.delete(entry));
  pending.set(entry,task);return task;
}
