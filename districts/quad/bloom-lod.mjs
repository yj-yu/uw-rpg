// Keep the live curved blossom cards at pedestrian distance. At distance the
// existing KAIST-derived UW treeSectorLOD shares the exact same transforms,
// material and instance colors with a two-triangle card (same UV footprint).
// Donor: systems/landcover.js; KAIST campus-planting.js blob
// 5d69dc1e42a431b5d8ba34b53b29396334097ca5 (maintainer-authorized).
// Retain the smooth spray's lighting at the four UV corners on the distant
// two-triangle card. This adapts the existing KAIST-derived LOD, not its
// geometry or Seattle placement. Match UVs instead of assuming vertex order.
export function copyBloomCornerNormals(source, far) {
  const uv = source?.getAttribute?.('uv'), normal = source?.getAttribute?.('normal');
  const targetUV = far.getAttribute?.('uv'), targetNormal = far.getAttribute?.('normal');
  if (!uv || !normal || !targetUV || !targetNormal || uv.count !== normal.count ||
      targetUV.count !== 4 || targetNormal.count !== 4) return false;
  const corners = [];
  for (let i = 0; i < targetUV.count; i++) {
    let match = -1;
    for (let j = 0; j < uv.count; j++) {
      if (Math.abs(uv.getX(j)-targetUV.getX(i)) < 1e-6 &&
          Math.abs(uv.getY(j)-targetUV.getY(i)) < 1e-6) { match = j; break; }
    }
    if (match < 0) return false;
    const x = normal.getX(match), y = normal.getY(match), z = normal.getZ(match);
    const length = Math.hypot(x,y,z);
    if (!Number.isFinite(length) || length < 1e-8) return false;
    corners.push([x/length,y/length,z/length]);
  }
  // Do not leave a partially updated normal buffer if a corner was missing.
  corners.forEach((n,i) => targetNormal.setXYZ(i,...n));
  targetNormal.needsUpdate = true;
  return true;
}

// The flat card represents the projected XY footprint of the live spray.
// Integrate depth over its actual indexed triangles, not over the vertex
// list: the latter overweights boundary vertices and changes with tessellation.
// Non-indexed Three.js triangle lists use the same area weighting. Keep the
// vertex mean only for legacy adapters without a complete triangle list.
export function projectedBloomDepth(geometry) {
  const p = geometry?.getAttribute?.('position'), index = geometry?.getIndex?.();
  if (!p?.count) return NaN;
  let total = 0, weighted = 0;
  const triangleCount = index?.count ?? (p.getX && p.getY ? p.count : 0);
  const vertexAt = i => index ? index.getX(i) : i;
  if (triangleCount > 0 && triangleCount % 3 === 0) {
    for (let i = 0; i < triangleCount; i += 3) {
      const a = vertexAt(i), b = vertexAt(i+1), c = vertexAt(i+2);
      if (![a,b,c].every(j=>Number.isInteger(j) && j>=0 && j<p.count)) return NaN;
      const ax=p.getX(a), ay=p.getY(a);
      const area = Math.abs((p.getX(b)-ax)*(p.getY(c)-ay) -
        (p.getX(c)-ax)*(p.getY(b)-ay));
      const depth = (p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
      if (!Number.isFinite(area) || !Number.isFinite(depth)) return NaN;
      total += area; weighted += area*depth;
    }
    if (total>0) return weighted/total;
  }
  let depth=0;
  for (let i=0;i<p.count;i++) depth+=p.getZ(i);
  return depth/p.count;
}

// Match the depth of visible Yoshino cutout texels, rather than the full
// square including transparent corners. Reuse the existing alphaTest and
// KAIST-derived sector LOD. The near mesh, texture and instances stay intact.
// flowering-cherry.js uses an unflipped RGBA DataTexture with identity UVs.
// Pixel-center coverage approximates the GPU's filtered alpha.
function visibleBloomMoments(geometry, material) {
  const p=geometry?.getAttribute?.('position'), uv=geometry?.getAttribute?.('uv');
  const index=geometry?.getIndex?.(), map=material?.map;
  const {data,width,height}=map?.image??{}, cutoff=material?.alphaTest;
  if(!p || !uv || uv.count!==p.count || !index?.count || index.count%3 ||
     map?.flipY===true || !Number.isInteger(width) || !Number.isInteger(height) ||
     width<1 || height<1 || width*height>262144 || data?.length!==width*height*4 ||
     !Number.isFinite(cutoff) || cutoff<=0 || cutoff>1)return NaN;
  const faces=[];
  for(let i=0;i<index.count;i+=3){
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    if(ids.some(j=>!Number.isInteger(j)||j<0||j>=p.count))return NaN;
    const [a,b,c]=ids.map(j=>[uv.getX(j),uv.getY(j),p.getZ(j)]);
    if(![...a,...b,...c].every(Number.isFinite))return NaN;
    const bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1];
    const det=bx*cy-by*cx;
    if(Math.abs(det)>1e-12){
      // KAIST campus-planting.js uses a static bounds test before its
      // geometric predicates. Keep triangle order and barycentric tolerance:
      // a UV sample on a shared edge must still select the first face.
      const minU=Math.min(a[0],b[0],c[0]),maxU=Math.max(a[0],b[0],c[0]);
      const minV=Math.min(a[1],b[1],c[1]),maxV=Math.max(a[1],b[1],c[1]);
      const padU=3e-9*(maxU-minU)+1e-12,padV=3e-9*(maxV-minV)+1e-12;
      faces.push({a,b,c,bx,by,cx,cy,det,minU:minU-padU,maxU:maxU+padU,
        minV:minV-padV,maxV:maxV+padV});
    }
  }
  let sum=0,count=0,sx=0,sy=0,sxx=0,syy=0,sxy=0,sxz=0,syz=0;
  let identityXY=true;
  for(let j=0;j<p.count;j++) {
    if(Math.abs(p.getX(j)-(uv.getX(j)-.5))>1e-6 ||
       Math.abs(p.getY(j)-(uv.getY(j)-.5))>1e-6) identityXY=false;
  }
  for(let y=0;y<height;y++){
    const v=(y+.5)/height;
    // The same UV scanline is shared by every pixel. Reject unrelated
    // triangles once per row; the final barycentric test remains exact.
    const rowFaces=faces.filter(f=>v>=f.minV&&v<=f.maxV);
    for(let x=0;x<width;x++){
    if(data[4*(y*width+x)+3]/255<cutoff)continue;
    const u=(x+.5)/width;
    for(const {a,b,c,bx,by,cx,cy,det,minU,maxU} of rowFaces){
      if(u<minU||u>maxU)continue;
      const dx=u-a[0],dy=v-a[1];
      const s=(dx*cy-dy*cx)/det,t=(bx*dy-by*dx)/det;
      if(s< -1e-9||t< -1e-9||s+t>1+1e-9)continue;
      const depth=a[2]*(1-s-t)+b[2]*s+c[2]*t;
      const px=u-.5,py=v-.5;
      sum+=depth; sx+=px; sy+=py;
      sxx+=px*px; syy+=py*py; sxy+=px*py;
      sxz+=px*depth; syz+=py*depth;
      count++;
      break; // Shared triangle edges are counted only once.
    }
  }
  }
  return count?{count,sum,sx,sy,sxx,syy,sxy,sxz,syz,identityXY}:null;
}

