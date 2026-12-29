# v1.0.0 release summary

Branch `main`, implementation `v1.0.0-showcase`. See TASK_BOARD.md for commit IDs.

[Open HAR Lens](https://lixiaonan354-lang.github.io/har-lens/) · [Take the tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1) · [Inspect a regression](https://lixiaonan354-lang.github.io/har-lens/?demo=diff)

## What ships

HAR Lens is a local HAR 1.2 analyzer with an English and Simplified Chinese interface. The static web build uses React, TypeScript, Vite, Tailwind and Zustand. The landing page opens the import guide, real recordings, deterministic samples and a four-step tour. Use `?guide=1`, `?tour=1` or `?demo=diff` for a quick start. The desktop rail collapses. On touch screens the workspace slides aside and tabs can be reordered by holding and dragging. A short swipe scrolls the menu.

The disposable parser posts redacted metadata in batches of 256. Native scrolling moves a virtual table and a DPR-aware canvas together. Eight rules prepare three audit profiles. What-If uses overlap-aware estimates and local server signals to propose fixes. A worker pairs two captures, then the UI applies regression thresholds and identifies the dominant timing delta. The guided tour covers sensitivity, simulation, copy and Markdown export. See [architecture decisions](docs/DECISIONS.md) for the scoring, simulation and matching assumptions.

History and static asset caching are separate, opt-in features. The single-file distribution uses embedded workers, fonts and styles. Request paths, custom fields and domain names may still identify users. Review every report before sharing. The parser decodes the full JSON file. Its temporary memory use grows with input size.

## Verification

- Passed `npm run typecheck`, `npm run lint`, 106 Vitest tests, `npm run build` and `npm run build:offline`. The release build matched the HTML, service worker and portable artifact used for the benchmark. The workflow files passed actionlint.
- Passed 47 Playwright checks across Chromium and WebKit against Vite production previews at `/` and `/har-lens/`. They include an axe scan, a 55 MiB synthetic response, cancellation, keyboard and touch navigation, a frame-by-frame drop test, two languages, partial cache repair, the guided tour and report export. WebKit opened the standalone file from disk. Managed local Chromium used the same bytes through an offline response. GitHub-hosted tests use a file URL in both engines.
- A layout sweep exercised six views at 32 widths from 320 to 1440 pixels in both languages. Phone interactions used simulated viewports and touch input. Physical iPhone and iPad testing remains useful.
- [Benchmark results](docs/BENCHMARKS.md) include five measured Chromium runs after one warm-up. The 10,000-request sample took a median 690.2 ms to parse and index. The scroll test reached 60.00 fps at the median with at most 35 request buttons and no uncovered rows across 900 samples. These measurements apply to the documented environment.

## Distribution and maintenance

Use Node 24 and `npm ci`. Rebuild the web app before the portable file. Run `npx playwright install --with-deps chromium webkit` and `npx playwright test` for the browser suite. Run `npm run benchmark` on an idle machine before updating the recorded metrics. Use only synthetic data in screenshots and release fixtures.

GitHub Pages is enabled with GitHub Actions as its source. [The initial deployment](https://github.com/lixiaonan354-lang/har-lens/actions/runs/52512840839) published the site at `/har-lens/`. CI runs on pushes and pull requests. Verified pushes to `main` deploy automatically. For manual redeployment run the Pages workflow on `main`. Check that the publish job succeeded. A disabled site can skip that job while the overall workflow stays green. The optional Vercel build serves `dist/`.

The `checkpoint/card-live` follow-up links the public app, tour, import guide and synthetic examples from the documentation. Seven public entry URLs returned HTTP 200. The HTML, JavaScript files, manifest, home-screen icon and service worker matched the local production build. Nine browser checks passed against the public site in fresh Chromium and WebKit contexts, including the practice file import. A separate direct-link check opened the tour and comparison in both languages and exercised the three workers offline in Chromium. Application code is unchanged.

### Release downloads

The tagged application is unchanged. The follow-up `checkpoint/card-distribution` adds documentary recordings, bilingual starter instructions, a clean-room packaging script and a manually dispatched draft-attachment workflow. The original GitHub connection accepted release metadata but the separate asset endpoint refused an upload. Use [the documented release procedure](docs/SHOWCASE_SCRIPT.md#rebuild-the-downloads) to assemble files and verify checksums. Keep the application version and the documentation checkpoint separate.

The release tag was checked out from a restored Git bundle. With fresh locked dependencies it reproduced the tested HTML and the same starter ZIP as the working copy. Both attachments passed checksum and archive verification. Two real file picker imports of the controlled fixtures yielded one regression with +200 ms waiting and an unchanged transfer size. The distribution follow-up passed typecheck, lint, all 106 unit and component checks, the web and portable builds and actionlint. The application and deployment outputs are byte-identical to the build exercised by the 47 browser checks.

The planned cards are complete. Preserve the release tag. Start future work from the latest `main` and use a new milestone for any follow-up. See [the demo script](docs/SHOWCASE_SCRIPT.md) and [Chinese guide](docs/README.zh-CN.md).
