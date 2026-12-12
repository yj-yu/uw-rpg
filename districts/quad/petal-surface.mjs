// Visual-only contact with the existing Quad overlays, never a physics height.
// The point-in-ring test is directly adapted from maintainer-authorized
// KAIST campus-planting.js (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5); no donor geography.
// Keep these offsets in sync with the actual Quad ground mesh; they are
// rendering depth biases, not surveyed Seattle curb heights.
export const QUAD_LAWN_BIAS=.075;
export const QUAD_WALK_BIAS=.123;

// Reuse the static KAIST-derived edge projection inputs for the live
// point-in-ring test. No change to mapped boundaries or seam tolerance.
function contains(x,z,edges) {
  let yes=false;
  for(const {a,b,dx,dz,length,minX,maxX,minZ,maxZ} of edges){
    if(length>0 && Math.abs(dx*(z-a[1])-dz*(x-a[0]))<=1e-7*length &&
      x>=minX-1e-7 && x<=maxX+1e-7 &&
      z>=minZ-1e-7 && z<=maxZ+1e-7)return true;
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}

// Reuse the translated signed-area check in the KAIST-derived Quad walk
// clipper (campus-surface-mesh.js, blob 3586ccb62d9d28436bc0ba0078d309ef1946ca07).
// The cell ceiling guards the visual index, not the Seattle map or DEM.
function contactRingBounds(ring,cell,eps) {
  if(!Array.isArray(ring)||ring.length<3)return null;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const p of ring){
    if(!Array.isArray(p)||p.length!==2||!Number.isFinite(p[0])||!Number.isFinite(p[1]))return null;
    minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);
    minZ=Math.min(minZ,p[1]);maxZ=Math.max(maxZ,p[1]);
  }
  minX-=eps;maxX+=eps;minZ-=eps;maxZ+=eps;
  const i0=Math.floor(minX/cell),i1=Math.floor(maxX/cell);
  const j0=Math.floor(minZ/cell),j1=Math.floor(maxZ/cell);
  if(![i0,i1,j0,j1].every(Number.isSafeInteger)||
    (i1-i0+1)*(j1-j0+1)>4096)return null;
  const a=ring[0];
  let twiceArea=0;
  for(let i=1;i+1<ring.length;i++)
    twiceArea+=(ring[i][0]-a[0])*(ring[i+1][1]-a[1])-
      (ring[i][1]-a[1])*(ring[i+1][0]-a[0]);
  if(!Number.isFinite(twiceArea)||Math.abs(twiceArea)<=1e-10)return null;
  return {minX,maxX,minZ,maxZ,i0,i1,j0,j1};
}

// Avoid scanning empty cells between distant rings for an oversized query.
function* occupiedItems(buckets,i0,i1,j0,j1,key){
  if((i1-i0+1)*(j1-j0+1)>buckets.size){
    for(const [k,items] of buckets){
      const [i,j]=k.split(',').map(Number);
      if(i>=i0&&i<=i1&&j>=j0&&j<=j1)yield items;
    }
  }else{
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)
      yield buckets.get(key(i,j))??[];
  }
}