export function visibleBloomDepth(geometry,material) {
  const m=visibleBloomMoments(geometry,material);
  return m ? m.sum/m.count : NaN;
}

// Fit the same two-triangle distant card to the visible near-spray depth.
// A tilted plane reduces the local depth jump of asymmetric flower clusters
// without adding vertices or changing the shared KAIST instance transforms.
// This is an original UW visual approximation; only the live identity XY/UV
// contract supports it. Degenerate coverage retains the constant-depth card.
export function visibleBloomPlane(geometry,material) {
  const m=visibleBloomMoments(geometry,material);
  if(!m)return null;
  const {count,sum,sx,sy,sxx,syy,sxy,sxz,syz,identityXY}=m;
  const mean=sum/count;
  const fallback={depth:mean,dx:0,dy:0};
  if(!identityXY || count<3)return fallback;
  const xx=sxx-sx*sx/count,yy=syy-sy*sy/count,xy=sxy-sx*sy/count;
  const xz=sxz-sx*mean,yz=syz-sy*mean,det=xx*yy-xy*xy;
  if(!(det>1e-12*count*count))return fallback;
  const dx=(xz*yy-yz*xy)/det,dy=(yz*xx-xz*xy)/det;
  const depth=mean-(dx*sx+dy*sy)/count;
  // Reject pathological extrapolation from tiny isolated cutouts. The live
  // curved spray is shallow; steep slopes would enlarge the far silhouette.
  if(![depth,dx,dy].every(Number.isFinite)||Math.hypot(dx,dy)>.35)return fallback;
  // A fit over a partial alpha cutout may extrapolate beyond the actual
  // near spray at transparent corners. Keep the same KAIST sector LOD
  // and visible-depth centroid, but limit the tilt to the authored near
  // mesh depth envelope. This keeps distant geometry from protruding.
  const p=geometry.getAttribute('position');
  let lo=Infinity,hi=-Infinity;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i);
    if(!Number.isFinite(z))return fallback;
    lo=Math.min(lo,z);hi=Math.max(hi,z);
  }
  const cx=sx/count,cy=sy/count;
  let scale=1;
  for(const x of [-.5,.5])for(const y of [-.5,.5]){
    const offset=dx*(x-cx)+dy*(y-cy);
    if(offset>0)scale=Math.min(scale,(hi-mean)/offset);
    else if(offset<0)scale=Math.min(scale,(lo-mean)/offset);
  }
  scale=Math.max(0,Math.min(1,scale));
  return {depth:mean-scale*(dx*cx+dy*cy),dx:dx*scale,dy:dy*scale};
}

export function createQuadBloomLOD(T, mesh, treeSectorLOD) {
  const far = new T.PlaneGeometry(1, 1);
  const plane = visibleBloomPlane(mesh.geometry, mesh.material);
  const depth = plane?.depth ?? projectedBloomDepth(mesh.geometry);
  const p=far.getAttribute?.('position');
  if (plane && p?.count===4 && (plane.dx!==0 || plane.dy!==0)) {
    for(let i=0;i<p.count;i++)p.setZ(i,depth+plane.dx*p.getX(i)+plane.dy*p.getY(i));
    p.needsUpdate=true;
    far.computeBoundingBox?.();
    far.computeBoundingSphere?.();
  } else if (Number.isFinite(depth)) far.translate(0, 0, depth);
  // A tilted fallback card with missing source corner normals must not keep
  // the original flat plane's +Z normals. Reuse Three.js geometry normals
  // only when the curved source's lighting cannot be transferred atomically.
  // Valid live corner normals and the shared KAIST LOD remain unchanged.
  if (!copyBloomCornerNormals(mesh.geometry, far) && plane && p?.count===4 &&
      (plane.dx!==0 || plane.dy!==0)) far.computeVertexNormals?.();
  return treeSectorLOD(T, mesh, far);
}
