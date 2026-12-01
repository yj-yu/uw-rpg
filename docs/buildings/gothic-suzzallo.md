# Suzzallo Library: plaza facade model

## Identity and integration contract

UW campus marker SUZ / 975267: https://map.uw.edu/?id=2099#!m/975267?share
OSM relation 2955450 (outer way 222831555; inner way 222831556): https://www.openstreetmap.org/relation/2955450
The current way-only importer omits this relation. PR #19 provides a real relation snapshot and hole-aware collision; PR #18 documents why Allen Library (way 222831554) must not be renamed. The test fixture is copied from PR #19 commit bce823b7fde6bb7118a34d1ddf3fc355ddcb6bb3, © OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright. It is not a second runtime footprint. Map coordinates are metres, origin [-122.308,47.655], east +X, south +Z.

Integration worker: reconcile #19 with current main first, insert the verified relation only once (do not insert either member as a separate building), preserve its holes in obstacle tests and minimap. Import createSuzzallo from assets/buildings/gothic/suzzallo.mjs. In the existing landmark dispatch, call createSuzzallo(T,b) before generic createLandmark; use its result **instead of**, not in addition to, any old render. Keep the existing centroid terrain offset and collision ring. If the relation or plaza-facing edge no longer matches, the module returns null; do not silently substitute a different footprint or fill the courtyard. The public entrypoint and Pages workflow are intentionally unchanged. Assets are already copied by Pages.

## Observations and estimates

Official UW Facilities front-view photograph viewed: https://facilities.uw.edu/projects/current (photograph used as visual reference only; no copy or texture). UW Libraries documents brick, sandstone, terra-cotta, slate and stained/leaded glass: https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/. SAH Archipedia describes 11 upper 36-foot pointed windows and a three-bay entrance: https://sah-archipedia.org/buildings/WA-01-033-0085-11. The model uses those counts, visible pointed arches, mullions, buttresses and a slate reading-room ridge. The actual OSM plaza-facing pair of edges measures about 66 m. Eave, ridge, bay widths, brick colors, tracery and roof width are illustrative estimates, not a survey. Steps, statues, shields, corner towers and secondary elevations still need refinement. All geometry is original; no photographs embedded, no generic model duplicated. Uses the existing Three.js instancing approach already used in UW building batches and landmark geometry; upstream SNU CC0 asset manifest remains unchanged.

Mapillary run 46682433162 artifact 15506235649 contained 24 downloaded JPEGs. Four campus-area JPEGs visually inspected on 2026-12-02 KST:
- dankoop, https://www.mapillary.com/app/?pKey=617984216421832, [-122.3088247036,47.656361712898], compass 219.76°, spherical, plaza context, distant building silhouettes.
- kevatwork, https://www.mapillary.com/app/?pKey=303442252108522, [-122.30753156764,47.65505921819], compass 340.75°, spherical, brick facade and service-side context.
- dankoop, https://www.mapillary.com/app/?pKey=1418756768942992, [-122.30829265771,47.654554243293], compass 329.01°, spherical, campus path and brick masses.
- Zakronia, https://www.mapillary.com/app/?pKey=1536588290841239, [-122.30763987949,47.656655009503], compass 235.78°, perspective, Gothic-style vertical window groups and path.
CC BY-SA per artifact metadata. These images do not independently establish exact Suzzallo front bay dimensions, and are not reused as textures. No tokens or image files committed.

A newer successful run 46682595670, artifact 15507441267, was downloaded and checked before the handoff. It contains 48 downloaded JPEGs; seven campus-nearby JPEGs were viewed, including two already seen above. Five additional images (CC BY-SA per artifact) are:
- Zakronia, https://www.mapillary.com/app/?pKey=3763822743917806, [-122.30823771,47.656401720963], compass 128.61°, perspective: tall vertical stone facade beside a path.
- dankoop, https://www.mapillary.com/app/?pKey=3393243187601199, [-122.30886296999,47.656328895533], compass 217.25°, spherical: plaza context, distant silhouettes.
- kevatwork, https://www.mapillary.com/app/?pKey=753963893085688, [-122.30759487402,47.655238548836], compass 94.17°, spherical: steps and brick building backs.
- kevatwork, https://www.mapillary.com/app/?pKey=2291341864399308, [-122.30907722801,47.655160540369], compass 46.29°, spherical: rounded stone frontage and landscaped paths.
- dankoop, https://www.mapillary.com/app/?pKey=1351583252307508, [-122.30716040139,47.655533576406], compass 57.90°, spherical: covered brick arcade and glazing.
Nine unique JPEGs viewed across both runs. The new photographs are contextual and not asserted to be identifiable Suzzallo facade close-ups. No image assets copied.

## Tests

Run node tools/buildings/gothic/test-suzzallo.mjs for numeric plan checks. With three@0.160.1 installed, append --three for actual mesh bounds and courtyard roof ray checks. The pinned OSM fixture exercises identity, both boundary windings, missing hole, altered coordinates and neighboring Allen rejection. The pure plan was exercised before commit; actual Three.js render and GLB export remain pending. After integration, use the existing landmark review workflow and verify the Pages model list contains exactly one Suzzallo and Allen remains unchanged. The courtyard collision test belongs to integration because this module only supplies geometry.

## 2026-12-02 portal and silhouette refinement

