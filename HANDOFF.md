# UW RPG development handoff

## Mission
Build an English-only, community-driven online campus RPG for the University of Washington, Seattle. The Quad's cherry blossoms are the signature experience; a postdoctoral research journey is a major story theme.

## Reference repositories (read-only)
- https://github.com/yj-yu/gwanak-rpg — mature world, vehicles, quests, suggestions, persistence and Mapillary tooling.
- https://github.com/yj-yu/kaist-rpg — vehicle entry animation, traffic, wanted AI, wildlife.
- https://github.com/yj-yu/postech-rpg — campus adaptation.
- Gwanak's templates/campus-rpg/campus.config.example.json is an early config, not a complete engine.

Audit code and asset licenses before porting. Do not modify upstream repositories, copy credentials, player records or production endpoints. Separate campus data from reusable modules.

## Current baseline
Schematic Three.js exploration prototype with movement, landmark discovery, cherry trees and basic obstacle checks. Not a surveyed map. Multiplayer, real geography and research quests are not yet implemented.

## Priorities
1. Collect public OSM building footprints, paths, elevation and verified campus coordinates; retain attribution.
2. Rebuild the Quad, Suzzallo Library, Red Square, Drumheller Fountain and the HUB; use licensed photo references, including Mapillary. Prefer street details over replacing better assets.
3. Add cherry blossom seasons, petals, Seattle rain, the postdoc journey, library quests and a husky companion.
4. Port vehicles, rideable robots and research quests through common interfaces; separate clock from physics.
5. Build independent multiplayer, authentication, saving, moderation and shared vehicle ownership.
6. Add community suggestions, photo contributions, AI-assisted PR review and reproducible tests.
7. Extract a reusable campus template for future universities.

## Campus building assets

Gerberding Hall, Architecture Hall and Bagley Hall are registered as separate photo-guided assets. [Gerberding evidence](assets/buildings/campus/gerberding-hall.md) · [Architecture Hall evidence](docs/architecture-hall-references.md) · [Bagley evidence](docs/BAGLEY_HALL_EVIDENCE.md)

Odegaard Undergraduate Library, Meany Hall, and Mary Gates Hall have photo-guided editable scenes and GLBs registered against their map footprints. See the [Odegaard exterior record](assets/buildings/campus/odegaard-library.md), [Meany Hall exterior record](docs/meany-hall-references.md), and [Mary Gates Hall exterior record](docs/MARY_GATES_HALL_EVIDENCE.md) for source angles and estimated details.

Kane Hall, the Husky Union Building, Guggenheim Hall, and Anderson Hall use individually modeled, photo-guided exteriors and their existing OSM footprints for collision. These four GLBs are registered in the campus landmark manifest. The photo records for [Kane Hall](docs/kane-hall-references.md), [HUB](assets/buildings/campus/husky-union-building.md), [Guggenheim Hall](docs/guggenheim-hall-references.md), and [Anderson Hall](docs/ANDERSON_HALL_EVIDENCE.md) document the comparison angles and model limits. Landmark review checks each registered GLB against the actual scene replacement.

