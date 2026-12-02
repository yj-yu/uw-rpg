// Seattle street surfaces, following the layered road approach in SNU/KAIST RPG.
// KAIST campus-roads.js (blob 540a997d362ac091fdeb71bc826bbce32d9b979f):
// reuse its clipped polygon fan and reversed map-coordinate winding.
// The Seattle adapter shares the existing KAIST DEM triangle clipper.
import {terrainClip} from './landcover.js';
export function appendStreetTriangles(dest,poly,height,offset,drape){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const emit=ring=>{
  const p=ring.filter((v,i)=>Math.hypot(v[0]-ring[(i+ring.length-1)%ring.length][0],v[1]-ring[(i+ring.length-1)%ring.length][1])>1e-5);
  if(p.length<3)return;
  const start=dest.position.length/3;
  for(const [x,z] of p){dest.position.push(x,height(x,z)+offset,z);dest.uv.push(x*.5,z*.5);}
  for(let j=1;j<p.length-1;j++){
   const a=cross(p[0],p[j],p[j+1]);
   if(Math.abs(a)<1e-7)continue;
   if(a>0)dest.index.push(start,start+j+1,start+j);
   else dest.index.push(start,start+j,start+j+1);
  }
 };
 drape(poly,emit);
}
const WIDTH={motorway:14,trunk:12,primary:11,secondary:9,tertiary:7,residential:6,unclassified:6,living_street:5,service:4.2,footway:2.1,pedestrian:4,path:1.4,cycleway:2.8,track:3,steps:1.8};
export function buildStreets(T,scene,roads,height=()=>0,ground=null){
 const bins={asphalt:[],path:[],curb:[],walk:[],yellow:[],white:[],rail:[]};
 const gp=ground?.attributes.position;
 const drape=gp?terrainClip([gp.getX(0),gp.getZ(0),gp.getX(gp.count-1),gp.getZ(gp.count-1)],ground):null;
 const surfaces=Object.fromEntries(Object.keys(bins).map(k=>[k,{position:[],uv:[],index:[]}]));
 const car=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
 const texture=new Uint8Array(128*128*4);let seed=123;
 for(let i=0;i<texture.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const c=105+(seed%52);texture.set([c,c,c,255],i)}
 const tex=new T.DataTexture(texture,128,128);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
 function strip(type,a,b,width,offset=0,y=.035,tags={}){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)return;if(l>8){const n=Math.ceil(l/8);for(let i=0;i<n;i++)strip(type,[a[0]+dx*i/n,a[1]+dz*i/n],[a[0]+dx*(i+1)/n,a[1]+dz*(i+1)/n],width,offset,y,tags);return;}const ox=-dz/l*offset,oz=dx/l*offset,ax=a[0]+ox,az=a[1]+oz,bx=b[0]+ox,bz=b[1]+oz,ha=height(ax,az,tags),hb=height(bx,bz,tags);if(drape&&type!=='rail'&&(!tags.bridge||tags.bridge==='no')){
  const wx=-dz/l*width/2,wz=dx/l*width/2;
  appendStreetTriangles(surfaces[type],[[ax+wx,az+wz],[ax-wx,az-wz],[bx-wx,bz-wz],[bx+wx,bz+wz]],height,y+.02,drape);
  return;
 }bins[type].push([(ax+bx)/2,(ha+hb)/2+y,(az+bz)/2,Math.atan2(dx,dz),width,Math.hypot(l,hb-ha)+.08,-Math.atan2(hb-ha,l)]);}
 for(const r of roads){const t=r.tags||{},kind=t.highway;if(!kind||t.tunnel==='yes'||['proposed','construction','raceway','corridor','elevator'].includes(kind))continue;const motor=car.test(kind);const lanes=Math.max(1,Math.min(8,parseInt(t.lanes)||(/primary|secondary|tertiary|residential/.test(kind)?2:1)));const tagged=parseFloat(t.width);const w=Number.isFinite(tagged)&&tagged>0&&tagged<50?tagged:WIDTH[kind]||WIDTH[kind.replace(/_link$/,'')]||3;const points=r.points;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue;
  strip(motor?'asphalt':'path',a,b,w,0,motor ? .035 : .042,t);
  if(t.bridge&&t.bridge!=='no'){strip('rail',a,b,.16,w/2-.08,.72,t);strip('rail',a,b,.16,-w/2+.08,.72,t)}
  const side=t.sidewalk;const sidewalk=motor&&(/primary|secondary|tertiary|residential/.test(kind))&&side!=='no'&&side!=='separate';
  if(sidewalk)for(const sign of [-1,1]){if(side==='left'&&sign!==1||side==='right'&&sign!==-1)continue;strip('walk',a,b,1.7,sign*(w/2+.85),.065,t);strip('curb',a,b,.15,sign*(w/2+.075),.09,t)}
  if(motor&&lanes>=2&&t.oneway!=='yes'&&t.oneway!=='-1'&&!/service|living_street/.test(kind)){strip('yellow',a,b,.10,-.10,.07,t);strip('yellow',a,b,.10,.10,.07,t)}
  if(motor&&lanes>=3){for(let lane=1;lane<lanes;lane++){const off=w*(lane/lanes-.5);if(Math.abs(off)<.25&&t.oneway!=='yes')continue;for(let j=3;j<len-1;j+=9){const k=Math.min(j+3,len);strip('white',[a[0]+dx*j/len,a[1]+dz*j/len],[a[0]+dx*k/len,a[1]+dz*k/len],.1,off,.075,t)}}}
 }
 }
 const colors={asphalt:0x8b9097,path:0xa7a298,curb:0xc6c2b8,walk:0xaaa79e,yellow:0xf3c44e,white:0xf1f0e9,rail:0x6c7379};
 for(const [kind,list] of Object.entries(bins)){if(!list.length)continue;const mat=new T.MeshStandardMaterial({color:colors[kind],roughness:.95,map:kind==='asphalt'?tex:null});const mesh=new T.InstancedMesh(new T.BoxGeometry(1,kind==='rail'?1.05:.04,1),mat,list.length),o=new T.Object3D();list.forEach(([x,y,z,yaw,w,l,pitch],i)=>{o.position.set(x,y,z);o.rotation.set(pitch,yaw,0,'YXZ');o.scale.set(w,1,l);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.computeBoundingSphere();mesh.name='Street '+kind;scene.add(mesh)}
 for(const [kind,s] of Object.entries(surfaces)){
  if(!s.index.length)continue;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(s.position,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2));
  geo.setIndex(s.index);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({color:colors[kind],roughness:.95,map:kind==='asphalt'?tex:null,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const mesh=new T.Mesh(geo,mat);mesh.name='DEM-draped street '+kind;scene.add(mesh);
 }
 return bins;
}
