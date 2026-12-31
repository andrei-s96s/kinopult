# Contributing

КиноПульт — независимая интеграция Lampa и Seedpipe. Small, reviewable changes are welcome.

1. Open an issue describing the expected behavior, versions and device/browser.
2. Keep the runtime compatible with older TV browsers (ES5-style code where possible).
3. Do not introduce dependencies, telemetry, trackers or hard-coded personal hosts/credentials.
4. Run:
   ~~~sh
   npm run build
   npm run check
   npm test
   npm run release:check
   ~~~
5. For UI changes, include a screenshot using fictional content and test remote-control focus. For playback changes, use synthetic or legally available test content; do not affect an active session.
6. Open a PR. Explain which platforms were actually tested, what remains unverified, and how to roll back.

See [release preparation and automatic publication](docs/releases.md). For each release, keep README (RU/EN), setup guide, compatibility notes, website version, CHANGELOG and versioned LAN ZIP/SHA256SUMS synchronized. Confirm the current public JS, pinned copy and archive copy have the same bytes; test the local installation guide with a temporary directory. Clearly distinguish synthetic, read-only server and physical playback testing.

Pinned release paths are immutable after publication. Change the version and create a new path rather than replacing an existing pinned release. The build script rejects rewriting a pinned file.

Changes are licensed under Apache-2.0, preserving upstream license and notices.
