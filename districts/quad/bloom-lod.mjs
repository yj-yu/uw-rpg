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

export function createQuadBloomLOD(T, mesh, treeSectorLOD) {
  const far = new T.PlaneGeometry(1, 1);
  // Match the mean local depth of the live curved spray instead of snapping
  // every distant card to z=0. Instance transforms and UVs stay unchanged.
  const position = mesh.geometry?.getAttribute?.('position');
  if (position?.count > 0) {
    let depth = 0;
    for (let i = 0; i < position.count; i++) depth += position.getZ(i);
    depth /= position.count;
    if (Number.isFinite(depth)) far.translate(0, 0, depth);
  }
  copyBloomCornerNormals(mesh.geometry, far);
  return treeSectorLOD(T, mesh, far);
}
