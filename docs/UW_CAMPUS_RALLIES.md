# UW campus codex rallies

The existing Husky History Codex is extended, not replaced. Its storage key and original fourteen card IDs remain unchanged; two fictional stamp rallies derive completion from existing saved stamps. No new reward balance, role, network or save format. The two rallies are game activities, not official events or invitations.

## Upstream provenance
Maintainer-authorized reuse: Gwanak `tour.js` blob `1a934fa0902e5bef400b2d58c1711ec6aa6a7a91`, routeProg (line 275 at review), adapted by passing the UW stamp dictionary. The existing codex already follows the tour fact/quiz/stamp pattern. Reviewed `explore.js` (d13bcf98adf08720e8b3e49916d3379f00288d09), `codex-plus.js` (81ea2d7d01596e0182a604029bf9101e17a6d680), `jobquests.js` (9f708ba30e67301fde3ff20a86aa3d414b0eaf4e), `rpg-story.js` (a0c39462c77758f39a0b1fa1e44b52f247bffd35), and KAIST `lore.js` (c634e7a714005dd07ab53bffa08241902dcf45ad). Their Korean content, role progression, server hooks and coordinate bindings are not compatible with this scoped feature. Gwanak wiki/README.md was not found; no upstream wiki text copied. No upstream license is asserted beyond the explicit project maintainer's code-port authorization.

## Original English fact cards
Reviewed UW [Wikipedia overview](https://en.wikipedia.org/wiki/University_of_Washington) and [Student Resource Guide](https://www.washington.edu/students/). New cards link directly to their fact sources:
- [Odegaard](https://lib.uw.edu/location/odegaard-undergraduate-library/)
- [HUB student organization directory](https://hub.washington.edu/get-involved/sao/rso-directory/)
- [Allen School history/facilities](https://www.cs.washington.edu/who-we-are/) (both computing buildings)
- [Undergraduate Research Symposium](https://www.washington.edu/urs/about/)
- [Ai2 about](https://allenai.org/about)

No real event times or interior access promises. Ai2 remains knowledge-only until a verified map stop is integrated. Existing Suzzallo card correctly shows its stop unavailable if absent from mapped discoveries.

## Map
Current world blob 6a85f1d41e39b659189af704ff68e03350ef584b: Odegaard 26447602, HUB 222822705, Allen Center 222825541, Gates Center 1491155067. Sample mapped pedestrian segments, reject restricted/indoor/elevated ways and use existing runtime collision/water predicate. Points are approaches, not surveyed doors. Existing name-based save compatibility is preserved; replace existing mapped targets by name, do not add duplicates. Runtime uses real map and loaded terrain only. OSM/DEM data files, collision geometry, credentials and other repositories unchanged.

## Verification
Run `node tests/campus-codex.mjs`. The exact fetched code and test body ran in isolated JavaScript with mock DOM/storage and actual world JSON: 71 checks passed, four approaches identified, including footprint collision and save reload checks. Native Node and live browser are not yet verified. Direct GitHub git and Pages DNS unavailable locally. Integration owner: keep the two small game.js/uw-bridge.js changes when reconciling pending UI/geometry PRs, then run browser startup and actual walking/quiz verification before merge.

## Active rally guidance
The same Gwanak `tour.js` blob cited above provides the first-unfinished-stop selection (`nextStop`). Adapted to mapped UW landmarks and knowledge-only cards: following a rally selects the next obtainable card, shows its instruction in the existing codex and marks only an unvisited mapped stop on the existing minimap. The marker is a target, not a route. A separate optional `uw-campus-codex-active-v1` key stores the selected rally; legacy stamp data stays unchanged. No additional panel, reward, server or real event schedule is introduced.

## Search and collection filters
Adapted Gwanak `codex-plus.js` applyFilter (blob `81ea2d7d01596e0182a604029bf9101e17a6d680`): trim and lowercase the query, combine collection state and substring matching, and hide nonmatching rows without rebuilding the list. UW substitutes local history stamps and mapped visit eligibility for Wild/PlayKit. No new storage or UI panel. Added two original English knowledge-only cards, [Denny Hall](https://www.washington.edu/visit/campus-highlights-guide/) and [Burke Museum](https://www.burkemuseum.org/visit/directions-and-parking), rather than inventing accessible map targets. Twenty isolated JavaScript assertions passed against the changed module with simulated DOM/storage. Native browser verification pending. PR #82 also proposes category filtering and overlapping rallies; reconcile content in #83 rather than merge both codex files independently.

## PR #82 reconciliation after #83 merge
Reused the category filter and safe flat-v1 stamp merge pattern from UW PR #82 (head 6d357e3c669847151a452837ddf2e49f6fcf0b57), keeping the SNU codex-plus filter and tour route progression. Preserves valid true IDs from other feature builds without counting them until known; refresh on open/route and before an answer. This is a best-effort localStorage union, not an atomic concurrent write guarantee. Two cards reuse PR #82 IDs with source-checked English wording: [HUB fair](https://hub.washington.edu/whats-happening/hub-events/student-activities-fair/) (historical advertised 2026 dates) and [UW research opportunities](https://www.washington.edu/undergradresearch/find/) (NetID needed). Campus Connections is a fictional rally using existing Quad/HUB visits, not a real application or event. Original 22 card IDs and both rally IDs remain unchanged. Other #82 research exercises and library approach handling are outside this PR. No map, entrypoint or upstream changes.

## Staged reviews and campus walks

Open **Campus quests** and search for **Husky Pattern Lab**. Each mapped stop checks the visit list. The last card offers three questions on the Quad. An incorrect answer leaves the current question open. After a correct answer, read the explanation and choose **Next review**. Only the final answer awards a stamp. The progress meter follows the current attempt. Reopening an unfinished card starts a new attempt.

The integrated set contains 304 cards, 99 rallies and 60 three-step reviews. The 120 earlier cards and 36 earlier rallies retain their IDs, order and wording. The new material comes from [Pattern Lab](https://github.com/yj-yu/uw-rpg/pull/143), [staged research](https://github.com/yj-yu/uw-rpg/pull/85) and [campus walks](https://github.com/yj-yu/uw-rpg/pull/82). Where branches offered different versions of the same card, the current game takes precedence, followed by Pattern Lab, staged research and campus walks. Shared cards count once in the stamp collection.

Three earlier walks had conflicting route IDs. The Quad walk uses `welcome-quad`, Research Notebook uses `research-notebook`, and the alternate archive walk uses `archive-evidence`. Existing saves continue to resolve `welcome`, `research` and `archives` to Welcome Week Walk, Postdoc Poster Trail and Archive Detective. Review cards use the same `uw-campus-codex-v1` stamp record and retry controls as quizzes. The active route stays local to each running game.

Art Building, Life Sciences Building, Hitchcock Hall, IMA Building and Conibear Shellhouse use sampled public paths outside mapped footprints. The game checks the feature ID, exact building name, ground access and collision clearance. These points serve as discovery stops. They do not certify building entry or accessibility. On the preview map, Red Square serves as the library approach only while Suzzallo Library has no mapped stop.

Run `node tests/campus-codex.mjs` for the mapped targets, save reconciliation, search, guidance and staged reviews. Use `node tests/campus-pattern-lab.mjs` for the focused review suite.
