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
// Maintainer-authorized reuse: yj-yu/kaist-rpg campus-roads.js,
// blob 540a997d362ac091fdeb71bc826bbce32d9b979f, pavementMaterial procedural aggregate + repair seal.
// No donor photo, texture, coordinates, or other data are copied.
export function roadGrain(){
    const size = 256,
      bytes = new Uint8Array(size * size * 4);
    let state = 0x31415926;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    for (let i = 0; i < bytes.length; i += 4) {
      const v = random(),
        g = 81 + 90 * (random() + random()) * 0.5 + (v > 0.94 ? 45 : v < 0.08 ? -32 : 0);
      bytes[i] = g;
      bytes[i + 1] = random() * 255;
      bytes[i + 2] = random() * 255;
      bytes[i + 3] = 255;
    }
    // A few repaired hairline cracks per tile, fading to the original aggregate at their ends.
    for (let n = 0; n < 7; n++) {
      let x = 25 + random() * 204,
        y = 25 + random() * 204,
        angle = random() * Math.PI * 2;
      for (let i = 0; i < 29; i++) {
        angle += (random() - 0.5) * 0.83;
        for (let j = 0; j < 3; j++) {
          x += Math.cos(angle) * 0.37;
          y += Math.sin(angle) * 0.37;
          const px = Math.floor(x),
            py = Math.floor(y);
          if (px > 1 && px < size - 2 && py > 1 && py < size - 2)
            bytes[(py * size + px) * 4 + 3] = 255 - Math.min(i, 29 - i, 6) * 21;
        }
      }
    }
    // Bake KAIST's grayscale aggregate and repair seal into an opaque map.
    // UW uses a shared MeshStandardMaterial instead of the donor shader.
    for(let i=0;i<bytes.length;i+=4){
      const gray=Math.round(bytes[i]*(.70+.30*bytes[i+3]/255));
      bytes[i]=bytes[i+1]=bytes[i+2]=gray;bytes[i+3]=255;
    }
    return {size,bytes};
}
const WIDTH={motorway:14,trunk:12,primary:11,secondary:9,tertiary:7,residential:6,unclassified:6,living_street:5,service:4.2,footway:2.1,pedestrian:4,path:1.4,cycleway:2.8,track:3,steps:1.8};
const SURFACE={asphalt:'asphalt',concrete:'concrete','concrete:plates':'concrete',paving_stones:'pavers',brick:'brick',sett:'pavers',cobblestone:'pavers',pebblestone:'gravel',gravel:'gravel',fine_gravel:'gravel',compacted:'gravel',ground:'earth',dirt:'earth',unpaved:'earth',woodchips:'earth',wood:'wood',grass:'grass',grass_paver:'grass'};
const BGT_PICTURED_BIKE_WAYS=new Set([384194395,537610610,339617607,370478189]);

