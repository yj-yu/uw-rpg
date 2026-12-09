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
  for (let i=0; i<pos.count; i++) {
    const u=Math.max(0,Math.min(nx,(pos.getX(i)-x0)/dx));
    const v=Math.max(0,Math.min(nz,(pos.getZ(i)-z0)/dz));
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
    out[3*i]=x/length; out[3*i+1]=y/length; out[3*i+2]=z/length;
  }
  geometry.setAttribute('normal',new T.BufferAttribute(out,3));
  return true;
}
