// Batched footprint buildings. Wall UVs are measured in metres, following
// the building batching approach in KAIST RPG world.js; geometry is UW-specific.
// Reuse KAIST world.js (blob 2b63a75dbffd15c2d2af0101f857a861bf1af4d7)
// gmin plinth and SNU index.html (blob a7a8d4d60ecc909bba3fd097724c2213be695ee0)
// minG-.3 foundation. Sample the existing Seattle DEM callback at <=4 m
// intervals, as the landmark foundation adapter does in game.js. This is
// a visual foundation, not a surveyed building base or exact terrain clip.
export function footprintFoundation(points,height){
 let low=Infinity;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length];
  const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4));
  for(let j=0;j<n;j++){
   const t=j/n;
   low=Math.min(low,height(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t));
  }
 }
 return low-.3;
}
import {addJacobsenDome} from './jacobsen-dome.js';
import {bindTerrainCloudShadow} from './seattle-sky.js';
export function createBuildingBatches(T,scene,height=()=>0,skyUniforms=null){
 const wallTex=document.createElement('canvas');wallTex.width=wallTex.height=128;
 const c=wallTex.getContext('2d');c.fillStyle='#e7e0d5';c.fillRect(0,0,128,128);
 c.fillStyle='#c1b8aa';c.fillRect(0,0,128,5);c.fillRect(0,113,128,15);
 c.fillStyle='#afa59a';c.fillRect(19,23,90,77);
 c.fillStyle='#263945';c.fillRect(23,27,82,68);
 c.fillStyle='#7894a4';c.fillRect(27,31,35,58);c.fillStyle='#8ca5b1';c.fillRect(66,31,35,58);
 c.fillStyle='#d5cec2';c.fillRect(62,27,4,68);c.fillRect(15,96,98,6);
 const tex=new T.CanvasTexture(wallTex);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 const mats=[new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.84,side:T.DoubleSide}),new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide})];
 // SNU render.js e0679459056295355aa10351d13bae1f41f12089 projects the same cloud field onto lit surfaces.
 // Bind once per shared KAIST-style material, not once per building or cell.
 for(const mat of mats)bindTerrainCloudShadow(T,mat,skyUniforms);
 const cells=new Map();
 const palette=[0xb89c85,0xd1c4b1,0x9d8273,0xb7b9b3,0xc7ac8d];
 const roofPalette=[0x5c6266,0x75756d,0x787f82,0x635b58];
 function add(b,h){
  const p=b.points.slice();if(p.length>2&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1])p.pop();if(p.length<3)return;
  let area=0;for(let i=0;i<p.length;i++){const a=p[i],q=p[(i+1)%p.length];area+=a[0]*q[1]-q[0]*a[1]}if(Math.abs(area)<.1)return;if(area<0)p.reverse();
  const cx=p.reduce((s,v)=>s+v[0],0)/p.length,cz=p.reduce((s,v)=>s+v[1],0)/p.length;
  const base=height(cx,cz),foundation=footprintFoundation(p,height);const key=Math.floor(cx/200)+','+Math.floor(cz/200);
  if(!cells.has(key))cells.set(key,{wall:[],uv:[],wc:[],roof:[],rc:[]});const v=cells.get(key),tags=b.tags||{};
  const seed=Math.abs(Number(b.id)||0);let col=new T.Color(palette[seed%palette.length]),rc=new T.Color(roofPalette[seed%roofPalette.length]);
  if(tags['building:material']==='brick')col.set(0xa77864);if(tags['building:material']==='concrete')col.set(0xc5c1ba);
  h=Math.max(2,Math.min(150,h));let run=0;
  const simple=tags.window==='no'||/garage|shed|roof|industrial/.test(tags.building||'');
  for(let i=0;i<p.length;i++){
   const a=p[i],q=p[(i+1)%p.length],l=Math.hypot(q[0]-a[0],q[1]-a[1]);if(l<.05)continue;
   const u0=run/3.1,u1=(run+l)/3.1,top=h/3.4;run+=l;
   for(const [x,y,z,u,w] of [[a[0],0,a[1],u0,0],[q[0],h,q[1],u1,top],[q[0],0,q[1],u1,0],[a[0],0,a[1],u0,0],[a[0],h,a[1],u0,top],[q[0],h,q[1],u1,top]]){v.wall.push(x,y===0?foundation:base+y,z);v.uv.push(simple?.02:u,simple?.05:w);v.wc.push(col.r,col.g,col.b)}
  }
  const tri=T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(q[0],q[1])),[]);
  if(tri.length && String(b.id)==='54029691')addJacobsenDome(T,scene,b,base+h,skyUniforms);
  for(const t of tri)for(const i of [t[0],t[2],t[1]]){v.roof.push(p[i][0],base+h,p[i][1]);v.rc.push(rc.r,rc.g,rc.b)}
 }
 function mesh(pos,colors,uv,mat){
  if(!pos.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.name='UW batched building surface';scene.add(m);
 }
 function finish(){for(const v of cells.values()){mesh(v.wall,v.wc,v.uv,mats[0]);mesh(v.roof,v.rc,null,mats[1]);}return cells.size;}
 return {add,finish};
}
