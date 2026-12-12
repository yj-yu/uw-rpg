# Suzzallo GLB integration contract

The detached high/low GLB adapter reuses the Savery Hall PR #76 swap pattern and the existing Suzzallo terrain foundation. No new architectural dimensions, images, or textures are introduced. Both GLBs retain the previous OSM relation 2955450 footprint (OSM contributors, ODbL 1.0), metric axis convention, original shell/courtyard, and high/low detail.

After reconciling PR #19, the integration owner must register exactly one hole-aware collision record and one review visual entry with `id`, `name`, `mesh`, `source: 'mapped-relation'`, `footprint`, and `holes`. The original visual must be a direct child of the scene at x/z zero, using the existing ground datum as y. Call `loadAndInstallSuzzalloVisual(T,{scene,buildings,reviewBuildings,buildingLabels,terrainHeightAt,terrainGrid},loader)` before generic GLB dispatch; skip the generic override for this relation. Catch loader/validation errors and leave the original model in place. No collision, shared entrypoint, or world data is changed by this module. The original generic renderer must itself support courtyard collision; the adapter cannot fix it.

Run `node tools/buildings/gothic/test-suzzallo-glb.mjs` with Three.js 0.160.1 installed. Browser review must verify the actual Red Square approach, courtyard, label and one visible LOD; this branch does not change the public preview.

Evidence reviewed 2026-12-03: main landmark review run 47016052912 (artifact 15677551558) still omits Suzzallo. Mapillary workflow 46669274302 artifact 15501431226 contains metadata only; earlier photo-review artifact 15506235649 contains 24 JPEGs, inspected as a contact sheet. No new Suzzallo facade detail was established. Existing credits in gothic-suzzallo.md remain in force.
