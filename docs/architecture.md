# Architecture and data flow

[README](../README.md)

KinoPult is an independent client-side extension derived from the Seedpipe Lampa integration. The public host serves a static JavaScript file. It is not a media relay.

~~~mermaid
flowchart LR
    G["GitHub Pages or<br/>user-hosted versioned JS"] -->|"install code"| L["Lampa / KinoPult<br/>on the user's device"]
    L -->|"local authenticated API"| S["User-operated Seedpipe"]
    S -->|"signed playback URL"| L
    L -->|"resume / watched"| S
    L <--> D["Device-local bounded\nhistory / positions"]
    S -->|"video over user-controlled network"| P["Native or external player"]
~~~

## Runtime responsibilities

- **Setup:** users explicitly choose an HTTP(S) server origin and a management token bound to that origin. The code never infers the management endpoint from GitHub Pages.
- **Library summaries:** one coalesced, short-lived cache of torrents and resume metadata. The Next row requests only series file lists; movie file history is loaded when a user opens it. Maximum three concurrent metadata requests, a bounded queue and deadlines. Cache invalidated after acknowledged progress/watched changes.
- **Device-local library:** up to 300 validated progress/history records in localStorage, scoped to the configured server and hidden in child mode. Save exact local playback positions independently of Seedpipe ACK; merge newer observed positions, never replay an old durable queue to another client. Retain only catalog/display metadata and file identity, with no auth or stream URLs. Offline history and Continue work after import; next episode discovery and playback require the server.
- **Resume:** serialize an exact final position behind any pending save, isolate file identities and suppress a stale film release only after completion. A newer resume remains eligible.
- **Playback:** calls the configured Seedpipe API, which provides a signed stream link. On 1.8+ the timed prebuffer sends start_ms; the older byte estimate is a fallback. On supported servers a private prebuffer session is scoped to its own file and session ID. Cancellation must never delete another viewer’s session. Estimated server positions are adjusted once, without altering exact local positions.
- **History reset:** explicit read/watched/reset actions serialize against outstanding updates; local reset markers suppress stale server progress after offline use without replaying a destructive old action on reconnection. No public content index or proxy is shipped.
- **Screensaver:** scoped to the verified, paused local HTML video. Native Lampa idle behavior and keyboard dismissal remain in charge. No forced pauses or autoplay.
- **Optional features:** content rows, history grid and custom screensaver depend on Lampa capabilities; unavailable components should degrade to the basic integration or native behavior.

## Privacy boundary

KinoPult itself does not report analytics, viewing history or credentials to a KinoPult backend. User-controlled Lampa and Seedpipe settings remain subject to their own privacy policies. Do not add logging that exposes credentials, signed links, real media titles or network addresses.

The [examined Lampa loader](https://github.com/yumata/lampa-source/blob/b0d346324d3a87f4669136a2df98d64608f52be5/src/core/plugins.js#L141-L162) can add an encoded account email and other page metadata to domain-based script download URLs before extension code executes. That HTTP request is outside KinoPult’s runtime boundary. [Self-hosting](self-hosting.md#english) at a literal private IPv4 address avoids this parameter injection in the examined build. HTTP is not encrypted; use a trusted network and do not bypass browser protections.
