# Suzzallo tracery winding correction — 2026-12-12

The existing full-detail candidate (blob 948a22cade9eeacc8eb396dc87da068fa403586e) contains 64 tracery triangles whose geometric normals oppose the stored vertex normals. All 64 are non-coincident at 1 micrometre position precision; the other material batches had no opposing triangles in the inspected model. Three.js double-sided rendering can invert the lighting of such faces. The scoped repair reverses only the two trailing indices of each affected triangle, retaining all positions, normals, materials, node transforms, metric dimensions, roof additions and OSM placement. No new guessed building dimensions or donor geometry. Source OSM relation 2955450, OpenStreetMap contributors, ODbL 1.0.

Actual isolated JavaScript evaluation on the committed full-detail GLB: 35,692 tracery triangles checked, 64 corrected, zero opposing afterward, 136 index bytes changed; model remains 3,090,608 bytes, 84,559 triangles, 20 primitives. Repeated repair from original produced identical bytes; truncated and already-repaired input rejected. Repaired GLB blob: 7a2dc193cba245fc64d514577617637eb8804fd6.

```sh
node tools/buildings/gothic/repair-suzzallo-tracery-winding.mjs
node tools/buildings/gothic/stage-suzzallo-release.mjs --tracery
# In the existing review environment with dependencies and server:
node tools/buildings/gothic/capture-suzzallo-candidate.cjs --tracery
```

Only the integration owner may use `--tracery --apply=<reviewed SHA-256>` after visual review. This replaces the existing native GLB, not an additional registration. The near and batched profiles remain available. No public engine or collision changes. Native Node checkout and new WebGL capture unavailable due to Git DNS and missing dependencies. Main Pages 48892939334 and existing landmark review 48892939414 succeeded; neither verifies this new candidate.

Reference only: UW Libraries https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/ documents stone, terra-cotta, brick and slate. Existing local Mapillary panorama 666691518659257 visually reopened: brick, stone bands and passage glazing; it does not verify the corrected tracery faces or rear dimensions. kevatwork, CC BY-SA 4.0, https://www.mapillary.com/app/?pKey=666691518659257. Latest listed evidence artifact 16529825091, no newly downloaded JPEG. Existing local game capture reopened, rear massing remains simplified. No pixels copied. Existing UW mesh and its licensed architecture pipeline reused without modifying SNU or KAIST.
