import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {compactRuntimeTrimCorners,ridgeCapSurfaceSample,ridgeCapTint,equalRoofBufferAttribute,stoneMicroreliefSample,gableBrickHeight,gableBrickShade,gableMortarCoverage,gableBrickU,planCampusSuzzalloRoof,attachCampusSuzzalloRoof,attachCampusSuzzalloBakedRoof,attachCampusSuzzalloBakedRoofLOD,loadCampusSuzzalloBakedRoofLOD} from '../../../assets/buildings/gothic/suzzallo-campus-roof.mjs';

const read=p=>readFileSync(new URL('../../../'+p,import.meta.url));
const decodeRoof=async detail=>{
 const bin=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');
 return (await new GLTFLoader().parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'')).scene;
};
// Equal backing arrays do not imply equal quantized GPU vertex layout.
{
 const raw=new Int16Array([32767,0,0,0,0,32767,0,0]);
 const a=new T.InterleavedBufferAttribute(new T.InterleavedBuffer(raw,4),3,0,true);
 const b=new T.InterleavedBufferAttribute(new T.InterleavedBuffer(raw.slice(),4),3,0,true);
 const offset=new T.InterleavedBufferAttribute(new T.InterleavedBuffer(raw.slice(),4),3,1,true);
 assert(equalRoofBufferAttribute(a,b));
 assert(!equalRoofBufferAttribute(a,offset));
 assert(!equalRoofBufferAttribute(a,new T.Int16BufferAttribute(raw.slice(),3,true)));
 const high=await decodeRoof('high'),low=await decodeRoof('low');
 for(const name of ['South wing folded ridge cap','South wing stone rake bands','South wing slate eave edging']){
  const find=root=>{let result;root.traverse(o=>{if(o.isMesh&&o.material.name===name)result=o.geometry;});return result;};
  const h=find(high),l=find(low);assert(h&&l);
  assert(equalRoofBufferAttribute(h.attributes.position,l.attributes.position));
  assert(equalRoofBufferAttribute(h.attributes.normal,l.attributes.normal));
  assert(equalRoofBufferAttribute(h.index,l.index));
 }
}
const site=JSON.parse(read('data/landmark-sites.json')).buildings.find(b=>b.id==='relation/2955450');
const [lon,lat]=JSON.parse(read('data/world.json')).origin;
const rings=site.rings.map(r=>r.map(([x,z])=>[(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-z)*110574]));
const bytes=read('assets/buildings/campus/suzzallo-library.glb');
const {scene:model}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
model.position.set(-52.057917,10,-95.220800);
const entry={id:site.id,name:site.tags.name,source:'landmark',glbFile:'suzzallo-library.glb',mesh:model,footprint:rings[0],holes:rings.slice(1)};
const p=planCampusSuzzalloRoof(entry);assert(p);
assert(planCampusSuzzalloRoof({...entry,footprint:rings[0].slice().reverse(),holes:[rings[1].slice().reverse()]}));
assert.equal(planCampusSuzzalloRoof({...entry,holes:[]}),null);
assert.equal(planCampusSuzzalloRoof({...entry,id:'way/2955450'}),null);
assert.equal(attachCampusSuzzalloRoof(T,{...entry,glbFile:'other.glb'}),null);
const before=model.children.length;
const patch=attachCampusSuzzalloRoof(T,entry);assert(patch);
assert.equal(patch.userData.probes,55);
assert.equal(model.children.length,before+1);
assert.equal(attachCampusSuzzalloRoof(T,entry),null);
// The first full course has 36 tiles; the following course has half-width ends.
const tilePositions=patch.children[0].geometry.attributes.position;
assert.equal(tilePositions.count,6873);
const tileWidth=(i,j)=>new T.Vector3().fromBufferAttribute(tilePositions,i).distanceTo(new T.Vector3().fromBufferAttribute(tilePositions,j));
assert(Math.abs(tileWidth(0,1)-.75)<1e-4);
// Exact-position edge incidence: every interior shared edge must be paired.
const tileGeo=patch.children[0].geometry, edges=new Map();
const key=i=>[tilePositions.getX(i),tilePositions.getY(i),tilePositions.getZ(i)].map(n=>n.toFixed(5)).join(',');
for(let i=0;i<tileGeo.index.count;i+=3){
 const tri=[0,1,2].map(k=>tileGeo.index.getX(i+k));
 for(let k=0;k<3;k++){const e=[key(tri[k]),key(tri[(k+1)%3])].sort().join('|');edges.set(e,(edges.get(e)||0)+1);}
}
const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
const local=k=>{const [x,y,z]=k.split(',').map(Number);return [(x-ax)*(bx-ax)+(z-az)*(bz-az),(x-ax)*(cx-ax)+(z-az)*(cz-az)];};
for(const [e,n] of edges){assert(n===1||n===2);if(n===1){const [a,b]=e.split('|').map(local);assert([[0,p.roof.start],[0,p.roof.end],[1,p.roof.near],[1,p.roof.far]].some(([i,v])=>Math.abs(a[i]-v)<1e-4&&Math.abs(b[i]-v)<1e-4));}}
const box=new T.Box3().setFromObject(patch);
assert(Math.abs(box.min.y-30.38)<1e-5&&Math.abs(box.max.y-34.765)<1e-5);
for(const mesh of patch.children){
 const g=mesh.geometry;
 for(let i=0;i<g.attributes.normal.count;i++)assert(Math.abs(new T.Vector3().fromBufferAttribute(g.attributes.normal,i).length()-1)<1e-5);
}
const {start,end,near,far,eave,ridge}=p.roof;
for(let i=1;i<=9;i++)for(const d of [2,4,6,8]){
 const [x,z]=p.at(start+(end-start)*i/10,-d);
 const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(model,true)[0];
 const expected=10+eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));
 assert.equal(hit?.object.name,'South wing slate slopes');assert(Math.abs(hit.point.y-expected)<1e-4);
}
assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(patch,true).length,0);
model.remove(patch);
model.traverse(o=>{const mats=Array.isArray(o.material)?o.material:[o.material];for(const mat of mats)if(mat?.name==='Later wings muted roof')mat.name='upgraded roof';});
assert.equal(attachCampusSuzzalloRoof(T,entry),null);
assert.equal(model.children.length,before);
console.log('Campus Suzzallo actual GLB roof integration passed');

// Verify the optional low-detail variant and the actual checked-in binary exports.
const low=attachCampusSuzzalloRoof(T,entry,{detail:'low'});assert.equal(low,null); // source was renamed above
model.traverse(o=>{const mats=Array.isArray(o.material)?o.material:[o.material];for(const mat of mats)if(mat?.name==='upgraded roof')mat.name='Later wings muted roof';});
assert.equal(attachCampusSuzzalloRoof(T,entry,{detail:'invalid'}),null);
const coarse=attachCampusSuzzalloRoof(T,entry,{detail:'low'});assert(coarse);assert.equal(coarse.userData.detail,'low');
assert.equal(coarse.children.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0),66);
model.remove(coarse);
for(const [detail,count] of [['high',4663],['low',66]]){
 const bin=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');
 const {scene:roof}=await new GLTFLoader().parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'');
 roof.position.copy(model.position);roof.updateMatrixWorld(true);
 let triangles=0;roof.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});assert.equal(triangles,count);
 const bounds=new T.Box3().setFromObject(roof);assert(Math.abs(bounds.min.y-30.38)<1e-4&&Math.abs(bounds.max.y-34.765)<1e-4);
 for(let i=1;i<=9;i++)for(const d of [2,4,6,8]){const [x,z]=p.at(start+(end-start)*i/10,-d);const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(roof,true)[0];const expected=10+eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));assert(hit&&Math.abs(hit.point.y-expected)<1e-4);}
 assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(roof,true).length,0);
}


// Auto LOD is an opt-in visual-only patch; never register a second building.
const automatic=attachCampusSuzzalloRoof(T,entry,{detail:'auto'});assert(automatic);
assert.equal(automatic.userData.probes,55);
assert.equal(model.children.length,before+1);
assert.equal(attachCampusSuzzalloRoof(T,entry,{detail:'auto'}),null);
const lod=automatic.children[0];assert(lod.isLOD);assert.equal(lod.levels.length,2);
const camera=new T.PerspectiveCamera(),center=lod.getWorldPosition(new T.Vector3());
for(const [distance,expected] of [[30,0],[90,1],[80,1],[70,0],[84,0],[86,1]]){
 camera.position.copy(center).add(new T.Vector3(distance,0,0));camera.updateMatrixWorld(true);
 lod.update(camera);assert.equal(lod.getCurrentLevel(),expected);
 assert(lod.levels[expected].object.visible&&!lod.levels[1-expected].object.visible);
}
for(const [level,count] of [[lod.levels[0],4663],[lod.levels[1],66]]){
 let triangles=0;level.object.traverse(m=>{if(m.isMesh)triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;});assert.equal(triangles,count);
 const bounds=new T.Box3().setFromObject(level.object);assert(Math.abs(bounds.min.y-30.38)<1e-4&&Math.abs(bounds.max.y-34.765)<1e-4);
 for(let i=1;i<=9;i++)for(const d of [2,4,6,8]){const [x,z]=p.at(start+(end-start)*i/10,-d);const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(level.object,true)[0];const y=10+eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));assert(hit&&Math.abs(hit.point.y-y)<1e-4);}
 assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(level.object,true).length,0);
}
model.remove(automatic);assert.equal(model.children.length,before);

// The checked-in high GLB uses tightly packed, normalized RGBA8 colors.
// Check both the glTF accessor contract and GLTFLoader's decoded values.
const packed=read('assets/buildings/gothic/suzzallo-south-roof-high.glb');
const meta=JSON.parse(packed.subarray(20,20+packed.readUInt32LE(12)).toString('utf8'));
const colorIndex=meta.meshes[0].primitives[0].attributes.COLOR_0;
const colorAccessor=meta.accessors[colorIndex];
assert.equal(colorAccessor.componentType,5121);assert.equal(colorAccessor.type,'VEC4');
assert.equal(colorAccessor.normalized,true);assert(colorAccessor.count<=6873);
const {scene:packedRoof}=await new GLTFLoader().parseAsync(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength),'');
const packedColors=packedRoof.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing slate slopes')).geometry.attributes.color;
const originalColors=patch.children[0].geometry.attributes.color;
assert(packedColors.count<=originalColors.count);assert.equal(packedColors.itemSize,4);
const packedSlope=packedRoof.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing slate slopes')).geometry;
assert.equal(packedSlope.index.count,tileGeo.index.count);
for(let i=0;i<tileGeo.index.count;i++){
 const a=tileGeo.index.getX(i),b=packedSlope.index.getX(i);
 assert.equal(packedColors.getW(b),1);
 for(const key of ['getX','getY','getZ']){
  assert(Math.abs(packedColors[key](b)-originalColors[key](a))<=.5/255+1e-7);
  const off=[patch.position.x,patch.position.y,patch.position.z][['getX','getY','getZ'].indexOf(key)];
  assert(Math.abs(packedSlope.attributes.position[key](b)-Math.fround(tileGeo.attributes.position[key](a)+off))<1e-5);
  assert(Math.abs(packedSlope.attributes.normal[key](b)-tileGeo.attributes.normal[key](a))<=.5/32767+1e-7);
 }
}

