# SNU camera and minimap preferences

Source: [SNU Online ui-options.js](https://github.com/yj-yu/gwanak-rpg/blob/main/ui-options.js), verified blob `c5c27a39b7ffa47e6e390e491922d4b3958e2a1d`. Reused the source camera multiplier, checkbox/range generators, preference UI styles, sync and input bindings under the maintainer's explicit reuse instruction. No root LICENSE file was found in either SNU or KAIST at the inspected main refs; this is not a new public license grant. Existing upstream credits remain intact.

The UW bridge mounts these controls in the existing Settings dialog after the SNU minimap panel is registered. Only supported options are exposed: camera sensitivity/inversion, minimap visibility and the existing distance slider (now matching the camera's 4–120 range). The selected settings distance persists; wheel/pinch zoom remains temporary. Storage: `uw.uiopt.v1`; panel visibility uses the existing UW panel namespace. The engine's original wheel/pinch behavior is retained.

The camera section and minimap share one options object. The loader accepts older `uw.camera.options.v1` preferences when no combined record exists. The next edit writes the combined record. A pointer drag applies inversion and sensitivity exactly once. Pinch and wheel zoom ignore inversion.

Run `node tests/snu-options.test.mjs`, `node tests/camera-options.mjs` and `node tests/camera-ownership.mjs`.
