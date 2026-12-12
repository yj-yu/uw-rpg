// Match the shared KAIST-derived Seattle terrain triangle split instead of
// averaging the independently clipped Quad lawn/path faces. The grid layout
// follows systems/terrain.js triangleHeight and KAIST campus-surface-mesh.js
// (blob 3586ccb62d9d28436bc0ba0078d309ef1946ca07). Read the existing rendered
// normals; never change the DEM, elevation offsets, UVs or collision.
export function applyQuadGroundNormals(T, geometry, ground) {
  const p = ground?.attributes?.position, n = ground?.attributes?.normal;
  const pos = geometry.attributes.position;
  const nx = ground?.parameters?.widthSegments, nz = ground?.parameters?.heightSegments;
  if (!p || !n || !Number.isInteger(nx) || !Number.isInteger(nz) ||
      nx < 1 || nz < 1 || p.count !== (nx+1)*(nz+1) || n.count !== p.count) return false;
  const x0 = p.getX(0), z0 = p.getZ(0);
  const dx = (p.getX(p.count-1)-x0)/nx, dz = (p.getZ(p.count-1)-z0)/nz;
  if (!(dx > 0 && dz > 0 && Number.isFinite(dx) && Number.isFinite(dz))) return false;
  const out = new Float32Array(pos.count*3);
  const stride = nx+1;
  // KAIST campus-surface-mesh emits separate clipped faces, so their
  // shared vertices can repeat in the overlay buffer. Reuse the exact
  // XZ sample within this call, without snapping or welding geometry.
  const samples = new Map();
  for (let i=0; i<pos.count; i++) {
    const px=pos.getX(i), pz=pos.getZ(i);
    // Infinity would otherwise clamp to an edge and silently receive an
    // unrelated normal. Preserve the caller's fallback normal buffer.
    if (!Number.isFinite(px) || !Number.isFinite(pz)) return false;
    let column=samples.get(px);
    if (!column) samples.set(px,column=new Map());
    const cached=column.get(pz);
    if (cached) { out.set(cached,3*i); continue; }
    const u=Math.max(0,Math.min(nx,(px-x0)/dx));
    const v=Math.max(0,Math.min(nz,(pz-z0)/dz));
    const col=Math.min(nx-1,Math.floor(u)), row=Math.min(nz-1,Math.floor(v));
    const a=u-col, b=v-row, nw=row*stride+col;
    const ne=nw+1, sw=nw+stride, se=sw+1;
    // Same NW–NE–SW / SE–SW–NE barycentric interpolation as triangleHeight.
    const sample = read => a+b<=1
      ? read(nw)*(1-a-b)+read(ne)*a+read(sw)*b
      : read(se)*(a+b-1)+read(sw)*(1-a)+read(ne)*(1-b);
    const x=sample(k=>n.getX(k)), y=sample(k=>n.getY(k)), z=sample(k=>n.getZ(k));
    const length=Math.hypot(x,y,z);
    if (!(length>0 && Number.isFinite(length))) return false;
    const normal=[x/length,y/length,z/length];
    column.set(pz,normal);
    out.set(normal,3*i);
  }
  geometry.setAttribute('normal',new T.BufferAttribute(out,3));
  return true;
}

// Stage all heights before publishing a Quad overlay. Reuse the exact XZ
// cache pattern in applyQuadGroundNormals and the existing Seattle sampler;
// do not quantize, flatten or replace the shared KAIST-derived DEM.
// Float32 validation matters because Three's position buffer uses Float32.
export function stageQuadGroundHeights(pos,height,bias) {
  if(!Number.isFinite(bias))return null;
  const out=new Float32Array(pos.count);
  const samples=new Map();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    if(!Number.isFinite(x)||!Number.isFinite(z))return null;
    let column=samples.get(x);
    if(!column)samples.set(x,column=new Map());
    if(!column.has(z)){
      // Reject missing/non-numeric DEM samples before JS addition can coerce them.
      const elevation=height(x,z);
      if(!Number.isFinite(elevation))return null;
      const y=Math.fround(elevation+bias);
      if(!Number.isFinite(y))return null;
      column.set(z,y);
    }
    out[i]=column.get(z);
  }
  return out;
}