// Area-weighted linear slate color prevents a systematic brightness jump at the LOD boundary.
let slateArea=0,slateWeighted=0;
const va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
for(let i=0;i<tileGeo.index.count;i+=3){
 const [a,b,c]=[0,1,2].map(k=>tileGeo.index.getX(i+k));
 va.fromBufferAttribute(tilePositions,a);vb.fromBufferAttribute(tilePositions,b);vc.fromBufferAttribute(tilePositions,c);
 const area=ab.subVectors(vb,va).cross(ac.subVectors(vc,va)).length()/2;
 slateArea+=area;slateWeighted+=area*(originalColors.getX(a)+originalColors.getX(b)+originalColors.getX(c))/3;
}
const slateMean=slateWeighted/slateArea;
for(const channel of ['r','g','b'])assert(Math.abs(coarse.children[0].material.color[channel]/patch.children[0].material.color[channel]-slateMean)<1e-7);
const lowBin=read('assets/buildings/gothic/suzzallo-south-roof-low.glb');
const {scene:lowDecoded}=await new GLTFLoader().parseAsync(lowBin.buffer.slice(lowBin.byteOffset,lowBin.byteOffset+lowBin.byteLength),'');
for(const channel of ['r','g','b'])assert(Math.abs(lowDecoded.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing slate slopes')).material.color[channel]-coarse.children[0].material.color[channel])<1e-7);


// The shared ridge cap preserves the same silhouette in both detail levels.
model.add(patch);model.updateMatrixWorld(true);
const ridgeCap=patch.getObjectByName('South wing folded ridge cap');assert(ridgeCap);
assert(ridgeCap.geometry.attributes.position.count>=16&&ridgeCap.geometry.attributes.position.count<24);
assert.equal(ridgeCap.geometry.index.count,24);
const ridgeColorStream=mesh=>{
 const g=mesh.geometry,a=g.attributes.position,c=g.attributes.color;
 assert(mesh.material.vertexColors&&g.userData.gothicRuntimeOnlyColor);
 assert.equal(c.count,a.count);assert.equal(c.itemSize,3);
 const out=[];
 for(let i=0;i<g.index.count;i++){
  const k=g.index.getX(i),q=Math.round(c.getX(k)*255);
  assert.equal(c.getX(k),c.getY(k));assert.equal(c.getY(k),c.getZ(k));
  assert([219,243,255].includes(q));out.push(q);
 }
 return out;
};
assert.deepEqual(ridgeColorStream(ridgeCap),ridgeColorStream(coarse.getObjectByName('South wing folded ridge cap')));

const mid=(near+far)/2;
for(let i=1;i<=53;i++)for(const off of [-.12,-.06,0,.06,.12]){
 const [x,z]=p.at(start+(end-start)*i/54,-(mid+off));
 const h=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(patch,true)[0];
 const expected=10+ridge+.065-(.065+(ridge-eave)*.14/((far-near)/2))*Math.abs(off)/.14;
 assert.equal(h?.object.name,'South wing folded ridge cap');assert(Math.abs(h.point.y-expected)<1e-4);
}
// The closure is a narrow chevron, not a filled gable triangle. Rays
// below the roof plane must miss the cap; rays above it hit the flashing.
{
 const caps=[ridgeCap];
 for(const detail of ['high','low']){
  const decoded=await decodeRoof(detail);
  decoded.position.copy(model.position);decoded.updateMatrixWorld(true);
  const cap=decoded.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing folded ridge cap'));
  assert.equal(cap.geometry.index.count,24);caps.push(cap);
 }
 for(const [t,sign] of [[start,-1],[end,1]]){
  const [x0,z0]=p.at(t,0),[x1,z1]=p.at(t+1,0);
  for(const off of [-.10,-.05,0,.05,.10]){
   const depth=mid+off,baseY=10+ridge-(ridge-eave)*Math.abs(off)/((far-near)/2);
   const thickness=.065*(1-Math.abs(off)/.14);
   const [x,z]=p.at(t+sign*.2,-depth);
   const dir=new T.Vector3(-sign*(x1-x0),0,-sign*(z1-z0));
   for(const mesh of caps){
    assert.equal(new T.Raycaster(new T.Vector3(x,baseY-.02,z),dir).intersectObject(mesh,true).length,0);
    const hit=new T.Raycaster(new T.Vector3(x,baseY+thickness*.5,z),dir).intersectObject(mesh,true)[0];
    assert(hit);assert(Math.abs(hit.distance-.2)<1e-4);
   }
  }
 }
}
model.remove(patch);

// Gable rake bands face outwards, keep clear of the eaves and survive export.
model.add(patch);model.updateMatrixWorld(true);
const bands=patch.getObjectByName('South wing stone rake bands');
assert.equal(bands.geometry.index.count,96);
assert.equal(bands.geometry.attributes.position.count,60);
const highBandBin=read('assets/buildings/gothic/suzzallo-south-roof-high.glb');
const {scene:bandExport}=await new GLTFLoader().parseAsync(highBandBin.buffer.slice(highBandBin.byteOffset,highBandBin.byteOffset+highBandBin.byteLength),'');
bandExport.position.copy(model.position);bandExport.updateMatrixWorld(true);
for(const obj of [patch,bandExport])for(const [t,sign] of [[start,-1],[end,1]]){
 const [x0,z0]=p.at(t,0),[x1,z1]=p.at(t+1,0);
 for(let i=1;i<=19;i++){
  const d=near+.25+(far-near-.5)*i/20;
  const y=10+eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2))-.08;
  const [x,z]=p.at(t+sign*.2,-d);
  const h=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(-sign*(x1-x0),0,-sign*(z1-z0))).intersectObject(obj,true)[0];
  assert.equal(h?.object.material.name==='South wing stone rake bands'?h.object.material.name:h?.object.name,'South wing stone rake bands');assert(Math.abs(h.distance-.182)<1e-4);
 }
}

 // The return surfaces close the existing 18 mm projection at the top,
 // bottom and terminal edges. Exercise both runtime and actual export.
 for(const [t,sign] of [[start,-1],[end,1]])for(const d of [near+.6,near+1.4,far-1.4,far-.6]){
  const y=10+eave+(ridge-eave)*(1-Math.abs(d-mid)/((far-near)/2));
  const [x,z]=p.at(t+sign*.009,-d);
  for(const obj of [patch,bandExport]){
   const top=new T.Raycaster(new T.Vector3(x,y+.25,z),new T.Vector3(0,-1,0)).intersectObject(obj,true)[0];
   assert.equal(top?.object.material.name==='South wing stone rake bands'?top.object.material.name:top?.object.name,'South wing stone rake bands');assert(Math.abs(top.point.y-y)<1e-4);
   const bottom=new T.Raycaster(new T.Vector3(x,y-.35,z),new T.Vector3(0,1,0)).intersectObject(obj,true)[0];
   assert.equal(bottom?.object.material.name==='South wing stone rake bands'?bottom.object.material.name:bottom?.object.name,'South wing stone rake bands');assert(Math.abs(bottom.point.y-y+.16)<1e-4);
  }
 }
model.remove(patch);

// Direct attachment of the checked-in GLBs must not apply the center twice.
for(const detail of ['high','low']){
 const bin=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');
 const {scene}=await new GLTFLoader().parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'');
 scene.position.x=1;
 assert.equal(attachCampusSuzzalloBakedRoof(T,entry,scene,{detail}),null);
 scene.position.x=0;
 assert.equal(attachCampusSuzzalloBakedRoof(T,entry,scene,{detail:detail==='high'?'low':'high'}),null);
 assert.equal(attachCampusSuzzalloBakedRoof(T,{...entry,id:'way/2955450'},scene,{detail}),null);
 assert.equal(scene.parent,null);
 const baked=attachCampusSuzzalloBakedRoof(T,entry,scene,{detail});assert(baked);
 assert.equal(baked.userData.baked,true);assert.equal(baked.userData.probes,55);
 assert.equal(model.children.length,before+1);
 assert.equal(attachCampusSuzzalloRoof(T,entry),null);
 assert.equal(attachCampusSuzzalloBakedRoof(T,entry,scene.clone(true),{detail}),null);
 for(let i=1;i<=9;i++)for(const d of [2,4,6,8]){
  const [x,z]=p.at(start+(end-start)*i/10,-d);
  const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(model,true)[0];
  assert.equal(hit?.object.material.name,'South wing slate slopes');
  assert(Math.abs(hit.point.y-(10+eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2))))<1e-4);
 }
 assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(baked,true).length,0);
 model.remove(baked);assert.equal(model.children.length,before);
}

