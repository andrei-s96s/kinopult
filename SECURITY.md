# Security

KinoPult connects to a server you configure and control. Keep its management API within a trusted LAN or authenticated HTTPS/VPN. Never share your token or include it in reports. Changing the server origin invalidates the previous token binding.

**Lampa plugin-loading privacy:** [the examined Lampa loader](https://github.com/yumata/lampa-source/blob/b0d346324d3a87f4669136a2df98d64608f52be5/src/core/plugins.js#L141-L162) may append account email (Base64), logged, origin and reset metadata to domain-based script URLs before KinoPult starts. This is not KinoPult analytics; the external file host may receive the query. Use [self-hosting by private IPv4](docs/self-hosting.md#english) to avoid that behavior on the examined version. Other Lampa builds, extensions and metadata providers may have different behavior. Never expose the static server or Seedpipe management port outside a trusted network.

Report a suspected vulnerability through GitHub's private vulnerability reporting when available. For ordinary issues, provide versions, a redacted error and device/browser information only. Do not attach the server state database, viewing history, signed stream URLs, magnet links or personal network configuration.
