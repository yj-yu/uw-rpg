# U District: mapped marked crossings

Source: [City of Seattle SDOT Marked Crosswalks](https://catalog.data.gov/dataset/marked-crosswalks), [SDOT GIS PDDL](https://catalog.data.gov/dataset/sdot-gis-datasets). The city point inventory gives location and marking class, not surveyed stripe polygons. The module aligns in-service points to the existing OSM road network and rejects uncertain matches, bridge/tunnel surfaces, duplicate IDs and duplicate nearby points. Dimensions and the precise stripe shape are illustrative. DEM heights are sampled for the paint; collision and roads remain unchanged.

The city documents improvements at University Way NE / NE 45th Street and NE 43rd Street: https://www.seattle.gov/transportation/projects-and-programs/programs/pedestrian-program/yvyc-program and https://itservicehub.seattle.gov/transportation/projects-and-programs/programs/pedestrian-program/ne-43rd-street-improvements.

## Integration handoff

Run `python districts/udistrict/import_crosswalks.py` to materialize the city snapshot. The integration owner should call `import('./districts/udistrict/crosswalks.mjs').then(m=>m.addUDistrictCrosswalks(THREE,scene,data,height)).catch(console.warn)` only after the real world and DEM have loaded. Pages already copies districts/. No changes to game.js from this district worker. Do not load these markings for the hand-built fallback, and do not add a second generic crosswalk layer for the same matched sites.

The existing UW road/terrain/building modules and pinned SNU CC0 furniture manifest remain in use. Reviewed SNU streetscape.js (instancing, roadway-aware placement) and KAIST campus-roads.js (shared terrain and paint surface); those upstream script files have no explicit license found in their repository roots and are not copied verbatim. The small compatible SDOT adapter implements only the new geography and paint. No Mapillary JPEG was available for inspection in this run; no photo-based verification claimed. Do not expose tokens.

Run `node districts/udistrict/crosswalks.test.mjs --real` after acquiring the inventory and installing pinned Three.js. The review script uses the actual UW terrain, streets and building batches; it takes a startup capture and an isolated WebGL district capture, not a claim that the public preview has integrated the district.