{
// Atomic baked LOD attachment: use both checked-in GLBs.
// Shared decodeRoof helper is declared at module scope.
const hi=await decodeRoof('high'),lo=await decodeRoof('low');
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,lo,hi),null);
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,hi),null);
lo.position.y=1;
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
assert.equal(hi.parent,null);assert.equal(lo.parent,null);assert.equal(model.children.length,before);
lo.position.y=0;
// A raycast can hit an invisible object, so validate the render state too.
const lowSlope=lo.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing slate slopes'));
const rejects=[
 [lo,'visible',false], [lowSlope,'visible',false],
 [lowSlope.material,'visible',false], [lowSlope.material,'opacity',0],
 [lowSlope.material,'transparent',true], [lowSlope.material,'alphaTest',1],
 [lowSlope.geometry.drawRange,'count',3], [lowSlope.geometry.drawRange,'start',3],
 [lowSlope.layers,'mask',2], [lowSlope.material.color,'r',NaN],
];
for(const [object,key,value] of rejects){
 const original=object[key];object[key]=value;
 assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
 assert.equal(attachCampusSuzzalloBakedRoof(T,entry,lo,{detail:'low'}),null);
 assert.equal(hi.parent,null);assert.equal(lo.parent,null);
 assert.equal(model.children.length,before);object[key]=original;
}
// Geometry alone cannot establish the intended opaque slate coloration.
const highSlope=hi.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing slate slopes'));
const highColors=highSlope.geometry.getAttribute('color');
assert(highColors&&highColors.itemSize===4);
const rejectColor=()=>{
 assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
 assert.equal(attachCampusSuzzalloBakedRoof(T,entry,hi,{detail:'high'}),null);
 assert.equal(hi.parent,null);assert.equal(lo.parent,null);
 assert.equal(model.children.length,before);
};
highSlope.geometry.deleteAttribute('color');rejectColor();
highSlope.geometry.setAttribute('color',highColors);
highSlope.material.vertexColors=false;rejectColor();highSlope.material.vertexColors=true;
const changedColors=highColors.clone();
highSlope.geometry.setAttribute('color',changedColors);
changedColors.setW(0,0);rejectColor();
changedColors.setW(0,1);changedColors.setX(0,0);rejectColor();
highSlope.geometry.setAttribute('color',highColors);
// Only the low asset is corrupt here; the valid high asset must not be
// passed to rejectColor (that would legitimately attach it).
lowSlope.material.vertexColors=true;
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
assert.equal(attachCampusSuzzalloBakedRoof(T,entry,lo,{detail:'low'}),null);
assert.equal(hi.parent,null);assert.equal(lo.parent,null);
assert.equal(model.children.length,before);lowSlope.material.vertexColors=false;
// A valid standalone distant slate can still have a stale overall tint.
const distantTint=lowSlope.material.color.clone();
lowSlope.material.color.multiplyScalar(.9);
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
assert.equal(hi.parent,null);assert.equal(lo.parent,null);
assert.equal(model.children.length,before);
lowSlope.material.color.copy(distantTint);
const distantRoughness=lowSlope.material.roughness;
lowSlope.material.roughness=.25;
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
assert.equal(hi.parent,null);assert.equal(lo.parent,null);
assert.equal(model.children.length,before);
lowSlope.material.roughness=distantRoughness;
// A valid standalone trim can still disagree with its sibling LOD.
const lowTrim=lo.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing stone rake bands'));
const priorTint=lowTrim.material.color.r;
lowTrim.material.color.r=priorTint*.95;
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
assert.equal(hi.parent,null);assert.equal(lo.parent,null);
assert.equal(model.children.length,before);lowTrim.material.color.r=priorTint;
const trimPos=lowTrim.geometry.attributes.position;
const savedTrim=trimPos.array.slice();
for(let i=0;i<trimPos.count;i++)trimPos.setX(i,trimPos.getX(i)+.0001);
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
assert.equal(hi.parent,null);assert.equal(lo.parent,null);
assert.equal(model.children.length,before);trimPos.array.set(savedTrim);
// Sparse rays alone miss damaged topology or inverted lighting between probes.
const indices=lowSlope.geometry.index;
const [a0,a1,a2]=[indices.getX(0),indices.getX(1),indices.getX(2)];
const rejectTopology=()=>{
 assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
 assert.equal(attachCampusSuzzalloBakedRoof(T,entry,lo,{detail:'low'}),null);
 assert.equal(hi.parent,null);assert.equal(lo.parent,null);
 assert.equal(model.children.length,before);
};
indices.setX(1,a0);rejectTopology();indices.setX(1,a1);
indices.setX(1,a2);indices.setX(2,a1);rejectTopology();
indices.setX(1,a1);indices.setX(2,a2);
const normal=lowSlope.geometry.attributes.normal;
const savedNormal=[normal.getX(a0),normal.getY(a0),normal.getZ(a0)];
normal.setXYZ(a0,...savedNormal.map(v=>-v));rejectTopology();normal.setXYZ(a0,...savedNormal);
const savedFace=[indices.getX(3),indices.getX(4),indices.getX(5)];
for(let k=0;k<3;k++)indices.setX(3+k,[a0,a1,a2][k]);
rejectTopology();for(let k=0;k<3;k++)indices.setX(3+k,savedFace[k]);
const roofLOD=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(roofLOD);
assert.equal(roofLOD.userData.probes,55);assert.equal(roofLOD.userData.detail,'auto');
assert.equal(model.children.length,before+1);
const bakedLOD=roofLOD.children[0];assert(bakedLOD.isLOD);
const center=bakedLOD.getWorldPosition(new T.Vector3()), cameraLOD=new T.PerspectiveCamera();
for(const [distance,level] of [[20,0],[90,1],[80,1],[70,0]]){
 cameraLOD.position.copy(center).add(new T.Vector3(distance,0,0));cameraLOD.updateMatrixWorld(true);bakedLOD.update(cameraLOD);
 assert.equal(bakedLOD.getCurrentLevel(),level);
 assert.equal(bakedLOD.levels.filter(x=>x.object.visible).length,1);
 const selected=bakedLOD.levels[level].object;
 for(let i=1;i<=9;i++)for(const d of [2,4,6,8]){
  const [x,z]=p.at(start+(end-start)*i/10,-d);
  const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(selected,true)[0];
  assert.equal(hit?.object.material.name,'South wing slate slopes');
  assert(Math.abs(hit.point.y-(10+eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2))))<1e-4);
 }
 assert.equal(new T.Raycaster(new T.Vector3(-35,100,-75),new T.Vector3(0,-1,0)).intersectObject(selected,true).length,0);
}
assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')),null);
model.remove(roofLOD);assert.equal(model.children.length,before);
}

// Estimated shared slate edging remains within the original mapped roof.
{
 const bytes=read('assets/buildings/gothic/suzzallo-south-roof-high.glb');
 const {scene:edgeRoof}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const edging=edgeRoof.getObjectByName(T.PropertyBinding.sanitizeNodeName('South wing slate eave edging'));
 assert.equal(edging.geometry.index.count,60);
 edgeRoof.position.copy(model.position);edgeRoof.updateMatrixWorld(true);
 // Verify the ridge-facing returns and the two gable ends of both strips.
 const slopeY=d=>10+eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));
 for(const [edge,innerDepth] of [[near,near+.16],[far,far-.16]]){
  const sign=Math.sign(innerDepth-edge),t=(start+end)/2;
  const [x,z]=p.at(t,-(innerDepth+sign*.005)),[ix,iz]=p.at(t,-innerDepth);
  const sideHit=new T.Raycaster(new T.Vector3(x,slopeY(innerDepth)+.004,z),new T.Vector3(ix-x,0,iz-z).normalize()).intersectObject(edging,true)[0];
  assert(sideHit&&Math.abs(sideHit.distance-.005)<1e-4);
  for(const [at,dir] of [[start,-1],[end,1]]){
   const d=(edge+innerDepth)/2,[x,z]=p.at(at+dir*.1,-d),[tx,tz]=p.at(at,-d);
   const hit=new T.Raycaster(new T.Vector3(x,slopeY(d)+.0125,z),new T.Vector3(tx-x,0,tz-z).normalize()).intersectObject(edging,true)[0];
   assert(hit&&Math.abs(hit.distance-.1)<1e-4);
  }
 }
 for(let i=1;i<19;i++)for(const d of [near+.04,near+.12,far-.04,far-.12]){
  const [x,z]=p.at(start+(end-start)*i/19,-d);
  const hit=new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(edgeRoof,true)[0];
  const distance=Math.min(d-near,far-d);
   const y=slopeY(d)+.025-.017*distance/.16;
  assert.equal(hit?.object.material.name,'South wing slate eave edging');assert(Math.abs(hit.point.y-y)<1e-4);
 }
}


// The asynchronous engine-facing adapter must share requests and fail closed.
{
 const decode=async detail=>{
  const bin=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');
  return new GLTFLoader().parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'');
 };
 const urls={highURL:'near.glb',lowURL:'far.glb'};
 let calls=0;
 const loader={loadAsync:url=>{calls++;return decode(url===urls.highURL?'high':'low');}};
 const a=loadCampusSuzzalloBakedRoofLOD(T,entry,loader,urls);
 const b=loadCampusSuzzalloBakedRoofLOD(T,entry,loader,urls);
 assert.equal(a,b);
 // A different URL pair, loader, deadline or fallback policy must not
 // silently borrow the pending request's eventual result.
 for(const [otherEntry,otherLoader,otherOptions] of [
  [entry,loader,{...urls,highURL:'other-near.glb'}],
  [entry,loader,{...urls,lowURL:'other-far.glb'}],
  [entry,loader,{...urls,timeoutMs:1000}],
  [entry,loader,{...urls,fallbackOnLoadError:true}],
  [entry,{loadAsync:loader.loadAsync},urls],
  [{...entry},loader,urls]
 ])assert.equal(await loadCampusSuzzalloBakedRoofLOD(T,otherEntry,otherLoader,otherOptions),null);
 const attached=await a;assert(attached);assert.equal(calls,2);
 assert.equal(model.children.length,before+1);
 assert.equal(await loadCampusSuzzalloBakedRoofLOD(T,entry,loader,urls),null);
 assert.equal(calls,2);model.remove(attached);
 // No partial patch if one request rejects. A new request can retry.
 const bad={loadAsync:url=>url===urls.highURL?Promise.reject(new Error('fixture')):decode('low')};
 assert.equal(await loadCampusSuzzalloBakedRoofLOD(T,entry,bad,urls),null);
 assert.equal(model.children.length,before);
 const retry=await loadCampusSuzzalloBakedRoofLOD(T,entry,loader,urls);assert(retry);model.remove(retry);
 // The same entry may be rebound to a different model while requests run.
 const pending=loadCampusSuzzalloBakedRoofLOD(T,entry,loader,urls);
 entry.mesh=model.clone(true);
 assert.equal(await pending,null);entry.mesh=model;
 assert.equal(model.children.length,before);
 assert.equal(await loadCampusSuzzalloBakedRoofLOD(T,{...entry,id:'way/2955450'},loader,urls),null);
}

// The actual baked cap must be identical at both LODs, including material and winding.
{
 const decode=async detail=>{const b=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
 const name=T.PropertyBinding.sanitizeNodeName('South wing folded ridge cap');
 const a=(await decode('high')).getObjectByName(name),b=(await decode('low')).getObjectByName(name);assert(a&&b);
 for(const attr of ['position','normal'])assert.deepEqual(a.geometry.attributes[attr].array,b.geometry.attributes[attr].array);
 assert.deepEqual(a.geometry.index.array,b.geometry.index.array);assert(a.material.color.equals(b.material.color));
 for(const detail of ['high','low']){const cap=(await decode(detail)).getObjectByName(name);cap.updateMatrixWorld(true);for(const x of [0.2,0.5,0.8]){const [wx,wz]=p.at(start+(end-start)*x,-(near+far)/2);const hit=new T.Raycaster(new T.Vector3(wx-model.position.x,100,wz-model.position.z),new T.Vector3(0,-1,0)).intersectObject(cap,true)[0];assert(hit&&Math.abs(hit.point.y-ridge-.065)<1e-4);}}
}

// Shared rake bands: preserve material, normals, winding and placement at both LODs.
{
 const decode=async detail=>{const b=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
 const name=T.PropertyBinding.sanitizeNodeName('South wing stone rake bands');
 const a=(await decode('high')).getObjectByName(name),b=(await decode('low')).getObjectByName(name);assert(a&&b);
 for(const attr of ['position','normal'])assert.deepEqual(a.geometry.attributes[attr].array,b.geometry.attributes[attr].array);
 assert.deepEqual(a.geometry.index.array,b.geometry.index.array);assert.equal(b.geometry.index.count,96);assert(a.material.color.equals(b.material.color));
}

// Both LODs keep the identical inset eave geometry and material.
{
 const decode=async detail=>{const b=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
 const name=T.PropertyBinding.sanitizeNodeName('South wing slate eave edging');
 const a=(await decode('high')).getObjectByName(name),b=(await decode('low')).getObjectByName(name);assert(a&&b);
 for(const attr of ['position','normal'])assert.deepEqual(a.geometry.attributes[attr].array,b.geometry.attributes[attr].array);
 assert.deepEqual(a.geometry.index.array,b.geometry.index.array);assert.equal(b.geometry.index.count,60);assert(a.material.color.equals(b.material.color));
}

// Planar slate uses exactly two normal vectors, shared by both distance levels.
const planeKeys=g=>new Set(Array.from({length:g.attributes.normal.count},(_,i)=>[g.attributes.normal.getX(i),g.attributes.normal.getY(i),g.attributes.normal.getZ(i)].join(',')));
const slopeNormalSets=[];
for(const detail of ['high','low']){
 const bin=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');
 const {scene}=await new GLTFLoader().parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength),'');
 let slope;scene.traverse(o=>{if(o.material?.name==='South wing slate slopes')slope=o;});
 assert(slope);const keys=planeKeys(slope.geometry);assert.equal(keys.size,2);slopeNormalSets.push([...keys].sort());
}
assert.deepEqual(slopeNormalSets[0],slopeNormalSets[1]);

// Packed normals remain in the serialized assets; runtime uses two exact
// non-interleaved float normals after validated attachment, with no seam
// smoothing, position change or additional triangles.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=root=>{let mesh;root.traverse(o=>{if(o.material?.name==='South wing slate slopes')mesh=o;});return mesh;};
 const meshes=[find(hi),find(lo)],originals=meshes.map(m=>({
  position:m.geometry.attributes.position.array.slice(),normal:m.geometry.attributes.normal,index:m.geometry.index.array.slice()
 }));
 const attached=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(attached);
 try{
  const sets=meshes.map((m,j)=>{
   const g=m.geometry,n=g.attributes.normal,old=originals[j];
   assert(n.array instanceof Float32Array);assert(!n.isInterleavedBufferAttribute);assert(!n.normalized);
   assert.deepEqual(g.attributes.position.array,old.position);assert.deepEqual(g.index.array,old.index);
   assert.equal(n.count,old.normal.count);
   for(let i=0;i<n.count;i++){
    const v=new T.Vector3().fromBufferAttribute(n,i),previous=new T.Vector3().fromBufferAttribute(old.normal,i);
    assert(Math.abs(v.length()-1)<1e-7);assert(v.dot(previous)>.9999);
   }
   const keys=planeKeys(g);assert.equal(keys.size,2);return [...keys].sort();
  });
  assert.deepEqual(sets[0],sets[1]);
 }finally{model.remove(attached);}
 assert.equal(model.children.length,before);
}


