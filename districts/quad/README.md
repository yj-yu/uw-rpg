# Quad mapped cherry tree replacement

The previous illustrative 29-tree perimeter generator is removed. This module renders only individual OSM tree nodes with compatible cherry species/genus tags inside the mapped hall envelope. No coordinates are generated, shifted or extrapolated from rows. Untagged tree nodes and other species remain generic. UW identifies the grove as Yoshino; the map does not verify individual trees' species or coordinates, so do not report a surveyed count or call an unverified Prunus node a confirmed Yoshino. Missing nodes yield zero replacements rather than a fictitious grove.

## Shared integration contract

The integration owner should replace the existing landcover call in mapped mode only, after road/building collisions are established:

```js
import { replaceQuadTrees } from './districts/quad/index.js';
// In build(data), instead of addLandcover(T, scene, data, height, blocked):
const quad = terrain ? replaceQuadTrees(THREE, scene, data, {
  heightAt: terrain.height, blocked, season: 'spring'
}) : { world: data };
landcoverStats = addLandcover(THREE, scene, quad.world, height, blocked);
if (quad.group) landcoverStats.quadCherries = quad.group.userData.treeCount;
```

Do not add a second cherry group after generic landcover. The wrapper returns a non-mutating landcover-only copy, expands rows exactly as the current shared renderer does and filters only occupied 4m cells. Existing tree coordinates, building geometry, ground and collision behavior remain unchanged. The actual tree count is exposed on the group. No DEM means no replacement. A broad spreading low-branch silhouette, dark bark, pale seasonal crown and fallen petals use up to three instanced batches. Spring is an artistic season, not live bloom status.

## Verification

Run `node districts/quad/quad.test.mjs` from a checkout; install `three@0.160.1` for mesh and slope tests. The deterministic placement fixture was executed during development (two mapped nodes, rejected road overlap, duplicates, missing data and incompatible tags). The actual world and DEM exceed the connector's file content limits; no actual tree count, JPEG inspection or browser rendering is claimed in this revision. The real-data test reports the count without asserting an invented minimum. The shared integration owner can capture the Quad in the existing landmark-review workflow once wired.

## Provenance

- [UW cherry tree map](https://www.washington.edu/cherryblossoms/campus-map-of-cherry-trees/) identifies the surrounding halls and species; does not provide surveyed coordinates here.
- OSM world.json trees, roads, buildings and treeRows; USGS 3DEP NAVD88 height sampler. [UW Facilities GIS](https://facilities.uw.edu/catalog/gis-maps) and [UW tree inventory map index](https://sites.google.com/uw.edu/schoolofenvironmentalandforest/more-tree-resources/seattle-area-tree-maps) are candidates for future exact licensed planting records; no records copied.
- [UW Magazine Quad ground-level image](https://magazine.washington.edu/feature/a-place-apart-10-of-the-uws-greatest-settings/) visually reviewed: broad low pale crowns, dark mature branching trunks and narrow brick paths. Visual reference only; no image pixels copied or distributed.
- [Joe Mabel, 2017 Quad photo](https://commons.wikimedia.org/wiki/File:University_of_Washington_Quad_cherry_blossoms_2017_-_17.jpg), CC BY-SA 4.0, license/creator verified but JPEG not inspected. No texture use.
- [KAIST campus-planting.js](https://github.com/yj-yu/kaist-rpg/blob/ba5a1bd93c4a059b4e1b3095538da167f47fe014/campus-planting.js), [SNU zone-assets.js](https://github.com/yj-yu/gwanak-rpg/blob/72ebb5d4d7104e2900860d3f5fe7193cd121c8f2/zone-assets.js), and current SNU streetscape.js: reviewed instancing, terrain and clearance interfaces; no explicit source license found in previous root audit. Existing CC0 furniture remains shared. This module uses original compatible geometry; no upstream production data or credentials.

## 2026-12-02: mature bark and root flare

- Visually inspected the web preview of [R4HAND's Quad photograph](https://www.locationscout.net/usa/6956-university-of-washington-quad): exposed spreading roots, dark irregular trunks and moss near the base. The author retains copyright; visual reference only, no image pixels, texture or derivatives of the photograph distributed. GPS/heading unavailable without login. [UW Magazine's elevated Quad view](https://magazine.washington.edu/feature/time-is-running-out-on-quads-signature-cherry-trees/) also shows the continuous low canopy above the brick paths; visual reference only.
- The mapped-tree replacement now uses five short, tapered two-segment roots per eligible tree (maximum 10 added instances), 12-sided irregular bark with vertex-color moss shading, and individual DEM samples for every root. Root footprints remain within the original trunk clearance and are checked against buildings, water and mapped road/path widths. Steep or invalid samples skip the affected root. No changed tree sites, extra draw calls, altered terrain or collision geometry.
- Re-read current KAIST campus-planting.js and SNU streetscape.js; the latter uses terrain-relative placement and instanced colored meshes. Neither upstream module has a verified source-code license in the prior audit; no upstream source or protected imagery copied in this revision.
- Executed the root helper directly with a synthetic sloping DEM, finite bounds, exact tip height, blocked sites and invalid heights. Committed additional regression assertions for steep samples and Three.js bark attributes. Full world/terrain files were not returned by the connector, and local network DNS blocked downloading Three.js and the map. Full Node/Three.js suite and WebGL screenshots remain unverified. The current landmark review workflow only runs automatically for selected main-branch paths; the integration owner should capture the Quad once the existing replacement adapter is connected.
