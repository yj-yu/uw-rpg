// Visual-only contact with the existing Quad overlays, never a physics height.
// The point-in-ring test is directly adapted from maintainer-authorized
// KAIST campus-planting.js (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5); no donor geography.
// Keep these offsets in sync with the actual Quad ground mesh; they are
// rendering depth biases, not surveyed Seattle curb heights.
export const QUAD_LAWN_BIAS=.075;
export const QUAD_WALK_BIAS=.123;

function contains(x,z,p) {
  let yes=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[j],b=p[i];
    // Include a shared edge in the higher overlay, even at a polygon seam.
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len>0 && Math.abs(dx*(z-a[1])-dz*(x-a[0]))<=1e-7*len &&
      x>=Math.min(a[0],b[0])-1e-7 && x<=Math.max(a[0],b[0])+1e-7 &&
      z>=Math.min(a[1],b[1])-1e-7 && z<=Math.max(a[1],b[1])+1e-7)return true;
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}

// Index existing mapped rings once, not on every petal frame. The 8 m
// bucket size is only a lookup acceleration; it never changes a boundary.
export function quadPetalSurface(height,lawns,walks) {
  const buckets=new Map(),cell=8,eps=1e-7;
  let minI=Infinity,maxI=-Infinity,minJ=Infinity,maxJ=-Infinity;
  const key=(i,j)=>i+','+j;
  for(const [rings,bias] of [[walks,QUAD_WALK_BIAS],[lawns,QUAD_LAWN_BIAS]]){
    for(const ring of rings){
      const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
      const minX=Math.min(...xs)-eps,maxX=Math.max(...xs)+eps;
      const minZ=Math.min(...zs)-eps,maxZ=Math.max(...zs)+eps;
      // Cache the authorized KAIST edge projection inputs once per static ring.
      // The bounding box rejects distant edges without touching the DEM.
      const edges=ring.map((b,k)=>{
        const a=ring[(k+ring.length-1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1];
        return {a,dx,dz,length:Math.hypot(dx,dz),denominator:dx*dx+dz*dz||1,
          minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),
          minZ:Math.min(a[1],b[1]),maxZ:Math.max(a[1],b[1])};
      });
      const item={ring,edges,bias,minX,maxX,minZ,maxZ};
      minI=Math.min(minI,Math.floor(minX/cell));maxI=Math.max(maxI,Math.floor(maxX/cell));
      minJ=Math.min(minJ,Math.floor(minZ/cell));maxJ=Math.max(maxJ,Math.floor(maxZ/cell));
      for(let i=Math.floor(minX/cell);i<=Math.floor(maxX/cell);i++)
        for(let j=Math.floor(minZ/cell);j<=Math.floor(maxZ/cell);j++){
          const k=key(i,j);
          if(!buckets.has(k))buckets.set(k,[]);
          buckets.get(k).push(item);
        }
    }
  }
  const surface=(x,z)=>{
    if(!Number.isFinite(x)||!Number.isFinite(z))return NaN;
    const base=height(x,z);
    if(!Number.isFinite(base))return base;
    const items=buckets.get(key(Math.floor(x/cell),Math.floor(z/cell)));
    if(items)for(const {ring,bias,minX,maxX,minZ,maxZ} of items){
      if(x>=minX&&x<=maxX&&z>=minZ&&z<=maxZ&&contains(x,z,ring))return base+bias;
    }
    return base;
  };
  // Conservative maximum visual step above the bare DEM. The petal pose
  // uses this only to decide when its existing radius samples are needed.
  surface.maxOverlayRise=walks.length?QUAD_WALK_BIAS:lawns.length?QUAD_LAWN_BIAS:0;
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
    const i0=Math.max(minI,Math.floor((x-radius)/cell)),i1=Math.min(maxI,Math.floor((x+radius)/cell));
    const j0=Math.max(minJ,Math.floor((z-radius)/cell)),j1=Math.min(maxJ,Math.floor((z+radius)/cell));
    for(let i=i0;i<=i1;i++)
      for(let j=j0;j<=j1;j++){
        for(const item of buckets.get(key(i,j))??[]){
          if(seen.has(item))continue;
          seen.add(item);
          const {ring,edges,bias,minX,maxX,minZ,maxZ}=item;
          if(x+radius<minX||x-radius>maxX||z+radius<minZ||z-radius>maxZ)continue;
          if(contains(x,z,ring))top=Math.max(top,height(x,z)+bias);
          for(const edge of edges){
            if(x+radius+eps<edge.minX||x-radius-eps>edge.maxX||
              z+radius+eps<edge.minZ||z-radius-eps>edge.maxZ)continue;
            const {a,dx,dz,length,denominator}=edge;
            const u=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/denominator));
            const px=a[0]+u*dx,pz=a[1]+u*dz;
            if(Math.hypot(x-px,z-pz)>radius+eps)continue;
            top=Math.max(top,height(px,pz)+bias);
            // KAIST's closest-point projection locates the contacted edge,
            // but on a slope the closest point is not necessarily the highest.
            // Sample both ends of the segment portion inside the card radius.
            // The Seattle DEM still supplies every elevation; this is only
            // a visual estimate across a possible terrain-triangle seam.
            if(length>0){
              const along=((x-a[0])*dx+(z-a[1])*dz)/length;
              const perpendicular=Math.abs((x-a[0])*dz-(z-a[1])*dx)/length;
              const half=Math.sqrt(Math.max(0,radius*radius-perpendicular*perpendicular));
              for(const t of [Math.max(0,(along-half)/length),Math.min(1,(along+half)/length)]){
                if(t>=0&&t<=1)top=Math.max(top,height(a[0]+t*dx,a[1]+t*dz)+bias);
              }
            }
          }
        }
      }
    return top;
  };
  return surface;
}
