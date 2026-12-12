import {exteriorStreet,validStreetPath,streetVisualWidth,sidewalkSigns} from '../../systems/streets.js';
import {insideBuilding} from '../../systems/landmark-sites.js';
import {triangleHeight,validateGrid} from '../../systems/terrain.js';
import {bindTerrainCloudShadow} from '../../systems/seattle-sky.js';

// OSM street names and coincident mapped coordinate stations, not a survey
// of existing signs. Reuse the common Seattle road widths and DEM sampler.
const poleBaseRadius=.06,poleSides=8,signClearance=.75;
const ave=/^University Way (Northeast|NE)$/i;
const motor=/^(primary|secondary|tertiary|residential|unclassified|service|living_street)(?:_link)?$/;
// Match buildStreets' full carriageway set for obstacle reservation.
// Motorway/trunk sidewalks are clearance obstacles, not Ave sign anchors.
const renderedMotor=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|living_street)(?:_link)?$/;
const atGrade=t=>exteriorStreet(t)&&(!t.bridge||t.bridge==='no')&&(!t.tunnel||t.tunnel==='no')&&
 (!t.layer||(/^[+-]?\d+$/.test(String(t.layer))&&Number(t.layer)===0))&&
 !['underground','underwater','roof','rooftop'].includes(t.location);
