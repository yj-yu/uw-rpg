# Raitt Hall: mapped Collegiate Gothic model

## Source and observation

OSM way [26447626](https://www.openstreetmap.org/way/26447626), Raitt Hall (RAI), copied as a test fixture from main 7dffad9df03d4cf6116a091645e7655d773e633a, data/world.json; © OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright. The exact 17 exterior vertices are preserved. Campus origin [-122.308,47.655], east +X, south +Z. UW DXARTS confirms the building identity and location: https://dxarts.washington.edu/facilities/raitt-hall.

Actually viewed the UW Facilities historical research report (Cathy Wickwire, 2004), printed pages 17 and 19: https://facilities.uw.edu/files/media/raitt-hall-hra.pdf. Historical photographs credited to MSCUA, University of Washington Libraries, Photo Coll 700. The south and southeast views show a raised central stone arched entrance, grouped rectangular multipane windows, repeating side bays, stone base, and pitched roof. The modern exterior image on Wikidata Q98429924 was also viewed for appearance; Commons attribution/license could not be independently retrieved, so no image pixels are copied. The original 3D geometry is not a scan. https://sah-archipedia.org/buildings/WA-01-033-0085-09 describes the brick and terra-cotta Quad ensemble.

South end 22.39 m and long southeast side 61.87 m are measured from exact mapped edges. The number of side bays, height (15.8 m eave / 21.2 m ridge), roof depth, portal details, colors and window proportions are illustrative estimates. Roof strip tested inside the mapped footprint. Exterior stairs and playable entrances are deferred until terrain/collision review; the arch is a visual aperture backed by a panel, not an accessible interior. Remaining elevations use the exact shell. No new generic asset or external texture. Reuses the existing UW/KAIST Three.js extrusion and instancing technique and UW landmark palette.

Mapillary run 46783272551 artifact 15557916413 downloaded: 48 JPEGs; four actual nearest thumbnails viewed, none verified as Raitt Hall's facade:
- Zakronia, 1536588290841239, [-122.30763987949,47.656655009503], heading 235.781 degrees, perspective, nearby Gothic campus building.
- dankoop, 617984216421832, [-122.3088247036,47.656361712898], heading 219.757 degrees, spherical, plaza context.
- kevatwork, 1333064284296390, [-122.30719877766,47.655572145936], heading 58.739 degrees, spherical, covered passage.
- kevatwork, 3490423204562060, [-122.3072243144,47.65556307207], heading 70.073 degrees, spherical, covered passage.
All CC BY-SA 4.0 per archive, https://creativecommons.org/licenses/by-sa/4.0/; source links https://www.mapillary.com/app/?pKey= followed by the respective ID. No images or tokens committed.

## Integration contract

Integration owns game.js. Invoke createRaittHall(T,b,{foundationDepth:foundation+.25}) before the generic landmark factory for the single mapped way. Preserve existing centroid terrain offset, label, footprint and collision. The factory returns null for incorrect ID, identity, holes or displaced frontage. It supplies one visual root at y=0, or optionally extends the foundation below ground for existing terrain handling. Mark review source as a specialized facade and skip generated-landmark GLB replacement for this ID until a dedicated model is reviewed; never render the generic model as well. Do not change the shared landmark registry from this branch.

Actual isolated Three.js revision 160 from read-only KAIST blob 0c2f4ba351000d47f413873d8bb9c1a2f18cb37a: 14 checks passed, including mesh bounds, exact instance count, roof ray, portal aperture/jamb rays and foundation. 524 box instances plus 2 arch meshes; 4 instanced batches. Run node tools/buildings/gothic/test-raitt.mjs and with three installed append --three. No GLB, WebGL screenshot or integrated browser review produced this pass. Latest main Pages publication run 46790534271 succeeded; that does not verify this branch. Keep draft pending integrated browser and collision review. Suzzallo #19 and #31 remain separate dependencies; no shared or upstream file changed.
