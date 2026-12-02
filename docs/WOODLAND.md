# Seattle woodland rendering and OSM tree evidence

The baseline review of PR #41 (run 46732665437, artifact 15533842175) reported eight wood and three forest polygons but zero rendered mapped trees. It also confirmed 96 CC0 furniture placements and a 733 × 610 NAVD88 DEM. Do not infer individual tree locations from empty inventory.

The renderer now uses the existing mapped OSM wood/forest polygons, and the authorized KAIST `campus-planting.js` stem/crown helpers (blob `6236eff7aced5291577c7d4d029bfebc2f53d5b4`) rather than another bespoke tree model. Placement is deterministic, follows DEM elevation, avoids mapped roads using conservative estimated clearance, and respects the existing building/water exclusion. It does not alter building collision, road geometry, or tree-node coordinates. Woodland proxies are decorative representative trees, not surveyed stems or species identifications; the browser reports `woodlandProxyTrees` separately from `trees`. No proxy is added to the Quad simply because the surrounding lawn is mapped.

Street-photo visual references inspected from Mapillary review artifact 15507947990 (CC BY-SA 4.0; no image pixels copied):
- [1655128902225870](https://www.mapillary.com/app/?pKey=1655128902225870), natfoot, GPS [-122.29890976142, 47.666234240679], heading 108.356°. Broad branching trunks and overlapping crowns beside a path.
- [478830856790433](https://www.mapillary.com/app/?pKey=478830856790433), donkey, GPS [-122.32845151823, 47.660329384704], heading 270.351°. Mixed tall narrow evergreen and broad canopy silhouettes beside a road.

These views support general silhouette and spacing choices only; they do not locate individual trees within OSM polygons. Heights, density and road clearances are visual estimates. The geometry is authored from the upstream code and does not use photo textures. OSM contributors / ODbL attribution remains in the world and public HUD.

The separate vegetation refresh tool retrieves only actual OSM nodes/rows and writes an updated candidate map, never replacing the checked-in map automatically. A missing or failed node query is an error, not an empty successful inventory. Review the candidate count and footprint alignment before committing data through a PR.

## Pinned actual OSM inventory — December 2, 2026

Reviewed candidate: [run 46744233368, artifact 15539737342](https://github.com/yj-yu/uw-rpg/actions/runs/46744233368/artifacts/15539737342), 2,352 tree nodes and 19 tree-row ways. Node OSM base 2026-12-01T21:04:20Z; row OSM base 2026-07-15T15:22:01Z. The one-off installer checks SHA-256, Seattle origin/extent, IDs, finite points and layer counts, and writes only vegetation fields to the feature branch. The artifact is not a runtime dependency: the resulting world.json is versioned and deployed normally after review. Do not merge before the snapshot commit and its browser verification.

The existing KAIST-derived stem/crown and arc-length row renderer are retained. Exact distinct nodes no longer disappear merely because they occupy the same four-metre bucket; coincident nodes, invalid coordinates and existing building/water collisions are excluded. Row estimates yield to nodes within 4m. OSM leaf_type and botanical genus guide conifer selection without claiming surveyed species for untagged nodes. Review diagnostics distinguish inventory, rendered node count, estimated row samples and woodland proxies.

Mapillary [1147345062441854](https://www.mapillary.com/app/?pKey=1147345062441854), uwrapid, CC BY-SA 4.0, GPS 47.652609391084, -122.30379475636, heading 29.206 degrees: re-inspected the actual panorama of Gates Center and the opposite lawn with bare deciduous and narrow evergreen silhouettes. The photo supports differentiated silhouettes only, not precise individual positions; those are from OSM. No photo pixels are used.

## Foliage surface detail
Directly ported KAIST `leafMaterial` from `campus-planting.js` (blob `6236eff7aced5291577c7d4d029bfebc2f53d5b4`). The seeded 256px procedural leaf texture and original color modulation shader now shade the existing instanced deciduous and evergreen canopy meshes, replacing their plain material without changing exact OSM positions, elevations, footprints or count. Cherry blossom materials are unchanged. The Seattle adapter passes the local color and guards the instance transform for shader compatibility. The Gates Center panorama cited above was re-inspected: narrow evergreen silhouettes and sparse deciduous branches are visible; this change improves leafy surface detail only, not winter phenology or surveyed tree shape. No photo pixels are embedded.