const dist=(x,z,a,b)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
 const t=l?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l)):0;
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
};
const label=name=>name.replace(/^Northeast /,'NE ').replace(/ Northeast$/,' NE').replace(/ Street$/,' St').replace(/ Parkway$/,' Pkwy');
// SNU streetscape.js uses local occupancy cells to avoid scanning every prop.
// This district-only broad phase indexes the existing exact ribbon distances;
// large envelopes retain a linear fallback. It never snaps map coordinates.
export function indexAveSegments(segments){
 const size=16,cells=new Map(),wide=[];
 const key=(x,z)=>x+','+z;
 for(const s of segments){
  const pad=s.radius+1.6;
  const minX=Math.floor((Math.min(s.p[0],s.q[0])-pad)/size),maxX=Math.floor((Math.max(s.p[0],s.q[0])+pad)/size);
  const minZ=Math.floor((Math.min(s.p[1],s.q[1])-pad)/size),maxZ=Math.floor((Math.max(s.p[1],s.q[1])+pad)/size);
  if(![minX,maxX,minZ,maxZ].every(Number.isSafeInteger)||(maxX-minX+1)*(maxZ-minZ+1)>256){wide.push(s);continue;}
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
   const k=key(x,z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);
  }
 }
 return (x,z)=>[...(cells.get(key(Math.floor(x/size),Math.floor(z/size)))||[]),...wide];
}
export function planAveWayfinding(world,terrain,dem,blocked){
 const g=dem?.grid,o=world?.origin;
 // Match finite, dense coordinate tuples; JSON serialization aliases null,
 // NaN and sparse slots. Reuse the actual shared terrain grid validator.
 const matches=(a,b,n)=>Array.isArray(a)&&Array.isArray(b)&&a.length===n&&b.length===n&&
  Array.from(a).every((v,i)=>Number.isFinite(v)&&v===b[i]);
 if(!matches(o,dem?.origin,2)||Math.abs(o[0]+122.308)>.02||Math.abs(o[1]-47.655)>.02||
    !matches(world.bounds,dem?.bounds,4)||g?.verticalDatum!=='NAVD88'||
    typeof terrain?.height!=='function'||typeof terrain.wet!=='function'||typeof blocked!=='function')return [];
 try{validateGrid(g);}catch{return [];}
 const stations=new Map(),segments=[],areas=[],crossingEnds=[];
 for(const r of world.roads||[]){
  const t=r?.tags||{};if(!t.highway||!atGrade(t)||!validStreetPath(r.points))continue;
  if(t.area==='yes'){areas.push(r.points);continue;}
  const m=motor.test(t.highway),a=m&&ave.test(t.name||''),w=streetVisualWidth(t);
  if(!Number.isFinite(w)||w<=0)continue;
  // SNU streetscape keeps props away from crosswalk approaches. Reserve
  // mapped crossing ends in addition to the shared travel ribbon; a sign
  // blade must not extend into the curb-ramp waiting space.
  if(t.footway==='crossing'||t.highway==='cycleway'&&t.cycleway==='crossing'){
   crossingEnds.push({p:r.points[0],radius:w/2+1.5},{p:r.points.at(-1),radius:w/2+1.5});
  }
  const radius=w/2+(renderedMotor.test(t.highway)&&sidewalkSigns(t,/primary|secondary|tertiary|residential/.test(t.highway)).length?1.7:0);
  for(let i=1;i<r.points.length;i++){
   const p=r.points[i-1],q=r.points[i],len=Math.hypot(q[0]-p[0],q[1]-p[1]);if(len<.001)continue;
   segments.push({p,q,radius,walk:t.highway==='footway'&&t.footway==='sidewalk'});
   // A sidewalk explicitly tagged on a motor way is rendered by buildStreets
   // even without a separate footway. Match its 1.7 m strip and signed
   // offset; never create a walking anchor from a fallback or sidewalk=separate.
   // Keep the conservative full road envelope above, including bend joins.
   if(renderedMotor.test(t.highway))for(const side of sidewalkSigns(t,false)){
    const offset=side*(w/2+.85),dx=-(q[1]-p[1])/len*offset,dz=(q[0]-p[0])/len*offset;
    segments.push({p:[p[0]+dx,p[1]+dz],q:[q[0]+dx,q[1]+dz],radius:.85,walk:m});
   }
   if(!m||typeof t.name!=='string'||!t.name)continue;
   for(const [v,b] of [[p,q],[q,p]]){
    const k=v.join(',');if(!stations.has(k))stations.set(k,{p:v,legs:[]});
    stations.get(k).legs.push({name:t.name,id:r.id,ave:a,dx:(b[0]-v[0])/len,dz:(b[1]-v[1])/len});
   }
  }
 }
 for(const a of world.areas||[])if(a.tags?.['area:highway']&&atGrade(a.tags)&&validStreetPath(a.points))areas.push(a.points);
 const nearbySegments=indexAveSegments(segments);
 const buildings=(world.buildings||[]).filter(b=>validStreetPath(b.points)&&b.points.length>=3);
 const trees=(world.trees||[]).map(t=>t.point).filter(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite));
 const rows=(world.treeRows||[]).filter(r=>validStreetPath(r.points));
 const sites=[];
 const heightAt=(x,z)=>{
  if(x<g.x||z<g.z||x>g.x+g.dx*(g.nx-1)||z>g.z+g.dz*(g.nz-1)||terrain.wet(x,z))return NaN;
  const y=terrain.height(x,z);
  return Number.isFinite(y)&&Math.abs(y-triangleHeight(g,g.heights,x,z))<.001?y:NaN;
 };
 const nearRing=(x,z,p,r)=>insideBuilding(x,z,p,[])||p.some((v,i)=>dist(x,z,v,p[(i+1)%p.length])<r);
 const clear=(x,z)=>{
  if(sites.some(s=>Math.hypot(x-s.x,z-s.z)<15)||
     crossingEnds.some(({p,radius})=>Math.hypot(x-p[0],z-p[1])<radius+signClearance))return false;
  let nearWalk=false;
  for(const s of nearbySegments(x,z)){
   const d=dist(x,z,s.p,s.q);
   // Reserve the whole 0.62 m blade overhang, not only the pole base.
   if(d<s.radius+.75)return false;
   if(s.walk&&d<=s.radius+1.6)nearWalk=true;
  }
  // Reserve the full 0.62 m blade half-span plus margin against existing props.
  if(!nearWalk||blocked(x,z,signClearance)||trees.some(p=>Math.hypot(x-p[0],z-p[1])<1.1)||
     rows.some(r=>r.points.some((p,i)=>i>0&&dist(x,z,r.points[i-1],p)<1.1)))return false;
  return !buildings.some(b=>nearRing(x,z,b.points,1))&&!areas.some(p=>nearRing(x,z,p,.75));
 };
 const junctions=[...stations.values()].sort((a,b)=>a.p[1]-b.p[1]||a.p[0]-b.p[0]);
 for(const {p,legs} of junctions){
  const a=legs.filter(l=>l.ave).sort((a,b)=>String(a.id).localeCompare(String(b.id)))[0];if(!a)continue;
  const cross=legs.filter(l=>!ave.test(l.name)&&Math.abs(a.dx*l.dx+a.dz*l.dz)<.65)
   .sort((a,b)=>a.name.localeCompare(b.name)||String(a.id).localeCompare(String(b.id)))[0];
  if(!cross||sites.some(s=>s.crossName===cross.name&&Math.hypot(s.junction[0]-p[0],s.junction[1]-p[1])<35))continue;
  let found=null;
  for(let r=7;r<=17&&!found;r+=.5)for(let i=0;i<32&&!found;i++){
   const angle=i*Math.PI/16,x=p[0]+r*Math.cos(angle),z=p[1]+r*Math.sin(angle);
   if(!clear(x,z))continue;
   const y=heightAt(x,z);
   // Keep the existing cardinal margin and also check every actual
   // cylinder base vertex (including the previously unchecked diagonals).
   if(!Number.isFinite(y)||![[.07,0],[-.07,0],[0,.07],[0,-.07]].every(([dx,dz])=>Math.abs(heightAt(x+dx,z+dz)-y)<.12))continue;
   if(!Array.from({length:poleSides},(_,j)=>{
    const a=j*2*Math.PI/poleSides;
    return heightAt(x+poleBaseRadius*Math.cos(a),z+poleBaseRadius*Math.sin(a));
   }).every(h=>Math.abs(h-y)<.12))continue;
   found={x,z,y,junction:p.slice(),aveId:a.id,crossId:cross.id,aveLabel:label(a.name),crossName:cross.name,
    crossLabel:label(cross.name),aveYaw:Math.atan2(a.dz,a.dx),crossYaw:Math.atan2(cross.dz,cross.dx)};
  }
  if(found)sites.push(found);
  if(sites.length>=16)break;
 }
 return sites;
}