// Index existing mapped rings once, not on every petal frame. The 8 m
// bucket size is only a lookup acceleration; it never changes a boundary.
export function quadPetalSurface(height,lawns,walks) {
  const buckets=new Map(),cell=8,eps=1e-7;
  let minI=Infinity,maxI=-Infinity,minJ=Infinity,maxJ=-Infinity,maxOverlayRise=0;
  const key=(i,j)=>i+','+j;
  for(const [rings,bias] of [[walks,QUAD_WALK_BIAS],[lawns,QUAD_LAWN_BIAS]]){
    for(const ring of rings){
      const bounds=contactRingBounds(ring,cell,eps);
      if(!bounds)continue;
      const {minX,maxX,minZ,maxZ,i0,i1,j0,j1}=bounds;
      maxOverlayRise=Math.max(maxOverlayRise,bias);
      // Cache the authorized KAIST edge projection inputs once per static ring.
      // The bounding box rejects distant edges without touching the DEM.
      const edges=ring.map((b,k)=>{
        const a=ring[(k+ring.length-1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1];
        return {a,b,dx,dz,length:Math.hypot(dx,dz),denominator:dx*dx+dz*dz||1,
          minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),
          minZ:Math.min(a[1],b[1]),maxZ:Math.max(a[1],b[1])};
      });
      const item={edges,bias,minX,maxX,minZ,maxZ};
      minI=Math.min(minI,i0);maxI=Math.max(maxI,i1);
      minJ=Math.min(minJ,j0);maxJ=Math.max(maxJ,j1);
      for(let i=i0;i<=i1;i++)
        for(let j=j0;j<=j1;j++){
          const k=key(i,j);
          if(!buckets.has(k))buckets.set(k,[]);
          buckets.get(k).push(item);
        }
    }
  }
  const surface=(x,z)=>{
    if(!Number.isFinite(x)||!Number.isFinite(z))return NaN;
    const base=height(x,z);
    if(!Number.isFinite(base))return NaN;
    const items=buckets.get(key(Math.floor(x/cell),Math.floor(z/cell)));
    if(items)for(const {edges,bias,minX,maxX,minZ,maxZ} of items){
      if(x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ&&contains(x,z,edges))return base+bias;
    }
    return base;
  };
  // Conservative maximum visual step above the bare DEM. The petal pose
  // uses this only to decide when its existing radius samples are needed.
  surface.maxOverlayRise=maxOverlayRise;
  // A narrow corner or small paved island may lie inside the card radius
  // without covering any of the eight fixed perimeter samples. Use the
  // same clamped segment projection as KAIST campus-planting.js
  // (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5), against the actual
  // mapped rings already indexed above. Keep the DEM sampler authoritative.
  surface.overlayContact=(x,z,radius)=>{
    // A malformed pose must not enter an unbounded bucket loop. Clamp to
    // the occupied Quad extent even for a finite but enormous radius.
    if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(radius)||radius<0)return NaN;
    let top=-Infinity;
    const seen=new Set();
    // The same mapped vertex can belong to several clipped walk fragments
    // (or both ends of a closed lawn ring). Seattle's terrain sampler is
    // static for the loaded scene. Share exact-coordinate reads only within
    // this contact query; never quantize coordinates or cache across frames.
    const samples=new Map();
    const sample=(px,pz)=>{
      const k=px+','+pz;
      if(!samples.has(k)){
        const value=height(px,pz);
        samples.set(k,Number.isFinite(value)?value:NaN);
      }
      return samples.get(k);
    };
    const i0=Math.max(minI,Math.floor((x-radius)/cell)),i1=Math.min(maxI,Math.floor((x+radius)/cell));
    const j0=Math.max(minJ,Math.floor((z-radius)/cell)),j1=Math.min(maxJ,Math.floor((z+radius)/cell));
    for(const items of occupiedItems(buckets,i0,i1,j0,j1,key)){
        for(const item of items){
          if(seen.has(item))continue;
          seen.add(item);
          const {edges,bias,minX,maxX,minZ,maxZ}=item;
          if(x+radius<minX||x-radius>maxX||z+radius<minZ||z-radius>maxZ)continue;
          if(contains(x,z,edges))top=Math.max(top,sample(x,z)+bias);
          for(const edge of edges){
            if(x+radius+eps<edge.minX||x-radius-eps>edge.maxX||
              z+radius+eps<edge.minZ||z-radius-eps>edge.maxZ)continue;
            const {a,dx,dz,length,denominator}=edge;
            const u=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/denominator));
            const px=a[0]+u*dx,pz=a[1]+u*dz;
            if(Math.hypot(x-px,z-pz)>radius+eps)continue;
            top=Math.max(top,sample(px,pz)+bias);
            // KAIST's closest-point projection locates the contacted edge,
            // but on a slope the closest point is not necessarily the highest.
            // Sample both ends of the segment portion inside the card radius.
            // The Seattle DEM still supplies every elevation; this is only
            // a visual estimate across a possible terrain-triangle seam.
            if(length>0){
              const along=((x-a[0])*dx+(z-a[1])*dz)/length;
              const perpendicular=Math.abs((x-a[0])*dz-(z-a[1])*dx)/length;
              const half=Math.sqrt(Math.max(0,radius*radius-perpendicular*perpendicular));
              const start=Math.max(0,(along-half)/length),end=Math.min(1,(along+half)/length);
              // A contact interval can cross a Seattle DEM triangle seam.
              // Retain the KAIST projection and endpoint checks; sample
              // between the projection and each endpoint to catch an
              // interior ridge missed by endpoint-only sampling. This is
              // a local approximation, not an exact DEM triangle traversal.
              if(start<=end){
                for(const t of new Set([start,(start+u)*.5,(u+end)*.5,end])){
                  if(t>=0&&t<=1&&t!==u)top=Math.max(top,sample(a[0]+t*dx,a[1]+t*dz)+bias);
                }
              }
            }
          }
        }
      }
    return top;
  };
  return surface;
}
