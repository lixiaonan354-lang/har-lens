# HAR Lens · Sidebar follow-up

Branch `main` · `checkpoint/card-sidebar` · [Milestones and implementation SHAs](TASK_BOARD.md)

[Open HAR Lens](https://lixiaonan354-lang.github.io/har-lens/) · [Try the menu with a recording](https://lixiaonan354-lang.github.io/har-lens/?demo=slow) · [Four-step tour](https://lixiaonan354-lang.github.io/har-lens/?tour=1) · [Compare two versions](https://lixiaonan354-lang.github.io/har-lens/?demo=diff)

## Current application

HAR Lens analyzes HAR 1.2 locally in English or Simplified Chinese. React, TypeScript, Vite, Tailwind and Zustand power the static app. The import guide provides a six-request practice file. The tour exercises the same tools as a real recording and restores the original workspace on exit.

A disposable worker parses the full JSON document, drops raw bodies and sends redacted metadata in batches of 256. A virtual list and a DPR-aware canvas share native scrolling. Eight rules support three diagnostic profiles. What-If tracks overlapping savings. A separate worker matches recordings for the version comparison. Review exported paths and custom fields for identifying data. History and static caching are separate opt-ins.

## CARD-SIDEBAR

- On a narrow screen, pull from the left edge and release. Swipe left across a tab to dismiss. Hold still for 320 ms to reorder instead. Vertical scrolling, the timeline, the inspector and modal gestures keep their existing controls.
- `src/app/useSidebar.ts` measures the rendered position once on contact. During a drag, one frame callback writes `--slide`. The page, corner radius, rail and floating dock share this progress in `shell.css`. An interrupted transition can reverse from its visible position.
- `sidebarMotion.ts` estimates release velocity from a bounded recent trail. Pausing before release removes flick momentum. `WorkspaceTabs.tsx` cancels pending long presses on movement and makes the inactive dock inert. Keyboard focus, reduced motion and the desktop toggle remain available.
- The change is limited to navigation. No recording data, report contract, worker or preference schema changed. See [decision 018](docs/DECISIONS.md).

## Verification

- Passed `npm run typecheck`, `npm run lint`, 109 Vitest tests in 18 files, `npm run build` and `npm run build:offline`.
- Passed 51 Playwright checks in Chromium and WebKit on production builds at `/` and `/har-lens/`. Coverage includes accessibility, import, masking, localization, offline use and the demo tour. The navigation tests check all three moving surfaces when a transition is interrupted. Chromium input events cover a swipe across a reorderable tab, native scroll, a long hold, cancellation and a second contact. The cross-engine interruption test dispatches synthetic touch events.
- Phone and tablet layouts were checked in browser emulation. Physical device testing remains useful, especially for system edge gestures and display refresh rates. The [published benchmark](docs/BENCHMARKS.md) describes the original release build.

## Maintenance

Use Node 24 and `npm ci`. Build the website before the portable file. Run `npx playwright install --with-deps chromium webkit` once, then `npx playwright test`. For a focused check run `npx playwright test tests/navigation.spec.ts tests/touch.spec.ts`. Use synthetic recordings in tests and media.

A passing push to `main` deploys to GitHub Pages via Actions. Verify the publish job and the live site's assets. Keep the original `v1.0.0-showcase` release and its downloads intact. They predate the sidebar refinement. Rebuild from the intended commit when preparing a future release. The [distribution procedure](docs/SHOWCASE_SCRIPT.md) covers the release kit, recordings and checksums.

This milestone completes one follow-up. Start any further card from the current `main` with a new checkpoint.
