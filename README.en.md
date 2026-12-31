# KinoPult for Lampa

**0.1.0 beta 5** — an independent, TV-first extension for your own Seedpipe server.

Recommended server: **[Seedpipe 1.10.1](https://github.com/lieranderl/seedpipe/releases/tag/v1.10.1)**. Older API compatibility is preserved where supported by a fallback. Physical TV validation is ongoing.

[Русский README](README.md) · [Install page](https://andrei-s96s.github.io/kinopult/)

![Pause screensaver demo with synthetic data](docs/assets/pause-preview.png)

## Why Seedpipe rather than TorrServer?

TorrServer is a mature streaming server and can remain installed for regular Lampa playback. KinoPult builds on Seedpipe’s per-file resume and watched state, adaptive prebuffer, diagnostics, token-authenticated API and expiring playback links. Its API is not interchangeable with TorrServer’s. This is a feature and integration choice, not a claim of universal speed superiority.

[Seedpipe setup and configuration (Russian)](docs/seedpipe-setup.ru.md) · [Official English installation guide](https://github.com/lieranderl/seedpipe/blob/v1.10.1/docs/install.md) · [Configuration and lifecycle](https://github.com/lieranderl/seedpipe/blob/v1.10.1/docs/guide.md#configuration-and-lifecycle).

## Install

1. Install [Seedpipe](https://github.com/lieranderl/seedpipe) on a device you control and start it.
2. Disable the original Seedpipe Lampa extension if installed; do not run both integrations together.
3. In Lampa → Settings → Extensions → Add plugin, enter the **permanent update URL**:

   https://andrei-s96s.github.io/kinopult/kinopult.js

   For a fixed beta 5, use the [pinned release URL](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/kinopult.js); [beta 4](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.4/kinopult.js), [beta 3](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.3/kinopult.js), [beta 2](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.2/kinopult.js) and [beta 1](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.1/kinopult.js) remain available for rollback.

4. Restart Lampa. Open **KinoPult · Seedpipe** settings, enter your own server origin and choose **Connect by two-digit code**. Match the number displayed in Seedpipe and approve. KinoPult validates the received token on that same origin before storing it. You can also enter the complete management token manually, then test the connection. For Seedpipe on the same device use http://127.0.0.1:7373; on a separate LAN server use its actual address.
5. Select Seedpipe on a media card. Regular Lampa playback remains available.

The token is not the short pairing code. Pairing is explicitly requested from settings, never automatically. Old servers returning 404 and clients without Fetch retain manual-token setup. Closing the modal, changing origin/token, denial, expiry or failed validation cannot save a stale claim. The management token is sent only to the selected origin, with redirects rejected; a pending request on the server expires naturally. HTTPS Lampa pages cannot automatically downgrade to LAN HTTP; use supported Lampa or local HTTPS. See the [upstream Lampa guide](https://github.com/lieranderl/seedpipe/blob/v1.10.1/docs/lampa.md) for networking, local API access and platform-specific setup. Enable LAN control only on a trusted network. Use authenticated HTTPS/VPN for remote access; the extension never requires forwarding the management port (usually 7373). A separate fixed BitTorrent TCP/UDP peer port may optionally be forwarded; do not share it between two media servers.

## Features

- Continue watching, exact next episode and separate watched history with duplicate releases suppressed.
- Manual watched marking (long OK), precise completion in the HTML video player, safe resume synchronization.
- Season selection, metadata frames when available, poster preloading and buffer diagnostics.
- A deep forest-green pause screensaver after 60 seconds of inactivity in the supported Seedpipe player. Other Lampa screensavers remain unchanged.
- Shared, bounded read-only metadata requests with on-demand history loading.
- Standard Lampa search and My Torrents are not replaced unless the user explicitly enables that behavior.

## Privacy and compatibility

> **Plugin download privacy.** In the [examined Lampa source](https://github.com/yumata/lampa-source/blob/b0d346324d3a87f4669136a2df98d64608f52be5/src/core/plugins.js#L141-L162), Lampa itself adds email (Base64-encoded, if signed in to CUB), logged, origin and reset parameters to non-IP plugin URLs before the JS runs. The file host may receive them. KinoPult does not use these parameters. [Self-host the file at a private IPv4 address](docs/self-hosting.md#english) to avoid sending them to the external plugin host on that Lampa build. Other builds may behave differently.

GitHub Pages distributes only static plugin code. Your Seedpipe server remains under your control; playback and management calls go directly to the configured origin. No official plugin token is reused; the credential is bound to the address entered in KinoPult's local Lampa settings. No analytics or telemetry is included in KinoPult. Other Lampa features and providers remain subject to their own privacy terms. Never include tokens, raw viewing histories or magnet links in bug reports.

Browser local-network access and CORS rules still apply. The script's hosting origin is not the page origin. Trusted LAN, supported TV wrapper or authenticated HTTPS is required. Do not weaken browser protections to install this beta.

The integration originated with Seedpipe 1.4.0 and Lampa 3.x. Seedpipe 1.10.1's read-only library, resume and file APIs were verified after a real macOS server upgrade. Beta 5's timed/private prebuffer and local history behavior is covered by automated tests, not physical playback certification. Older versions use compatible fallbacks; not every intermediate server version or external player has been physically tested. UI is currently Russian. Unsupported optional TV features fall back where possible.

Beta 5 stores up to 300 recent progress/history records in local Lampa storage per device and configured server. Connect to Seedpipe once and open History to import available previous records. Playback and discovery of the next episode still need Seedpipe. No CUB cross-device synchronization is provided. Clearing application data clears the local copy.

Beta 5 uses the timed prebuffer API with a fallback for older servers and isolated private prebuffer sessions, accounts for estimated server resume times once, and retains explicit local reset markers against stale old server progress.

The permanent URL https://andrei-s96s.github.io/kinopult/kinopult.js serves the current public release and stays the same across updates. Fully restart Lampa after a new release; caching may delay the download. The current [fixed beta 5 build](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/kinopult.js), [LAN installation ZIP](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/kinopult-0.1.0-beta.5.zip) and [SHA256SUMS](https://andrei-s96s.github.io/kinopult/v0.1.0-beta.5/SHA256SUMS) remain available. The fixed version URL remains available for rollback and predictable upgrades. Do not install both URLs at once. The separate /beta/kinopult.js channel currently serves the same beta. There is no stable release yet.

## Development

~~~sh
npm run build
npm run check
npm test
~~~

Tests use synthetic data, no live server, no media access and no real credentials. Demo images use fictional content and illustrate layout, not hardware compatibility.

## License

Independent modified integration from [Seedpipe v1.4.0](https://github.com/lieranderl/seedpipe/tree/v1.4.0), integrations/lampa/seedpipe.js, with API/behavior adaptations for [Seedpipe v1.10.1](https://github.com/lieranderl/seedpipe/blob/v1.10.1/integrations/lampa/seedpipe.js). Copyright 2026 The seedpipe authors and KinoPult contributors. Apache-2.0: see [LICENSE](LICENSE), [NOTICE](NOTICE), and upstream release [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt). Not an official or endorsed release of Seedpipe or Lampa. Contains no media, torrent index, credentials or public server. Use only material you are entitled to access.
