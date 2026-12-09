# SNU audio port — UW

## Provenance and scope

Maintainer-authorized direct reuse of [SNU Online audio.js](https://github.com/yj-yu/gwanak-rpg/blob/5acb8ddf33956ce920201a376d1610df7ca6b67c/audio.js) (blob `94ea6e8049005ac0f413218991c2a582b81b9c5f`) and the sound settings slider pattern from [ui.js](https://github.com/yj-yu/gwanak-rpg/blob/5acb8ddf33956ce920201a376d1610df7ca6b67c/ui.js). The synthesis instruments, procedural composition, crossfading, sound effects, ambient graph, ducking and offline renderer are retained rather than reimplemented. No separate repository LICENSE was found at the root; reuse is based on the maintainer's explicit authorization, not an assertion of a public license. Original source comments retained where applicable.

UW uses only `uw.audio.v1`, English labels, Pacific local time and mapped UW building names. The existing UW UI bridge mounts the optional sound controls; the game entrypoint and region modules are unchanged. Web Audio starts after a gesture, with no recorded track requests. Review mode skips audio. Existing panel effects can use `window.__audio.play`; discovery rewards use the existing visited count.

## Validation and limitations

Run `node tests/snu-audio.test.cjs` for 25 state assertions. These passed against the actual branch source in a V8 harness with mocked DOM, storage and Node test APIs; the UI bridge parsed successfully after stripping the module export for the syntax check. This is not an audible playback or browser smoke test.

- Recorded CC0 music files and their attribution manifest are not transferred in this PR. The recorded mode and its decks are removed rather than requesting missing files.
- No SNU multiplayer integration or production endpoints are copied. UW's bridge currently provides no actual weather state, moving vehicle pose, NPC list, terrain surface classification, or indoor state; these adapters can be connected when the integration worker exposes them. The rain branch is unit tested but not wired to live weather.
- Main Pages preview could not be opened from the execution environment (GitHub DNS / web access failure). No new browser or WebGL screenshot is claimed. Review and audio listening checks remain required before merge.
- Coordinate the shared UI bridge with notification PR #51; do not overwrite its bindings. No upstream or main edits.

## 2026-12-09 current-main reconciliation

This integration candidate supersedes the stale #55 branch once validated. It retains the original authorized SNU synthesis port and settings UI; the current UW bridge is preserved except for the optional audio import, audio-state adapter and discovery feedback. The displayed HH:MM Game PST clock is used rather than the computer's Pacific daylight-saving clock. Position follows the existing progression position when available, including vehicle travel. The adapter does not claim live weather, indoor state, NPC sounds or road-surface evidence. Hidden tabs cannot create or resume the context through a gesture, queue new effects or play smash sounds; effect names must be own keys. The existing storage namespace, review-mode bypass and no-recorded-track policy remain intact.

The exact candidate source passed 39 total audio assertions passed in an isolated V8 harness with mocked DOM, storage and AudioContext; the bridge parsed after removing module declarations. This is not a native Node run, browser smoke test, audible playback or Pages verification. The local Git clone failed to resolve github.com. Coordinate the bridge with #51 (notifications), #244 (dispatch HUD), #254 (progression), and #257 (minimap); do not merge until the integration worker validates these combinations. No shared game.js/index.html edits. No credentials, player data or production endpoints copied.
