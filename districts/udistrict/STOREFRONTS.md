# The Ave retail frontage detail

This district-only layer preserves OSM building footprints, their existing batched walls, heights, and collision. It adds a thin, flush ground-floor glass/transom/frame surface to explicitly retail-tagged buildings or shop/cafe/restaurant tags facing mapped University Way Northeast. No fabricated businesses, logos, entrances, geometry outside the wall by more than 38 mm, or changes to shared entrypoints. Generic colors and glazing are illustrative, not surveyed. Private residential and landmark buildings are excluded. The model is not a photo reconstruction; no new Mapillary JPEG was inspected.

Source: UW world.json at 7dffad9df03d4cf6116a091645e7655d773e633a, OpenStreetMap contributors (ODbL), and shared USGS 3DEP terrain sampler. Reuses the existing UW building-batches substrate (KAIST world.js architectural reference). Reviewed SNU streetscape.js and KAIST n10-forecourt.js; their full scripts mix site-specific coordinates and do not declare a standalone reusable code license in the inspected files. No upstream code copied. No new assets required.

Integration owner: after building batches finish, only with surveyed Seattle terrain, call `addStorefronts(THREE, scene, data, height)` imported from `districts/udistrict/storefronts.mjs`. Do not mount on schematic preview. The district layer does not modify collision or labels. The existing preview remains untouched until integration.

Run `node districts/udistrict/storefronts.test.mjs` on a checkout with world and terrain data; optionally add `--three` with Three.js installed. A browser/WebGL startup review is still required before integration.
