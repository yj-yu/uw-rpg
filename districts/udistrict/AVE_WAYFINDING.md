# The Ave street-name wayfinding

This optional district layer uses existing UW street widths, sidewalk rules, building outlines, tree locations and the shared USGS 3DEP NAVD88 sampler. It identifies coincident mapped stations on University Way NE and named cross streets; no street is extended, moved or snapped to a different alignment. Green name blades, dimensions and pole positions are illustrative cartographic scenery, not a surveyed inventory of Seattle signs. No photo texture or claimed reconstruction is included.

The pole and both sign blades are reserved outside the mapped travel ribbons with a 0.75 m clearance beyond their nominal half widths. Filled highway areas, buildings, wet terrain, trees and mapped tree rows are excluded. The local clearance is conservative, not a full intersection/curb geometry or accessibility survey. The two sign faces per blade use a shared atlas, with correct reading direction on either side. Two mesh draws (instanced poles and one sign-face mesh); existing street, terrain, building and collision systems are unchanged.

## Provenance
- Seattle OSM world data (OpenStreetMap contributors, ODbL); tested world blob 6a0726dd46b19b598af3e472f5a36a8ace9ec683.
- USGS 3DEP approximately 4 m NAVD88 output grid and WA Ecology NHD; tested terrain blob c0e676c0aaac9f0a76224db3f83c8086f9e646c6.
- SNU streetscape.js and KAIST campus-signposts.js were inspected for the instancing/atlas patterns, alongside their HANDOFF documents. Root LICENSE requests returned 404. No new donor code or assets copied. The Seattle module uses existing UW shared interfaces; the read-only SNU MIT Three.js r160 library was used for CPU verification.

## Integration
After successful surveyed DEM startup and building collision setup, import `addAveWayfinding` and call once with `(THREE,scene,data,terrain,dem,blocked)`. Keep the real validated DEM object. The caller's blocked predicate must reject existing obstacles and reserved props; coordinate with the optional campus-furniture placement so it does not overlap the returned sites. Do not mount in schematic fallback mode. This optional district group does not register collision and does not modify shared entrypoints. Browser review and visual checks remain required before public deployment.

## Tests
With Three.js r160 installed, run `node districts/udistrict/ave-wayfinding.test.mjs`. On the pinned Seattle data, 100 assertions passed in an isolated JavaScript runtime using the actual Three.js geometry, shared terrain and NHD functions, and a canvas drawing stub. Eleven planned poles and 88 sign-face triangles were verified. Native checkout and public browser startup could not be checked due to DNS failure. No new Mapillary JPEG or WebGL capture was inspected.

## Closed blade geometry (2026-12-11)
Each blade now closes its existing 24 mm thickness with four flat-shaded edge quads. The edges sample the solid green atlas margin; both lettering faces, pole positions, clearance, collision and the two-mesh design remain unchanged. Actual Three.js r160 CPU checks on UW main 576715a0f9d702072574e00807dac1f1dd4d55ba (world 6a0726dd46b19b598af3e472f5a36a8ace9ec683, DEM c0e676c0aaac9f0a76224db3f83c8086f9e646c6) passed 1288 assertions in an isolated JavaScript runtime with a canvas stub. This is not a browser or GPU test. Native Git DNS failed; no fresh JPEG or screenshot was reviewed.
