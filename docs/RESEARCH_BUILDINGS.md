# Research buildings — CSE pair

Scope: original procedural Three.js geometry, no imported photos or textures. Retains the existing metric OSM footprints and follows the existing landmark instancing approach (KAIST-derived batching already in the UW engine). No upstream files are modified.

Pinned world: a425fd34d1a8de54ef122a12fe7529a6b78d42c0, data blob f70e279afdf744e7b25f7d44d84992255d6ed839. © OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright .

- [Allen, way 222825541](https://www.openstreetmap.org/way/222825541), ref CSE, six tagged levels; modeled brick, metal roof band, window frames, projecting sunshades and a street-facing entry cue. Exact shared ECE edge vertices suppress protruding panels. Height 22.2 m is estimated absent a height tag; gables, grade steps and detailed interior are not reconstructed.
- [Gates, way 1491155067](https://www.openstreetmap.org/way/1491155067), ref CSE2. Preserve the actual curved polygon, add a staggered fired-clay/dark-glass facade, spandrels, ground-level glazing and canopy. Five levels above ground per MKA; use reported 19.5 m height as approximation. Entry edge selected by outward direction and length, not surveyed. All entrance cues are decorative, not openings in the collision shell.

Reference sources (visual observation, not texture reuse; rights remain with original owners):
- UW Allen photo gallery: https://lazowska.cs.washington.edu/tour/photogallery.html and https://lazowska.cs.washington.edu/Ed.LaCasse/jpg/LMN_UW_019.jpg (brick, metallic windows and shades).
- UW Allen School, Mark Stone/University of Washington: https://news.cs.washington.edu/2019/03/01/allen-school-celebrates-dedication-of-the-new-bill-melinda-gates-center-for-computer-science-engineering/
- LMN architect statement: https://www.globenewswire.com/news-release/2019/03/26/1768405/0/en/LMN-Architects-Completes-the-New-Bill-Melinda-Gates-Center-for-Computer-Science-Engineering-at-the-University-of-Washington.html
- https://www.mka.com/projects/university-of-washington-uw-bill-melinda-gates-center-for-computer-science-engineering/
- Height: https://mail.e-architect.com/seattle/new-bill-melinda-gates-center-uw-seattle

Mapillary run 46681480736, artifact 15503294992: inspected a contact sheet of all 24 downloaded JPEGs; no candidate records for either CSE way in building-candidates.json. No CSE facade is claimed verified from Mapillary. Do not publish the JPEGs or token. The IEB candidate 1125201477967843 (uwrapid, CC BY-SA, captured 2020) is dark and predates the new building. Aquatic & Fishery Sciences candidate 792785560395330 (julievu, CC BY-SA) is tree-obscured at contact-sheet scale; neither supports precise CSE details.

## Integration handoff

Integration owner: in game.js import `createResearchBuilding` from `./assets/buildings/research/cse-facades.mjs` and replace the existing special assignment with `data.origin ? (createResearchBuilding(THREE,b,h) ?? createLandmark(THREE,b,h)) : null`. Preserve the existing terrain translation, reviewBuildings push, obstacles and generic fallback. No edits to shared engine or Ai2 files in this PR. Keep this behind PR review until the integration owner tests the combined branch. The model is procedural, not GLB, so it follows live OSM changes without duplicate binary assets.

Validation: pure plan evaluated on the pinned actual world, exact matches, finite positive instances, vertical limits, reversal and input preservation checks passed. Real Three.js test supplied: install three@0.160.1 and run `node tools/buildings/research/test-cse-facades.mjs` from the repository root. Actual render and Pages deployment not performed in this branch; run existing landmark capture after integration, including both CSE names. Shared workflow currently only triggers on its existing paths.