// Actual GLTFLoader scenes receive a shared metric running-bond texture at
// attachment, not in the serialized GLBs. It must not alter their positions.
{
 const decode=async detail=>{const b=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;};
 const hi=await decode('high'),lo=await decode('low');
 const name=T.PropertyBinding.sanitizeNodeName('South wing brick gables');
 const high=hi.getObjectByName(name),low=lo.getObjectByName(name);
 const originals=[high,low].map(m=>({g:m.geometry,mat:m.material,positions:m.geometry.attributes.position.array.slice()}));
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const tex=high.material.map;assert(tex?.isDataTexture);assert.equal(tex,low.material.map);
 assert.equal(tex.colorSpace,T.SRGBColorSpace);
 const bump=high.material.bumpMap;assert(bump?.isDataTexture);assert.notEqual(bump,tex);assert.equal(bump,low.material.bumpMap);
 for(const m of [high,low])assert.equal(m.material.bumpScale,.025);
 assert.equal(bump.colorSpace,T.NoColorSpace);
 assert.equal(bump.image.width,64);assert.equal(bump.image.height,32);
 assert.equal(bump.image.data.byteLength,8192);assert.deepEqual(bump.repeat.toArray(),[2,2]);
 assert.equal(bump.wrapS,T.RepeatWrapping);assert.equal(bump.wrapT,T.RepeatWrapping);assert(bump.generateMipmaps);
 for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  const u=(x+Math.floor(y/16)*16)%32,v=y%16;
  const distance=Math.min(u,32-u,v,16-v);
  const expected=gableBrickHeight(x,y);
  if(distance<=2)assert.equal(expected,distance===0?96:distance===1?192:224);
  const k=4*((y%32)*64+x%64);
  assert.deepEqual(Array.from(bump.image.data.slice(k,k+4)),[expected,expected,expected,255]);
 }
 for(const original of originals)assert.equal(original.mat.bumpMap,null);
 assert.equal(tex.image.width,128);assert.equal(tex.image.height,64);
 assert.equal(tex.image.data.byteLength,32768);assert.equal(tex.wrapS,T.RepeatWrapping);
 assert.equal(tex.wrapT,T.RepeatWrapping);assert.equal(tex.minFilter,T.LinearMipmapLinearFilter);assert(tex.generateMipmaps);
 for(const [i,m] of [high,low].entries()){
  assert.notEqual(m.geometry,originals[i].g);assert.notEqual(m.material,originals[i].mat);
  assert.equal(originals[i].g.attributes.uv,undefined);assert.equal(originals[i].mat.map,null);
  assert.deepEqual(m.geometry.attributes.position.array,originals[i].positions);
  const a=m.geometry.attributes.position,uv=m.geometry.attributes.uv;
  assert.equal(uv.count,a.count);
  for(let j=0;j<a.count;j++){
   const d=(a.getX(j)+model.position.x-cx)*(cx-ax)+(a.getZ(j)+model.position.z-cz)*(cz-az)+1;
   const t=(a.getX(j)+model.position.x-ax)*(bx-ax)+(a.getZ(j)+model.position.z-az)*(bz-az);
   const sign=t<(start+end)/2?-1:1;
   assert(Math.abs(uv.getX(j)-gableBrickU(d,near,sign))<1e-4);
   assert(Math.abs(uv.getX(j)-(d-near)/.88-(sign>0?.25:0))<1e-4);
   assert(Math.abs(uv.getY(j)-(a.getY(j)-eave)/.30)<1e-4);
  }
 }
 const data=tex.image.data;
 const mortar=new T.Color(0xb7a58e),brick=new T.Color(0x986c51);
 for(const m of [high,low])assert(m.material.color.equals(new T.Color(0xffffff)));
 const brickSamples=new Map();
 for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  const row=Math.floor(y/16),column=Math.floor(((x+row*16)%128)/32);
  const joint=y%16===0||(x+row*16)%32===0;
  const shade=gableBrickShade(x,y);
  const u=(x+row*16)%32,v=y%16,distance=Math.min(u,32-u,v,16-v);
  const coverage=distance===0?1:distance===1?.25:0;
  assert.equal(gableMortarCoverage(x,y),coverage);
  assert.equal(gableMortarCoverage(x-128,y-64),coverage);
  // Repeat(2,2) keeps diffuse texels and the compact relief atlas aligned.
  assert.equal(gableMortarCoverage(x%64,y%32),coverage);
  assert.equal(gableMortarCoverage(x+32,y),coverage);
  assert.equal(gableBrickU(near,near,1)-gableBrickU(near,near,-1),.25);
  if(joint)assert.equal(shade,1);
  else {
   assert(shade>=214/255&&shade<=246/255);
   const k=row*4+column;if(!brickSamples.has(k))brickSamples.set(k,new Set());
   brickSamples.get(k).add(Math.round(shade*255));
  }
  const i=4*(y*128+x);
  const clay=shade===1?.91:shade;
  const mixed=new T.Color().setRGB(...['r','g','b'].map(k=>brick[k]*clay*(1-coverage)+mortar[k]*coverage)).convertLinearToSRGB();
  // Independent Three.js transfer function; tolerate one byte of rounding.
  for(const [j,k] of ['r','g','b'].entries())assert(Math.abs(data[i+j]-Math.round(mixed[k]*255))<=1);
  assert.equal(data[i+3],255);
 }
 assert.equal(brickSamples.size,16);
 for(const samples of brickSamples.values())assert(samples.size>=8);
 const shadeAt=(row,col)=>data[4*((row*16+8)*128+(col*32+16-row*16+128)%128)];
 assert(new Set(Array.from({length:16},(_,i)=>shadeAt(Math.floor(i/4),i%4))).size>=5);
 assert(data[4*128]>shadeAt(1,0));
 // Height comes from the independent linear bump field, not diffuse tint.
 const sample=(x,y)=>bump.image.data[4*(y*64+x)];
 assert(high.material.bumpScale>0);
 assert(sample(0,0)<sample(1,1)&&sample(1,1)<sample(2,2));
 model.remove(root);assert.equal(model.children.length,before);
}


// The slate height map uses the same metric tile lattice as the existing
// near colors and is shared across distance levels without touching GLBs.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing slate slopes')m=o;});return m;};
 const meshes=[find(hi),find(lo)],original=meshes.map(m=>({g:m.geometry,mat:m.material,positions:m.geometry.attributes.position.array.slice(),index:m.geometry.index.array.slice()}));
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const map=meshes[0].material.bumpMap;assert(map?.isDataTexture);assert.equal(map,meshes[1].material.bumpMap);
 assert.equal(map.image.width,64);assert.equal(map.image.height,64);assert.equal(map.image.data.byteLength,16384);
 assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
 assert.equal(map.minFilter,T.LinearMipmapLinearFilter);assert(map.generateMipmaps);
 const [ax,az]=p.at(0,0),[bx,bz]=p.at(1,0),[cx,cz]=p.at(0,-1);
 const tile=(end-start)/Math.ceil((end-start)/.75),course=(far-near)/32;
 for(const [i,m] of meshes.entries()){
  assert.equal(m.material.bumpScale,.018);assert.notEqual(m.geometry,original[i].g);
  assert.notEqual(m.material,original[i].mat);assert.equal(original[i].mat.bumpMap,null);
  assert.equal(original[i].g.attributes.uv,undefined);
  assert.equal(m.material.vertexColors,original[i].mat.vertexColors);
  assert.deepEqual(m.geometry.attributes.position.array,original[i].positions);
  assert.deepEqual(m.geometry.index.array,original[i].index);
  const a=m.geometry.attributes.position,n=m.geometry.attributes.normal,uv=m.geometry.attributes.uv;assert.equal(uv.count,a.count);
  const slopeRanges=[[Infinity,-Infinity],[Infinity,-Infinity]];
  for(let j=0;j<a.count;j++){
   const x=a.getX(j)+model.position.x,z=a.getZ(j)+model.position.z;
   const d=(x-ax)*(cx-ax)+(z-az)*(cz-az);
   const farSide=n.getX(j)*(cx-ax)+n.getZ(j)*(cz-az)>0;
   assert(Math.abs(uv.getX(j)-(((x-ax)*(bx-ax)+(z-az)*(bz-az)-start)/tile+(farSide?.5:0)))<1e-4);
   assert(Math.abs(uv.getY(j)-(farSide?far-d:d-near)/(2*course))<1e-4);
   const range=slopeRanges[Number(farSide)];range[0]=Math.min(range[0],uv.getY(j));range[1]=Math.max(range[1],uv.getY(j));
  }
  for(const [min,max] of slopeRanges){assert(Math.abs(min)<1e-4);assert(Math.abs(max-8)<1e-4);}
 }
 const data=map.image.data,at=(x,y)=>data[4*(64*y+x)];
 assert(at(0,16)<at(32,16));assert(at(32,48)<at(0,48));
 assert(at(16,32)<at(16,34));
 // The same eave-to-ridge profile repeats in each course. Its lip is
 // higher than its upper edge, not a symmetric groove on both slopes.
 for(const y of [0,32]){assert(at(16,y+2)>at(16,y+16));assert(at(16,y+16)>at(16,y+31));assert(at(16,y+31)>at(16,y));}
 model.remove(root);assert.equal(model.children.length,before);
}


