# HAR Lens 1.1.0

Branch `main` · Release `v1.1.0` · Application `checkpoint/card-polish` · Tests `checkpoint/card-polish-tests` · [All milestones](TASK_BOARD.md)

[Live application](https://lixiaonan354-lang.github.io/har-lens/) · [Request pair](https://lixiaonan354-lang.github.io/har-lens/?demo=compare) · [Four-step tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1) · [Two versions](https://lixiaonan354-lang.github.io/har-lens/?demo=diff) · [First import](https://lixiaonan354-lang.github.io/har-lens/?guide=1)

## Architecture

- React 19, strict TypeScript, Vite, Tailwind CSS and Zustand. The application is static. English and Simplified Chinese share the same recording and workspace state. Overview, Waterfall, Diagnostics, Version Diff, the guide and the tour load on demand.
- Disposable workers parse HAR 1.2, analyze large recordings and match versions. Parsing decodes the complete JSON in a worker, drops response bodies and transfers normalized metadata in batches of up to 256 entries. Peak memory still depends on the input.
- Privacy Shield masks common credentials and sensitive parameters. Saving masked history to IndexedDB and caching static app files for offline use are separate opt-ins. No HAR is sent to a backend. Inspect paths, business identifiers, headers and commands before sharing.
- A virtual request table and a DPR-aware canvas share a native scroll container. Eight diagnostic rules, three sensitivity profiles and a model of overlapping savings drive the health score and What-If previews. The rule estimates need verification against another recording.
- Version Diff pairs requests across two recordings and exposes the matching evidence. Request comparison uses two IDs inside one recording. Selecting **Compare** pins A. Find B in the live list or by name, domain or number. Both bars use one scale and each difference is B minus A. Copying includes fixed labels and measurements only. [Decisions 019–021](docs/DECISIONS.md) describe the inspector, stable IDs and frame updates.

## Final optimization

The [Overview calculation](src/features/dashboard/highlights.ts) keeps two five-entry lists while counting encoded bytes. On the 10,000-entry Node.js sample, the median for this calculation fell from 6.80 ms to 0.72 ms over 21 measured pairs. The landing page and both comparison links skip the Overview code until requested. The initial JavaScript and CSS together use 3,726 fewer gzip bytes than `checkpoint/card-compare`.

[Viewport management](src/features/waterfall/useViewport.ts) measures the part of the list above the phone sheet. Resize, orientation and pixel density changes refresh its bounds. Distant jumps update the virtual range in the same layout cycle as the scroll offset. A fixed-height window avoids reallocating the canvas at the ends of a long recording. The tests check the first animation frame after swapping requests 1 and 10,000 and restore hidden columns after rotation.

## Verification

- TypeScript, ESLint, Prettier, 124 Vitest checks in 20 files, production build, single-file build and 72 Playwright checks (47 Chromium, 25 WebKit) passed. Browser coverage includes root and project paths, 55 MiB response body disposal, masked snapshots, cancellation, offline recovery, all workers, profile switching, export, gestures and bilingual navigation.
- The original release passed 70 browser checks. A component test occasionally read the initial metrics immediately after a click. It now waits for the exact values of both named metrics. The [browser regression](tests/navigation.spec.ts) delays Overview, clicks 4xx as soon as the control mounts and checks filtering, an empty search result and a reset. This follow-up changes only tests and documentation. Both application builds matched a clean rebuild of `v1.1.0` byte for byte.
- Automated axe checks cover the primary desktop views and the phone comparison at both sheet heights, including reselecting B. Browser emulation does not establish hardware performance or replace manual assistive technology checks.
- The docked comparison was also checked at 15 desktop widths between 1025 and 2500 CSS pixels, in both languages and both browser engines. All 60 combinations kept the toolbar, labels and time axis inside the available width.
- In an offline WebKit session, the extracted starter HTML opened the sample pair and swapped A and B. Importing the two practice files identified a 200 ms increase in waiting time for `products`. The exported report matched the reference with no HTTP requests.
- The production assets, service worker and portable HTML matched the measured build byte for byte. Across five desktop Chromium runs, the median parse took 556.8 ms, the median scroll rate was 58.38 fps, and all 900 sampled frames had row coverage. At most 35 rows were mounted. [Method](docs/BENCHMARKS.md) · [Observations](docs/benchmarks.json)
- The [showcase guide](docs/SHOWCASE_SCRIPT.md) covers the original desktop walkthroughs, the 1.1 touch recording and deterministic packaging. Retain the existing `v1.0.0-showcase` tag and downloads. The starter ZIP includes an offline HTML file, two six-request exercises, instructions and the reference report.

## Maintenance

All 21 planned cards are complete. There is no pending implementation card. For a new request, add a scoped card and follow [the repository protocol](AGENTS.md). Use Node.js 24 and `npm ci`. Run the [verification commands](README.md#run-locally) from a clean checkout. Build the web app before the portable app because the web build clears `dist`. After a main-branch deployment verify the published SHA, static assets and direct example URLs. For a release, verify the starter archive and all six download digests before publication.
