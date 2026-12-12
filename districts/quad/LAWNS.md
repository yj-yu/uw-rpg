# Quad mapped lawns

Visual reference: [Joe Mabel, U Wash Quad cherry blossoms 05](https://commons.wikimedia.org/wiki/File:U_Wash_Quad_cherry_blossoms_05.jpg), 2007-03-31, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Reviewed the 960x720 JPEG: short green turf, visible lawn boundaries adjacent to brick paths, and no continuous raised curb. GPS/heading absent; no copied pixels, surveyed grass height, new tree positions, or invented walls. No Mapillary JPEG was available.

The real OSM park way 253552729 encloses individually mapped grass polygons. The generic renderer draws both at +45 mm, creating coplanar overlap. This adapter replaces fully contained grass polygons with one textured DEM-draped mesh and omits the redundant park render surface, not the park data. Straddling or unrelated areas retain their original renderer. Existing buildings, road coordinates, collision, tree data and terrain remain unchanged. Reuses UW systems/landcover.js drapeTriangles and the authorized KAIST clipping algorithm (upstream campus-surface-mesh.js blob 4c60c67544ac3da492a296d1144c86561896028e); the seeded texture pattern follows UW systems/streets.js. SNU trail-surfaces.js and nature-kit.js were reviewed; no Seoul coordinates, SNU imagery or assets copied.

Integration owner: import buildQuadLandcover from './districts/quad/lawns.mjs' and replace the mapped addLandcover call with:

```js
const quadLandcover=buildQuadLandcover(THREE,scene,data,height,blocked,terrain?.ground.geometry,addLandcover);
landcoverStats=quadLandcover.landcover;
```

No shared startup edits here. No DEM or invalid area: original renderer receives unmodified world. Keep this adapter separate from PR #24 (trees) and #42 (paths).

Verification: actual world blob 8fbdced6341ee4fbaec95b0274edac3ab9a46336, DEM blob 9bef8f9ab233428dc3747e3715f9194958e43afa and KAIST's MIT Three.js r160 UMD build. Executed the test body with repository code and exact DEM grid interface: 27 lawns, 3501 triangles, 3526 assertion evaluations (including per-triangle winding), maximum centroid residual 0.0000026334256605781148 m, 0 mapped tree nodes and 0 tree rows. No browser WebGL or Pages startup verified (network DNS/Pages unavailable). Run node districts/quad/lawns.test.mjs with three@0.160.1 during integration.
