# SNU role picker port

- UW base: `ab3608bc17dd29455abfdb7426f5211a8eb2bebb`.
- SNU upstream: [rpg.js rolePicker](https://github.com/yj-yu/gwanak-rpg/blob/d4ede5159c1ae6197e5128a2640ba63ccff93cef/rpg.js), revision `d4ede5159c1ae6197e5128a2640ba63ccff93cef`; role grid iteration, icon/name/pitch, click selection adapted. The already imported SNU menus.js shell and menus.css classes gm-sec, gm-bag, gm-item, gm-q remain in use. No upstream server, private data, schedule, save or asset copied. No root LICENSE found in the inspected upstream trees; reuse limited to maintainer-authorized code.
- KAIST [rpg.js](https://github.com/yj-yu/kaist-rpg/blob/c5091da969d6ca16c053afd6ab4c2391e3d91aa1/rpg.js) reviewed for exploration objectives; no separate KAIST XP or state engine introduced in this UI change.

Character menu now offers four UW roles. Role goals are derived from the current UW discovery targets and the existing visited set, with deduplication, a cap to available locations and a visibly labelled fallback. Switching roles does not grant or reset XP, cash or discovery records. Only the selected role ID is stored under uw.role.v1. The role changes the character icon and offline display label; it is not an authenticated identity.

The Character tab displays the active role after the XP meter and current exploration counts. Role goals use the available map points. The thresholds adapt to the number of matching landmarks. Role changes do not award XP or change inventory.

Run `node tests/snu-role-picker.test.cjs` and `node tests/character-progression.test.cjs`.
