# Indexed Suzzallo slate roof (2026-12-03)

Reuses the original slate tile layout, colors, silhouette and Three.js r160 material. Four vertices and six indices per tile preserve color discontinuities and the ridge while avoiding duplicate triangle vertices. No change to OSM relation 2955450, courtyard, collision, dimensions, draw batches, attribution or textures. Tile dimensions remain illustrative; see gothic-suzzallo-slate.md and gothic-suzzallo.md.

- high: 5220 to 3480 roof vertices, 1740 triangles, 371728 to 319696 GLB bytes.
- low: 12 to 8 roof vertices, 4 triangles, 136096 to 136184 GLB bytes.

Actual MIT-licensed KAIST Three.js r160 (blob 0c2f4ba351000d47f413873d8bb9c1a2f18cb37a) constructed both old and indexed meshes against the existing fixture frontage. Expanded positions and colors match exactly, normals within 1e-5; original GLB attributes also checked against the original mesh. Existing GLB binary roof views were replaced directly with indexed geometry; all earlier buffer bytes unchanged. Regression script: node tools/buildings/gothic/test-suzzallo-indexed-slate.mjs with three@0.160.1. No full exporter rerun, GLTFLoader roundtrip, new WebGL render or FPS measurement.

Mapillary run 46783272551 artifact 15557916413 (48 JPEGs) downloaded. Actual thumbnails of 617984216421832 (dankoop), 753963893085688 (kevatwork), and 1536588290841239 (Zakronia) reviewed; prior GPS, heading, creator and CC BY-SA credits in gothic-suzzallo.md. Plaza, service stairs, and collegiate Gothic facade context, not verified slate detail; no pixels copied. Latest Mapillary-specific run could not be determined. Main 4f828e5086aea207e333f02908c1176e7db3f168 review run 47006630585 artifact 15672691232 lists ten matches, none Suzzallo. Pages run 47006630413 reports success for main only. PR #19 remains nonmergeable; #31 is draft. No shared entrypoint or upstream changes.
