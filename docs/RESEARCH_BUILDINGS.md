# Research buildings — CSE, engineering and life sciences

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

Integration owner: in game.js import `createResearchBuilding` from `./assets/buildings/research/cse-facades.mjs` and replace the existing special assignment with `data.origin ? (createResearchBuilding(THREE,b,h) ?? createLandmark(THREE,b,h)) : null`. Preserve the existing terrain translation, reviewBuildings push, obstacles and generic fallback. No edits to shared engine or Ai2 files in this PR. Keep this behind PR review until the integration owner tests the combined branch. The adapter now also matches IEB and LSB; do not introduce a second generic shell for those records. `userData.height` is the actual model height for labels. Northlake Commons remains the Ai2 district worker’s scope. The model is procedural, not GLB, so it follows live OSM changes without duplicate binary assets.

Validation: pure plan evaluated on the pinned actual world, exact matches, finite positive instances, vertical limits, reversal and input preservation checks passed. Real Three.js test supplied: install three@0.160.1 and run `node tools/buildings/research/test-cse-facades.mjs` from the repository root. Actual render and Pages deployment not performed in this branch; run existing landmark capture after integration, including all four research names. Shared workflow currently only triggers on its existing paths.

## Engineering and life sciences expansion — 2026-12-02 KST

Latest inspected main: e857544d0106e2ee256327bc95191bba703cdaca, world blob 8fbdced6341ee4fbaec95b0274edac3ab9a46336 (© OpenStreetMap contributors, ODbL). Exact ID/ref matches: [IEB, way 1256658649](https://www.openstreetmap.org/way/1256658649), ref IEB, 14 unique vertices and five tagged levels; [Life Sciences Building, way 522343055](https://www.openstreetmap.org/way/522343055), ref LSB, 20 unique vertices and six tagged levels. Bicycle parking way 762382399 is deliberately excluded. Both use the same metric, ground-based extruded shell and batched material geometry as the CSE pair. No duplicate general assets or image textures. Ring winding and start vertex are normalized so facade patterns survive reversed/rotated OSM input. No changes to original coordinates or collision rings.

### IEB
Observed in UW College of Engineering exterior and pop-out window JPEGs, and project photographs: dark mixed masonry, narrow staggered vertical windows, occasional wide cantilevered black-framed windows. KieranTimberlake describes the five-story east facade, hillside entrances, three-level bridging volume and honed brick accents. This implementation approximates the masonry accents, staggered windows, projecting glazing and west entry cue; 19.5 m height, window spacing, placement and projection depth are estimates. It does not reconstruct the surveyed grade, bridge opening, actual courtyard access, roof solar array or interiors. The existing collision envelope is unchanged.
- UW College of Engineering (Mark Stone/University of Washington): https://www.engr.washington.edu/news/article/2025-06-17/ieb-opens-doors ; https://www.engr.washington.edu/sites/default/files/news/imgs/gallery-popoutwindow_ieb_open_850x700.jpg
- KieranTimberlake, photographs credited to Lara Swimmer/Esto: https://kierantimberlake.com/work/interdisciplinary-engineering-building/

### LSB
Observed project photos show a blue-grey glazed wall, vertical fins, silver horizontal bands, a warm-toned west volume and clear stair glazing. AIA and Perkins&Will identify the southwest photovoltaic facade, and the glazing contractor documents 496 real fins serving four office floors. The model uses a direction-gated approximation with 332 fins over four upper floors, not a surveyed count; 23.4 m height, cladding palette, glazing divisions and west entry cue are estimates. No separate greenhouse, stair interior or stepped cantilever is reconstructed here. No photo pixels are redistributed.
- UW News: https://www.washington.edu/news/2018/09/07/new-life-sciences-building-is-a-nexus-for-modern-age-teaching-and-research-at-the-university-of-washington/
- Perkins&Will: https://perkinswill.com/project/university-of-washington-life-sciences-building/
- AIA: https://www.aia.org/design-excellence/award-winners/university-washington-life-sciences-building
- Mission Glass project gallery: https://mission-glass.com/projects/uw-life-sciences/
- Skanska exterior gallery: https://www.skanska.com/us/en/construction/buildings/higher-education/university-of-washington-life-sciences-building
- Vitro exterior gallery: https://projects.vitroglazings.com/university-of-washington-life-sciences-building

Reference photographs were visually inspected for architectural features only; copyright remains with their respective owners. They are not texture assets or an assertion of a redistribution license.

### Current Mapillary review
Run 46684746350, artifact 15507947990 (3,938,436 bytes): downloaded and inspected all 48 actual review JPEGs as a contact sheet. Eight Gates candidate records occur in building-candidates.json, but none of those IDs is in the downloaded review set; no candidate records for Allen, IEB or LSB in this artifact. No selected target facade is confirmed from these JPEGs, so no camera heading, image creator or imagery is falsely assigned to it. Mapillary photos remain subject to their recorded CC BY-SA license and creator attribution; no pixels or credentials were copied. Artifact: https://github.com/yj-yu/uw-rpg/actions/runs/46684746350/artifacts/15507947990

### Validation and deployment
Node syntax check and pure plan assertions executed against the four actual rings from the inspected world; source Git blob 362ca1e016f0a4d9a9f9c8811ff524c2c8fe8bce matched the locally tested source byte-for-byte. Verified finite positive instance sizes, y bounds, horizontal AABB tolerance, input preservation, reversal/rotation invariance, exact ID exclusion, projecting IEB windows and four upper southwest PV levels. Counts: Allen 1,660 panels, Gates 2,384, IEB 1,001, LSB 4,323 (including 332 PV fins). Real Three.js bounds test extended to all four; it was not executed because Three.js is unavailable in the local environment. No GLB export, WebGL render, or game deployment claimed. Existing Pages and landmark workflows on main had recent failures; leave branch unmerged pending integration and successful combined smoke tests.

## CSE facade refinement — 2026-12-02 KST

Main e857544d0106e2ee256327bc95191bba703cdaca, world blob 8fbdced6341ee4fbaec95b0274edac3ab9a46336: re-read all four ID/ref/ring records. Ed LaCasse's UW-hosted exterior photographs LMN_UW_046, LMN_UW_039 and LMN_UW_DSC_13 were viewed: the Allen facade has a tall metal-framed glazed entrance bay, repeated projecting metallic shades and a standing-seam-like metal crown. The model now adds a five-upper-level glazed strip above its existing decorative door, mullions/transoms, shade brackets and leading edges, and vertical crown seams. Exact entrance bay location, dimensions and roof construction are estimates; no interior or new traversable opening is modeled.
- Photographer Ed LaCasse, University of Washington: https://lazowska.cs.washington.edu/Ed.LaCasse.small/ (reference only).
- Gates architect LMN, photography Tim Griffith: https://lmnarchitects.com/project/bill-melinda-gates-center .
- Cladding manufacturer: https://www.claddingcorp.com/node/477 describes matte/gloss and flat/grooved terracotta. The new paired-story vertical strips, two relief depths, four finish variants, horizontal panel joints and framed double-door geometry approximate this system. No measured module layout or surveyed door location is claimed.

Re-downloaded the unchanged latest Mapillary run 46684746350 artifact 15507947990; visually reviewed the contact sheet of 48 JPEGs again. These images do not establish the selected CSE facades; none of the Gates candidate IDs were in the review JPEG set. No image pixels, credentials or unverified camera attribution included.

Node syntax and numeric regression checks executed locally on all four actual main rings: unchanged canonical footprints and heights, winding/rotation invariance, finite geometry, positive dimensions, rotated horizontal bounds and vertical bounds. Confirmed five upper Allen glazing panels at a common horizontal position, paired Gates terracotta modules and door handles, and byte-equivalent IEB/LSB plans. Counts before/after: Allen 1,660 → 2,494 (5 facade material batches), Gates 2,384 → 2,579 (9 batches); IEB 1,001 and LSB 4,323 unchanged. Same instancing technique and material batch counts; no new generic assets or dependencies. Source blob locally tested: 8b803b44ee14de2a719e23197a19a22b97fc3a9e. Real Three.js, GLB export and WebGL review still unverified. Integration owner retains shared dispatcher and collision ownership; #33 and #28 remain separate, and main Pages run 46693943053 failed. Do not merge until combined smoke and review succeed.


## Engineering glazing and solar fin refinement — 2026-12-02 KST

Reviewed the current main e857544d0106e2ee256327bc95191bba703cdaca and re-read the complete world blob 8fbdced6341ee4fbaec95b0274edac3ab9a46336 (all four exact OSM ID/ref matches). Reviewed actual exterior image previews from UW Engineering (Mark Stone/University of Washington, including the projecting window detail) and Mission Glass (project gallery, including the south curtain wall). The photographed IEB window has glazed side returns and narrow black front mullions. Added two perpendicular glazed returns and slim corner/interior mullions to each of 14 existing projecting windows, using existing materials and instancing. The side glass is a decorative opaque-tinted approximation of the photographed glazed box, not a reconstructed interior.

The LSB photograph shows densely spaced, slender vertical fins across the glazed wings. Onyx Solar documents three-ply glass mounted perpendicular to the curtain wall; Mission Glass reports 496 real fins. Reduced modeled solar-bay pitch to approximately 1 m, aligned fins to bay boundaries, and used an estimated 28 mm glass thickness and 520 mm projection. The result is 480 modeled fins over four upper levels, not an assertion of the exact real count or positions. Preserved the existing directional filter and reused the original material batches. No new texture, external model, collision changes or surveyed geometry.
- UW Engineering: https://www.engr.washington.edu/news/article/2025-06-17/ieb-opens-doors
- Mission Glass project gallery (photo credit not stated on the source page): https://mission-glass.com/projects/uw-life-sciences/
- Onyx Solar product/project description: https://onyxsolar.com/the-life-science
- Rights remain with source creators; visual references only, no photo pixels copied or redistributed.

Latest main Mapillary evidence run 46684746350, artifact 15507947990: downloaded the ZIP and viewed a contact sheet of all 48 actual JPEGs again. Only Gates has candidate records among the four research IDs (8), none of which appears among the downloaded JPEGs. No selected facade or camera heading is asserted from those images. Keep original image licenses/creator records in the evidence artifact and do not publish its pixels or credentials.

Validation: executed the complete regression assertion body against the actual world and real Three.js r160 (the existing MIT-licensed KAIST three.min.js blob 0c2f4ba351000d47f413873d8bb9c1a2f18cb37a, read-only). It passed real extrusion/instanced mesh construction, ground-based finite bounds, unchanged ring/height and input, winding/start invariance, paired IEB glazing, four direction-gated PV levels, false-ID exclusion and draw-object budget. Counts: Allen 2,494 (6 objects) and Gates 2,579 (10 objects), both unchanged; IEB 1,001 → 1,071 (7 objects, 28 side panes); LSB 4,323 → 5,142 (9 objects, 480 PV fins). No extra draw objects for the refinement. Exact test entrypoint uses three@0.160.1; the executed equivalent used upstream r160 in a JS runtime, not Node's package installation. Source commit e06250350591a60435269a56f32ce512e69c1c55; test commit 4bce018df6e0965d6d59a1f6386ab09664f42064.

Integration branch landmark review run 46710242949 succeeded, but it is not a render of these updated research buildings. Main Pages run 46693943053 still reports failure. Browser access to Pages is unavailable here; no new WebGL capture, GLB export, merge or deployment claimed. Integration owner should use the latest research branch and the now-working review workflow for the four mapped replacements, maintaining the original collision rings. Northlake Commons remains in Ai2's ownership.
