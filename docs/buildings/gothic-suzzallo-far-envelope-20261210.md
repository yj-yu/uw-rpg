# Suzzallo far envelope candidate (2026-12-10)

Optional **offline** far-distance alternative to the gutter-inclusive roof replacement. The authoritative native library blob is `08c9a1a1e7bb5275657f40b7fdb53ddb5483a543`. The existing OSM relation 2955450 (OSM contributors, ODbL 1.0) and registration, ground anchor, collision footprint and transforms remain unchanged; no additional object is registered.

The existing 122-triangle far roof and gutters are reused. Only native primitives 8 and 9 (Reading-room brick courses and West roof slate courses) are omitted: 11,420 + 15,922 triangles. All retained primitive attribute and index bytes, materials, scene roots and transforms are identical to the prior far candidate. This intentionally removes shallow surface detail, not the underlying masonry, roof, or stone tracery. It is not a close-range improvement or a surveyed model.

- Previous full far candidate: 3,726,772 bytes, 87,672 triangles.
- New full far candidate: 2,467,400 bytes, 60,330 triangles; 18 retained primitives and 67 retained buffer views.
- Stored GLB: `assets/buildings/gothic/suzzallo-far-envelope.glb`, Git blob `0219297abe28411b0b1e701ec4b98efe88dcc6aa`.
- Rebuild/check: `node tools/buildings/gothic/check-suzzallo-far-envelope.mjs --write`. Default mode does not write.

Existing roof/footprint verification: 722 checks, 8,383 coverage samples, 235.410 m² trimmed covered deck. Independent isolated JavaScript execution on actual repository bytes confirmed deterministic output, rejection of double reduction and exact retained attributes. The Node CLI and WebGL render were not executed because the local Git/CDN network is unavailable. A distance transition and in-game replacement require integration-owner review; do not use this far asset as the sole close-range model.

Evidence: UW Libraries https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/ confirms slate, brick and leaded glass; UW Facilities https://facilities.uw.edu/blog/posts/2025/08/21/suzzallo-seismic confirms the Grant Lane wing. Mapillary photo 666691518659257 (kevatwork, CC BY-SA 4.0, spherical heading 56.733°, longitude -122.30741599908, latitude 47.655512066732) was directly viewed from artifact 16242923829; passage, brickwork, stone bands and large windows visible, no roof dimensions measured. No reference photo pixels embedded. Existing roof/gutter dimensions remain estimates.
