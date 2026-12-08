// Keep the live curved blossom cards at pedestrian distance. At distance the
// existing KAIST-derived UW treeSectorLOD shares the exact same transforms,
// material and instance colors with a two-triangle card (same UV footprint).
// Donor: systems/landcover.js; KAIST campus-planting.js blob
// 5d69dc1e42a431b5d8ba34b53b29396334097ca5 (maintainer-authorized).
export function createQuadBloomLOD(T, mesh, treeSectorLOD) {
  return treeSectorLOD(T, mesh, new T.PlaneGeometry(1, 1));
}
