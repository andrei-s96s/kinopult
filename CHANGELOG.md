# Changelog

## 0.1.0-beta.3

- Device-local progress and watched history, available when Seedpipe is offline.
- Import available earlier server records; prefer newer exact file positions and retain rewatches.
- Offline state stays scoped to the configured server, with bounded metadata and no credentials or signed stream URLs.
- Playback and next episode discovery remain server-dependent.
- 39 automated tests, including offline restart and state merge.

## 0.1.0-beta.2

- Deeper, nearly-black forest green for KinoPult's own progress, preloader and pause screens.
- Card buttons, native ratings, navigation focus and torrent/file rows follow the original Lampa theme; no playback, server or token changes.
- Added regression checks for style isolation and existing native ratings.

## 0.1.0-beta.1

First independent public beta:
- Standalone configuration, strict API origin validation and per-origin credential binding.
- Continue watching, adjacent next episode and on-demand watched history.
- File/film completion, duplicate-release suppression, explicit watched action.
- Season selection, preloading with poster, buffer diagnostics, manual intro marks.
- Forest-green interface and one-minute inactivity pause screensaver for the supported built-in player.
- Coalesced metadata requests, series-only eager file lists, no history prefetch.
- Versioned immutable installation URL, documentation, licensing and synthetic tests.

Known limitations: Russian UI; token-only management connection; compatibility with additional physical TVs and new Seedpipe versions awaits community testing.
