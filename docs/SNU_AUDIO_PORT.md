# SNU audio port — UW

## Provenance and scope

Maintainer-authorized direct reuse of [SNU Online audio.js](https://github.com/yj-yu/gwanak-rpg/blob/5acb8ddf33956ce920201a376d1610df7ca6b67c/audio.js) (blob `94ea6e8049005ac0f413218991c2a582b81b9c5f`) and the sound settings slider pattern from [ui.js](https://github.com/yj-yu/gwanak-rpg/blob/5acb8ddf33956ce920201a376d1610df7ca6b67c/ui.js). The synthesis instruments, procedural composition, crossfading, sound effects, ambient graph, ducking and offline renderer are retained rather than reimplemented. No separate repository LICENSE was found at the root; reuse is based on the maintainer's explicit authorization, not an assertion of a public license. Original source comments retained where applicable.

The UW bridge reads the displayed game clock, the exploration position and names of nearby mapped buildings. Synthesized music and effects run in Web Audio after a user gesture. Settings persist under `uw.audio.v1`. Review mode skips audio. Only the notification module plays discovery sounds, so a new discovery generates one effect.

The game loads no recorded tracks. Weather, indoor acoustics, detailed vehicle pose and NPC crowd counts need additional data from the world simulation. A hidden tab cannot create or resume an audio context through a gesture.

Run `node tests/snu-audio.test.cjs` to check settings, mood selection and context visibility. These checks use a simulated AudioContext. Listen for smooth transitions on the intended devices when reviewing a release.
