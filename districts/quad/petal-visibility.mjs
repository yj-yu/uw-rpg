// Adapt the per-position camera-distance culling used by SNU RPG details.js
//
// The UW grove is a single instanced effect, so retain it when ANY mapped
// tree is within the existing distance limit; never depend on OSM node order.
export function petalGroveVisible(trees, view, range = 220) {
  return trees.some(({point: [x, z]}) =>
    Math.hypot(view.x - x, view.z - z) < range);
}