Re-examined the actual official UW Facilities west facade photograph (https://facilities.uw.edu/projects/current; reference only, no image copied) and UW Libraries' architectural sculpture account (https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/). Observed three sharply gabled portal hoods, central split entrance forms, repeated buttress crowns and the tall thin sculptural forms beneath the roofline. UW documents three allegorical entrance figures and eighteen terracotta figures across the early exterior wings. The new original low-poly details approximate the front-facing forms, not a reconstruction of the individual figures or a claim that all eighteen stand on this facade.

The model now adds 103 instances (38 tapered forms, 12 inclined molding strips) using existing stone/trim box batches and a shared four-sided tapered primitive. The gabled portal hoods are open rather than opaque triangles masking the glazing. The 11 upper windows, three entrance bays, OSM exterior and courtyard rings, shell height, ridge and collision contract are unchanged. Relief dimensions, heights, and statue shapes are estimates. The added depth remains under 0.63 m from the facade line; the broad exterior stairs and railings are deferred until the integration worker can verify terrain and movement/collision.

Downloaded the previously identified Mapillary run 46682595670 artifact 15507441267 again; it still contains 48 review JPEGs. Examined contact-sheet thumbnails of the seven closest images (55–120 m from the mapped frontage, all previously listed above) and five farther context images. None establishes measured front-portal geometry; no Mapillary pixels are copied into the model. The existing landmark review run 46682957341 artifact 15508405180 was also downloaded: its geometry-matches.json has nine matches, none for Suzzallo, and its actual campus-map.png shows the missing footprint adjacent to Allen Library. This is a baseline map screenshot, not a rendering of this branch.

Local Node checks passed on the isolated ornament generator (103 instances, positive finite dimensions, 38 tapered forms, 12 mirrored sloped strips, relief and height bounds). The branch test extends these assertions against the pinned relation and checks the actual Three.js tapered instance count when the dependency is available. No new runtime dependency, copied texture or upstream asset. Actual branch WebGL review and GLB export remain unverified; no Three.js dependency or network access in the current local environment. Integration still depends on #19's relation import and the integration owner's hole-aware collision and single replacement dispatch.


## 2026-12-02 window tracery and evidence recheck

Viewed the actual UW Facilities front photograph (https://facilities.uw.edu/projects/current; photo by UW Facilities, reference only) and GLY project entrance photograph (https://www.gly.com/uw-seismic-improvements; reference only). The tall windows show narrow stone divisions, fine leaded panes, and curved tracery in their pointed heads. The entrance has broad exterior stairs and metal railings; these still require terrain/collision coordination rather than speculative collision geometry. No image pixels or copied textures are used.

The eleven upper bays now each use 53 original instanced bar segments: two stone mullions, three vertical and eight horizontal lead cames, 24 curved-lancet segments and a 16-segment stylized quatrefoil. The old flat upper inset arches and coarse grid are removed. The exact tracery pattern, thickness and dimensions are estimates. The existing stone and lead materials and box geometry are reused, with no new draw batches; the total plan contains 789 box/tapered instances and 44 arch instances. All remain close to the frontage, with the same mapped shell, hole and ridge. Numeric execution of the actual branch plan in JavaScript passed against the pinned OSM relation, including reversed exterior winding, missing hole and Allen ID rejection. The isolated 53-segment generator passed dimension and height checks. Three.js mesh execution, WebGL, GLB and live Pages verification remain pending.

Latest successful Mapillary evidence run 46684746350, artifact 15507947990 (https://github.com/yj-yu/uw-rpg/actions/runs/46684746350/artifacts/15507947990), downloaded: 48 actual JPEGs, eight closest to the mapped plaza facade midpoint inspected as contact-sheet thumbnails. All eight are spherical photos, CC BY-SA 4.0 per photo-review.json. Three were previously reviewed. Five additional views below show a covered brick/glass passage, not identifiable west-facade details:
- kevatwork, https://www.mapillary.com/app/?pKey=950363416070999, [-122.30727690995,47.655545679677], heading 83.36 degrees.
- kevatwork, https://www.mapillary.com/app/?pKey=301173122357892, [-122.30725054861,47.655552747667], heading 77.53 degrees.
- kevatwork, https://www.mapillary.com/app/?pKey=3490423204562060, [-122.3072243144,47.65556307207], heading 70.07 degrees.
- kevatwork, https://www.mapillary.com/app/?pKey=1333064284296390, [-122.30719877766,47.655572145936], heading 58.74 degrees.
- dankoop, https://www.mapillary.com/app/?pKey=733563865160210, [-122.30722771007,47.655507593292], heading 65.30 degrees.
The latest artifact labels nearby way 222831554 as Suzzallo; the label is not proof of identity. Do not use this mistaken candidate to position the actual model.

Downloaded successful main review run 46688328867, artifact 15511208732 (https://github.com/yj-yu/uw-rpg/actions/runs/46688328867/artifacts/15511208732). Its geometry-matches.json lists nine matches, none for relation 2955450. Opened its actual Suzzallo-Library-222831554.png: the capture depicts a generic flat-roof Gothic mass on the wrong ID, not the real library or this branch. models.json lists 11 targets and repeats the incorrect identity. Latest main e857544d0106e2ee256327bc95191bba703cdaca review run 46693950742 failed; PR #19 was reported nonmergeable against current main. Integration owner must reconcile #19 and remove the mislabeled way presentation while preserving the separate Allen footprint. No shared files changed here.