Raitt, Savery, and Miller Halls have editable Blender files and runtime GLBs alongside Smith Hall. All four use their individual OSM outlines and are registered in `assets/buildings/campus/landmarks.json`. The shared builder takes the optional slugs `smith-hall raitt-hall savery-hall miller-hall` after the output directory. The [UW historical survey](https://facilities.uw.edu/files/media/ah_nomination_220926-web.pdf#page=81), [UW Quad photo collection](https://eventservices.uw.edu/spaces/quad/), and [UW's Raitt Hall archive photo](https://digitalcollections.lib.washington.edu/cdm/ref/collection/uwcampus/id/5) are visual references. The individual footprints, window rhythm, and entrance forms guide these models. Secondary elevations and roof details are estimated.

Ai2's Northlake Commons uses separate office wings, glass at the waterfront ends, darker staggered panels around the upper windows, and glulam galleries over a shared podium. The game imports [OpenStreetMap relation 16056550](https://www.openstreetmap.org/relation/16056550) from `data/landmark-sites.json` and keeps the courtyard opening in the footprint collision and plinth. The game uses the terrain walking surface, so stairs and elevated galleries are visual geometry. Rebuild the GLB, editable source and three views with `blender --background --python-exit-code 1 --python tools/buildings/build_northlake_commons.py -- ../northlake-review`. See the [Northlake photo index](docs/northlake-commons-references.md) for the view-by-view modeling decisions.

Gowen Hall and Denny Hall have individually modeled elevations and are registered in the campus asset manifest. See the [Gowen Hall photo index](docs/gowen-hall-references.md) and [Denny Hall photo and build record](assets/buildings/campus/denny-hall.md).

Smith Hall (OSM way 118781383) uses the mapped footprint and a photo-guided Quad-facing elevation. The existing footprint remains the game's collision ring. The roof profile, entrance placement, dimensions, and secondary elevations are approximations. References are [Cody Logan's Quad photograph](https://commons.wikimedia.org/wiki/File:Smith_Hall,_University_of_Washington.jpg), [Zoshua Colah's facade photograph](https://unsplash.com/photos/beautiful-collegiate-gothic-building-stands-on-a-campus-qxaZIH7f3Q0), and [Seattle's landmark survey, figure 78](https://www.seattle.gov/documents/departments/neighborhoods/landmarkspreservationboard/meetingdocuments/lpb122122uwandersonhallnom.pdf#page=81). Photos are reference only. The editable source and runtime GLB are in `assets/buildings/campus/`. Rebuild from the repository root with `blender --background --python-exit-code 1 --python tools/buildings/build_smith_hall.py -- ../smith-review`.

`assets/buildings/campus/suzzallo-west-facade.blend` contains the Red Square elevation and west reading-room wing. The accompanying GLB has 76,048 triangles and 10 material primitives. Rebuild with Blender 4.5 LTS from the repository root:

```text
blender --background --python-exit-code 1 --python tools/buildings/build_suzzallo_facade.py -- ../suzzallo-review
```

The west facade uses original materials. The [Suzzallo west wing evidence](docs/SUZZALLO_WEST_WING_EVIDENCE.md) records the three reviewed views and details of the 11-bay reading-room facade and three recessed entrance portals.

The game places the fitted `suzzallo-library.glb` on [Suzzallo Library relation 2955450](https://www.openstreetmap.org/relation/2955450). The mapped Red Square edge defines the west wing's bearing and width. The plaza-side terrain sample defines its base. The relation has an open courtyard and shares one wall with [Allen Library way 222831554](https://www.openstreetmap.org/way/222831554). Allen remains a separate building. The later Suzzallo wings use simplified envelope geometry. Rebuild the fitted scene with `blender --background --python-exit-code 1 --python tools/buildings/place_suzzallo_library.py -- ../suzzallo-placement`.

Use MAPILLARY_TOKEN in GitHub Secrets; never commit it. See Gwanak docs/MAPILLARY.md for the evidence workflow. Do not claim automatic image-to-mesh reconstruction.

## Outdoor scenery

The north Memorial Way entry uses mapped monument anchors for its bronze W and memorial pylons. Sylvan Grove adds the four Ionic columns, the two stair runs, and photo-guided planting around the mapped lawn. [Memorial Way evidence](docs/MEMORIAL_WAY_EVIDENCE.md) · [Sylvan Grove evidence](docs/sylvan-grove-references.md)

Red Square, the Liberal Arts Quad, Drumheller Fountain and the Northlake trail edge have photo-guided ground surfaces and planting details. Existing paths and collision footprints provide their map context. [Red Square evidence](docs/RED_SQUARE_EVIDENCE.md) · [Quad evidence](docs/quad-landscape-references.md) · [Drumheller and street evidence](docs/DRUMHELLER_AND_STREETS.md) · [Northlake landscape evidence](docs/NORTHLAKE_LANDSCAPE_EVIDENCE.md)

All UI, quests, documentation and issue templates must be in English. Test desktop/mobile input, collisions, performance, server behavior and screenshots before merge. Update this handoff after each verified milestone.

## ETAVERSE photo gallery
- P or the camera button captures the actual renderer. The confirmation panel uploads only after a deliberate click, using school=uw at the shared univ-world /photos endpoint. Optional public nickname and caption; no account data. The deletion token is stored in univ.myphotos on the same origin. The adapter is disabled in review mode. Contract check: node tests/etaverse-photo.test.cjs.
