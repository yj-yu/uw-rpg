# Suzzallo roof integration candidate — 2026-12-06

This clean candidate carries the seven scoped files from draft #112 at `5fb12fd6752ad2f268c6f61b7564e772e85e27e5` onto main `49e9f6556b41b37b3aec083c9295465c25669541`. The existing two GLBs are reused byte-for-byte, not newly exported. The previous PR remains a historical record. Do not merge both.

The new folded ridge-cap guard requires the eight planned corners and eight exposed faces. It rejects matched but displaced high/low caps that could evade sparse roof-slope probes. The original roof silhouette, metric coordinates, OSM collision and model registration stay unchanged. The dimensions are design estimates, not surveyed.

Verified the actual current landmark-sites relation 2955450 (36 exterior and 12 courtyard coordinates including closures), current world origin [-122.308,47.655], and both checked-in GLB cap accessors. 14 focused JavaScript checks passed using the exact guard and decoded binary accessors (originals, shifted caps, duplicate faces and triangle-order invariance). Native Three.js/GLTFLoader and changed-model WebGL tests were not run in this environment. The native regression was added to the existing test.

UW Libraries: https://lib.uw.edu/locations-hours/suzzallo-and-allen-libraries-history/ confirms slate and the 1935 southeast wing. SAH Archipedia: https://sah-archipedia.org/buildings/WA-01-033-0085-11 confirms its gabled roof. Mapillary workflow artifact 15511209810 contains metadata only; older artifact 15506235649 contains 24 review JPEGs, visually reviewed as a contact sheet. Image 1536588290841239 (Zakronia, CC BY-SA) shows Gothic masonry and window divisions but does not establish ridge cap dimensions. No photo pixels imported, no new imagery claim. Existing OSM ODbL attribution and original material provenance retained.

Integration owner: wire the existing `loadCampusSuzzalloBakedRoofLOD` after authoritative model assignment, retain one registration and unchanged collision. Run the native regression, actual landmark-review screenshot and Pages validation before public integration. No startup files modified here.
