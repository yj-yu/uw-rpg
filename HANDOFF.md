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

Use MAPILLARY_TOKEN in GitHub Secrets; never commit it. See Gwanak docs/MAPILLARY.md for the evidence workflow. Do not claim automatic image-to-mesh reconstruction.

All UI, quests, documentation and issue templates must be in English. Test desktop/mobile input, collisions, performance, server behavior and screenshots before merge. Update this handoff after each verified milestone.
