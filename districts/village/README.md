# University Village promenade layer

This module replaces explicitly paved, mapped pedestrian ways in a 230 m review radius around the OSM retail center (way 8013958). The radius is not an official boundary. Untagged, unpaved, bridge, crossing, sidewalk, private and out-of-zone ways stay in the original street renderer. DEM heights are sampled at every cross section. Existing road/building collision data remains unchanged.

The architectural precedent is [HEWITT's University Village project](https://hewittseattle.com/project/universityvillage/) and [Land Morphology's Village Green](https://lisa-beyeler-vnhq.squarespace.com/parks-and-plazas/u-village-green): landscaped pedestrian corridors, seating and planted edges. Colors and inferred furniture placements are illustrative, not surveyed locations; no photographs or unlicensed geometry are copied. Mapillary images were not available for direct inspection in this run.

Reuse: `addVillageFurniture` calls the existing SNU CC0 campus furniture adapter and uses the pinned library and existing credits. SNU streetscape.js and KAIST n10-forecourt.js were reviewed for clearance, height and batching principles; their institution-specific modules are not copied. No new assets or runtime dependency are introduced.

## Integration owner

Import the exports from `./districts/village/promenades.mjs`. In the real-map build only, partition the world with `partitionVillageRoads(data)`, feed `remaining` to the existing `buildStreets` call, then call `addVillagePaving(THREE,scene,promenades,height)`. Keep the original world for collision/minimap. Exclude `inVillage(data,x,z)` in the generic furniture placement callback, and call `addVillageFurniture(THREE,scene,data,blocked,height)` once. Furniture is decorative, as in the existing adapter; physical prop collisions require a separate integration change. No demo fallback modifications.

The review script applies these hooks only in a disposable CI checkout and captures real WebGL views from matched ways, not a generated illustration. The test checks actual committed OSM matches, synthetic exclusions and DEM alignment. Do not merge into startup until review passes.

## Current-main integration candidate (2026-12-08)
Reconcile #191 (bounded joins/upward Float32 faces), #193 (CC0 support and mapped clearance), #196 (at-grade routing) and #198 (shared street widths/full-width concrete) rather than merging overlapping versions of this file. Donor heads: 4da5fdee, e9ac23f0, e0f84d13, 03742da7. Keep explicit pedestrian access overrides consistent between the promenade and furniture adapters, and protect mapped traffic-island approaches. Shared Seattle modules and OSM coordinates remain authoritative. All material and furniture placements are illustrative; no newly verified photo or surveyed prop claim. The existing review workflow still patches a disposable copy of game.js only; integration owner retains production startup. The broader photo-paver/DEM triangle candidate #35 remains separate. No new upstream code or assets imported in this consolidation.
