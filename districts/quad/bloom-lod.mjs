// Keep the live curved blossom cards at pedestrian distance. At distance the
// existing KAIST-derived UW treeSectorLOD shares the exact same transforms,
// material and instance colors with a two-triangle card (same UV footprint).
// Donor: systems/landcover.js; KAIST campus-planting.js blob
// 5d69dc1e42a431b5d8ba34b53b29396334097ca5 (maintainer-authorized).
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
  return treeSectorLOD(T, mesh, far);
}
