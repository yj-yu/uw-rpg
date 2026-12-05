# Pattern Lab selective integration (2026-12-05)

This is a narrow integration of the already developed Pattern Lab from draft [#85](https://github.com/yj-yu/uw-rpg/pull/85), not a second codex system. Base: main 5eb135084638458cbef49dbdeeb24fd233c03912 (merged #141). Preserve its existing 30 card and five rally records exactly. Add three cards and one rally with the original IDs from #85. The existing localStorage namespace and landmark adapter remain unchanged.

## Sources and fictional boundaries

- [UW Math Circle](https://sites.math.washington.edu/~mathcircle/circle/) and [2026–27 program](https://sites.math.washington.edu/~mathcircle/circle/currentyear.html): grades 7–9 and problem-solving topics. The Allen Center is an outdoor in-game information stop; no actual enrollment or room access.
- [Math Study Center](https://sites.math.washington.edu/~msc/): supported courses, peer study, tutors, Communications building. Odegaard is an in-game information stop only.
- Quad pattern challenge: three original fictional puzzles, not UW course materials. No real credit or event registration.

## Provenance and compatibility

Reuse #85's staged review renderer (head fee43233a6345e1838245a36e68aefdc90cf317d), which records adaptation from UW #82 (6d357e3) and the SNU researchgame pattern. Existing main credits for Gwanak tour.js and codex-plus.js retained. Reviewed Gwanak tour.js f1f9ae881551dce21410b9e34aba93e9acadbcb1, explore.js d13bcf98adf08720e8b3e49916d3379f00288d09, codex-plus.js 81ea2d7d01596e0182a604029bf9101e17a6d680, jobquests.js 9f708ba30e67301fde3ff20a86aa3d414b0eaf4e, rpg-story.js a0c39462c77758f39a0b1fa1e44b52f247bffd35 and researchgames.js d545e9dd4a67b08538caca1818bb4eb208b56593, and KAIST campus-stories.js 74d996edebd911e3c4be68ab87c72f8d93323e66 and rpg.js 63b9eb2b4cb957dbaf182024192c114ccb89e600. Both upstream HANDOFF documents and the named SNU UI modules reviewed. Both root LICENSE paths returned 404; no new upstream file or assets copied in this change. No credentials, endpoints, shared entrypoint, map geometry or other worker files changed.

## Verification and integration

110 isolated JavaScript checks passed with mocked DOM/storage and existing stop-name fixtures, plus exact comparison of all prior main card and rally records. Run `node tests/campus-pattern-lab.mjs` in the checkout; native repository-wide tests and WebGL/mobile checks not run here because GitHub clone DNS failed. The existing main Pages publish and 3D review runs succeeded; this feature is not yet deployed. Coordinate #85/#82 by stable IDs and keep the new main records from #141. Do not merge either overlapping branch wholesale or duplicate the staged renderer.
## Follow-up: CI and keyboard accessibility (2026-12-05)

Run [47457371454](https://github.com/yj-yu/uw-rpg/actions/runs/47457371454) passed traffic, pedestrian, weather and terrain steps but failed at `tests/campus-codex.mjs:17`: the legacy schema check assumed every card was a sourced single-choice quiz. It also expected exactly 30 cards. The updated test validates explicitly fictional staged exercises separately, expects 33 cards, and imports the focused Pattern Lab regression so the existing CI step exercises both formats. No CI checks were removed. Staged review now focuses the next button, new prompt, and final feedback/continuation, with math-appropriate retry feedback. The updated isolated test passed 118 assertions with mock DOM/storage and URL hostname handling; native full-map and browser review remain dependent on CI. Stable IDs, save keys, source URLs, map and shared startup are unchanged. Both upstream root LICENSE paths still return 404; no new upstream files copied. Keep #143 scoped; #85 and #82 still overlap.
