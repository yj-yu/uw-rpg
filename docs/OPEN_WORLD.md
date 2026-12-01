# UW RPG: Seattle Open World

## Scope
Build an independent, English-only, GTA-style community campus RPG spanning UW Seattle, University District (The Ave), and University Village. Include Husky Stadium and Union Bay as adjacent exploration areas. Use one continuous georeferenced world, not separate teleport-only maps.

## Geography
Initial corridors: NE 45th Street, University Way NE, 15th Avenue NE, Montlake Boulevard NE, NE Pacific Street, Stevens Way and the Burke-Gilman Trail. Include U District Station, the Quad, Red Square, Suzzallo Library, Drumheller Fountain and University Village. Verify road connectivity, pedestrian restrictions, terrain and building footprints using public GIS/OSM. Preserve attribution. Proposed initial scope is not a surveyed boundary.
Reference: https://kingcounty.gov/en/dept/metro/routes-and-service/schedules-and-maps/boarding-maps/u-district-station

## Reuse strategy
Audit and adapt compatible code from yj-yu/gwanak-rpg, yj-yu/kaist-rpg and yj-yu/postech-rpg; keep upstream repositories read-only. Verify licenses before copying. Do not copy credentials, player data or production endpoints.
- Shared movement, camera, physics, collision and world streaming.
- Vehicles, entry/exit, traffic, fictional wanted levels and pursuit AI.
- NPC schedules, quests, inventory, economy, save/load and multiplayer.
- Mapillary evidence workflow and campus configuration.
- Community suggestions, photo contributions, AI-assisted PR review.

## Milestones
1. Establish GIS import, local metric coordinates and terrain/road/building layers across all three core districts.
2. Integrate playable movement, road-connected vehicles, traffic and collision; keep campus pedestrian zones distinct.
3. Add English-only research journey, cherry blossom seasons, Seattle rain, husky companion, deliveries and shopping quests.
4. Add fictional open-world action systems and independently hosted multiplayer with moderation.
5. Add photo evidence review and continuous realism improvements.

## Acceptance
A player can walk from the Quad to The Ave, enter a vehicle, drive along a connected road network to University Village, park and exit without loading a separate world. Verify geometry, collision, performance and input; document remaining approximations. Never represent synthetic geometry as surveyed data.

This document defines scope only; implementation and testing remain pending.

## Compact western extension
Include Ai2 at Northlake Commons (3800 Latona Ave NE; https://allenai.org/contact) as the western research destination. Keep the world bounded by the Ai2–University Village corridor; avoid expanding farther into Seattle. Initial import rectangle: south 47.647, west -122.330, north 47.669, east -122.291. Refine playable boundaries after validating map coverage. Prioritize street fidelity over area.
