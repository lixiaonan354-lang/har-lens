# HAR Lens · Request comparison

Branch `main` · `checkpoint/card-compare` · [Milestones and implementation SHAs](TASK_BOARD.md)

[Compare requests](https://lixiaonan354-lang.github.io/har-lens/?demo=compare) · [Guided tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1) · [Two versions](https://lixiaonan354-lang.github.io/har-lens/?demo=diff) · [First import](https://lixiaonan354-lang.github.io/har-lens/?guide=1)

## Current application

A static React, strict TypeScript, Vite, Tailwind and Zustand application for local analysis of HAR 1.2 recordings, with English and Simplified Chinese interfaces. Disposable workers parse whole JSON documents and compare releases. The parser drops raw bodies and streams normalized metadata in batches of 256. An overscanned table and a DPR-aware canvas share a native scroll container. Eight diagnostic rules and three sensitivity profiles feed the score and overlapping savings model. Users can opt into masked local history and offline static assets separately. Review paths and custom fields before sharing files or reports.

## CARD-COMPARE

- Try the sample pair. At 2.05 s, the recommendations request takes 1.76 s less than the hero image, even though it waits 1.22 s longer for its first byte. The common scale makes the difference in download time visible. This compares two observations in one trace. Use Version Diff for a comparison between builds.
- On a recording, open a row and choose **Compare** to pin A. Select B from the table or search by endpoint or request number. Identical paths are suggested first. Swap to pin the other request, press the arrow keys to move B or open the timing tab for the selected request. The phone retains the draggable sheet. Wide desktop layouts dock the comparison alongside the waterfall.
- See `src/features/waterfall/compare.ts`, `RequestCompare.tsx` and [decision 020](docs/DECISIONS.md). The workspace stores IDs, clears them together and restores the pair when the tour ends. Clipboard text only includes product labels and numeric evidence. The parser, privacy preferences and persisted session schema are unchanged.

## Verification

- Passed TypeScript, ESLint, Prettier, 116 Vitest tests in 19 files, the production build and the standalone HTML build.
- All 68 Playwright checks passed across Chromium and WebKit. They cover both deployment paths, 55 MiB body disposal, offline operation, import errors, diagnostics, comparison, dialogs, gestures, language and the tour. The comparison tests include shield-off clipboard privacy, identical paths, unknown TTFB, stable sorting and the last of 10,000 rows. A WCAG label mismatch on the B selector was corrected and retested with axe.
- Inspected the comparison at 320, 390, 768, 844 and 1440 CSS pixels. An additional layout check ran 15 desktop widths between 1025 and 2500 in both languages and both engines. The toolbar, table and time axis fit beside the inspector in all 60 cases. A separate 10,000-row Chromium experiment exercised 55 B changes and 55 swaps per layout with at most 35 rows mounted on desktop and 41 on a phone. No full-array scan was observed during those changes.

## Next milestone

CARD-POLISH [H] covers the final runtime and load audit, measured performance, current screenshots, presentation and distribution packages. Use Node 24 and `npm ci`. Build the web app before the standalone HTML. Run `npx playwright install --with-deps chromium webkit` once, then `npx playwright test`. The benchmark script writes raw observations in `.cache`. Keep the existing `v1.0.0-showcase` tag and downloads intact. The [showcase guide](docs/SHOWCASE_SCRIPT.md) covers release packaging.

After CI publishes a push to `main`, verify the Pages deployment SHA, public app assets and demo paths. Browser tests cover viewport and touch emulation. They do not establish a frame rate on physical iPhones or iPads.
