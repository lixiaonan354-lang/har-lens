# HAR Lens

[![CI](https://github.com/lixiaonan354-lang/har-lens/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/lixiaonan354-lang/har-lens/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/lixiaonan354-lang/har-lens?color=353535&label=download)](https://github.com/lixiaonan354-lang/har-lens/releases)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)](tsconfig.json)

**Inspect a HAR file without uploading it.** See where a request spent its time, compare two calls to the same endpoint or find a regression across releases. The analysis runs in your browser.

**[Open HAR Lens](https://lixiaonan354-lang.github.io/har-lens/)** · [Four-step tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1) · [Compare requests](https://lixiaonan354-lang.github.io/har-lens/?demo=compare) · [Compare releases](https://lixiaonan354-lang.github.io/har-lens/?demo=diff)

[Portable HTML and videos](https://github.com/lixiaonan354-lang/har-lens/releases) · [中文使用指南](docs/README.zh-CN.md) · [Example comparison](docs/examples/comparison.md) · [Measurements](docs/BENCHMARKS.md)

[Watch the 60-second investigation](docs/media/har-lens-demo-en.mp4) · [Watch the 49-second touch demo](docs/media/HAR-Lens-mobile.mp4)

[![The waterfall and request comparison share one view. The API finishes 1.76 seconds faster than the image despite a longer wait for its first byte.](docs/images/request-comparison.png)](https://lixiaonan354-lang.github.io/har-lens/?demo=compare)

## Faster overall, longer to first byte

[Open the example pair](https://lixiaonan354-lang.github.io/har-lens/?demo=compare). The hero image takes **3.81 s**. The recommendations API takes **2.05 s**. Its download is **2.99 s shorter**, but it spends **1.22 s longer** waiting for the first byte. Look at image size for the first request and server timings for the second.

To try it on your own recording, open a waterfall row and choose **Compare** to pin A. Select B in the table or search by path, domain or request number. Repeated paths appear first. Both bars share a scale. Each difference is B minus A. Swap the pair to reverse the comparison. **Copy comparison** includes only labels and numbers, even with Privacy Shield off.

## A regression hidden by the page total

Open [Compare v1 and v2](https://lixiaonan354-lang.github.io/har-lens/?demo=diff). The sample store's recorded span falls from **4.71 s to 2.25 s**. Its transfer size drops from 7.48 MB to 1.78 MB. One request gets slower.

Expand `/v1/products/204/reviews`. Waiting for the first byte took **184 ms longer**. Queueing took **12 ms less**. Together they explain the **172 ms** regression. The next step is to check server timings and cache hits. A HAR alone cannot identify a slow database query.

![The version comparison with the reviews regression and its phase breakdown.](docs/images/diff.png)

These are deterministic sample recordings. Try the same workflow with two [HAR 1.2](https://www.softwareishard.com/blog/har-12-spec/) files captured under comparable conditions.

## Try it

[Open the live demo](https://lixiaonan354-lang.github.io/har-lens/) to explore the built-in samples. For offline use, download `HAR-Lens.html` from [Releases](https://github.com/lixiaonan354-lang/har-lens/releases) and open the saved file in a desktop browser, or [run the project locally](#run-locally). No account or test server is required to analyze files.

For a two-file exercise, extract `HAR-Lens-Starter.zip`. In **Version Diff**, choose `har-lens-practice.har` as the baseline and `har-lens-practice-slower.har` as the target. Find the one request with a 200 ms regression. The included Markdown report shows how to verify the answer.

| Open a live example                                                                     | What to do                                                                                                             |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [New to HAR?](https://lixiaonan354-lang.github.io/har-lens/?guide=1)                    | Follow the recording or file-finding steps. Download the six-request practice file and open it with the real importer. |
| [Start showcase tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1)             | Walk through parsing, timing, fixes and comparison. Exiting restores your previous workspace.                          |
| [Slow E-Commerce v1](https://lixiaonan354-lang.github.io/har-lens/?demo=slow)           | Inspect `recommendations`. Its 1.62 s wait accounts for most of the 2.05 s duration.                                   |
| [Compare two requests](https://lixiaonan354-lang.github.io/har-lens/?demo=compare)      | See why the API takes 1.76 s less than the image despite a longer wait for its first byte.                             |
| [Optimized E-Commerce v2](https://lixiaonan354-lang.github.io/har-lens/?demo=fast)      | Compare the smaller assets and cache headers.                                                                          |
| [10,000-Request Stress Test](https://lixiaonan354-lang.github.io/har-lens/?demo=stress) | Scroll to the end, drag a time range and filter by host or resource type.                                              |
| [Compare v1 and v2](https://lixiaonan354-lang.github.io/har-lens/?demo=diff)            | Inspect renamed assets and export the Markdown report for a pull request.                                              |

## Decide what to fix

Eight rules check server wait, text compression, asset size, cache policy, duplicate requests, failures, potential render blocking and connection overhead. Switch between **Relaxed**, **Standard** and **Strict** to see how the thresholds affect the findings.

In the v1 sample, choose **Standard** and **Apply All Quick Wins**. Compression and caching move the projected score from **36 to 57**. The model estimates **2.03 MB** in savings. It counts the largest modeled saving per request to limit overlap. [Review the assumptions](docs/DECISIONS.md#008--card-05-addon--rank-fixes-and-bound-overlapping-estimates) before using the result.

![Diagnostics with a health score, selectable budgets, projected transfer savings and the first three fixes.](docs/images/diagnostics.png)

Each finding links to the affected requests. Snippets use the recorded server, MIME, URL and cache signals. Review the proposed Nginx, CDN or markup change in staging and record another trace to measure its effect. The 0–100 score summarizes the rules that fired. It does not measure Core Web Vitals.

## On a phone

<p>
  <picture>
    <source media="(prefers-reduced-motion: no-preference)" srcset="docs/images/phone-menu.webp" />
    <img src="docs/images/phone-menu.png" width="31%" alt="Swipe to open the menu and hold a tab to move it above Waterfall" />
  </picture>
  <img src="docs/images/phone-export.png" width="31%" alt="The illustrated lesson highlights the HAR export button" />
  <img src="docs/images/phone-compare.png" width="31%" alt="The waterfall stays visible above the A and B comparison" />
</p>

Swipe in from the left or use the menu button. Hold a tab to reorder it. Pinch the timeline, pan or double-tap to reset. Tap a row to open the inspector. Drag the handle up for the full breakdown and down to return to the live list. Tap another row to change B, or pull down again to dismiss. The globe switches between English, 简体中文 and the system setting. Settings include reduced motion.

On a keyboard, use **⌘/Ctrl + K** to find tools or requests, **/** for filters, **↑ / ↓** to move between requests and **Esc** to close a panel. Reorder a focused tab with **Alt + ↑ / ↓**. Press **?** for the shortcut list.

## Data handling

- Parsing and comparison run locally. There is no analytics SDK, third-party font request or HAR upload. The application never replays captured requests.
- Privacy Shield masks common credentials, cookies and sensitive URL parameters. Revealing the active recording's fields is an in-memory choice. Copied cURL commands always use a masked URL, a limited header set and no body.
- Saving history is opt-in. IndexedDB keeps up to five masked snapshots. The separate **Offline access** action saves static app files only. Demo recordings stay out of history.
- Markdown and JSON omit headers, query strings and bodies. **Review paths, hosts, filenames, custom headers and copied commands before sharing.** Redaction cannot detect every identifier. The AI context action copies generic guidance and aggregate values to the clipboard. It contacts no model.
- Prefer a sanitized HAR export. Treat the original file as sensitive and keep it out of source control.

## Inside the app

```mermaid
flowchart LR
  F[HAR file or sample] --> P[Parser worker]
  P -->|Batched metadata| U[React and Zustand]
  U <-->|Optional masked history| I[(IndexedDB)]
  U -->|Visible range| C[Virtual table and Canvas]
  C -->|Selected request| U
  U <-->|Large traces| D[Diagnostics worker]
  U <-->|Two recordings| M[Diff worker]
  U --> R[Markdown and JSON]
```

- [Parser](src/features/parser) · A disposable worker decodes the full JSON file, normalizes times and sends batches of up to 256 entries. Cancelling terminates the worker. Large bodies are discarded during normalization. Peak memory still depends on file size.
- [Waterfall](src/features/waterfall) · A single scroll container moves the table and the device-pixel-aware canvas together. Both use the same overscanned row range.
- [Diagnostics](src/features/diagnostics) · Large recordings prepare all three profiles off the main thread. The simulator precomputes overlapping savings in bit masks so toggles examine at most 255 groups.
- [Diff](src/features/diff) · Reserve exact matches before normalizing hashes and cache busters. For remaining static assets, search up to 25 nearby candidates. Match labels expose uncertainty.
- [Architecture decisions](docs/DECISIONS.md) document the tradeoffs. [The 60-second walkthrough](docs/SHOWCASE_SCRIPT.md) gives a reproducible demo.

## 10,000 requests in Chromium

One warm-up, five measured production runs, a 1440 × 900 viewport at DPR 1 and a four-CPU container. Times and rates are medians. Frame timing during a scripted desktop scroll varies by device.

| Observation                           |     Result |
| ------------------------------------- | ---------: |
| Worker parse and index                |   556.8 ms |
| Sample click to Overview              | 1,406.3 ms |
| Retained main-thread JS heap increase |  11.75 MiB |
| Scroll frame rate                     |  58.38 fps |
| Frame interval, p95                   |    16.8 ms |
| Canvas draw commands, p95             |     1.7 ms |
| Most request rows mounted             |         35 |
| Frames with uncovered rows per run    |    0 / 180 |
| Entry JavaScript, gzip                |  99.97 KiB |
| Entry CSS, gzip                       |  11.88 KiB |

The table covered its viewport in all **900** sampled frames. The runner also measures two ways of finding the slowest and largest five requests. On the same preprocessed sample in Node, two full sorts plus aggregation took **6.80 ms**. A single pass with two fixed-size lists took **0.72 ms**. Those figures cover ranking and aggregation only.

[How the benchmark works](docs/BENCHMARKS.md) · [All five runs](docs/benchmarks.json)

## Run locally

Use Node.js 24 and npm. The app uses React 19, strict TypeScript, Vite, Tailwind CSS and Zustand.

```sh
git clone https://github.com/lixiaonan354-lang/har-lens.git
cd har-lens
npm ci
npm run dev
```

Open the address printed by Vite. Append `?tour=1` for the guided demo. To verify the production build and both supported deployment paths, run the following from the repository root.

```sh
npm run typecheck
npm run lint
npm run test
npm run build
npm run build:offline
npx playwright install --with-deps chromium webkit
npx playwright test
npm run benchmark
```

`npm run preview` serves the web build in `dist/`. Run the offline build after the web build to create the single-file `dist/HAR-Lens.html`. A fresh web build clears that directory. Use a hosted HTTPS copy for installation on a phone. The portable build needs a browser that allows local scripts and blob workers.

## Static deployment

[HAR Lens on GitHub Pages](https://lixiaonan354-lang.github.io/har-lens/) runs from the `/har-lens/` subdirectory. Pushes to `main` run [CI](.github/workflows/ci.yml) before publishing. To redeploy a verified build manually, run [Deploy to GitHub Pages](https://github.com/lixiaonan354-lang/har-lens/actions/workflows/deploy.yml) on `main`.

For a fork, enable **Settings → Pages → Build and deployment → Source → GitHub Actions** before the first run. The workflow skips publication while Pages is disabled. Check that the **publish** job completed and follow the URL in the deployment summary.

For another static host, serve `dist/` over HTTPS. [vercel.json](vercel.json) defines a Vite build for Vercel. Relative assets support both `/` and a project subdirectory. The browser tests exercise both paths.