// Original procedural mineral variation on the existing estimated stone bands.
// All face projections must retain nondegenerate metric UVs, including returns.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing stone rake bands')m=o;});return m;};
 const meshes=[find(hi),find(lo)],original=meshes.map(m=>({g:m.geometry,mat:m.material,positions:m.geometry.attributes.position.array.slice()}));
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const map=meshes[0].material.map;assert(map?.isDataTexture);assert.equal(map,meshes[1].material.map);
 assert.equal(map.image.data.byteLength,4096);assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);assert(map.generateMipmaps);
 const grain=meshes[0].material.bumpMap;
 assert(grain?.isDataTexture);assert.notEqual(grain,map);assert.equal(grain,meshes[1].material.bumpMap);
 assert.equal(grain.image.width,16);assert.equal(grain.image.height,16);
 assert.equal(grain.image.data.byteLength,1024);assert.equal(grain.wrapS,T.RepeatWrapping);assert.equal(grain.wrapT,T.RepeatWrapping);assert(grain.generateMipmaps);
 const rough=meshes[0].material.roughnessMap;
 assert(rough?.isDataTexture);assert.notEqual(rough,map);assert.notEqual(rough,grain);
 assert.equal(rough,meshes[1].material.roughnessMap);
 assert.equal(rough.image.width,16);assert.equal(rough.image.height,16);
 assert.equal(rough.image.data.byteLength,1024);
 assert.equal(rough.wrapS,T.RepeatWrapping);assert.equal(rough.wrapT,T.RepeatWrapping);assert(rough.generateMipmaps);
 const roughValues=new Set();
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
  const i=4*(16*y+x),[h,r]=stoneMicroreliefSample(x,y);
  assert.deepEqual([...grain.image.data.subarray(i,i+4)],[h,h,h,255]);
  assert.deepEqual([...rough.image.data.subarray(i,i+4)],[r,r,r,255]);
  assert(r>=230&&r<=255);roughValues.add(r);
  assert.deepEqual(stoneMicroreliefSample(x+16,y),[h,r]);
  assert.deepEqual(stoneMicroreliefSample(x,y-16),[h,r]);
 }
 assert(roughValues.size>10);
 const heights=new Set();
 for(let i=0;i<grain.image.data.length;i+=4){
  const [r,g,b,a]=grain.image.data.subarray(i,i+4);
  assert(r>=104&&r<=152&&r===g&&g===b&&a===255);heights.add(r);
 }
 assert(heights.size>10);
 for(const [i,m] of meshes.entries()){
  assert.equal(m.material.bumpMap,grain);assert.equal(m.material.bumpScale,.004);
  assert.notEqual(m.geometry,original[i].g);assert.notEqual(m.material,original[i].mat);
  assert.equal(original[i].g.attributes.uv,undefined);assert.equal(original[i].mat.map,null);
  assert.deepEqual(m.geometry.attributes.position.array,original[i].positions);
  const uv=m.geometry.attributes.uv,idx=m.geometry.index;assert.equal(idx.count,96);
  assert.equal(uv.count,m.geometry.attributes.position.count);
  for(let j=0;j<idx.count;j+=3){
   const a=idx.getX(j),b=idx.getX(j+1),c=idx.getX(j+2);
   const area=Math.abs((uv.getX(b)-uv.getX(a))*(uv.getY(c)-uv.getY(a))-(uv.getY(b)-uv.getY(a))*(uv.getX(c)-uv.getX(a)));
   assert(area>1e-7);
   // Unfold the pitched stone returns at true surface scale. Every
   // triangle edge in the UV plane must represent its actual metric length.
   for(const [u,v] of [[a,b],[b,c],[c,a]]){
    const pa=m.geometry.attributes.position;
    const length=Math.hypot(pa.getX(u)-pa.getX(v),pa.getY(u)-pa.getY(v),pa.getZ(u)-pa.getZ(v));
    const metric=.48*Math.hypot(uv.getX(u)-uv.getX(v),uv.getY(u)-uv.getY(v));
    assert(Math.abs(length-metric)<.00005);
   }
  }
 }
 assert.deepEqual(meshes[0].geometry.attributes.uv.array,meshes[1].geometry.attributes.uv.array);
 model.remove(root);assert.equal(model.children.length,before);
}


// A delayed optional asset must never block the preview or attach to a
// detached model. The opt-in transport fallback uses the original mapped
// source GLB guard and real procedural high/low meshes, not a second building.
{
 const failed={loadAsync:async()=>{throw Error('transport fixture');}};
 assert.equal(await loadCampusSuzzalloBakedRoofLOD(T,entry,failed),null);
 const fallback=await loadCampusSuzzalloBakedRoofLOD(T,entry,failed,{fallbackOnLoadError:true});
 assert(fallback?.userData.transportFallback);assert.equal(fallback.userData.probes,55);
 assert.equal(model.children.length,before+1);
 const lod=fallback.children[0];assert(lod.isLOD);
 for(const [level,count] of [[lod.levels[0],4663],[lod.levels[1],66]]){
  let triangles=0;level.object.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  assert.equal(triangles,count);
 }
 model.remove(fallback);
 // A rejected half of the atomic pair must not wait for its hung sibling.
 // Test both directions and both opt-in settings, without relying on elapsed
 // time: the request must settle before the sibling is released.
 for(const fail of ['near.glb','far.glb'])for(const optIn of [false,true]){
  let release,settled=false,early;
  const mixed={loadAsync:url=>url===fail?Promise.reject(Error('mixed transport fixture')):new Promise(resolve=>{release=resolve;})};
  const request=loadCampusSuzzalloBakedRoofLOD(T,entry,mixed,{highURL:'near.glb',lowURL:'far.glb',timeoutMs:1500,fallbackOnLoadError:optIn});
  request.then(value=>{early=value;settled=true;});
  await new Promise(setImmediate);
  assert(settled,'failed pair must settle without waiting for sibling or timeout');
  if(optIn){assert(early?.userData.transportFallback);assert.equal(model.children.length,before+1);model.remove(early);}
  else assert.equal(early,null);
  release({scene:new T.Group()});await request;await new Promise(setImmediate);
  assert.equal(model.children.length,before);
 }
 // Fully delivered but invalid scenes must still fail closed, not fall back.
 const invalid={loadAsync:async()=>({scene:new T.Group()})};
 assert.equal(await loadCampusSuzzalloBakedRoofLOD(T,entry,invalid,{fallbackOnLoadError:true}),null);
 // A hung transport may finish after the deadline, but must never mutate
 // the building even after the fallback has been removed.
 const release=[];
 const hung={loadAsync:()=>new Promise(resolve=>release.push(resolve))};
 const root=await loadCampusSuzzalloBakedRoofLOD(T,entry,hung,{timeoutMs:10,fallbackOnLoadError:true});
 assert(root?.userData.transportFallback);assert.equal(release.length,2);
 model.remove(root);
 for(const resolve of release)resolve({scene:new T.Group()});
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(model.children.length,before);
 const parent=new T.Group();parent.add(model);
 const pending=loadCampusSuzzalloBakedRoofLOD(T,entry,failed,{fallbackOnLoadError:true});
 parent.remove(model);assert.equal(await pending,null);
 assert.equal(model.children.length,before);
 assert.equal(await loadCampusSuzzalloBakedRoofLOD(T,entry,failed,{timeoutMs:0}),null);
}


// The raised slate eave is part of the same roof surface, not a flat strip.
// Check the actual decoded baked assets, with identical near/far texture
// mapping, no changed geometry, and noncollapsed UVs on every solid return.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=(scene,name)=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name===name)m=o;});return m;};
 const name='South wing slate eave edging',meshes=[find(hi,name),find(lo,name)];
 const original=meshes.map(m=>m.geometry.attributes.position.array.slice());
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 for(const [i,m] of meshes.entries()){
  const g=m.geometry,a=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,idx=g.index;
  assert.equal(m.material.bumpMap,find([hi,lo][i],'South wing slate slopes').material.bumpMap);
  assert.equal(m.material.bumpScale,.006);assert.equal(idx.count,60);
  assert.deepEqual(a.array,original[i]);assert.equal(u.count,a.count);
  const tile=(end-start)/Math.ceil((end-start)/.75),course=(far-near)/32;
  for(let j=0;j<a.count;j++){
   assert(Number.isFinite(u.getX(j))&&Number.isFinite(u.getY(j)));
   const x=a.getX(j)+model.position.x-ax,z=a.getZ(j)+model.position.z-az;
   const t=x*(bx-ax)+z*(bz-az)-start,d=x*(cx-ax)+z*(cz-az),farSide=d>(near+far)/2;
   const depth=farSide?far-d:d-near,phase=farSide?.5:0;
   const pitch=2*(ridge-eave)/(far-near),slope=Math.hypot(1,pitch);
   const nt=Math.abs(n.getX(j)*(bx-ax)+n.getZ(j)*(bz-az));
   const nd=Math.abs(n.getX(j)*(cx-ax)+n.getZ(j)*(cz-az));
   if(Math.abs(n.getY(j))>.5){
    assert(Math.abs(u.getX(j)-(t/tile+phase))<1e-5);
    assert(Math.abs(u.getY(j)-depth/(2*course))<1e-5);
   }else if(nt>nd){
    assert(Math.abs(u.getX(j)-(depth*slope/tile+phase))<1e-5);
    assert(Math.abs(u.getY(j)-(a.getY(j)-eave)/(2*course*slope))<1e-5);
   }else{
    const top=eave+pitch*depth+.025-.017*Math.max(0,Math.min(1,depth/.16));
    assert(Math.abs(u.getX(j)-(t/tile+phase))<1e-5);
    assert(Math.abs(u.getY(j)-(depth/(2*course)+(a.getY(j)-top)/(2*course*slope)))<1e-5);
    if(Math.abs(a.getY(j)-top)<.0002)assert(Math.abs(u.getY(j)-depth/(2*course))<.0004);
   }
  }
  for(let j=0;j<idx.count;j+=3){
   const [a,b,c]=[idx.getX(j),idx.getX(j+1),idx.getX(j+2)];
   const area=Math.abs((u.getX(b)-u.getX(a))*(u.getY(c)-u.getY(a))-(u.getY(b)-u.getY(a))*(u.getX(c)-u.getX(a)));
   assert(area>1e-7);
  }
 }
 assert.deepEqual(meshes[0].geometry.attributes.uv.array,meshes[1].geometry.attributes.uv.array);
 model.remove(root);assert.equal(model.children.length,before);
}