// Shared instanced-prop and sign-atlas patterns; two mesh draws. Visual-only.
// One owned layer per scene; world rebuilds must not leave duplicate posts
// or their GPU buffers behind. Never touch another district's objects.
const mounts=new WeakMap();
// Illustrative galvanized mounting collars on the existing pole. One lathed
// profile retains the instanced draw, original taper and buried foot.
export function avePoleGeometry(T){
 const bottom=-.15,top=2.8,center=(top+bottom)/2;
 const radiusAt=y=>poleBaseRadius+(.047-poleBaseRadius)*(y-bottom)/(top-bottom);
 const profile=[[0,bottom],[poleBaseRadius,bottom]];
 for(const y of [2.42,2.68]){
  profile.push([radiusAt(y-.027),y-.027],[.073,y-.020],
   [.073,y+.020],[radiusAt(y+.027),y+.027]);
 }
 profile.push([.047,top],[0,top]);
 const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y-center)),poleSides);
 // Each closed end meets the rotation axis. LatheGeometry emits one
 // collapsed triangle per side at each end; omit those index triplets
 // without changing the existing positions, normals or UVs.
 const p=geometry.getAttribute('position'),source=geometry.getIndex().array,indices=[];
 const same=(a,b)=>p.getX(a)===p.getX(b)&&p.getY(a)===p.getY(b)&&p.getZ(a)===p.getZ(b);
 for(let i=0;i<source.length;i+=3){
  const a=source[i],b=source[i+1],c=source[i+2];
  if(!same(a,b)&&!same(b,c)&&!same(c,a))indices.push(a,b,c);
 }
 geometry.setIndex(indices);
 return geometry;
}

