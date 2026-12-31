# Roadmap

## 0.1.0 beta

- Portable source and pinned installer via GitHub Pages.
- Russian UI, English and Russian documentation.
- Continue/next/history, resume completion, diagnostic/prebuffer UI, pause saver.
- Isolated regression checks and public-data safety checks.
- Device-local offline Continue/history; safe merging of newer exact positions.
- Explicit two-digit access request/claim pairing with origin validation and manual fallback.
- Seedpipe 1.10.1 timed and private prebuffer compatibility, with old API fallback and watched/reset reconciliation.
- Versioned package generation, integrity verification and automatic GitHub release publication after main review.

## Next: validation before a stable channel

- Physical compatibility checks: Android TV, webOS, Tizen and external players.
- Validate actual playback on physical TV with Seedpipe 1.10.1 and test older server versions beyond synthetic compatibility fixtures.
- Validate the official pairing/access approval flow on physical TV clients. Manual token remains available.
- English UI (plus additional languages if contributors request them).
- Review TV remote focus, performance and layout on older engines.
- Stable channel only after a tested release, with pinned versions kept intact.

No features should require a centralized media relay, a public content index, opening a management port to the Internet, or publishing personal viewing data.
