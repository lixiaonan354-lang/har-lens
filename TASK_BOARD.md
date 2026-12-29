# HAR Lens milestones

| Card | Tier | Deliverable | Status | Implementation SHA | Annotated tag |
| --- | --- | --- | --- | --- | --- |
| CARD-01 | L | App shell, CI and workflow | Done | d27ea567db1662d406c33496ff98e11b09c8ecb0 | checkpoint/card-01 |
| CARD-02 | H | Worker, timing, redaction and storage | Done | 868572699acadc53157527fbdeb24a50021fe86e | checkpoint/card-02 |
| CARD-03 | L | Dashboard, intake, filters and demos | Done | 8c72e33af882d9c549f6344de5def3736be0cb50 | checkpoint/card-03 |
| CARD-04 | H | Virtualized waterfall and inspector | Done | 8f34e70770bbf1fc4c0e0c600bf345061ea3932d | checkpoint/card-04 |
| CARD-05 | L | Diagnostics and reports | Done | 89032db9f171ed851cbc10bd213bc44eb0b93406 | checkpoint/card-05 |
| CARD-06 | H | Matching and version comparison | Done | a7a7eaaec37960914f3e108fdf069735ab52142d | checkpoint/card-06 |
| CARD-PREVIEW | H | Guided demo shell, lazy tabs and shortcuts | Done | ad827582f51648e66f248a9ff38b3370290f90d1 | checkpoint/card-preview |
| CARD-05-ADDON | H | Sensitivity, context-aware fixes, Top 3, What-If and redacted exports | Done | ae17410ab5c1de9f775b5816fea9f28b315c0660 | checkpoint/card-05-addon |
| CARD-06-ADDON | H | Per-regression root-cause hints and tests | Done | 81d896fac49e6003dbb15eb9629ef269879b1270 | checkpoint/card-06-addon |
| CARD-TOUCH | H | Recording browser, touch controls, responsive guided tour and WebKit checks | Done | f6ff1ef99ea5c8bf0baf4b1ca05627fbc7403742 | checkpoint/card-touch |
| CARD-OFFLINE | H | Offline shell, portable file and import regression checks | Done | beda19eb054a2b80f405911103cdf33b160824f5 | checkpoint/card-offline |
| CARD-LANGUAGE | H | Language chooser, localized workspace and restrained glass overlays | Done | d5e669eea3f8e94c88c764130b564dce46d24ce4 | checkpoint/card-language |
| CARD-GUIDE | L | Illustrated first-import walkthrough and safe practice file | Done | 24d0ab592df9c86c9027253a9e174ad702afe0b2 | checkpoint/card-guide |
| CARD-VISUAL | H | Visual direction, monochrome surfaces, navigation and illustrated walkthrough | Done | 9f99bd9cc34d213e5e4a6eef85ac3cec563e6b4f | checkpoint/card-visual |
| CARD-FINAL | H | Interactive fix tour, E2E, benchmarks and delivery | Done | 5f078bbdbf1ba58d7ea18c5a00c5ee74cd445d01 | v1.0.0-showcase |
| CARD-DISTRIBUTION | L | Reproducible starter kit, demo media and draft release downloads | Done | 85aff041a0bd4727801217295c7d6336533789a6 | checkpoint/card-distribution |
| CARD-LIVE | L | Public GitHub Pages demo and direct links for the guided walkthrough | Done | ca14c2b0c25cc37236e6be566b37b67f8d585fe8 | checkpoint/card-live |
| CARD-SIDEBAR | H | Interruptible mobile sidebar motion, flicks and touch ownership | Done | 85963b8b6e1fe825f3171126db44b808c9295b99 | checkpoint/card-sidebar |
| CARD-INSPECTOR | H | Two-height mobile request inspector with a live waterfall | Done | a401507f2d3f76d1d5dbe390ed33f428710bc004 | checkpoint/card-inspector-webkit |
| CARD-COMPARE | H | Compare two requests within one recording | Done | 72259f8b5cd24f52fb5521e4c1b3ea2d5fef7398 | checkpoint/card-compare |
| CARD-POLISH | H | Final optimization, verification and delivery | Done | 9e32e00c486b3d672c33460536aba7d68779c198 | checkpoint/card-polish-tests |

The release tag `v1.1.0` includes the CARD-POLISH implementation at `9fdaead46cf83299fea789b36c8e2198053a601a` (`checkpoint/card-polish`) and its completed task board. The latest checkpoint adds regression coverage for the first filter click after loading Overview. The generated application is byte-identical to the release.

The original CARD-INSPECTOR checkpoint remains at `7ced76eec23762f4130ab9f8b7998c3b9ca57db0` (`checkpoint/card-inspector`). The table includes the follow-up fix for repeated WebKit drags.

Each annotated tag identifies the implementation commit. The following documentation commit records its SHA to avoid self-referential hashes. Verify a local checkpoint with `git rev-parse checkpoint/card-01^{commit}` and compare it with `git ls-remote origin 'refs/tags/checkpoint/card-01^{}'`.