// Ridge-cap joint relief is shared between LODs and retains exact metric
// top-face coordinates, continuous seam phase and nondegenerate UVs.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const name='South wing folded ridge cap';
 const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name===name)m=o;});return m;};
 const meshes=[find(hi),find(lo)],original=meshes.map(m=>({g:m.geometry,mat:m.material,positions:Array.from({length:m.geometry.index.count},(_,i)=>{const a=m.geometry.attributes.position,j=m.geometry.index.getX(i);return [a.getX(j),a.getY(j),a.getZ(j)];})}));
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const map=meshes[0].material.bumpMap;assert.equal(map,meshes[1].material.bumpMap);
 assert.equal(map.image.data.byteLength,32*16*4);assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.ClampToEdgeWrapping);
 const pixels=map.image.data;assert(pixels[0]<pixels[12]);assert.equal(pixels[4],pixels[124]);
 for(const [i,m] of meshes.entries()){
  const g=m.geometry,a=g.attributes.position,uv=g.attributes.uv,idx=g.index;
  assert.equal(m.material.bumpScale,.004);assert.equal(idx.count,24);
  assert.equal(a.count,19);assert.equal(g.attributes.normal.count,a.count);
  const tuples=new Set();
  for(let k=0;k<a.count;k++){
   const n=g.attributes.normal,values=[a.getX(k),a.getY(k),a.getZ(k),n.getX(k),n.getY(k),n.getZ(k),uv.getX(k),uv.getY(k)];
   tuples.add(values.map(v=>Object.is(v,-0)?'-0':String(v)).join(','));
  }
  assert.equal(tuples.size,a.count);
  assert.notEqual(g,original[i].g);assert.notEqual(m.material,original[i].mat);
  assert.equal(original[i].g.attributes.uv,undefined);assert.equal(original[i].mat.bumpMap,null);
  assert.deepEqual(Array.from({length:idx.count},(_,j)=>[a.getX(idx.getX(j)),a.getY(idx.getX(j)),a.getZ(idx.getX(j))]),original[i].positions);assert.equal(uv.count,a.count);
  for(let j=0;j<idx.count;j+=3){
   const [u,v,w]=[idx.getX(j),idx.getX(j+1),idx.getX(j+2)];
   assert(Math.abs((uv.getX(v)-uv.getX(u))*(uv.getY(w)-uv.getY(u))-(uv.getY(v)-uv.getY(u))*(uv.getX(w)-uv.getX(u)))>1e-7);
   // Every cap triangle, including both folded end islands, is metric.
   for(const [k,l] of [[u,v],[v,w],[w,u]]){
    const length=Math.hypot(a.getX(k)-a.getX(l),a.getY(k)-a.getY(l),a.getZ(k)-a.getZ(l));
    assert(Math.abs(length-.75*Math.hypot(uv.getX(k)-uv.getX(l),uv.getY(k)-uv.getY(l)))<.00007);
   }
  }
  const n=g.attributes.normal,isEnd=i=>Math.abs(n.getX(i)*(bx-ax)+n.getZ(i)*(bz-az))>.5;
  let joined=0;
  for(let j=0;j<a.count;j++)for(let k=j+1;k<a.count;k++){
   if(isEnd(j)===isEnd(k)||Math.hypot(a.getX(j)-a.getX(k),a.getY(j)-a.getY(k),a.getZ(j)-a.getZ(k))>1e-6)continue;
   assert(Math.hypot(uv.getX(j)-uv.getX(k),uv.getY(j)-uv.getY(k))<.00002);
   joined++;
  }
  assert(joined>=8);
 }
 assert.deepEqual(meshes[0].geometry.attributes.uv.array,meshes[1].geometry.attributes.uv.array);
 model.remove(root);assert.equal(model.children.length,before);
}


// Exact matching trim buffers can be reused across the two LODs without
// aliasing object transforms, materials, or the distinct slate/gable meshes.
{
 const trim=['South wing folded ridge cap','South wing stone rake bands','South wing slate eave edging'];
 const find=(root,name)=>{let mesh;root.traverse(o=>{if(o.isMesh&&(o.material?.name===name||o.name===name))mesh=o;});return mesh;};
 for(const baked of [false,true]){
  const hi=baked?await decodeRoof('high'):null,lo=baked?await decodeRoof('low'):null;
  const sourceGeometry=baked?trim.map(name=>find(hi,name).geometry):[];
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);
  const [h,l]=root.children[0].levels.map(level=>level.object);
  for(const [i,name] of trim.entries()){
   const a=find(h,name),b=find(l,name);
   assert(a&&b&&a!==b);assert.equal(a.geometry,b.geometry);assert.notEqual(a.material,b.material);
   if(baked)assert.notEqual(a.geometry,sourceGeometry[i]);
  }
  for(const name of ['South wing slate slopes','South wing brick gables'])
   assert.notEqual(find(h,name).geometry,find(l,name).geometry);
  model.remove(root);assert.equal(model.children.length,before);
 }
}


// Both LODs use the same analytic vertical gable normals, and a baked end
// displaced inward while all slate probes remain valid is rejected.
{
 const find=scene=>{let mesh;scene.traverse(o=>{if(o.isMesh&&(o.material.name==='South wing brick gables'||o.name==='South wing brick gables'))mesh=o;});return mesh;};
 const ux=bx-ax,uz=bz-az,mid=(start+end)/2;
 for(const baked of [false,true]){
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);
  for(const level of root.children[0].levels){
   const g=find(level.object).geometry,a=g.attributes.position,n=g.attributes.normal;
   for(let i=0;i<a.count;i++){
    const t=(a.getX(i)+(baked?model.position.x:0)-ax)*ux+(a.getZ(i)+(baked?model.position.z:0)-az)*uz;
    const sign=t<mid?-1:1;
    assert(Math.abs(n.getX(i)-sign*ux)<1e-7&&n.getY(i)===0&&Math.abs(n.getZ(i)-sign*uz)<1e-7);
   }
  }
  model.remove(root);
 }
 const hi=await decodeRoof('high'),lo=await decodeRoof('low'),a=find(lo).geometry.attributes.position;
 for(let i=0;i<a.count;i++){
  const t=(a.getX(i)+model.position.x-ax)*ux+(a.getZ(i)+model.position.z-az)*uz;
  if(t<mid){a.setX(i,a.getX(i)+.01*ux);a.setZ(i,a.getZ(i)+.01*uz);}
 }
 a.needsUpdate=true;
 assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
 assert.equal(model.children.length,before);
}

// Keep the untextured baked brick tint and reject a stale constant-height eave.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=(scene,name)=>{let mesh;scene.traverse(o=>{if(o.isMesh&&o.material.name===name)mesh=o;});return mesh;};
 for(const scene of [hi,lo])assert(find(scene,'South wing brick gables').material.color.equals(new T.Color(0x986c51)));
 const a=find(lo,'South wing slate eave edging').geometry.attributes.position;
 for(let i=0;i<a.count;i++){
  const x=a.getX(i)+model.position.x-ax,z=a.getZ(i)+model.position.z-az;
  const d=x*(cx-ax)+z*(cz-az);
  const base=eave+(ridge-eave)*(1-Math.abs(d-(near+far)/2)/((far-near)/2));
  if((Math.abs(d-near-.16)<.0002||Math.abs(d-far+.16)<.0002)&&Math.abs(a.getY(i)-base-.008)<.0002)a.setY(i,a.getY(i)+.017);
 }
 a.needsUpdate=true;
 assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
 assert.equal(model.children.length,before);
}

// Diffuse slate seams use the existing lap UVs, remain visible under flat
// lighting, and share one independent neutral tint atlas across both LODs.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=(scene,name)=>{let mesh;scene.traverse(o=>{if(o.isMesh&&o.material.name===name)mesh=o;});return mesh;};
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const tint=find(hi,'South wing slate slopes').material.map;
 assert(tint?.isDataTexture);assert.equal(tint.image.data.byteLength,16384);
 assert.equal(tint.wrapS,T.RepeatWrapping);assert.equal(tint.wrapT,T.RepeatWrapping);assert(tint.generateMipmaps);
 for(const scene of [hi,lo])for(const name of ['South wing slate slopes','South wing slate eave edging']){
  const m=find(scene,name);assert.equal(m.material.map,tint);assert.notEqual(m.material.bumpMap,tint);
 }
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const along=(x+Math.floor(y/32)*32)%64,edge=Math.min(along,64-along),course=y%32;
  const v=Math.round(255-24*(1-Math.min(1,edge/2,course/2)));
  assert.deepEqual(Array.from(tint.image.data.subarray(4*(y*64+x),4*(y*64+x)+4)),[v,v,v,255]);
 }
 model.remove(root);assert.equal(model.children.length,before);
}


// Independent roughness keeps dry slate highlights separate from seam color
// and height. Both decoded LODs and both raised eaves use one metric map.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=(scene,name)=>{let mesh;scene.traverse(o=>{if(o.isMesh&&o.material.name===name)mesh=o;});return mesh;};
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const rough=find(hi,'South wing slate slopes').material.roughnessMap;
 assert(rough?.isDataTexture);assert.equal(rough.image.data.byteLength,4096);
 assert.equal(rough.wrapS,T.RepeatWrapping);assert.equal(rough.wrapT,T.RepeatWrapping);assert(rough.generateMipmaps);
 for(const scene of [hi,lo])for(const name of ['South wing slate slopes','South wing slate eave edging']){
  const m=find(scene,name).material;assert.equal(m.roughnessMap,rough);assert.notEqual(m.map,rough);assert.notEqual(m.bumpMap,rough);
  assert(Math.abs(m.roughness-.85)<1e-6);
 }
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const course=y%16,along=(x+Math.floor(y/16)*16)%32;
  // Independently derive each roughness texel from the four corresponding
  // diffuse seam samples; the physical seam width must not double.
  const coverage=(px,py)=>1-Math.min(1,Math.min((px+Math.floor(py/32)*32)%64,64-(px+Math.floor(py/32)*32)%64)/2,(py%32)/2);
  const joint=(coverage(2*x,2*y)+coverage(2*x+1,2*y)+coverage(2*x,2*y+1)+coverage(2*x+1,2*y+1))/4;
  const face=230+Math.round(6*Math.cos(2*Math.PI*along/32)*Math.cos(2*Math.PI*course/16));
  const v=Math.round(face+(255-face)*joint);
  assert.deepEqual(Array.from(rough.image.data.subarray(4*(y*32+x),4*(y*32+x)+4)),[v,v,v,255]);
 }
 model.remove(root);assert.equal(model.children.length,before);
}

 
// Independent masonry roughness follows the existing running-bond recesses.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const gable=scene=>{let found;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing brick gables')found=o;});return found;};
 const a=gable(hi).material,b=gable(lo).material,rough=a.roughnessMap;
 assert(rough);assert.equal(b.roughnessMap,rough);
 assert.notEqual(rough,a.map);assert.notEqual(rough,a.bumpMap);
 assert.equal(rough.colorSpace,T.NoColorSpace);
 assert.deepEqual(rough.repeat.toArray(),a.bumpMap.repeat.toArray());
 assert.equal(rough.image.width,64);assert.equal(rough.image.height,32);
 for(let y=0;y<32;y++)for(let x=0;x<64;x++){
  const joint=y%16===0||(x+Math.floor(y/16)*16)%32===0;
  const k=4*(y*64+x),u=(x+Math.floor(y/16)*16)%32,w=y%16;
  const edge=Math.min(u,32-u,w,16-w),v=edge===0?255:edge===1?244:232;
  assert.deepEqual(Array.from(rough.image.data.slice(k,k+4)),[v,v,v,255]);
  assert.equal(a.bumpMap.image.data[k]===96,joint);
  assert.equal(a.bumpMap.image.data[k]===192,edge===1);
 }
 model.remove(root);
}


