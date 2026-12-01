// Quad path material and DEM replacement, limited to mapped OSM ways.
// Reuses the UW Village paver geometry at a7f792b482d2181baecf00c80f141f1e5c98f9f7 (PR #35).
// Shared terrainClip is the authorized KAIST campus-surface-mesh.js port,
// blob 4c60c67544ac3da492a296d1144c86561896028e, already in UW main.
// See PAVING.md for the photograph, OSM selection and integration contract.
import { terrainClip } from '../../systems/landcover.js';
const quadWayIds=new Set([30925083,293139631,293139632,835345010,835345011,835345027,835345028,835345029,30925129,30925074,343381955,343612258,30925025,30922542]);
const unitPavers=new Set(['paving_stones','sett','bricks']);
export function partitionQuadRoads(world){
 const remaining=[],pavers=[];
 const local=Array.isArray(world?.origin)&&Math.abs(world.origin[0]+122.308)<1e-5&&Math.abs(world.origin[1]-47.655)<1e-5;
 for(const road of world?.roads||[]){
  const t=road.tags||{},p=road.points||[];
  const match=local&&quadWayIds.has(Number(road.id))&&t.highway==='footway'&&unitPavers.has(t.surface)&&
   !t.bridge&&!t.tunnel&&!t.layer&&!t.crossing&&t.footway!=='crossing'&&t.footway!=='sidewalk'&&t.access!=='private'&&t.foot!=='no'&&t.area!=='yes'&&
   p.length>=2&&p.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))&&
   p.some((q,i)=>i&&Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>.05);
  (match?pavers:remaining).push(road);
 }
 return {remaining,pavers};
}
export function promenadeWidth(road){
 const v=parseFloat(road.tags?.width);return Number.isFinite(v)&&v>0&&v<50?v:2.1;
}
export function quadPaverPixels(size=64){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const row=y<size/2?0:1, sx=(x+row*size/2)%size, sy=y%(size/2);
  const joint=sx<2||sy<2, bevel=sx<4||sy<4||sx>=size-2||sy>=size/2-2;
  const grain=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)%13;
  const v=joint?125:bevel?199:232+grain;
  data.set([v,v,v,255],4*(y*size+x));
 }
 return data;
}

// A single transverse border course: one brick across, repeated along the path.
export function quadBorderPixels(size=64){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const edge=Math.min(x,y,size-1-x,size-1-y);
  const grain=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)%13;
  const v=edge<1?125:edge<3?199:232+grain;
  data.set([v,v,v,255],4*(y*size+x));
 }
 return data;
}
export function quadDrape(geometry){
 const pos=geometry?.attributes?.position;
 const nx=geometry?.parameters?.widthSegments,nz=geometry?.parameters?.heightSegments;
 if(!pos||!Number.isInteger(nx)||!Number.isInteger(nz)||nx<1||nz<1||pos.count!==(nx+1)*(nz+1))return null;
 const x0=pos.getX(0),z0=pos.getZ(0),x1=pos.getX(nx),z1=pos.getZ(nz*(nx+1));
 if(!(x1>x0&&z1>z0))return null;
 const gx=(x1-x0)/nx,gz=(z1-z0)/nz;
 const subdivide=terrainClip([x0,z0,x1,z1],geometry);
 function height(x,z){
  const u=Math.min(nx,Math.max(0,(x-x0)/gx)),v=Math.min(nz,Math.max(0,(z-z0)/gz));
  const i=Math.min(nx-1,Math.floor(u)),j=Math.min(nz-1,Math.floor(v)),a=u-i,b=v-j,k=j*(nx+1)+i;
  const nw=pos.getY(k),ne=pos.getY(k+1),sw=pos.getY(k+nx+1),se=pos.getY(k+nx+2);
  return a+b<=1?nw+(ne-nw)*a+(sw-nw)*b:se+(sw-se)*(1-a)+(ne-se)*(1-b);
 }
 return {height,contains(x,z){return x>=x0&&x<=x1&&z>=z0&&z<=z1},split(points,emit){
  // Fail back to the existing strip outside the validated DEM extent.
  if(points.some(([x,z])=>x<x0||x>x1||z<z0||z>z1))return false;
  subdivide(points,emit);return true;
 }};
}


