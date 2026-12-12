# SNU pause and discovery bag migration (2026-12-02)

- Source: [yj-yu/gwanak-rpg menus.js](https://github.com/yj-yu/gwanak-rpg/blob/main/menus.js), inspected blob `9a00e5c50ea8aba2c02463572f72eb2ef9a530a3`. Reuse is within the maintainer's explicit authorization. Retain source credits and existing SNU menu CSS. No asset, endpoint, credential or player-record copying.
- Direct port: pause/resume markup, overlay transitions and menu focus from SNU; English labels and UW clock/engine adapter. The bag uses the original equipment-doll and item-grid structure with real UW exploration records. Click a mapped discovery to locate it on the campus map.

The pause screen opens with Escape. Press I or open Bag in the menu to inspect discoveries. The character tab reads the current UW progression model, with 200 XP per level. Equipment slots stay disabled until item gameplay exists. Choosing a role changes personal exploration goals without affecting past rewards.

Run `node tests/snu-pause-bag.test.cjs` and `node tests/gwanak-menu-keyboard.test.cjs` for menu transitions, focus, equipment slots and discovery item coverage.
