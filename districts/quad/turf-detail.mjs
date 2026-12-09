// KAIST campus-planting.js (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5)
// wraps procedural foliage detail at both texture edges. SNU textures.js
// (blob 92d0a248717248a8267ed92c13c4f032dbdd2d0a) also uses repeating grass tiles.
// Independent periodic formulation of UW's existing two-wave grass pattern;
// no upstream pixels or source code are copied. Keep the existing blade scale.
export function turfBlade(x, y, size = 128) {
  const step = 2 * Math.PI / size;
  return Math.sin(step * (12 * x + 43 * y)) *
    Math.sin(step * (3 * x + 14 * y));
}