// Convex clipping follows the existing KAIST terrainClip half-plane method.
// Claim field triangles before border triangles to suppress overlaps at junctions.
function polygonArea(p){
 if(p.length<3)return 0;
 let a=0;for(let i=1;i+1<p.length;i++)a+=(p[i][0]-p[0][0])*(p[i+1][1]-p[0][1])-(p[i][1]-p[0][1])*(p[i+1][0]-p[0][0]);
 return Math.abs(a)/2;
}
function halfPlane(p,distance){
 const inside=[],outside=[];let a=p.at(-1),d=distance(a);
 for(const b of p){const e=distance(b);
  if((d<0)!==(e<0)){const t=d/(d-e),q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];inside.push(q);outside.push(q);}
  (e<0?outside:inside).push(b);a=b;d=e;
 }
 return [inside,outside];
}
function subtractTriangle(p,t){
 const sign=Math.sign((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]));
 if(!sign)return [p];
 let overlap=p;const outside=[];
 for(let i=0;i<3;i++){
  const a=t[i],b=t[(i+1)%3],dx=b[0]-a[0],dz=b[1]-a[1];
  const [inPart,outPart]=halfPlane(overlap,q=>sign*(dx*(q[1]-a[1])-dz*(q[0]-a[0])));
  if(polygonArea(outPart)>1e-9)outside.push(outPart);
  if(polygonArea(inPart)<=1e-9)return [p];
  overlap=inPart;
 }
 return outside;
}
function pavingCoverage(cellSize=4){
 const cells=new Map();let overlaps=0;
 function keys(p){
  const x=p.map(q=>q[0]),z=p.map(q=>q[1]),out=[];
  for(let i=Math.floor(Math.min(...x)/cellSize);i<=Math.floor(Math.max(...x)/cellSize);i++)
   for(let j=Math.floor(Math.min(...z)/cellSize);j<=Math.floor(Math.max(...z)/cellSize);j++)out.push(i+','+j);
  return out;
 }
 return {claim(points){
  const p=points.map(q=>q.slice(0,2));
  if(polygonArea(p)<=1e-9)return [];
  const k=keys(p),cutters=new Set(k.flatMap(key=>cells.get(key)||[]));
  let pieces=[p];
  for(const cutter of cutters){pieces=pieces.flatMap(q=>subtractTriangle(q,cutter));if(!pieces.length)break;}
  if(polygonArea(p)-pieces.reduce((n,q)=>n+polygonArea(q),0)>1e-7)overlaps++;
  // Index original triangles: their union equals that of visible pieces.
  for(const key of k){if(!cells.has(key))cells.set(key,[]);cells.get(key).push(p);}
  return pieces;
 },get overlaps(){return overlaps;}};
}
export {pavingCoverage};

