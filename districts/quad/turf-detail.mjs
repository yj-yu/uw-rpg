// KAIST campus-planting.js (blob 5d69dc1e42a431b5d8ba34b53b29396334097ca5)
// wraps procedural foliage detail at both texture edges. SNU textures.js
// (blob 92d0a248717248a8267ed92c13c4f032dbdd2d0a) also uses repeating grass tiles.
// Independent periodic formulation of UW's existing two-wave grass pattern;
// Keep the existing blade scale; no upstream pixels are copied.
// Reuse the authorized SNU gdN noise already ported in lawn-tint.mjs.
import {quadGroundNoise} from './lawn-tint.mjs';
export function turfBlade(x, y, size = 128) {
  const step = 2 * Math.PI / size;
  // Locally bend the repetitive blade bands instead of adding another
  // texture. Integer lattice periods preserve both tile seams. The phase
  // variation is an artistic estimate, not measured Quad turf imagery.
  const a = 1.8 * (quadGroundNoise(4*x/size+1.7,4*y/size+2.3,4)-.5);
  const b = 1.4 * (quadGroundNoise(8*x/size+3.1,8*y/size+5.7,8)-.5);
  return Math.sin(step * (12 * x + 43 * y) + a) *
    Math.sin(step * (3 * x + 14 * y) + b);
}
