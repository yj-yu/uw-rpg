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
// Keep the previous vertex mean as a fallback for non-indexed legacy cards.
export function projectedBloomDepth(geometry) {
  const p = geometry?.getAttribute?.('position'), index = geometry?.getIndex?.();
  if (!p?.count) return NaN;
  let total = 0, weighted = 0;
  if (index?.count > 0 && index.count % 3 === 0) {
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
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

export function createQuadBloomLOD(T, mesh, treeSectorLOD) {
  const far = new T.PlaneGeometry(1, 1);
  const depth = projectedBloomDepth(mesh.geometry);
  if (Number.isFinite(depth)) far.translate(0, 0, depth);
  copyBloomCornerNormals(mesh.geometry, far);
  return treeSectorLOD(T, mesh, far);
}