// Independent diffuse folded-cap tint, and source visibility guards.
// The real library GLB's support mesh must be visible to the game camera.
{
 const find=(scene,name)=>{let result;scene.traverse(o=>{if(o.isMesh&&(o.name===name||o.material?.name===name))result=o;});return result;};
 for(const baked of [false,true]){
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);assert.equal(root.userData.probes,55);
  const [a,b]=root.children[0].levels.map(l=>find(l.object,'South wing folded ridge cap').material);
  const fields=[a.bumpMap,a.map,a.roughnessMap];
  assert.equal(new Set(fields).size,3);
  for(const [i,map] of fields.entries()){
   assert(map?.isDataTexture);assert.equal(map,[b.bumpMap,b.map,b.roughnessMap][i]);
   assert.equal(map.image.width,32);assert.equal(map.image.height,16);assert.equal(map.colorSpace,T.NoColorSpace);
   assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.ClampToEdgeWrapping);
  }
  for(let x=0;x<32;x++){
   for(const [i,map] of fields.entries()){
    for(let y=0;y<map.image.height;y++){
     const surface=ridgeCapSurfaceSample(x,y);
     const v=i===1?ridgeCapTint(x,y):surface[i===0?0:1],k=4*(32*y+x);
     assert.deepEqual(Array.from(map.image.data.slice(k,k+4)),[v,v,v,255]);
    }
   }
  }
  model.remove(root);assert.equal(model.children.length,before);
 }
 const source=find(model,'Later wings muted roof');assert(source);
 const changes=[[source,'visible',false],[source.material,'visible',false],[source.material,'transparent',true],[source.material,'opacity',.9],[source.material,'alphaTest',.1]];
 for(const [o,key,value] of changes){
  const original=o[key];o[key]=value;
  assert.equal(attachCampusSuzzalloRoof(T,entry),null);
  assert.equal(model.children.length,before);o[key]=original;
 }
 const mask=source.layers.mask;source.layers.set(1);
 assert.equal(attachCampusSuzzalloRoof(T,entry),null);source.layers.mask=mask;
 const restored=attachCampusSuzzalloRoof(T,entry);assert(restored);model.remove(restored);
}

// Renderer state can hide or distort a raycast-visible support or baked roof.
// Rejection must leave both the original model and detached GLBs untouched.
{
 const find=(scene,name)=>{let result;scene.traverse(o=>{if(o.isMesh&&(o.name===name||o.material?.name===name))result=o;});return result;};
 const source=find(model,'Later wings muted roof');assert(source);
 const changes=[['colorWrite',false],['depthTest',false],['depthWrite',false],
   ['wireframe',true],['alphaHash',true],['clippingPlanes',[new T.Plane(new T.Vector3(1,0,0),0)]]];
 for(const [key,value] of changes){
  const old=source.material[key];
  try{
   source.material[key]=value;
   assert.equal(attachCampusSuzzalloRoof(T,entry,{detail:'auto'}),null,key);
   assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')),null,key);
   assert.equal(model.children.length,before);
  }finally{source.material[key]=old;}
  const hi=await decodeRoof('high'),lo=await decodeRoof('low');
  find(lo,'South wing slate slopes').material[key]=value;
  assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null,key);
  assert.equal(hi.parent,null);assert.equal(lo.parent,null);
  assert.equal(model.children.length,before);
 }
 const restored=attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low'));
 assert(restored);assert.equal(restored.userData.probes,55);model.remove(restored);
}

// Correlated diffuse, relief and roughness sampling is bounded and shared;
// the geometry budget is unchanged. Check procedural and baked paths.
{
 for(const baked of [false,true]){
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);
  try{
   const maps=new Set(),bumps=new Set(),roughness=new Set(),levels=root.children[0].levels;
   for(const [i,level] of levels.entries()){
    let triangles=0,meshes=0;
    level.object.traverse(o=>{
     if(!o.isMesh)return;
     meshes++;
     triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
     const m=o.material;
     assert(m.map?.isDataTexture);maps.add(m.map);
     assert.equal(m.map.anisotropy,4);
     assert.equal(m.map.minFilter,T.LinearMipmapLinearFilter);
     assert.equal(m.map.generateMipmaps,true);
     assert(m.bumpMap?.isDataTexture);bumps.add(m.bumpMap);
     if(m.roughnessMap)roughness.add(m.roughnessMap);
     for(const map of [m.bumpMap,m.roughnessMap].filter(Boolean)){
      assert.equal(map.anisotropy,4);
      assert.equal(map.minFilter,T.LinearMipmapLinearFilter);
      assert.equal(map.generateMipmaps,true);
     }
    });
    assert.equal(meshes,5);assert.equal(triangles,[4663,66][i]);
   }
   assert.equal(maps.size,4);assert.equal(bumps.size,4);assert.equal(roughness.size,4);
  }finally{model.remove(root);}
  assert.equal(model.children.length,before);
 }
}


// Reject matched but displaced ridge caps: both LODs may be identically
// wrong while the slate probes and overall bounding box still pass.
{
 const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing folded ridge cap')m=o;});return m;};
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 model.remove(root);
 for(const shift of [-.03,.03]){
  const high=await decodeRoof('high'),low=await decodeRoof('low');
  for(const scene of [high,low]){
   const a=find(scene).geometry.attributes.position;
   for(let i=0;i<a.count;i++){
    a.setX(i,a.getX(i)+shift*(cx-ax));a.setZ(i,a.getZ(i)+shift*(cz-az));
   }
   a.needsUpdate=true;
  }
  assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,high,low),null);
  assert.equal(high.parent,null);assert.equal(low.parent,null);
  assert.equal(model.children.length,before);
 }
}

// Both LODs may share the same stale rake band: exact planned geometry is authoritative.
{
 const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing stone rake bands')m=o;});return m;};
 for(const shift of [-.01,.01]){
  const high=await decodeRoof('high'),low=await decodeRoof('low');
  for(const scene of [high,low]){
   const a=find(scene).geometry.attributes.position;
   for(let i=0;i<a.count;i++)a.setY(i,a.getY(i)+shift);
   a.needsUpdate=true;
  }
  assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,high,low),null);
  assert.equal(high.parent,null);assert.equal(low.parent,null);
  assert.equal(model.children.length,before);
 }
}


// Both LODs use the exact tapered eave-plane normals rather than normals
// calculated from rounded model-local coordinates.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 try{
  const pitch=2*(ridge-eave)/(far-near)+(.008-.025)/.16;
  const upward=1/Math.hypot(1,pitch),arrays=[];
  for(const scene of [hi,lo]){
   let mesh;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing slate eave edging')mesh=o;});
   assert(mesh);
   const g=mesh.geometry,n=g.attributes.normal;
   for(let i=0;i<n.count;i++){
    assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-6);
    assert(Math.abs(n.getY(i))<1e-7||Math.abs(n.getY(i)-upward)<1e-6);
   }
   arrays.push(Array.from(n.array));
  }
  assert.deepEqual(arrays[0],arrays[1]);
 }finally{model.remove(root);}
}


// Unfold the exposed rake-band top/front/bottom continuously across edges.
// Check both native decoded GLBs and procedural LODs, including indexed
// triangles and all eight terminal/front seam corners.
{
 const name='South wing stone rake bands';
 for(const baked of [false,true]){
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);
  try{
   for(const level of root.children[0].levels){
    let mesh;level.object.traverse(o=>{if(o.isMesh&&(o.name===name||o.material.name===name))mesh=o;});
    assert(mesh);
    const g=mesh.geometry,a=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,groups=new Map();
    for(let i=0;i<a.count;i++){
     const nt=Math.abs(n.getX(i)*(bx-ax)+n.getZ(i)*(bz-az));
     const nd=Math.abs(n.getX(i)*(cx-ax)+n.getZ(i)*(cz-az)),ny=Math.abs(n.getY(i));
     const kind=ny>=nt&&ny>=nd?(n.getY(i)>0?'top':'bottom'):nt>=nd?'front':'terminal';
     const key=[a.getX(i),a.getY(i),a.getZ(i)].map(v=>v.toFixed(4)).join(',');
     const list=groups.get(key)||[];list.push([kind,uv.getX(i),uv.getY(i)]);groups.set(key,list);
    }
    let pairs=0,terminalCorners=0;
    for(const list of groups.values()){
     const fronts=list.filter(v=>v[0]==='front'),terminals=list.filter(v=>v[0]==='terminal');
     if(fronts.length&&terminals.length)terminalCorners++;
     for(const u of fronts)for(const v of list){
      if(v[0]==='front')continue;
      assert(Math.hypot(u[1]-v[1],u[2]-v[2])<1e-4);pairs++;
     }
    }
    assert(pairs>0);
    assert.equal(terminalCorners,8);
    for(let i=0;i<(g.index?.count??a.count);i+=3){
     const [j,k,l]=[0,1,2].map(q=>g.index?g.index.getX(i+q):i+q);
     const det=(uv.getX(k)-uv.getX(j))*(uv.getY(l)-uv.getY(j))-(uv.getX(l)-uv.getX(j))*(uv.getY(k)-uv.getY(j));
     assert(Math.abs(det)>1e-6);
    }
   }
  }finally{model.remove(root);}
  assert.equal(model.children.length,before);
 }
}

// Analytic folded-cap normals are exported and applied identically at both distances.
{
 const hi=await decodeRoof('high'),lo=await decodeRoof('low');
 const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing folded ridge cap')m=o;});return m;};
 const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);assert(root);
 const [a,b]=[hi,lo].map(s=>find(s).geometry);
 assert.deepEqual(a.attributes.normal.array,b.attributes.normal.array);
 for(const g of [a,b]){
  const n=g.attributes.normal,pos=g.attributes.position,idx=g.index;
  const v=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
  for(let i=0;i<idx.count;i+=3){
   const [j,k,l]=[0,1,2].map(q=>idx.getX(i+q));
   const normal=v(pos,k).sub(v(pos,j)).cross(v(pos,l).sub(v(pos,j))).normalize();
   for(const q of [j,k,l]){assert(Math.abs(v(n,q).length()-1)<1e-6);assert(normal.dot(v(n,q))>.99999);}
  }
 }
 model.remove(root);assert.equal(model.children.length,before);
}

// Runtime stone rake normals must agree with every indexed/non-indexed face.
{
 for(const baked of [false,true]){
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);
  try{
   const levels=root.children[0].levels;
   for(const level of levels){
    let mesh;level.object.traverse(o=>{if(o.isMesh&&(o.name==='South wing stone rake bands'||o.material.name==='South wing stone rake bands'))mesh=o;});
    assert(mesh);
    const g=mesh.geometry,a=g.attributes.position,n=g.attributes.normal;
    const v=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i);
    for(let i=0;i<(g.index?.count??a.count);i+=3){
     const [j,k,l]=[0,1,2].map(q=>g.index?g.index.getX(i+q):i+q);
     const face=v(a,k).sub(v(a,j)).cross(v(a,l).sub(v(a,j))).normalize();
     for(const q of [j,k,l]){
      const normal=v(n,q);
      assert(Math.abs(normal.length()-1)<1e-6);
      assert(face.dot(normal)>.99999);
      assert(normal.distanceTo(v(n,j))<1e-6);
     }
    }
   }
  }finally{model.remove(root);}
  assert.equal(model.children.length,before);
 }
}


