# University Village promenade layer

This module replaces explicitly paved, mapped pedestrian ways in a 230 m review radius around the OSM retail center (way 8013958). The radius is not an official boundary. Untagged, unpaved, bridge, crossing, sidewalk, private and out-of-zone ways stay in the original street renderer. DEM heights are sampled at every cross section. Existing road/building collision data remains unchanged.

The architectural precedent is [HEWITT's University Village project](https://hewittseattle.com/project/universityvillage/) and [Land Morphology's Village Green](https://lisa-beyeler-vnhq.squarespace.com/parks-and-plazas/u-village-green): landscaped pedestrian corridors, seating and planted edges. Colors and inferred furniture placements are illustrative, not surveyed locations; no photographs or unlicensed geometry are copied. Mapillary images were not available for direct inspection in this run.

Reuse: `addVillageFurniture` calls the existing SNU CC0 campus furniture adapter and uses the pinned library and existing credits. SNU streetscape.js and KAIST n10-forecourt.js were reviewed for clearance, height and batching principles; their institution-specific modules are not copied. No new assets or runtime dependency are introduced.

## Integration owner

Import the exports from `./districts/village/promenades.mjs`. In the real-map build only, partition the world with `partitionVillageRoads(data)`, feed `remaining` to the existing `buildStreets` call, then call `addVillagePaving(THREE,scene,promenades,height)`. Keep the original world for collision/minimap. Exclude `inVillage(data,x,z)` in the generic furniture placement callback, and call `addVillageFurniture(THREE,scene,data,blocked,height)` once. Furniture is decorative, as in the existing adapter; physical prop collisions require a separate integration change. No demo fallback modifications.

The review script applies these hooks only in a disposable CI checkout and captures real WebGL views from matched ways, not a generated illustration. The test checks actual committed OSM matches, synthetic exclusions and DEM alignment. Do not merge into startup until review passes.

## Surface finish reference (2026-12-02)

Visually inspected the 960-pixel JPEG [University Village, Seattle, Washington, 2024](https://commons.wikimedia.org/wiki/File:University_Village,_Seattle,_Washington,_2024.jpg), by Another Believer, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), photographed April 6, 2024 at 47.661858, -122.299164, heading 359.55 degrees. The image shows grey staggered rectangular pavers, planters and a clear pedestrian corridor. The renderer uses an independently generated repeating greyscale paver texture, not copied photo pixels. Unit size and joint depth/color are illustrative, not measured. Only OSM paving_stones, sett and bricks tags select unit-paver material; concrete and unspecified paved ways retain solid surfaces. The review reports proximity to the camera, not proof of the visible way. No Mapillary JPEG or camera match was verified; the licensed Commons reference is separate evidence.

The existing promenade module is replaced in place, keeping its exports and integration hook. It fixes upward normals, duplicate terminal nodes and uses UVs in local metres; it adds at most one material draw group. It retains the same terrain-height callback and original road/building collision data. The existing CC0 furniture adapter and original landcover polygons, tree locations/rows, elevation and NHD water data are unchanged. No shared startup or upstream repository edits. The previous review passed with 85 procedural CC0 furniture placements (not surveyed), but its hooks still need integration into the live game.
