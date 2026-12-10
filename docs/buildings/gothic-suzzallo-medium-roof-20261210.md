# Suzzallo medium roof candidate

OSM relation [2955450](https://www.openstreetmap.org/relation/2955450), OSM contributors, ODbL 1.0. Optional visual LOD, not a second registered building. Reuses four-triangle far slate surface and its material from #161 (low blob ffbce1e1cc0e588b197f9396dd461bc63071e8cb); retains compact near brick gables, ridge, stone rake bands and eaves (high blob 5385aa8daaff5c8b1433fba3be98f5080d7bd0ee). No photo pixels or new dimensions. The 1935 Grant Lane roof remains estimated. UW Libraries https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/ confirms slate and brick; UW Facilities https://facilities.uw.edu/blog/posts/2025/08/21/suzzallo-seismic confirms the south wing. No new JPEG reviewed.

130 triangles, 192 vertices, 8380 bytes; 509 focused JS checks against actual stored source bytes. Reproduce with `node tools/buildings/gothic/check-suzzallo-medium-roof.mjs`. Near asset unchanged. Optional medium-distance roof only, not automatic LOD. Integration owner must select instead of high roof and preserve single registration. Do not combine both visible meshes. For deck clipping continue using high roof as reference before selecting visual LOD. Native loader and candidate WebGL not tested; no shared files changed.

## Complete fixed-detail replacement variants (2026-12-10)

The single-asset builder now accepts `--roof-lod=near|medium|far` (one only; near remains the default). Deck clipping always uses the pinned high-detail slate. Medium and far each pass 10,402 projected high-slate vertex and triangle centroid samples against the four coarse projected triangles, with a 0.1 mm numerical tolerance. This is sampled coverage, not a continuous proof. Only the selected roof is added. Distinct output names prevent overwriting the near asset.

Actual trim, packing, combine, verify and projection functions evaluated in isolated JS against main 8b53c4a19683d6ea0c0b8b411297d9d31c3d03e5:

| Roof detail | Roof triangles | Roof vertices | Combined bytes | Combine checks |
| --- | ---: | ---: | ---: | ---: |
| Near | 4663 | 6049 | 3868028 | 21447 |
| Medium | 130 | 192 | 3723496 | 667 |
| Far | 66 | 130 | 3722792 | 415 |

All use the same clipped native geometry (235.410 m² removed; 8,383 high-roof coverage samples). Run `node tools/buildings/gothic/check-suzzallo-single-asset.mjs --trim-covered-deck --compact-native --roof-lod=medium --write` to produce `assets/buildings/gothic/suzzallo-single-asset-trimmed-compact-medium.glb`. Full medium binary upload failed with an HTTP/2 body error. No complete binary committed; no automatic runtime LOD, native loader test or new candidate WebGL. Main Pages 48491559919 succeeded; main landmark artifact 16373594104 (review run 48491559762) directly reviewed, rear roof still flat.

Archived Mapillary artifact 16242923829 contains 48 JPEGs; directly reviewed image 666691518659257 (kevatwork, CC BY-SA 4.0; computed heading 56.733°, computed location [-122.30741599908,47.655512066732]). Visible brick, pale stone bands, tall windows and covered passage; no roof measurements. Latest Mapillary archive status not independently established. UW Libraries and UW Facilities references above confirm slate and the 1935 south wing. No source pixels copied. The registered relation/2955450 remains the sole target, with Allen Library separate. Integration owner must test actual browser rendering before replacing the existing registered model once; do not install the detached roof overlay alongside it.
