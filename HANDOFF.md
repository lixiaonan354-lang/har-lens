# HAR Lens · Mobile request inspector

Branch `main` · `checkpoint/card-inspector-webkit` · [Milestones and implementation SHAs](TASK_BOARD.md)

[Open HAR Lens](https://lixiaonan354-lang.github.io/har-lens/) · [Slow store](https://lixiaonan354-lang.github.io/har-lens/?demo=slow) · [Four-step tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1) · [Compare two versions](https://lixiaonan354-lang.github.io/har-lens/?demo=diff)

## Current application

HAR Lens analyzes HAR 1.2 locally in English or Simplified Chinese. React, TypeScript, Vite, Tailwind and Zustand power the static app. The import guide provides a six-request practice file. The tour exercises the same tools as a real recording and restores the original workspace on exit.

A disposable worker parses the full JSON document, drops raw bodies and sends redacted metadata in batches of 256. A virtual list and a DPR-aware canvas share native scrolling. Eight rules support three diagnostic profiles. What-If tracks overlapping savings. A separate worker matches recordings for the version comparison. Review exported paths and custom fields for identifying data. History and static caching are separate opt-ins.

## CARD-INSPECTOR

- On a phone, tap **recommendations** in the home preview. The selected row, total duration, longest phase and advice are visible together. Tap another row to compare. The active tab stays selected and a change of request resets the inspector scroll position.
- Swipe the handle up or use **Expand**. From full height, pull down once to reveal the live table, then again to close. A short pull settles back. The close button and Escape work in either state. The original controls remain available for the tour, very short viewports and wide desktop layouts.
- `src/features/waterfall/inspector.css` defines the two heights, whole-row fitting, safe areas and compact summaries. `useInspectorSheet.ts` owns pointer capture, gesture cancellation and the motion preference. `gestures.ts` resolves the stop. The language and guide dialogs retain their separate behavior.
- `TimelineTable.tsx` keeps the existing virtual window and canvas. A resize observer ensures the selection is visible after a layout change. Timing records without a duration show an explanation. The parser, privacy settings, worker protocol and storage formats are unchanged. See [decision 019](docs/DECISIONS.md).

## Verification

- Passed `npm run typecheck`, `npm run lint`, 111 Vitest tests in 18 files, `npm run build` and `npm run build:offline`.
- Passed 60 Playwright checks in Chromium and WebKit on production builds at `/` and `/har-lens/`. New coverage includes the last of 10,000 requests, rotation, keyboard controls, long masked URLs and missing timings. Chromium touch input covers drag tracking, cancellation, a second contact, native scrolling and dismissal. Repeated mouse pulls check the handle position before each release, including a WebKit case where native drag and drop interrupted the third pull. Both engines also opened the portable inspector offline without extra network requests.
- In a separate Chromium check at 390 × 844 and DPR 2, the stress demo mounted 33 rows. Four pulls delivered 96 pointer moves with no changes to the row window or calls to the canvas drawing routine. In a separate burst, 120 pointer moves dispatched in one task produced one height update at the final position. Scrolling past the overscan window triggered a redraw. This measures application work during dragging. It does not establish a device frame rate.
- Browser checks covered phone and tablet layouts, including simulated safe areas. Physical iPhone and iPad testing remains useful. The [published benchmark](docs/BENCHMARKS.md) describes the original release build.

## Maintenance

Use Node 24 and `npm ci`. Build the website before the portable file. Run `npx playwright install --with-deps chromium webkit` once, then `npx playwright test`. Run `npx playwright test tests/mobile.spec.ts tests/touch.spec.ts tests/language.spec.ts` for a focused check. Use synthetic recordings for test fixtures and demos.

A passing push to `main` deploys to GitHub Pages via Actions. Verify the publish job and the live site's assets. Keep the original `v1.0.0-showcase` release and downloads intact. They predate the sidebar and inspector refinements. Rebuild from the intended commit when preparing a future release. The [distribution procedure](docs/SHOWCASE_SCRIPT.md) covers the release kit, recordings and checksums.

This milestone completes one follow-up. Start any further card from the current `main` with a new checkpoint.
