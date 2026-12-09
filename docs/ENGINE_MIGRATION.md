# Upstream engine migration

Use KAIST RPG as the primary architectural reference and SNU RPG as the secondary source of mature gameplay and graphics. Reuse files directly when their licenses or maintainer authorization permit it; preserve third-party credits. Keep the existing UW game available until the replacement passes browser smoke tests.

## Migration order
1. Convert UW OSM world.json into the shared campus schema: origin, metric bounds, buildings b, roads r, land areas a, POI, campus polygons and independently sourced height grid hm. Never substitute Daejeon or Seoul geography or fabricate surveyed elevations.
2. Reuse the generic terrain, road, building batching, player controls, HUD and minimap interfaces. Strip KAIST-specific building IDs, route coordinates, facade overrides and Korean UI. Keep English-only UW identity.
3. Adapt vehicles, NPC behavior, combat, fictional wanted AI, progression, interactions and local saves to the Seattle road network. Keep all saves and multiplayer endpoints independent from upstream.
4. Adapt SNU atmospheric lighting, seasonal visuals, rain, snow, clouds, distant scenery and CC0 models. Use Seattle coordinates and Pacific time. Real terrain must come from appropriate local elevation data.
5. Port role-based quests, daily objectives, exploration, achievements and minigames; replace institution-specific facts and stories with UW content.
6. Validate desktop and mobile startup, movement, zoom, collision, vehicles, asset loading and performance before replacing the public entrypoint.

## Parallel development
Engine integration owns shared startup files. Region workers own separate modules. Inspect latest main and open PRs before editing, use feature branches, and do not overwrite other work. No upstream changes, credentials, private records or production endpoints. Reuse licensed assets from pinned revisions. If licensing or binary transfer blocks direct reuse, document it and use compatible alternatives.

This is a migration specification, not a claim that the full upstream engine has been ported.

## NHD query completeness

Washington Ecology TCP/EDAT MapServer layers [49](https://gis.ecology.wa.gov/serverext/rest/services/TCP/EDAT/MapServer/49) and [48](https://gis.ecology.wa.gov/serverext/rest/services/TCP/EDAT/MapServer/48) are queried with the existing Seattle bounds and FType filters. Fetch the matching object ID index first, then request GeoJSON in batches of at most 200 IDs in EPSG:4326. Reject missing, duplicated, unexpected, truncated or geometry-less records before writing the terrain file. The `nhdQuery` metadata records matched and retrieved feature counts per layer before geometry clipping and filtering; these are not rendered polygon/line counts. The existing water levels, clipping, OSM world and runtime KAIST-derived terrain sampler are unchanged. No bathymetry, surveyed widths, or new imagery are implied. SNU and KAIST `tools/build_campus.py` use local OSM XML and Terrarium tiles, not this ArcGIS interface, so the new transport guard is Seattle-specific and does not import their geography. Offline mocked-response tests run on terrain PRs.

## DEM export dimensions

The USGS export must return exactly the requested width and height (in that order) and one elevation band, in addition to the existing CRS, affine, extent and noData checks. A lower-resolution response covering the same bounding box must not be published as the requested approximately 4 m output grid. The generated `demRaster.requestedSize` and `actualSize` record the verified dimensions. This checks output sampling, not native source resolution or vertical accuracy. The SNU and KAIST `tools/build_campus.py` modules explicitly control their output sample counts but use Terrarium tiles; retain that invariant without importing their source elevations or replacing Seattle's USGS pipeline. Existing terrain remains untouched on failure. Offline GeoTIFF regressions cover a downsampled response, swapped dimensions and extra bands.
