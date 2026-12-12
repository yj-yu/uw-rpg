# SNU mobile chat sheet

Directly reuses authorized SNU Online [ui-phone.js](https://github.com/yj-yu/gwanak-rpg/blob/main/ui-phone.js) CSS and markup, blob `b49924e649dcdc4987b3600eadb317de8e3a1be2`. UW colors follow existing SNU-derived CSS variables. The existing chat log and form are moved, not cloned, while the sheet is open; closing restores the same elements and listeners. No server, secret, saved player data, or production endpoint is copied. No new persistence namespace is needed.

Open chat from the mobile shortcut or More menu. The chat sheet pauses gameplay, restores the same DOM elements on close, and returns keyboard focus to the shortcut. The composer remains hidden while the connection is offline. Join opens the existing UW lobby. A dedicated UW transport still needs to supply live messages.

Run `node tests/snu-phone-chat.test.mjs` to check orientation changes, focus and keyboard behavior.