export function quadPavingGeometry(T,roads,height,groundGeometry){
 const drape=quadDrape(groundGeometry);
 const bins=[{pos:[],colors:[],uv:[]},{pos:[],colors:[],uv:[]}],color=new T.Color();
 const coverage=pavingCoverage(),pending=[];
 function tri(a,b,c,tint,kind){
  const bin=bins[kind];color.set(tint);
  const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  const det=cross(a,b,c);if(Math.abs(det)<1e-8)return;
  function emit(p,q,r,sample){
   // Reject triangles collapsed by the GPU Float32 vertex format.
   const winding=cross(p.map(Math.fround),q.map(Math.fround),r.map(Math.fround));if(Math.abs(winding)<1e-8)return;
   // Preserve upward winding even if the clipper returns reversed vertices.
   for(const point of winding<0?[p,q,r]:[p,r,q]){
    const [x,z]=point,wb=cross(a,point,c)/det,wc=cross(a,b,point)/det,wa=1-wb-wc;
    // Keep the border almost flush with the lawn layer (+45 mm), without
    // changing the DEM or creating a raised collision curb.
    const lift=wa*a[4]+wb*b[4]+wc*c[4];
    bin.pos.push(x,sample(x,z)+lift,z);bin.colors.push(color.r,color.g,color.b);
    bin.uv.push(wa*a[2]+wb*b[2]+wc*c[2],wa*a[3]+wb*b[3]+wc*c[3]);
   }
  }
  for(const piece of coverage.claim([a,b,c])){
   if(drape?.split(piece,cell=>{
    for(let i=1;i+1<cell.length;i++)emit(cell[0],cell[i],cell[i+1],drape.height);
   }))continue;
   for(let i=1;i+1<piece.length;i++)emit(piece[0],piece[i],piece[i+1],height);
  }
 }
 for(const road of roads){
  const w=promenadeWidth(road),edge=Math.min(.16,w*.12);
  const units=unitPavers.has(road.tags.surface);
  const tint=0xb58a77; // muted warm red/brown brick, photo reference
  // Remove duplicate nodes before densification; preserve actual endpoints.
  const p=[];
  for(const q of road.points)if(!p.length||Math.hypot(q[0]-p.at(-1)[0],q[1]-p.at(-1)[1])>.001)p.push(q);
  if(p.length<2)continue;
  const rows=[[...p[0],0]];let distance=0;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),n=Math.ceil(len/2);
   for(let j=1;j<=n;j++)rows.push([a[0]+dx*j/n,a[1]+dz*j/n,distance+len*j/n]);
   distance+=len;
  }
  // Unit segment normals prevent unequal-length segments from narrowing
  // a corner. Limit mitres to twice the half-width at acute turns.
  // UV distance remains in local metres, independent of DEM subdivision.
  const sections=rows.map((a,i)=>{
   const prev=rows[Math.max(0,i-1)],next=rows[Math.min(rows.length-1,i+1)];
   const normal=(p,q)=>{const dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz);return l>.001?[-dz/l,dx/l]:null};
   const incoming=normal(prev,a),outgoing=normal(a,next);
   const n=incoming||outgoing||[0,1],m=outgoing||n;
   const sx=n[0]+m[0],sz=n[1]+m[1],len=Math.hypot(sx,sz);
   const nx=len>.001?sx/len:m[0],nz=len>.001?sz/len:m[1];
   const scale=Math.min(2,1/Math.max(.5,nx*m[0]+nz*m[1]));
   return [-w/2,-w/2+edge,w/2-edge,w/2].map((off,j)=>[a[0]+nx*off*scale,a[1]+nz*off*scale,off/.24,a[2]/.24,j===0||j===3?.055:.065]);
  });
  for(let i=1;i<sections.length;i++)for(let j=0;j<3;j++){
   let a=sections[i-1][j],b=sections[i-1][j+1],c=sections[i][j],d=sections[i][j+1];
   const t=j===1?tint:0xa78b7b;
   if(j!==1){
    // The soldier course runs across the narrow border, not along the
    // running-bond field. UVs remain continuous through DEM clipping.
    const border=(p,v)=>[p[0],p[1],p[3]*2,v,p[4]];
    [a,b,c,d]=[border(a,0),border(b,1),border(c,0),border(d,1)];
   }
   const kind=j===1&&units?1:0;
   // +Z points south: use upward-facing winding.
   pending.push([a,b,c,t,kind],[b,d,c,t,kind]);
  }
 }
 // Stable field-first order; retain source-way ordering inside each class.
 pending.sort((a,b)=>b[4]-a[4]);for(const item of pending)tri(...item);
 const g=new T.BufferGeometry();g.userData.clippedOverlapTriangles=coverage.overlaps;
 g.setAttribute('position',new T.Float32BufferAttribute(bins.flatMap(b=>b.pos),3));
 g.setAttribute('color',new T.Float32BufferAttribute(bins.flatMap(b=>b.colors),3));
 g.setAttribute('uv',new T.Float32BufferAttribute(bins.flatMap(b=>b.uv),2));
 let offset=0;bins.forEach((b,i)=>{const n=b.pos.length/3;if(n)g.addGroup(offset,n,i);offset+=n});
 g.computeVertexNormals();if(offset)g.computeBoundingSphere();return g;
}

/** Integration owner: replace the one shared buildStreets call with this
 * adapter in mapped mode; the original world and collision data stay intact.
 * No DEM or no valid paths => use the original renderer unchanged.
 */
export function buildQuadStreets(T,scene,world,height,groundGeometry,buildStreets){
 const drape=quadDrape(groundGeometry);
 const {remaining,pavers}=partitionQuadRoads(world);
 const fallback=()=>({streets:buildStreets(T,scene,world.roads,height),quadPavedWays:0,mesh:null});
 if(!drape||!pavers.length||pavers.some(r=>r.points.some(([x,z])=>{
  const margin=promenadeWidth(r);
  return !drape.contains(x-margin,z-margin)||!drape.contains(x+margin,z+margin);
 })))return fallback();
 const g=quadPavingGeometry(T,pavers,height,groundGeometry);
 if(!g.attributes.position.count){g.dispose();return fallback();}
 const brickMaterial=(pixels)=>{
  const map=new T.DataTexture(pixels,64,64);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide,map,bumpMap:map,bumpScale:.003});
 };
 const plain=brickMaterial(quadBorderPixels());
 const units=brickMaterial(quadPaverPixels());
 const mesh=new T.Mesh(g,[plain,units]);mesh.name='Quad mapped brick paths';
 mesh.userData.osmWayIds=pavers.map(r=>r.id);
 const streets=buildStreets(T,scene,remaining,height);
 scene.add(mesh);
 return {streets,quadPavedWays:pavers.length,mesh};
}
