# SNU role picker port

- UW base: `ab3608bc17dd29455abfdb7426f5211a8eb2bebb`.
- SNU upstream: [rpg.js rolePicker](https://github.com/yj-yu/gwanak-rpg/blob/d4ede5159c1ae6197e5128a2640ba63ccff93cef/rpg.js), revision `d4ede5159c1ae6197e5128a2640ba63ccff93cef`; role grid iteration, icon/name/pitch, click selection adapted. The already imported SNU menus.js shell and menus.css classes gm-sec, gm-bag, gm-item, gm-q remain in use. No upstream server, private data, schedule, save or asset copied. No root LICENSE found in the inspected upstream trees; reuse limited to maintainer-authorized code.
- KAIST [rpg.js](https://github.com/yj-yu/kaist-rpg/blob/c5091da969d6ca16c053afd6ab4c2391e3d91aa1/rpg.js) reviewed for exploration objectives; no separate KAIST XP or state engine introduced in this UI change.

Character menu now offers four UW roles. Role goals are derived from the current UW discovery targets and the existing visited set, with deduplication, a cap to available locations and a visibly labelled fallback. Switching roles does not grant or reset XP, cash or discovery records. Only the selected role ID is stored under uw.role.v1. The role changes the character icon and offline display label; it is not an authenticated identity.

## Integration
No changes to game.js, index.html, shared UW bridge, maps, models or upstream repositories. PRs #59 (pause/bag), #68 (map gestures), #66 (panel input) and other pending UI work should be reconciled against latest main without overwriting their changes. Keep the renderCampusRoles call after the Character renderer; preserve the authoritative XP fix from #59. No new CSS or entrypoint dependency.

## Verification and limits
Run `node tests/snu-role-picker.test.cjs` from a checked-out branch. The same test body was executed against the fetched adapter in a JS runtime: 21 checks passed (whole adapter parse, model/persistence, simulated DOM click and rerender). This is not a browser smoke test. Local DNS could not resolve GitHub Pages or raw.githubusercontent.com; browser appearance and branch deployment remain unverified. Existing main Pages workflow [46855666065](https://github.com/yj-yu/uw-rpg/actions/runs/46855666065) reported success. This branch does not change that deployment.

Role schedules, abilities, stats, job-specific quests, equipment, multiplayer identity and rewards require separate gameplay integration. No fabricated completion or XP. No new photo-based geometry work; the realism sprint ended and the original systems/UI scope is active.
