# Seattle woodland rendering and OSM tree evidence

The baseline review of PR #41 (run 46732665437, artifact 15533842175) reported eight wood and three forest polygons but zero rendered mapped trees. It also confirmed 96 CC0 furniture placements and a 733 × 610 NAVD88 DEM. Do not infer individual tree locations from empty inventory.

The renderer now uses the existing mapped OSM wood/forest polygons, and the authorized KAIST `campus-planting.js` stem/crown helpers (blob `6236eff7aced5291577c7d4d029bfebc2f53d5b4`) rather than another bespoke tree model. Placement is deterministic, follows DEM elevation, avoids mapped roads using conservative estimated clearance, and respects the existing building/water exclusion. It does not alter building collision, road geometry, or tree-node coordinates. Woodland proxies are decorative representative trees, not surveyed stems or species identifications; the browser reports `woodlandProxyTrees` separately from `trees`. No proxy is added to the Quad simply because the surrounding lawn is mapped.

Street-photo visual references inspected from Mapillary review artifact 15507947990 (CC BY-SA 4.0; no image pixels copied):
- [1655128902225870](https://www.mapillary.com/app/?pKey=1655128902225870), natfoot, GPS [-122.29890976142, 47.666234240679], heading 108.356°. Broad branching trunks and overlapping crowns beside a path.
- [478830856790433](https://www.mapillary.com/app/?pKey=478830856790433), donkey, GPS [-122.32845151823, 47.660329384704], heading 270.351°. Mixed tall narrow evergreen and broad canopy silhouettes beside a road.

These views support general silhouette and spacing choices only; they do not locate individual trees within OSM polygons. Heights, density and road clearances are visual estimates. The geometry is authored from the upstream code and does not use photo textures. OSM contributors / ODbL attribution remains in the world and public HUD.

The separate vegetation refresh tool retrieves only actual OSM nodes/rows and writes an updated candidate map, never replacing the checked-in map automatically. A missing or failed node query is an error, not an empty successful inventory. Review the candidate count and footprint alignment before committing data through a PR.
