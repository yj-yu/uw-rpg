# Upstream engine migration

Use KAIST RPG as the primary architectural reference and SNU RPG as the secondary source of mature gameplay and graphics. Reuse files directly when their licenses or maintainer authorization permit it; preserve third-party credits. Keep the existing UW game available until the replacement passes browser smoke tests.

## Migration order
1. Convert UW OSM world.json into the shared campus schema: origin, metric bounds, buildings b, roads r, land areas a, POI, campus polygons and independently sourced height grid hm. Never substitute Daejeon or Seoul geography or fabricate surveyed elevations.
2. Reuse the generic terrain, road, building batching, player controls, HUD and minimap interfaces. Strip KAIST-specific building IDs, route coordinates, facade overrides and Korean UI. Keep English-only UW identity.
3. Adapt vehicles, NPC behavior, combat, fictional wanted AI, progression, interactions and local saves to the Seattle road network. Keep all saves and multiplayer endpoints independent from upstream.
4. Adapt SNU atmospheric lighting, seasonal visuals, rain, snow, clouds, distant scenery and CC0 models. Use Seattle coordinates and Pacific time. Real terrain must come from appropriate local elevation data.
5. Port role-based quests, daily objectives, exploration, achievements and minigames; replace institution-specific facts and stories with UW content.
6. Validate desktop and mobile startup, movement, zoom, collision, vehicles, asset loading and performance before replacing the public entrypoint.

## Parallel development
Engine integration owns shared startup files. Region workers own separate modules. Inspect latest main and open PRs before editing, use feature branches, and do not overwrite other work. No upstream changes, credentials, private records or production endpoints. Reuse licensed assets from pinned revisions. If licensing or binary transfer blocks direct reuse, document it and use compatible alternatives.

This is a migration specification, not a claim that the full upstream engine has been ported.
