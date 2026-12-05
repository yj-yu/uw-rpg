# SNU camera and minimap preferences

Source: [SNU Online ui-options.js](https://github.com/yj-yu/gwanak-rpg/blob/main/ui-options.js), verified blob `c5c27a39b7ffa47e6e390e491922d4b3958e2a1d`. Reused the source camera multiplier, checkbox/range generators, preference UI styles, sync and input bindings under the maintainer's explicit reuse instruction. No root LICENSE file was found in either SNU or KAIST at the inspected main refs; this is not a new public license grant. Existing upstream credits remain intact.

The UW bridge mounts these controls in the existing Settings dialog after the SNU minimap panel is registered. Only supported options are exposed: camera sensitivity/inversion, minimap visibility and the existing distance slider (now matching the camera's 4–120 range). The selected settings distance persists; wheel/pinch zoom remains temporary. Storage: `uw.uiopt.v1`; panel visibility uses the existing UW panel namespace. The engine's original wheel/pinch behavior is retained.

Integration: PRs #51 and #55 also touch uw-bridge.js; retain all three mount calls when integrating. PR #37 touches camera.js; retain the sensitivity multipliers in its pointermove handler. No index.html or game.js changes are required. Unsupported SNU label registry, autosave slots, notification categories, auto-pickup and other dependencies are deferred until their actual UW engine interfaces are available. No credentials, records, server URLs or third-party assets copied.

Test: `node tests/snu-options.test.mjs` (Node 22 supports ESM syntax detection for camera.js). The same assertion body was executed against the generated source in an isolated JS runtime. Real DOM/mobile/WebGL and Pages deployment need integration smoke testing before merge.