// Preserve the existing campus-furniture placement API. Reserve the blade
// envelope plus each candidate's own clearance, only for scenery placement.
export function makeAveFurnitureBlocker(blocked,sites){
 const centers=sites.map(({x,z})=>[x,z]);
 return (x,z,r=.4)=>{
  if(![x,z,r].every(Number.isFinite)||r<0||typeof blocked!=='function')return true;
  return blocked(x,z,r)||centers.some(([px,pz])=>Math.hypot(x-px,z-pz)<=r+signClearance);
 };
}
function emptyMount(scene,sites,blocked){
 mounts.get(scene)?.dispose();
 return {count:0,sites,group:null,furnitureBlocked:makeAveFurnitureBlocker(blocked,[]),dispose(){}};
}
export function addAveWayfinding(T,scene,world,terrain,dem,blocked,makeCanvas=()=>document.createElement('canvas'),skyUniforms=null){
 const sites=planAveWayfinding(world,terrain,dem,blocked);
 if(!sites.length)return emptyMount(scene,sites,blocked);
 const canvas=makeCanvas();canvas.width=1024;canvas.height=2**Math.ceil(Math.log2(128*sites.length));
 const ctx=canvas.getContext('2d');if(!ctx)return emptyMount(scene,sites,blocked);
 // Two blades per power-of-two atlas row, separated by green gutters.
 const cell=i=>({x:(i%2)*512+16,y:Math.floor(i/2)*128+32});
 const artWidth=480,artHeight=64;
 ctx.fillStyle='#21654b';ctx.fillRect(0,0,canvas.width,canvas.height);
 const labels=sites.flatMap(s=>[s.aveLabel,s.crossLabel]);
 labels.forEach((name,i)=>{
  const {x,y}=cell(i);
  ctx.strokeStyle='#edf3e9';ctx.lineWidth=3;ctx.strokeRect(x+4,y+4,artWidth-8,artHeight-8);
  ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold 34px sans-serif';ctx.fillText(name,x+artWidth/2,y+artHeight/2,artWidth-22);
 });
 const group=new T.Group();group.name='The Ave OSM wayfinding (illustrative poles)';
 // Bury the lower end beneath the accepted local DEM slope instead of
 // leaving the uphill half in contact and the downhill half floating.
 // Keep the existing 2.8 m top and all mapped pole centers unchanged.
 const poleHeight=2.8, embed=.15;
 const pole=new T.InstancedMesh(avePoleGeometry(T),
  new T.MeshStandardMaterial({color:0x828a8a,roughness:.7,metalness:.2}),sites.length);
 const matrix=new T.Matrix4();sites.forEach((s,i)=>pole.setMatrixAt(i,matrix.makeTranslation(s.x,s.y+(poleHeight-embed)/2,s.z)));
 pole.computeBoundingSphere();group.add(pole);
 const positions=[],uv=[],indices=[];
 function face(s,y,yaw,row,reverse){
  const dx=Math.cos(yaw),dz=Math.sin(yaw),w=.62,nx=-dz*.012,nz=dx*.012,k=positions.length/3,side=reverse?-1:1;
  for(const [u,v] of [[-w,-.105],[w,-.105],[w,.105],[-w,.105]]){
   positions.push(s.x+dx*u+nx*side,s.y+y+v,s.z+dz*u+nz*side);
   const {x:atlasX,y:atlasY}=cell(row),u0=(u+w)/(2*w);
   uv.push((atlasX+1+(reverse?1-u0:u0)*(artWidth-2))/canvas.width,1-(atlasY+(v<0?artHeight-1:1))/canvas.height);
  }
  indices.push(...(reverse?[k,k+2,k+1,k,k+3,k+2]:[k,k+1,k+2,k,k+2,k+3]));
  return k;
 }
 function blade(s,y,yaw,row){
  const front=face(s,y,yaw,row,false),back=face(s,y,yaw,row,true);
  // Close the 24 mm gap with four flat-shaded edges, sharing the atlas and
  // material. Sample the plain green margin rather than stretching lettering.
  const {x,y:atlasY}=cell(row);
  const edgeU=(x+1.5)/canvas.width,edgeV=1-(atlasY+1.5)/canvas.height;
  for(let i=0;i<4;i++){
   const next=(i+1)%4,k=positions.length/3;
   for(const vertex of [front+next,front+i,back+i,back+next]){
    positions.push(...positions.slice(vertex*3,vertex*3+3));uv.push(edgeU,edgeV);
   }
   indices.push(k,k+1,k+2,k,k+2,k+3);
  }
 }
 sites.forEach((s,i)=>{
  blade(s,2.68,s.aveYaw,i*2);blade(s,2.42,s.crossYaw,i*2+1);
 });
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;
 const signs=new T.Mesh(geo,new T.MeshStandardMaterial({map,roughness:.86}));
 signs.name='Mapped Seattle street-name blades';group.add(signs);
 // Reuse the shared SNU-derived street shader on both opaque materials.
 // Optional live uniforms keep the existing seven-argument API compatible.
 bindTerrainCloudShadow(T,pole.material,skyUniforms);
 bindTerrainCloudShadow(T,signs.material,skyUniforms);
 let disposed=false;
 const reserveFurniture=makeAveFurnitureBlocker(blocked,sites);
 const unreserved=makeAveFurnitureBlocker(blocked,[]);
 const result={count:sites.length,sites,group,
  furnitureBlocked(x,z,r){return (disposed?unreserved:reserveFurniture)(x,z,r);},
  dispose(){
  if(disposed)return;
  disposed=true;
  group.removeFromParent();
  pole.dispose();pole.geometry.dispose();pole.material.dispose();
  signs.geometry.dispose();signs.material.dispose();map.dispose();
  if(mounts.get(scene)===result)mounts.delete(scene);
 }};
 // Build the replacement before releasing the previous valid layer.
 mounts.get(scene)?.dispose();
 scene.add(group);mounts.set(scene,result);
 return result;
}
