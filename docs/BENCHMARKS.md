# Measuring a 10,000-request waterfall

The question is whether scrolling a long recording can keep request labels aligned with their timing bars while the browser does a bounded amount of work.

## Results

One warm-up and five measured runs of the production build. Each cell is the median of the corresponding per-run statistic. Sizes come from the same build. [Raw observations](benchmarks.json) · [Measurement code](../scripts/benchmark.mjs)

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

Across five runs, parsing ranged from **385.0 to 732.2 ms** and scrolling from **57.76 to 60.00 fps**. Of the 900 sampled frame intervals, 10 exceeded 25 ms. All 900 samples covered the viewport. Every run reached row 10,000 on the final jump. Frame rate depends on machine load and browser scheduling.

### Test conditions

- Headless Chromium 156.0.8078.79 on Linux x64, Node.js 24.22.3. The container had a four-CPU quota and 16 GiB of memory.
- 1440 × 900 CSS pixels, device pixel ratio 1, English interface, reduced motion, no artificial throttling. A fresh context per run shares the same browser process.
- The runner serves the production output from memory at a loopback address under `/har-lens/`. It disables HTTP caching. The entry page and fonts load before the timer starts.
- The deterministic [stress sample](../src/features/demo) contains **10,000** requests in **8,742,987 bytes** of JSON. The transfer sizes inside the recording describe a fictional page. They do not measure the size of this input file.

### What the measurements include

1. **Worker time.** Read the input inside [parseArchive](../src/features/parser/parse.ts), decode JSON, normalize entries, redact fields and compute summary statistics. The synthetic recording already exists when this clock starts. The worker sends results in batches after it stops. The runner asserts that exactly one import completes and the parser has terminated by Overview.
2. **Time to Overview.** Measure from the sample click until the summary metrics appear and two animation callbacks have run. This includes worker startup, sample generation, parsing, delivery and the first UI update. It is a local interaction measurement. Page navigation, remote network latency and file picker time are outside it.
3. **Retained heap.** Request garbage collection through the Chromium DevTools Protocol, then compare V8 used heap on the landing page with the heap after opening Waterfall. This includes UI state and loaded code. Peak worker memory, GPU buffers, native memory and rasterized layers are outside the measurement.
4. **Scrolling.** Set the scroll position 84 CSS pixels further down on each of 180 animation frames. Check the first and last row bounds against the viewport on each frame. Compute fps from animation timestamps. Separately jump to the end and require the last request to appear. This checks the virtual range, with no per-pixel screenshot comparison.
5. **Canvas draw time.** Instrument the waterfall context from the leading `clearRect` through the final `setLineDash([])`. The measurement covers CPU commands and excludes asynchronous rasterization and display. A single native scroll container moves table and canvas together. The [overscanned range](../src/features/waterfall/timeline.ts) changed in blocks, requiring 41 paints per 180-frame run. Each p95 is nearest-rank within one run.

### Request comparison on a narrow screen

Each desktop run is followed by a separate touch-enabled Chromium context at 390 × 844 CSS pixels and DPR 2. Load the same 10,000 rows. Pin request 1, select request 2, advance B 55 times, then swap the two requests 55 times. The repeated swaps jump farther than the virtual row buffer. After five warm-ups per action, each run measures 50 actions of each kind.

| Action                |  Median |     p95 |
| --------------------- | ------: | ------: |
| Select the next B     |  5.4 ms | 19.5 ms |
| Swap two distant rows | 20.6 ms | 35.5 ms |

Values are medians of the five per-run statistics. The clock starts at a programmatic click and includes the selection handler, React update and a forced layout read. It excludes physical input, rasterization, animation and display. After each measurement the runner checks the selected row and canvas bounds against the visible list. These are browser measurements on a desktop host. Physical iPhone and iPad behavior can differ.

### Ranking 10,000 entries

The [Overview calculation](../src/features/dashboard/highlights.ts) counts encoded bytes and keeps the five slowest and five largest requests in one pass. It inserts after ties to preserve input order. For a fixed limit of five, the cost is linear in the number of requests with constant auxiliary space.

The runner creates one normalized input in Node.js and compares two implementations. It alternates execution order, discards five warm-up pairs and times 21 pairs. The median was **6.80 ms** for two full sorts of array copies plus a separate sum and **0.72 ms** for the bounded lists and sum. It checks identical results outside the timed region. File parsing, rendering and worker transfer are excluded.

### Asset audit

The [entry page](../index.html) starts with the library. Vite defers the import guide, interactive tour, Overview, timeline, diagnostics and version comparison. Worker scripts are fetched when their jobs start. The portable file inlines all tools and fonts.

| Output                                                |   Bytes | Gzip bytes |
| ----------------------------------------------------- | ------: | ---------: |
| JavaScript referenced by the initial document         | 309,609 |    102,367 |
| CSS referenced by the initial document                |  49,006 |     12,170 |
| JavaScript across all asset chunks, including workers | 489,809 |    176,181 |
| Self-hosted WOFF2 fonts                               | 117,872 |    117,929 |
| Portable HTML                                         | 776,743 |    311,962 |

For comparison, the [previous checkpoint](https://github.com/lixiaonan354-lang/har-lens/tree/72259f8b5cd24f52fb5521e4c1b3ea2d5fef7398) used 105,037 gzip bytes for entry JavaScript and 13,226 for entry CSS. The initial document now saves **3,726 compressed bytes** across these two assets. Direct links to either comparison skip Overview until it is opened.

The runner compresses each file separately with Node's gzip level 9. The entry rows exclude fonts and the service worker. The JavaScript total already includes the entry script. The portable build is a separate distribution.

## Reproduce

Run these commands at the repository root with Node 24. Close unrelated CPU-intensive work first.

```sh
npm ci
npx playwright install --with-deps chromium
npm run benchmark
```

The runner uses `CHROMIUM_PATH` if set, then `/usr/bin/chromium` if present, then Playwright's Chromium. It creates both builds, starts a temporary server, checks console output and writes `.cache/benchmark.json`. Set `BENCH_RUNS` to a whole number from 3 through 21 to change the measured run count. The committed data remains unchanged until reviewed and copied explicitly.

A different engine, a phone with limited memory, a recording with large response bodies or a higher device pixel ratio can give different results. The parser uses a full JSON decode in the worker. Large files still need enough memory for the decoded string and object graph. Test a representative capture on the target device before setting a performance budget.