// Unfold the slate eave end returns from the same top-edge tile phase.
// The projected UV triangles remain nondegenerate in both LODs and paths.
{
 const name='South wing slate eave edging';
 for(const baked of [false,true]){
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);
  try{
   for(const level of root.children[0].levels){
    let mesh;level.object.traverse(o=>{if(o.isMesh&&(o.name===name||o.material.name===name))mesh=o;});
    assert(mesh);
    const g=mesh.geometry,a=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,groups=new Map();
    for(let i=0;i<a.count;i++){
     const nt=Math.abs(n.getX(i)*(bx-ax)+n.getZ(i)*(bz-az));
     const nd=Math.abs(n.getX(i)*(cx-ax)+n.getZ(i)*(cz-az));
     const kind=Math.abs(n.getY(i))>.5?'top':nt>nd?'end':'side';
     assert(Number.isFinite(uv.getX(i))&&Number.isFinite(uv.getY(i)));
     if(kind==='end'){
      const {start,end,near,far,eave,ridge}=p.roof;
      const x=a.getX(i)+(baked?model.position.x:0)-ax,z=a.getZ(i)+(baked?model.position.z:0)-az;
      const t=x*(bx-ax)+z*(bz-az)-start,d=x*(cx-ax)+z*(cz-az);
      const depth=Math.min(d-near,far-d),phase=d>(near+far)/2?.5:0;
      const pitch=2*(ridge-eave)/(far-near),tile=(end-start)/Math.ceil((end-start)/.75);
      const top=eave+pitch*depth+.025+(.008-.025)*Math.max(0,Math.min(1,depth/.16));
      const distance=(top-a.getY(i))/Math.hypot(1,pitch+(.008-.025)/.16);
      const expected=t/tile+phase+(t<(end-start)/2?-1:1)*distance/tile;
      assert(Math.abs(uv.getX(i)-expected)<2e-5);
     }
     const key=[a.getX(i),a.getY(i),a.getZ(i)].map(v=>v.toFixed(5)).join(',');
     const list=groups.get(key)||[];list.push([kind,uv.getX(i),uv.getY(i)]);groups.set(key,list);
    }
    let sharedCorners=0;
    for(const list of groups.values()){
     const tops=list.filter(v=>v[0]==='top'),ends=list.filter(v=>v[0]==='end');
     if(!tops.length||!ends.length)continue;
     sharedCorners++;
     for(const u of tops)for(const v of ends)assert(Math.hypot(u[1]-v[1],u[2]-v[2])<2e-5);
    }
    assert.equal(sharedCorners,8);
    for(let i=0;i<(g.index?.count??a.count);i+=3){
     const [j,k,l]=[0,1,2].map(q=>g.index?g.index.getX(i+q):i+q);
     const det=(uv.getX(k)-uv.getX(j))*(uv.getY(l)-uv.getY(j))-(uv.getX(l)-uv.getX(j))*(uv.getY(k)-uv.getY(j));
     assert(Math.abs(det)>1e-7);
    }
   }
  }finally{model.remove(root);}
  assert.equal(model.children.length,before);
 }
}


// Verify the exact exported slate surface, not only the sparse support rays.
// Mutating a decoded LOD must leave both detached scenes and the original
// campus model unchanged, including when only one near tile is corrupted.
{
  const find=scene=>{let mesh;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing slate slopes')mesh=o;});return mesh;};
  for(const detail of ['high','low']){
    const hi=await decodeRoof('high'),lo=await decodeRoof('low');
    const scene=detail==='high'?hi:lo,g=find(scene).geometry;
    const position=g.attributes.position,index=g.index;
    const assertRejected=()=>{
      assert.equal(attachCampusSuzzalloBakedRoof(T,entry,scene,{detail}),null);
      assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
      assert.equal(hi.parent,null);assert.equal(lo.parent,null);
      assert.equal(model.children.length,before);
    };
    const y=position.getY(0);position.setY(0,y+.01);assertRejected();position.setY(0,y);
    const first=index.getX(0),second=index.getX(1);
    index.setX(0,second);index.setX(1,first);assertRejected();
    index.setX(0,first);index.setX(1,second);
    const last=index.array.slice(-3);
    index.array.set(index.array.slice(0,3),index.count-3);assertRejected();
    index.array.set(last,index.count-3);
    const accepted=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);
    assert(accepted);model.remove(accepted);assert.equal(model.children.length,before);
  }
  console.log('Suzzallo baked slate manifold and plane regression passed');
}


// Verify every baked gable triangle against the planned fan. A shifted fan
// centre may preserve summed triangle area while the expected topology changes.
{
  const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing brick gables')m=o;});return m;};
  for(const detail of ['high','low']){
    const hi=await decodeRoof('high'),lo=await decodeRoof('low');
    const scene=detail==='high'?hi:lo,g=find(scene).geometry;
    const idx=g.index,a=g.attributes.position;
    const reject=()=>{
      assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
      assert.equal(hi.parent,null);assert.equal(lo.parent,null);
      assert.equal(model.children.length,before);
    };
    for(let i=0;i<idx.count;i+=3){
      const first=idx.getX(i),second=idx.getX(i+1);
      idx.setX(i,second);idx.setX(i+1,first);reject();
      idx.setX(i,first);idx.setX(i+1,second);
    }
    const y=a.getY(0);a.setY(0,y+.01);reject();a.setY(0,y);
    const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);
    assert(root);model.remove(root);assert.equal(model.children.length,before);
  }
  console.log('Suzzallo exact baked gable fan regression passed');
}

// The exported roof materials are intentionally untextured dielectrics.
// An incompatible baked finish must not be attached even with valid geometry.
{
  const names=['South wing slate slopes','South wing brick gables','South wing folded ridge cap','South wing stone rake bands','South wing slate eave edging'];
  const find=(scene,name)=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name===name)m=o.material;});return m;};
  const texture=new T.Texture();
  try{
    for(const detail of ['high','low']){
      const hi=await decodeRoof('high'),lo=await decodeRoof('low'),scene=detail==='high'?hi:lo;
      for(const name of names){
        const m=find(scene,name);assert(m);
        const reject=()=>{
          assert.equal(attachCampusSuzzalloBakedRoof(T,entry,scene,{detail}),null);
          assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
          assert.equal(hi.parent,null);assert.equal(lo.parent,null);
          assert.equal(model.children.length,before);
        };
        for(const [key,value] of [
          ['roughness',NaN],['roughness',0],['metalness',1],['emissive',new T.Color(0xff0000)],['emissiveIntensity',Infinity],
          ...['map','alphaMap','aoMap','lightMap','emissiveMap','bumpMap','normalMap','displacementMap','roughnessMap','metalnessMap','envMap'].map(k=>[k,texture])
        ]){
          const saved=m[key];m[key]=value;
          try{reject();}finally{m[key]=saved;}
        }
      }
      const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);
      assert(root);model.remove(root);assert.equal(model.children.length,before);
    }
  }finally{texture.dispose();}
  console.log('Suzzallo baked dielectric finish regression passed');
}


// The eave strips need all five exposed faces at each side, with outward
// winding. Reverse both winding AND normals: the generic per-triangle
// normal check alone accepts that internally consistent but inward shell.
{
  const find=scene=>{let m;scene.traverse(o=>{if(o.isMesh&&o.material.name==='South wing slate eave edging')m=o;});return m;};
  for(const detail of ['high','low']){
    const hi=await decodeRoof('high'),lo=await decodeRoof('low'),scene=detail==='high'?hi:lo;
    const g=find(scene).geometry,idx=g.index,n=g.attributes.normal;
    const reject=()=>{
      assert.equal(attachCampusSuzzalloBakedRoof(T,entry,scene,{detail}),null);
      assert.equal(attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo),null);
      assert.equal(hi.parent,null);assert.equal(lo.parent,null);
      assert.equal(model.children.length,before);
    };
    const reverse=()=>{
      for(let i=0;i<idx.count;i+=3){
        const a=idx.getX(i);idx.setX(i,idx.getX(i+1));idx.setX(i+1,a);
      }
      for(let i=0;i<n.count;i++)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));
    };
    reverse();try{reject();}finally{reverse();}
    const original=idx.array.slice();
    for(let i=0;i<idx.count;i+=3){
      const next=(i+3)%idx.count;
      idx.array.set(original.slice(next,next+3),i);
      try{reject();}finally{idx.array.set(original);}
    }
    const root=attachCampusSuzzalloBakedRoofLOD(T,entry,hi,lo);
    assert(root);model.remove(root);assert.equal(model.children.length,before);
  }
  console.log('Suzzallo baked eave complete outward shell regression passed');
}

// Check the shipped quantized accessors, rather than trusting the exporter alone.
for(const detail of ['high','low']){
 const bin=read('assets/buildings/gothic/suzzallo-south-roof-'+detail+'.glb');
 const meta=JSON.parse(bin.subarray(20,20+bin.readUInt32LE(12)).toString('utf8'));
 assert(meta.extensionsRequired.includes('KHR_mesh_quantization'));
 for(const mesh of meta.meshes){
  const p=mesh.primitives[0],pos=meta.accessors[p.attributes.POSITION],n=meta.accessors[p.attributes.NORMAL],i=meta.accessors[p.indices];
  assert.equal(pos.componentType,5126);assert.equal(n.componentType,5122);assert.equal(n.normalized,true);
  assert.equal(meta.bufferViews[n.bufferView].byteStride,8);
  assert.equal(i.componentType,pos.count<=256?5121:5123);assert(!i.normalized);
 }
 const scene=await decodeRoof(detail);
 scene.traverse(m=>{if(m.isMesh){const n=m.geometry.attributes.normal;for(let i=0;i<n.count;i++)assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-4);}});
}


// Runtime fallback trim is indexed after the complete surface attributes
// have been generated. Check the actual procedural model on the same mapped
// base, and preserve every complete expanded corner on the baked reference.
{
 const names=[['South wing stone rake bands',96],['South wing slate eave edging',60]];
 const attrs=['position','normal','uv','color'],keys=['positions','normals','uv','colors'];
 for(const baked of [false,true]){
  const root=baked?attachCampusSuzzalloBakedRoofLOD(T,entry,await decodeRoof('high'),await decodeRoof('low')):attachCampusSuzzalloRoof(T,entry,{detail:'auto'});
  assert(root);
  try{
   for(const level of root.children[0].levels)for(const [name,corners] of names){
    let mesh;level.object.traverse(o=>{if(o.isMesh&&(o.name===name||o.material.name===name))mesh=o;});
    assert(mesh);
    const g=mesh.geometry;assert(g.index);assert.equal(g.index.count,corners);
    assert(g.attributes.position.count<corners);
    const expanded=attrs.map(k=>{const a=g.attributes[k],out=new Float32Array(corners*a.itemSize);
      for(let i=0;i<corners;i++)for(let c=0;c<a.itemSize;c++)out[i*a.itemSize+c]=a.array[g.index.getX(i)*a.itemSize+c];
      return out;
    });
    const compact=compactRuntimeTrimCorners(...expanded);
    assert.equal(compact.indices.length,corners);
    for(let j=0;j<attrs.length;j++){
     const size=g.attributes[attrs[j]].itemSize;
     for(let i=0;i<corners;i++)for(let c=0;c<size;c++)
      assert(Object.is(expanded[j][i*size+c],compact[keys[j]][compact.indices[i]*size+c]));
    }
   }
  }finally{model.remove(root);}
  assert.equal(model.children.length,before);
 }
}