export function mappedRoadWidth(value) {
 const match=String(value??'').trim().match(/^(\d+(?:\.\d+)?)\s*(m|ft|feet|')?(?:\s*(\d+(?:\.\d+)?)\s*(?:in|"))?$/i);
 if(!match||match[3]&&!/^(ft|feet|')$/i.test(match[2]??''))return 0;
 const metric=/^(ft|feet|')$/i.test(match[2]??'')?Number(match[1])*.3048+Number(match[3]??0)*.0254:Number(match[1]);
 return metric>0&&metric<50?metric:0;
}

export function roadSurface(tags,motor) {
 return SURFACE[tags.surface]??(motor||tags.highway==='cycleway'?'asphalt':'concrete');
}

function drawSharrow(dest,center,along,height,drape){
 const outward=[along[1],-along[0]];
 const paint=(a,b,stroke=.075)=>{
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),x=-dz/len*stroke/2,z=dx/len*stroke/2;
  const corners=[[a[0]+x,a[1]+z],[a[0]-x,a[1]-z],[b[0]-x,b[1]-z],[b[0]+x,b[1]+z]];
  const road=corners.map(([across,forward])=>[center[0]+outward[0]*across+along[0]*forward,center[1]+outward[1]*across+along[1]*forward]);
  appendStreetTriangles(dest,road,height,.088,drape);
 };
 for(const x of [-.33,.33])for(let i=0;i<10;i++){
  const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
  paint([x+.24*Math.cos(a),-.48+.24*Math.sin(a)],[x+.24*Math.cos(b),-.48+.24*Math.sin(b)],.040);
 }
 for(const [a,b] of [[[-.33,-.48],[-.10,-.16]],[[-.10,-.16],[.11,-.48]],[[.11,-.48],[-.33,-.48]],[[.11,-.48],[.20,-.18]],[[.20,-.18],[.33,-.48]],[[-.25,-.15],[-.05,-.15]],[[.20,-.18],[.33,-.12]]])paint(a,b,.043);
 for(const z of [.16,.48]){paint([-.57,z],[0,z+.29],.12);paint([0,z+.29],[.57,z],.12);}
}

export function buildStreets(T,scene,roads,height=()=>0,ground=null,wetness=null,bridgeDecks=new Map()){
 const bins={asphalt:[],concrete:[],pavers:[],brick:[],gravel:[],earth:[],wood:[],grass:[],curb:[],walk:[],yellow:[],white:[],rail:[]};
 const gp=ground?.attributes.position;
 const drape=gp?terrainClip([gp.getX(0),gp.getZ(0),gp.getX(gp.count-1),gp.getZ(gp.count-1)],ground):null;
 const surfaces=Object.fromEntries(Object.keys(bins).map(k=>[k,{position:[],uv:[],index:[]}]));
 const car=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)(?:_link)?$/;
 const {size,bytes}=roadGrain();
 const tex=new T.DataTexture(bytes,size,size);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
 function strip(type,a,b,width,offset=0,y=.035,tags={},deck=null){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.05)return;if(l>8){const n=Math.ceil(l/8);for(let i=0;i<n;i++)strip(type,[a[0]+dx*i/n,a[1]+dz*i/n],[a[0]+dx*(i+1)/n,a[1]+dz*(i+1)/n],width,offset,y,tags,deck);return;}const ox=-dz/l*offset,oz=dx/l*offset,ax=a[0]+ox,az=a[1]+oz,bx=b[0]+ox,bz=b[1]+oz,ha=deck?deck(ax,az):height(ax,az,tags),hb=deck?deck(bx,bz):height(bx,bz,tags);if(drape&&type!=='rail'&&(!tags.bridge||tags.bridge==='no')){
  const wx=-dz/l*width/2,wz=dx/l*width/2;
  appendStreetTriangles(surfaces[type],[[ax+wx,az+wz],[ax-wx,az-wz],[bx-wx,bz-wz],[bx+wx,bz+wz]],height,y+.02,drape);
  return;
 }bins[type].push([(ax+bx)/2,(ha+hb)/2+y,(az+bz)/2,Math.atan2(dx,dz),width,Math.hypot(l,hb-ha)+.08,-Math.atan2(hb-ha,l)]);}
 for(const r of roads){const t=r.tags||{},kind=t.highway;if(!kind||t.tunnel==='yes'||['proposed','construction','raceway','corridor','elevator'].includes(kind))continue;const motor=car.test(kind);const lanes=Math.max(1,Math.min(8,parseInt(t.lanes)||(/primary|secondary|tertiary|residential/.test(kind)?2:1)));const w=mappedRoadWidth(t.width)||WIDTH[kind]||WIDTH[kind.replace(/_link$/,'')]||3;const points=r.points,deck=bridgeDecks.get(String(r.id))?.deck||null;
 const campusSharrow=drape&&motor&&!deck&&t.cycleway==='shared_lane'&&/^(?:(?:East |West )?Stevens Way|Memorial Way)\b/.test(t.name??'');
 let sharrowDistance=0,trailDistance=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue;
  const crossing=t.footway==='crossing',zebra=/^zebra(?:$|:)/.test(t['crossing:markings']??'')||t.crossing==='zebra';
  if(!crossing||t['crossing:markings']==='surface')strip(roadSurface(t,motor),a,b,w,0,motor ? .035 : .042,t,deck);
  if(zebra&&crossing)for(let j=.35;j<len-.18;j+=.78){const k=Math.min(j+.34,len);strip('white',[a[0]+dx*j/len,a[1]+dz*j/len],[a[0]+dx*k/len,a[1]+dz*k/len],w*.90,0,.071,t,deck)}
  if(BGT_PICTURED_BIKE_WAYS.has(Number(r.id))&&kind==='cycleway'&&t.surface==='asphalt'&&t.segregated==='yes'){
   for(let j=-trailDistance;j<len;j+=5.7){
    const start=Math.max(0,j),end=Math.min(j+1.7,len);
    if(end>start)strip('yellow',[a[0]+dx*start/len,a[1]+dz*start/len],[a[0]+dx*end/len,a[1]+dz*end/len],.083,0,.071,t,deck);
   }
   trailDistance=(trailDistance+len)%5.7;
  }
  if(campusSharrow){
   const ux=dx/len,uz=dz/len;
   for(let at=12+(r.id%9)-sharrowDistance;at<len-1.4;at+=37){
    if(at<1.4)continue;
    for(const sign of (t.oneway==='yes'?[1]:t.oneway==='-1'?[-1]:[1,-1])){
     const lane=lanes===1?0:sign*w*(.5-.5/lanes);
     drawSharrow(surfaces.white,[a[0]+ux*at+uz*lane,a[1]+uz*at-ux*lane],[ux*sign,uz*sign],height,drape);
    }
   }
   sharrowDistance=(sharrowDistance+len)%37;
  }
  if(t.bridge&&t.bridge!=='no'){strip('rail',a,b,.16,w/2-.08,.72,t,deck);strip('rail',a,b,.16,-w/2+.08,.72,t,deck)}
  const side=t.sidewalk??t['sidewalk:both'];const sidewalk=motor&&(/primary|secondary|tertiary|residential/.test(kind))&&side!=='no'&&side!=='separate';
  if(sidewalk)for(const sign of [-1,1]){const specific=t[sign===1?'sidewalk:left':'sidewalk:right'];if(specific==='no'||specific==='separate'||side==='left'&&sign!==1||side==='right'&&sign!==-1)continue;strip('walk',a,b,1.7,sign*(w/2+.85),.065,t,deck);strip('curb',a,b,.15,sign*(w/2+.075),.09,t,deck)}
  if(motor&&lanes>=2&&t.oneway!=='yes'&&t.oneway!=='-1'&&!/service|living_street/.test(kind)){strip('yellow',a,b,.10,-.10,.07,t);strip('yellow',a,b,.10,.10,.07,t)}
  if(motor&&lanes>=3){for(let lane=1;lane<lanes;lane++){const off=w*(lane/lanes-.5);if(Math.abs(off)<.25&&t.oneway!=='yes')continue;for(let j=3;j<len-1;j+=9){const k=Math.min(j+3,len);strip('white',[a[0]+dx*j/len,a[1]+dz*j/len],[a[0]+dx*k/len,a[1]+dz*k/len],.1,off,.075,t)}}}
 }
 }
 const colors={asphalt:0x81848a,concrete:0xb6b3aa,pavers:0xb1a192,brick:0x9e6250,gravel:0xa3977f,earth:0x877257,wood:0x947b5d,grass:0x768954,curb:0xc6c2b8,walk:0xaaa79e,yellow:0xf3c44e,white:0xf1f0e9,rail:0x6c7379};
 for(const [kind,list] of Object.entries(bins)){if(!list.length)continue;const mat=new T.MeshStandardMaterial({color:colors[kind],roughness:.95,map:kind==='asphalt'?tex:null});wetness?.register(kind,mat);const mesh=new T.InstancedMesh(new T.BoxGeometry(1,kind==='rail'?1.05:.04,1),mat,list.length),o=new T.Object3D();list.forEach(([x,y,z,yaw,w,l,pitch],i)=>{o.position.set(x,y,z);o.rotation.set(pitch,yaw,0,'YXZ');o.scale.set(w,1,l);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)});mesh.computeBoundingSphere();mesh.name='Street '+kind;scene.add(mesh)}
 for(const [kind,s] of Object.entries(surfaces)){
  if(!s.index.length)continue;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(s.position,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2));
  geo.setIndex(s.index);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({color:colors[kind],roughness:.95,map:kind==='asphalt'?tex:null,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  wetness?.register(kind,mat);const mesh=new T.Mesh(geo,mat);mesh.name='DEM-draped street '+kind;scene.add(mesh);
 }
 return bins;
}
