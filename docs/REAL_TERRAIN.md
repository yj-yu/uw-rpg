# Real Seattle terrain and hydrography

The playable map uses real public geographic datasets in one local metre coordinate system. This is a terrain and surface-water model, not a bathymetric survey.

## Elevation

- Source: [USGS 3D Elevation Program (3DEP)](https://www.usgs.gov/3d-elevation-program)
- Service: [3DEP Elevation ImageServer](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer)
- Output: approximately 4 m grid, sampled from the available 3DEP source mosaic. Source resolution varies by tile.
- Vertical datum: NAVD88 metres.
- The exporter preserves the UW world bounding box and row-major north-to-south raster orientation. CI validates the grid extent, dimensions and plausible Seattle elevation range.
- Terrain, roads, buildings, furniture, trees and player/vehicle ground heights share the same sampler in systems/terrain.js.

## Surface water and channels

- Source: [Washington State Department of Ecology TCP/EDAT NHD service](https://gis.ecology.wa.gov/serverext/rest/services/TCP/EDAT/MapServer)
- Waterbody layer 49; flowline layer 48. Local mapping scale varies by feature; the state dataset includes locally improved mapping in some areas.
- OSM waterway lines supplement the state flowlines for mapped rivers, streams, canals and ditches.
- Lake Union is placed at the published 18.6 ft NAVD88 surface elevation (5.669 m).
- Lake Washington follows the USACE Lake Washington Ship Canal seasonal operating cycle: 20 ft project datum in winter, refilling to 22 ft in spring, converted using the published 3.25 ft project-datum offset to NAVD88. The current build computes the seasonal value at data-generation time.
- Portage Bay is assigned the Lake Union level; Union Bay and the Lake Washington polygon follow the seasonal Lake Washington level.
- Stream/canal ribbon widths are cartographic approximations based on NHD stream order or OSM width tags, not surveyed channel widths.

## Important limitations

- 3DEP bare-earth elevation is not underwater bathymetry. The visible water surface follows mapped hydrography and the published water-level model; underwater depth is not represented as a verified measurement.
- Bridges, culverts, retaining walls and small drainage features may need manual/photo-based refinement.
- The local 4 m grid is an output sampling interval, not a claim that every source tile has 4 m native accuracy.
- OSM landcover, tree nodes and tree rows are mapped features; unmapped planting is not treated as verified inventory.
- Mapillary photographs are evidence for facade/street review only. Retain image IDs, creator attribution and CC BY-SA obligations; do not bake an image into textures without the required licensing and attribution review.

## Rebuild and validation

Run python tools/import_terrain.py in the terrain.yml workflow. The Pages workflow refuses to publish if the high-resolution NAVD88 grid or the Lake Union/Lake Washington polygons are missing. Browser review captures verify that the DEM and lake surfaces actually load in Three.js.

## Initial mapped bridge decks

The KAIST endpoint-projection formula (campus-roads.js blob `9f3e6d386c000bc8283ef6a1266e20759e704d7d`, lines 601–613) is reused for three explicit straight OSM spans: [Whatcom Overpass](https://www.openstreetmap.org/way/4921383), [Wahkiakum Overpass](https://www.openstreetmap.org/way/160546651), and [Burke-Gilman Trail](https://www.openstreetmap.org/way/4704942). The deck and rail heights interpolate the existing NAVD88 DEM at their endpoints; this is an approximation, not a measured deck, clearance or structural survey. Existing mapped centerlines and cartographic widths are retained. Pedestrian deck entry is restricted to landings, with existing obstacle and water checks preserved; underpass users remain on the DEM. Other spans, multi-layer roads, movable bridges and vehicle grounding remain unchanged pending evidence. CI records the exact IDs and endpoint heights and captures a WebGL view of Wahkiakum Overpass.

## Vehicle contact pose

The four-wheel contact algorithm is reused from KAIST `vehicles.js` blob `99dafefe20460c7aabde114fa58ea81396c28a6f` (lines 175–188). The UW wheel track and axle positions match the existing model; the pitch sign is reversed because its front faces local -Z. Parked and driven vehicles sample the same Seattle terrain surface as pedestrians. Collision and vehicle routing are unchanged; this is a rigid visual chassis approximation, not suspension physics, a measured pavement profile or a new bridge vehicle routing system. Browser review records actual parked vehicle transforms and captures a slope view.

## GeoTIFF import guard

The Seattle-specific USGS importer now checks the returned EPSG:4326 horizontal CRS, unrotated north-up affine and actual extent before converting pixel centers. It honors GDAL validity masks and noData, rejects unresolved holes after the existing 32-pixel fill and rejects implausible elevations. The generated `demRaster` records the actual affine, bounds (west, south, east, north), row order, original valid fraction and interpolated cell count. The NAVD88 vertical datum remains the documented service assumption, not independently verified from horizontal CRS metadata. The offline synthetic GeoTIFF tests run on PRs without downloading or replacing production data. KAIST `tools/fetch_osm.py` uses Terrarium PNGs rather than the USGS GeoTIFF interface, so its geographic inputs are not imported; the existing KAIST-derived runtime triangle sampler and surface clipping are unchanged. Previously generated data is unchanged until a successful import.
