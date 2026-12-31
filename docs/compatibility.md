# Compatibility and test status

Current beta 0.1.0-beta.5. **A successful unit test is not a certification of a TV model.**

| Check | Result |
| --- | --- |
| Node syntax and simulated Lampa/API behavior | 56 automated tests passed for beta 5, including explicit pairing/validation/cancellation, timed 400 fallback, separate viewers and offline watch/reset reconciliation |
| Explicit server origin and credential isolation | Synthetic tests passed |
| Read-only connection to Seedpipe 1.10.1 on macOS | Authenticated library, resume and per-file API checked after an actual server upgrade; previous resume marks preserved. No physical beta 4 playback performed. |
| Seedpipe 1.4.0 baseline | Previous Mac/TV integration and read-only API verified; beta 4's old API fallback tested synthetically. Other intermediate versions not exhaustively tested. |
| Pause layout | Browser render at multiple viewport sizes; fictional demo artwork |
| Android TV / LG webOS / Samsung Tizen | Physical verification of beta 5 pairing and playback still required |
| Newer Seedpipe versions / account-free two-digit connection | 1.10.1 request and response contracts checked against upstream OpenAPI and exercised with synthetic API answers; real playback on the supported TVs still needs verification. Opt-in two-digit pairing uses the official 1.10.1 access/claim API; synthetic tests only. Manual management token remains supported for older servers and clients. |
| External players | Playback via existing integration; pause saver and exact end hooks require supported HTML player |

## Device test checklist

- [ ] Install from a pinned URL; verify settings and extension name.
- [ ] Verify same-device or authorized LAN connection and access prompts.
- [ ] Pair with Seedpipe 1.10.1 using the matching code. Test closing before approval, denial, expiry and manual-token fallback; ensure no stale token or automatic playback.
- [ ] Start a file manually; check position after stopping and restarting.
- [ ] Complete a file and check that a stale second release is not offered.
- [ ] Check next-series disambiguation and explicit watched marking.
- [ ] Open history only when requested; verify child-profile restrictions.
- [ ] Verify preloader with poster, without poster and long titles.
- [ ] Pause one minute, dismiss with the remote and return to the same file.
- [ ] Disable/re-enable custom pause saver without changing native idle behavior.
- [ ] On Seedpipe 1.10.1, warm a file at a nonzero time, cancel one of two isolated sessions, and verify the other remains active. Test using authorized media only.
- [ ] Turn off the server, reopen Lampa and verify local Continue, watched history and explicit reset. Reconnect without resurrecting stale positions.
- [ ] Try another pinned release and record any compatibility issue.

Report only the model/OS, Lampa build, Seedpipe version and redacted behavior. Never attach credentials, signed URLs or viewing records.
