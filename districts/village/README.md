# University Village promenade layer

This module replaces explicitly paved, mapped pedestrian ways in a 230 m review radius around the OSM retail center (way 8013958). The radius is not an official boundary. Untagged, unpaved, bridge, crossing, sidewalk, private and out-of-zone ways stay in the original street renderer. DEM heights are sampled at every cross section. Existing road/building collision data remains unchanged.

The architectural precedent is [HEWITT's University Village project](https://hewittseattle.com/project/universityvillage/) and [Land Morphology's Village Green](https://lisa-beyeler-vnhq.squarespace.com/parks-and-plazas/u-village-green): landscaped pedestrian corridors, seating and planted edges. Colors and inferred furniture placements are illustrative, not surveyed locations; no photographs or unlicensed geometry are copied. Mapillary images were not available for direct inspection in this run.

Reuse: `addVillageFurniture` calls the existing SNU CC0 campus furniture adapter and uses the pinned library and existing credits. SNU streetscape.js and KAIST n10-forecourt.js were reviewed for clearance, height and batching principles; their institution-specific modules are not copied. No new assets or runtime dependency are introduced.

## Integration owner

Import the exports from `./districts/village/promenades.mjs`. In the real-map build only, partition the world with `partitionVillageRoads(data)`, feed `remaining` to the existing `buildStreets` call, then call `addVillagePaving(THREE,scene,promenades,height)`. Keep the original world for collision/minimap. Exclude `inVillage(data,x,z)` in the generic furniture placement callback, and call `addVillageFurniture(THREE,scene,data,blocked,height)` once. Furniture is decorative, as in the existing adapter; physical prop collisions require a separate integration change. No demo fallback modifications.

The review script applies these hooks only in a disposable CI checkout and captures real WebGL views from matched ways, not a generated illustration. The test checks actual committed OSM matches, synthetic exclusions and DEM alignment. Do not merge into startup until review passes.
