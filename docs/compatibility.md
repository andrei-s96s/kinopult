# Compatibility and test status

Current beta 0.1.0-beta.4. **A successful unit test is not a certification of a TV model.**

| Check | Result |
| --- | --- |
| Node syntax and simulated Lampa/API behavior | 46 automated tests passed for beta 4, including timed 400 fallback, separate viewers and offline watch/reset reconciliation |
| Explicit server origin and credential isolation | Synthetic tests passed |
| Read-only connection to Seedpipe 1.4.0 | Authenticated list, resume, file metadata and stream status checked against an owned local server |
| Pause layout | Browser render at multiple viewport sizes; fictional demo artwork |
| Android TV / LG webOS / Samsung Tizen | Physical verification of beta 4 still required |
| Newer Seedpipe versions / account-free two-digit connection | 1.10.1 request and response contracts checked against upstream OpenAPI and exercised with synthetic API answers; real playback on the supported TVs still needs verification. Manual management token remains supported; no two-digit pairing |
| External players | Playback via existing integration; pause saver and exact end hooks require supported HTML player |

## Device test checklist

- [ ] Install from a pinned URL; verify settings and extension name.
- [ ] Verify same-device or authorized LAN connection and access prompts.
- [ ] Start a file manually; check position after stopping and restarting.
- [ ] Complete a file and check that a stale second release is not offered.
- [ ] Check next-series disambiguation and explicit watched marking.
- [ ] Open history only when requested; verify child-profile restrictions.
- [ ] Verify preloader with poster, without poster and long titles.
- [ ] Pause one minute, dismiss with the remote and return to the same file.
- [ ] Disable/re-enable custom pause saver without changing native idle behavior.
- [ ] Try another pinned release and record any compatibility issue.

Report only the model/OS, Lampa build, Seedpipe version and redacted behavior. Never attach credentials, signed URLs or viewing records.
