# UW exploration save slots

Source: authorized SNU Online `menus.js` save(body), lines 214–232, at [34a26c4](https://github.com/yj-yu/gwanak-rpg/blob/34a26c406a81962fd9b2b65ca9fc917cc4f4e896/menus.js#L214-L232); save/read/load/del pattern in [rpg-deep.js](https://github.com/yj-yu/gwanak-rpg/blob/34a26c406a81962fd9b2b65ca9fc917cc4f4e896/rpg-deep.js#L193-L219). Existing `systems/ui/gwanak-menus.css` is byte-identical to upstream `menus.css` (blob 15b8c0240ac734111271b6f7fa16e86a9e8dc35a). Both upstream repositories report no root license; only expressly authorized source is reused, no third-party assets or records copied.

The active save uses `uw-rpg-exploration-v1`. Three manual snapshots use `uw.exploration.slot.v1.{1,2,3}`. Auto displays the live exploration state. Snapshots preserve visited landmarks, XP, cash and dispatch records together. This keeps medal progress and one-time dispatch rewards consistent. Coordinates, role, camera settings and multiplayer state stay unchanged.

Finish or cancel an active dispatch before loading. Overwriting, loading and deleting require confirmation. Loading writes to local storage before replacing live data. Corrupt data or failed writes leave the active save intact. The save stays in the current browser.

Run `node tests/uw-exploration-slots.mjs` for persistence, restore, malformed records and active dispatch coverage.
