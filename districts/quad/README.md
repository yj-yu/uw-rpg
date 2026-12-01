# Quad Yoshino grove

The default mapped UW world does not yet call its demo-only cherry tree builder. This district supplies a reusable Three.js group, without modifying the shared entrypoint.

```js
import { createQuadDistrict } from './districts/quad/index.js';
// Inside the successful OSM initialization path, after build(data):
scene.add(createQuadDistrict(THREE, data, { blocked, season: 'spring' }));
```

Use the engine's real terrain sampler as `heightAt(x,z)` once Seattle elevation is available. Spring is an artistic preview, not live bloom status. Supported seasons: spring, summer, autumn, winter. The module uses three instanced batches at most, no additional assets, network calls or animation loop. It does not add tree collisions; the integration owner may choose a trunk-only collision layer. The returned group's `userData.treeCount` records accepted placement sites; no placement if the named hall geometry is missing. Actual locations are approximations; the 29-tree target may be reduced for path and building clearance. Do not claim a survey.

## Verification

Run `node districts/quad/quad.test.mjs` from a checkout. The fixture exercises count, determinism, blocked locations and missing halls; the checkout test also checks the bundled OSM map. The synthetic fixture placement was executed and passed during implementation. Actual map and browser checks remain necessary before integration.

## Provenance

- [UW campus cherry tree map](https://www.washington.edu/cherryblossoms/campus-map-of-cherry-trees/) and [UW cherry tree history](https://www.washington.edu/cherryblossoms/behind-the-blossoms/): species, count, enclosing halls. No photos or map images copied.
- [KAIST campus-planting.js](https://github.com/yj-yu/kaist-rpg/blob/ba5a1bd93c4a059b4e1b3095538da167f47fe014/campus-planting.js): reviewed instanced vegetation, clearance, terrain-height and crown geometry interfaces. No explicit source license found at repo root.
- [SNU zone-assets.js](https://github.com/yj-yu/gwanak-rpg/blob/72ebb5d4d7104e2900860d3f5fe7193cd121c8f2/zone-assets.js): reviewed seasonal cherry props and palette approach. No explicit source license found at repo root; existing CC0 furniture remains available via UW campus-furniture.js, but the audited CC0 manifest contained no cherry tree asset. Original compatible geometry therefore avoids copying unlicensed source or unrelated geography.
