# Quad brick paths — 2026-12-02

[Joe Mabel, U Wash Quad cherry blossoms 05](https://commons.wikimedia.org/wiki/File:U_Wash_Quad_cherry_blossoms_05.jpg), photographed 2007-03-31, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The 960×720 JPEG was visually reviewed: warm muted brick paths, thin darker joints, grassy margins, mature dark trunks. GPS and heading are not supplied. The material is procedural, not copied pixels, and its unit scale/color are illustrative, not measurements. No Mapillary JPEG was available.

## Source and scope

Reuse the geometry and procedural joint texture algorithm from UW Village PR #35 at a7f792b482d2181baecf00c80f141f1e5c98f9f7; only Quad selection and material color differ. Use the already integrated authorized KAIST `terrainClip` from `systems/landcover.js` (original KAIST campus-surface-mesh.js blob 4c60c67544ac3da492a296d1144c86561896028e). Reuse the existing shared renderer for all unmatched streets. No copied Seoul/Daejeon coordinates, production endpoints, credentials, new tree sites, or modifications to Gothic models.

The allowlist targets 14 OSM footways tagged paving_stones in and connecting the Quad (IDs 30925083, 293139631, 293139632, 835345010, 835345011, 835345027, 835345028, 835345029, 30925129, 30925074, 343381955, 343612258, 30925025, 30922542), checked against the committed world at 8615b5b36ba2b269e0778da1a3a6acfbee055852. OSM centerlines and existing width defaults are preserved; the original world is not mutated. This is a visual brick surface, not a new collider, curb, retaining wall or surveyed path width. The replacement is draped over actual DEM triangles 65 mm above terrain; no flattening. One mesh, two material groups, no new draw calls per brick.

## Actual verification

Read complete world/terrain blobs directly: 9063 road ways, 0 individual tree nodes and 0 tree rows in the committed map; DEM 733×610 at ~4 m, NAVD88. **PR #24 cannot replace any tree in this snapshot**. Do not synthesize 29 coordinates; obtain individually mapped, licensed inventory or a corrected OSM export first.

Executed 18 explicit checks with the real KAIST-distributed MIT Three.js r160 build, real world/DEM and exact ground-grid interface (not a WebGL browser). 14 matched ways, 11170 upward-facing triangles, max sampled triangle-centroid residual 3.959e-6 m above the intended 65 mm offset. No actual WebGL or Pages startup verified; network DNS and Pages fetch failed. The full Node test is in paving.test.mjs.

## Integration

The shared entrypoint owner should replace only the call to `buildStreets` in mapped mode after terrain initialization:

```js
import {buildQuadStreets} from './districts/quad/paving.mjs';
const quadStreetResult=buildQuadStreets(THREE,scene,data,height,terrain?.ground.geometry,buildStreets);
```

If another district already partitions the roads, pass its remaining road list in a non-mutating world copy. Do not draw the selected ways a second time. Keep original data for navigation/collision. No DEM => untouched generic street renderer. Please run `node districts/quad/paving.test.mjs` and capture the mapped Quad path in the existing review workflow after integration. The scoped PR does not modify game.js or workflow paths, and is not a deployment.

## Border course and joint relief update — 2026-12-02

Re-reviewed the 960×720 JPEG by Joe Mabel linked above. The foreground shows warm staggered brick units with a narrow edge against the grass rather than a raised sidewalk curb. The border is now a separate procedural transverse brick course with 3 mm bump strength, and its outer vertex lift tapers from 65 mm to 55 mm above the rendered DEM, just above the existing 45 mm landcover. Dimensions are illustrative, not measured. No added objects or collisions, unchanged OSM centerlines and path widths, one mesh and two material groups. The 2017 Joe Mabel CC BY-SA 4.0 reference thumbnail timed out; no Mapillary JPEG or GPS heading was verified this run. No photo pixels are copied.

Executed 17 explicit checks in JavaScript using actual KAIST Three.js r160, the current UW world blob 8fbdced6341ee4fbaec95b0274edac3ab9a46336, DEM blob 9bef8f9ab233428dc3747e3715f9194958e43afa, and the original shared terrain sampler/clipper: 14 matched paths, 11170 triangles, center centroid residual 3.904e-6 m, overall centroid lift range 0.055003–0.065004 m. No browser/WebGL/Pages verification (DNS/fetch unavailable). Updated standalone Node regression test; that file itself was not executed in Node during this run.


## Junction overlap update — 2026-12-02

Reopened the 960×720 JPEG of Joe Mabel's 2007 Quad photo above and visually inspected the foreground and intersecting paths. The paths connect across the lawn without doubled pavement. The 2017-04-02 [Joe Mabel CC BY-SA 4.0 photo](https://commons.wikimedia.org/wiki/File:University_of_Washington_Quad_cherry_blossoms_2017_-_02.jpg) metadata was accessible but its JPEG failed to load. No Mapillary JPEG or camera GPS/heading was verified.

The existing paving triangles are now claimed in a local 4 m spatial grid, field-first, and clipped against earlier triangles using convex half-plane subdivision (the same general clipping pattern as the already-authorized KAIST terrainClip). The original terrainClip still subdivides each remaining piece against the real DEM triangles. Original UVs and interpolated lifts are retained; degenerate Float32 triangles are rejected. No extra mesh, materials, collider, or centerline changes. The prior 10 mm border bevel remains a visual detail, not a measured curb. The diagnostic counts input triangles with positive-area removal, not intersections or OSM paths.

Executed 14 explicit checks in a JavaScript runtime with actual KAIST Three.js r160, complete UW world blob 8fbdced6341ee4fbaec95b0274edac3ab9a46336 and DEM blob 9bef8f9ab233428dc3747e3715f9194958e43afa, and shared terrain functions: 14 mapped ways, 446 overlapping input triangles clipped, 11,059 output triangles, all normals upward, 0.055003–0.065004 m lift, maximum center-field residual 0.000003905 m. The Node regression file has corresponding synthetic overlap cases; Node/Three dependency installation and browser startup were unavailable in the local environment. Pages fetch and DNS resolution failed. No screenshots.

UW Facilities publishes a [campus tree map](https://gis.maps.uw.edu/portal/apps/experiencebuilder/experience/?id=3542e5a5e81d474d9ab06482d792a7ad); the public viewer is discoverable but its individual tree records and redistribution terms were not verified. The tested OSM world still contains zero mapped individual trees and zero rows. No invented cherry locations. Integration remains with the shared engine owner; game.js on main still invokes the original street renderer.
