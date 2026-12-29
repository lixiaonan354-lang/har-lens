# Measuring a 10,000-request waterfall

The question is whether scrolling a long recording can keep request labels aligned with their timing bars while the browser does a bounded amount of work.

## Results

One warm-up and five measured runs of the production build. Each cell is the median of the corresponding per-run statistic. Sizes come from the same build. [Raw observations](benchmarks.json) · [Measurement code](../scripts/benchmark.mjs)

| Observation                           |     Result |
| ------------------------------------- | ---------: |
| Worker parse and index                |   690.2 ms |
| Sample click to Overview              | 1,247.4 ms |
| Retained main-thread JS heap increase |  11.45 MiB |
| Scroll frame rate                     |  60.00 fps |
| Frame interval, p95                   |    16.7 ms |
| Canvas draw commands, p95             |     1.1 ms |
| Most request rows mounted             |         35 |
| Frames with uncovered rows            |    0 / 180 |
| Entry JavaScript, gzip                | 101.50 KiB |
| Entry CSS, gzip                       |  13.06 KiB |

The five runs ranged from **322.6 to 801.5 ms** for parsing and **59.67 to 60.00 fps** for scrolling. One of the 900 sampled frame intervals exceeded 25 ms. The table covered the viewport in all 900 samples. Every run reached row 10,000 on the final jump.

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
5. **Canvas draw time.** Instrument the waterfall context from the leading `clearRect` through the final `setLineDash([])`. The measurement covers CPU commands and excludes asynchronous rasterization and display. A single native scroll container moves table and canvas together. The [overscanned range](../src/features/waterfall/timeline.ts) changed in blocks, requiring 42 paints in each 180-frame run. Each p95 is nearest-rank within one run.

### Asset audit

The [entry page](../index.html) starts with the library. Vite defers the import guide, interactive tour, timeline, diagnostics and version comparison. Worker scripts are fetched when their jobs start. The portable file inlines all tools and fonts.

| Output                                                |   Bytes | Gzip bytes |
| ----------------------------------------------------- | ------: | ---------: |
| JavaScript referenced by the initial document         | 315,115 |    103,937 |
| CSS referenced by the initial document                |  54,771 |     13,372 |
| JavaScript across all asset chunks, including workers | 474,449 |    170,252 |
| Self-hosted WOFF2 fonts                               | 117,872 |    117,929 |
| Portable HTML                                         | 748,180 |    304,803 |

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
