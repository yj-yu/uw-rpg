// Replace only mapped Quad lawns; reuse the shared authorized KAIST DEM drape.
// Procedural grain reuses the deterministic LCG approach in systems/streets.js.
// See LAWNS.md for provenance and the integration contract.
import {drapeTriangles} from '../../systems/landcover.js';

const QUAD=253552729;
function validRing(p){
 return Array.isArray(p)&&p.length>=4&&p.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))&&
 p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1];
}
function inside(q,p){
 let yes=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const a=p[i],b=p[j];
  if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
 }
 return yes;
}
export function partitionQuadLawns(world){
 const areas=world?.areas||[],origin=world?.origin;
 const local=Array.isArray(origin)&&Math.abs(origin[0]+122.308)<1e-5&&Math.abs(origin[1]-47.655)<1e-5;
 const park=local&&areas.find(a=>Number(a.id)===QUAD&&a.tags?.leisure==='park'&&validRing(a.points));
 if(!park)return {lawns:[],remaining:areas,park:null};
 // The mapped Quad park is a convex four-corner ring in this export.
 // Reject changed non-convex outlines instead of guessing containment.
 const ring=park.points.slice(0,-1);
 let sign=0;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],c=ring[(i+2)%ring.length];
  const s=Math.sign((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]));
  if(s&&sign&&s!==sign)return {lawns:[],remaining:areas,park:null};
  if(s)sign=s;
 }
 if(!sign)return {lawns:[],remaining:areas,park:null};
 const lawns=areas.filter(a=>a.tags?.landuse==='grass'&&!a.tags?.leisure&&!a.tags?.natural&&validRing(a.points)&&a.points.every(q=>inside(q,park.points)));
 if(!lawns.length)return {lawns,remaining:areas,park:null};
 const ids=new Set(lawns);
 // The park polygon overlaps its mapped lawns at exactly the same 45 mm
 // elevation in the generic renderer. Retain it in world/navigation data,
 // but omit that redundant surface from this visual-only landcover call.
 return {lawns,remaining:areas.filter(a=>a!==park&&!ids.has(a)),park};
}
export function lawnPixels(size=64){
 const data=new Uint8Array(size*size*4);let seed=123;
 for(let i=0;i<data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const v=180+((seed>>>16)%76);
  data.set([v,v,v,255],i);
 }
 return data;
}
export function quadLawnGeometry(T,lawns,ground,height){
 const gp=ground?.attributes?.position;
 if(!gp||!Number.isFinite(gp.count)||gp.count<4)return null;
 const minX=gp.getX(0),minZ=gp.getZ(0),maxX=gp.getX(gp.count-1),maxZ=gp.getZ(gp.count-1);
 if(!(maxX>minX&&maxZ>minZ)||lawns.some(a=>a.points.some(([x,z])=>x<minX||x>maxX||z<minZ||z>maxZ)))return null;
 const positions=[],indices=[],uv=[],colors=[],ids=[];
 const base=new T.Color(0x719568);
 for(const a of lawns){
  const shape=new T.Shape();
  a.points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const flat=new T.ShapeGeometry(shape);flat.rotateX(-Math.PI/2);
  const g=drapeTriangles(T,flat,ground,height);flat.dispose();
  const p=g.attributes.position,idx=g.index,offset=positions.length/3;
  if(!p.count||!idx?.count){g.dispose();return null;}
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),y=height(x,z)+.045;
   if(!Number.isFinite(y)){g.dispose();return null;}
   positions.push(x,y,z);uv.push(x/.8,z/.8);
   const tone=.94+.06*Math.sin(x*.19+z*.07)*Math.cos(z*.13);
   colors.push(base.r*tone,base.g*tone,base.b*tone);
  }
  let emitted=0;
  for(let i=0;i<idx.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
   const det=(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a));
   if(Math.abs(det)<1e-8)continue;
   indices.push(offset+a,offset+(det<0?b:c),offset+(det<0?c:b));emitted++;
  }
  g.dispose();if(!emitted)return null;ids.push(a.id);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
 g.userData.osmAreaIds=ids;return g;
}
// Integration owner: substitute only the mapped addLandcover call. Keep the
// original world for collisions/navigation; never flatten or edit the DEM.
export function buildQuadLandcover(T,scene,world,height,blocked,ground,addLandcover){
 const fallback=()=>({landcover:addLandcover(T,scene,world,height,blocked,ground),quadLawns:0,mesh:null});
 const {lawns,remaining}=partitionQuadLawns(world);
 if(!ground||!lawns.length)return fallback();
 const g=quadLawnGeometry(T,lawns,ground,height);
 if(!g)return fallback();
 const tex=new T.DataTexture(lawnPixels(),64,64);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 const mat=new T.MeshStandardMaterial({vertexColors:true,map:tex,bumpMap:tex,bumpScale:.012,roughness:1,side:T.DoubleSide});
 const mesh=new T.Mesh(g,mat);mesh.name='Quad mapped lawns';mesh.userData.osmAreaIds=g.userData.osmAreaIds;
 const landcover=addLandcover(T,scene,{...world,areas:remaining},height,blocked,ground);
 scene.add(mesh);
 return {landcover,quadLawns:lawns.length,mesh};
}
