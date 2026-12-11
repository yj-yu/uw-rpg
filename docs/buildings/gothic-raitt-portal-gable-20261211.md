# Raitt Hall entrance gable — review candidate, December 11, 2026

OSM way [26447626](https://www.openstreetmap.org/way/26447626), OSM contributors, ODbL 1.0. Source: main 1c4d26dc00776867408d5598ea9d4c655ee624a8, world blob 3cb95da55f4e17c4938f45888727ed96cc1d415c (18 points including closure); existing registration center [49.359,-325.875], native GLB 632e0834395152bf6dd4e30b77199233522ca5c3. Reuse original UW geometry, six materials, entry selection and metric projection from tools/buildings/build_smith_hall.py (0b8e30fc60e7ba3a4debba7946b78fd985dfaa9f). No donor assets copied or upstream repositories modified.

## Evidence and limitations
- UW Libraries Special Collections, [Raitt Hall southwest elevation](https://digitalcollections.lib.washington.edu/cdm/ref/collection/uwcampus/id/5), Photo Collection 700: large arched entrance and stone window treatment; reference only, archive copyright retained.
- Wikimedia Commons [UDub Raitt Hall](https://commons.wikimedia.org/wiki/File:UDub_Raitt_Hall.jpg): the displayed reference thumbnail shows stepped gable shoulders, pale coping and small rectangular gable openings. File-page creator/license could not be verified; no photo pixels copied, downloaded or redistributed.
- Mapillary run 48667304616, artifact 16465374118: 2,374 image records and 48 review JPEGs. Directly viewed 1079987714301524, Zakronia, CC BY-SA 4.0, perspective heading 42.45 degrees, 118.8 m from Raitt footprint, heading error 17.5 degrees. The visible partial gabled building near the Quad approach is not identified as Raitt Hall; do not infer individual facade dimensions from it.

The old modeled portal is retained; the reference facade orientation has not been matched to a surveyed entrance. The added 5 m stepped gable width, upper height, coping thickness, tie-in depth and opening sizes are estimates. Small openings are decorative glazing panels, not through-holes. The source game portal position is not independently verified; this is a visual review candidate, not a survey or automatic photogrammetry. No new ground collision, texture, LOD or gameplay changes.

## Reproduce and verify
From repository root: node tools/buildings/gothic/build-raitt-portal-gable.mjs --write
Then node tools/buildings/gothic/check-raitt-portal-gable.mjs

The new single-root GLB appends four material primitives to the existing mesh: 240 new triangles; 16,697 total; 892,724 to 911,716 bytes. Original BIN 887,648 bytes unchanged, six native primitives/materials preserved, ground and existing registry unchanged. Candidate blob 9ef45366dc21e3f4f2fd13944aedac42b1ef9f65. Re-fetched and checked geometry: all 240 triangles nondegenerate; normal/winding max vector error 0.00002828; accessor bounds error below 0.000001 m. Isolated JS generation repeated byte-for-byte; wrong ID/anchor rejected. Native Node CLI, actual WebGL, surveyed orientation and gameplay collision not tested (Git DNS unavailable). 

Integration owner: visually review the candidate against reference photos and the current game first. If accepted, replace the one existing campus/raitt-hall.glb with this candidate in an isolated integration worktree, preserving the registry, footprint and collision. Never register the gable separately. Suzzallo #300 remains the highest priority integration candidate; Savery #293 and pinnacles #280 are separate. No shared entrypoint, main or upstream writes.
