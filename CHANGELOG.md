# Changelog

## 0.1.0-beta.5

- Explicit Seedpipe access/claim pairing from settings: match the two-digit code, approve on the server, validate the management token at the selected origin before saving.
- No automatic access requests, redirects, cookie credentials or silent HTTP downgrade; manual token fallback on older clients/servers.
- Cancel polling on exit, programmatic modal closure, modal overlay, expiry, address or credential change; retain the prior token when denied or verification fails.
- 59 automated tests, including pairing transport, consent, scope, expiry and cancellation. No real network or physical device actions.

## 0.1.0-beta.4

- Start warming at the actual playback time on Seedpipe 1.8+, falling back to the byte estimate for older versions.
- Independent manual and playback prebuffer sessions; cancel only the one owned by this client, reopen once if expired. Explicit play can continue without warming if private slots are occupied.
- Back up estimated server resume times by 10 seconds once, without changing exact local positions.
- Import watched_at independently of resume_at. Explicit watched/reset actions serialize after old pending position writes; reset stays local when offline and older server records cannot resurrect it.
- Supported video extensions add MK3D, M2T, M2V and OGV.
- 46 automated tests; no real network or player actions.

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
