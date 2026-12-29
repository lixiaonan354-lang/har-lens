# Architecture decisions

## 001 · CARD-01 — Feature boundaries in a static application

Keep the shell, navigation and theme in `src/app`, put product behavior in `src/features` and reserve `src/shared` for domain types, UI primitives and formatting. Vite's relative asset paths support static hosts. All fonts and graphics ship with the application. This costs a few kilobytes compared to system fonts, but keeps rendering consistent and avoids third-party runtime requests. Pure functions can use Vitest's faster Node environment. Component tests opt into jsdom.

## 002 · CARD-02 — Account for network time and data lifetime

HAR 1.2 puts TLS inside connect. The pure TCP phase is max(0, connect − ssl) unless the reported duration more closely fits a separate TCP phase within 1 ms. Keep sending separate and put any positive residual time in Other. Missing or −1 timings contribute zero. Unavailable waits are excluded from median and nearest-rank P95. The earliest valid entry anchors the timeline. Invalid timestamps fall back to zero and are counted. Page markers reference the first recorded page, adjusted to the same clock.

One disposable worker per import allows immediate cancellation even during synchronous JSON parsing. Reading and parsing take O(B) for B input bytes. Normalization scans entries plus their metadata. Sorting waits and breakdowns takes O(n log n). Peak worker memory includes the decoded file and parsed JSON. It is not a streaming parser. After parsing, response bodies and POST data are discarded, and the main thread receives metadata in batches of at most 256 entries. Inspecting a 55 MiB synthetic response in Chromium returned 809 serialized bytes for its single entry.

Mask known credentials at ingestion. A separate in-memory field set enables explicit inspection of the current file. Remove that set on persistence, and keep the five newest masked snapshots. Save and evict atomically in one transaction. A separate metadata store avoids loading the datasets to list them. Masking is not anonymization. Paths, filenames, domain names and unknown custom headers can still identify a user.

## 003 · CARD-03 — One data path for demos and real files

Build deterministic archives in the worker and feed their JSON through the same parser used by uploads. This keeps 10,000 synthetic requests out of both the initial bundle and the main thread. Worker parsing time excludes fixture generation and transfer back to React.

The workspace uses Zustand selectors. Build the filtered collection once per dataset and filter change. Match all active dimensions, but allow several resource types or HTTP statuses in each one. Searches use masked URLs. Retain the full recording's time axis when filtering the activity chart so two selections are comparable. A difference array counts overlapping requests in 92 bins in O(n + 92) time. Saving masked files locally is opt-in, and demos are ephemeral.

## 004 · CARD-04 — One scroll position for rows and pixels

A 40 CSS pixel row and one native scroll container drive both the React table and one right-hand Canvas. An eight-row overscan block on both sides absorbs small scrolls. The Canvas moves with the visible window, so scrolling within a block needs no redraw. Resize, DPR and scroll events are coalesced with requestAnimationFrame. Paint before layout commit is displayed to keep the bitmap and DOM synchronized. A second animation frame here could briefly show the old requests beside new rows.

Zoom, hit testing and rendering use the same linear projection. CSS geometry is measured before rounding bitmap dimensions for the device pixel ratio. Drawing costs O(v × p + t) for v rendered rows, p phases and t ticks. The virtual DOM and backing bitmap depend on viewport size, not total row count. Sorting takes O(n log n) and the ordered copy takes O(n) space. Hold Shift while clicking another column to add a sort key.

Copy uses only a masked HTTP(S) URL, a validated verb and a small allowlist of headers. It never includes the body or credential headers, regardless of the live inspection preference.

## 005 · CARD-05 — Explain each finding and limit exported data

Treat thresholds as configurable code-level heuristics. Each rule emits IDs, a measured or estimated magnitude, context and a concrete action. The four categories start at 100. Subtract 32, 21 or 10 for a critical, warning or informational finding, then 4 per additional request with a 20-point cap on that addition. Clamp the category at zero, record the applied penalty, then round the unweighted average. Scores apply to the whole capture, independently of display filters. A 100 means none of the eight rules fired, not that a page passes Web Vitals.

The duplicate check lists successful repeats after the first occurrence. Intentional polling is possible. The compression estimate assumes a 60% body reduction. Time and byte impacts can overlap, so the dashboard does not sum them as predicted savings. The report builds a new projection containing origin and path only for affected URLs. It excludes filenames, headers, query strings, credentials, fragments and bodies. Review paths before sharing. Markdown lists five examples per finding, JSON includes all IDs.

## 006 · CARD-06 — Reserve exact matches before guessing

Pair method and full masked URL first. Consume target indexes with a cursor per signature in recording order. The second pass recognizes deployment hashes, numeric path IDs, UUIDs and cache busters. Query keys are sorted stably. Hosts remain significant unless explicitly ignored. URL masking means different credential values alone cannot distinguish two requests.

The final pass only compares static assets within one category, method, directory, semantic query and enabled origin policy. Binary search for the relative recording position, then consider up to 25 neighbors. Score 68% filename-token Jaccard similarity, up to 17% MIME agreement and 15% proximity. Only scores above 0.60 qualify. Keep the earlier candidate on ties. This bounded greedy search may miss distant renames but prevents quadratic cross-product work. No target is ever reused. Unmatched items remain added or removed.

With bounded URL lengths and query counts, exact and normalized passes use expected O(n) time. Neighbor search and change ranking cost O(n log n) time with O(n) storage. Sorting q query fields adds O(q log q) per normalized URL. A dedicated worker receives projected rows in small batches without headers or the private overlay. Return indexes instead of duplicated entries. UI changes to thresholds reuse those pairs. The relative threshold and absolute threshold must hold on the same metric. A material regression wins over an improvement to another metric.

## 007 · CARD-PREVIEW — Preserve the active analysis while touring

Hold a shallow snapshot of the current workspace in React while running deterministic samples through the real workers. This avoids duplicating large datasets or writing private values to disk. The original dataset stays in memory until the tour ends. A native dialog keeps keyboard focus on the current step. A mutation observer waits for lazy content, then a resize observer follows its geometry. Disconnect both when the step changes. A separate preview checkpoint preserves this work before integrating the new diagnostics brief.

## 008 · CARD-05-ADDON — Rank fixes and bound overlapping estimates

The three profiles apply eight checks to normalized metadata. TTFB means the HAR wait phase. DNS, TCP and TLS remain disjoint. Reused connections and absent waits contribute zero. Only successful static GETs enter the cache check. Hashed names are hints, so verify versioning before long-lived caching. A repeated GET or HEAD uses the masked, query-sorted URL, which keeps snapshots and live scores consistent but may merge calls differing only by a hidden value. A cross-origin connection need not be a separate company.

| Sensitivity |   Wait |   Image | JS or CSS | Connection | Minimum hashed TTL |
| ----------- | -----: | ------: | --------: | ---------: | -----------------: |
| Relaxed     | 800 ms | 500 KiB |   350 KiB |     350 ms |             1 hour |
| Standard    | 500 ms | 250 KiB |   200 KiB |     200 ms |              1 day |
| Strict      | 250 ms | 120 KiB |   100 KiB |     100 ms |             7 days |

For over 500 entries, send masked rows and selected stack signals in batches to a dedicated worker. Prepare all three plans once, then terminate it. The first paint costs more than a single check, but profile selection reuses the results. For fixed rule count and bounded query sizes, setup needs O(n) time and space. Sorting q query keys costs O(q log q). Rank quick wins before larger interventions and fine-tuning. Within each group, rank by estimated bytes, time and score gain. The AI context uses authored phrases and aggregates only. Markdown and JSON include reviewed paths, so check them before sharing.

**What-If model.** Recalculate the four category scores after removing the selected findings. This handles saturation correctly. A score of 100 assumes all detected issues were resolved. Estimate 60% of the smaller of body or transfer for compression. For oversized assets, cap the overage at 45% of image transfer or 25% of bundle transfer. Scale receive time by the saved fraction. Model a half-warm cache for eligible public static requests and eliminate repeated transfers after the first. Discount half the excess wait, half the connection budget actually spent and 20% of a blocking request’s duration. Errors receive no speculative time or byte credit.

Preserve the largest modeled byte reduction per request. If two fixes save 60 and 50 bytes, either covers the first 50 and only the larger covers the next 10. Aggregate those intervals by a bit mask of qualifying fixes. A switch inspects at most 255 nonempty masks for eight rules regardless of recording length. For elapsed time use the largest single estimated request reduction, capped by the recording span. This crude proxy cannot know dependencies, rendering work or LCP. Re-record under the same conditions before reporting results.

## 009 · CARD-06-ADDON — Separate a phase observation from its cause

Emit a hint only for a pair that meets the chosen regression thresholds. For a duration regression, inspect the eight non-overlapping phase deltas in a stable order and select the greatest positive increase. If the dominant wait is missing from one capture, ask for comparable timings. A transfer-only regression gets a size hint even if a phase changed incidentally. A larger TTFB points to a place to investigate. It cannot establish that a database query or cache miss caused the change. The collapsed table and PR report share the same hint. This adds O(1) work per matched row and requires no extra worker pass.

## 010 · CARD-TOUCH — Use recording data as the navigation surface

Generate compact timeline previews and counts from the deterministic samples during the Vite build. This costs a little build time and avoids generating a 10,000-entry recording on the landing page. Drag, brush and pinch share a bounded time window. Pointer tracking is local, with at most two contacts and one visual update per animation frame. Native vertical scrolling remains available in the request table. The 44 px rows use a little more space on desktop, but keep the virtualizer, painter and touch targets aligned. The mobile inspector tracks its own handle and releases gesture state on cancellation. Shortcuts, explicit buttons and reduced-motion styles provide alternatives. The tour reuses the real simulator and restores the original workspace on dismissal.

## 011 · CARD-OFFLINE — Keep the application cache separate from recordings

Precache only a build-time allowlist on explicit opt-in. Each directory and revision has a separate cache. Unknown requests, navigation query strings, imports and HTTP responses from observed origins are never added. Waiting workers activate after older tabs close to preserve code-split tabs. Masked IndexedDB history is an independent opt-in. The portable HTML embeds fonts and workers. For that build only, a cancellable FileReader transfers an ArrayBuffer to the worker because local WebKit pages and their blob workers can have different opaque origins. Parsing stays off the main thread. This costs a larger initial download in return for use without a server.

## 012 · CARD-LANGUAGE — Keep localized presentation independent of captured data

Resolve English or Simplified Chinese from the stored preference or the browser language. Read a compact dictionary locally and substitute only application-owned messages. Diagnostics reuse the selected profile and the same measured phase evidence. Human-readable Markdown follows the interface language while JSON and executable snippets retain a stable format. A locale change leaves the active dataset, filters, selection and simulation in place. Frosted surfaces are limited to overlays and navigation. Unsupported transparency and reduced-motion settings fall back to solid colors and immediate transitions. This keeps per-request work out of the language switch and avoids a full-screen blur while scrolling.

## 013 · CARD-GUIDE — Teach the real file handoff

Split recording and finding into two paths that share the same final steps. The illustrated guide is lazy loaded and creates a six-request HAR using only reserved domains. The final file picker calls the same parser worker as a normal import. The guide opens Overview only on success, so a broken practice attempt leaves a comparison intact. Keep recording instructions, filename, privacy and the success condition legible without relying on the diagram.

## 014 · CARD-VISUAL — Move the workspace, keep the recording in place

Use the same tabs in a pinned desktop rail, a mobile drawer and a floating tab bar. The rail and the content move together using two CSS properties coalesced with requestAnimationFrame. The gesture starts near the left edge and defers to the inspector, timeline, input fields and multi-touch. No per-frame operation scans the dataset. Tab order persists as validated IDs and remains accessible with Alt + Arrow. The command palette searches only domain and pathname and caps visible matches at ten. Animated lesson close-ups end in a readable still that also serves as the reduced-motion view. Neutral surfaces reserve color for the data. Six real rows per sample are prepared at build time so switching a preview does not trigger a large import.

## 015 · CARD-FINAL — Keep active work visible and measure transitions separately

Keep the active workspace visible while a code-split tool loads. Delay the busy indicator for 350 ms, report failed imports in place and leave reload under the user's control. Cancelling a tour job terminates its worker before restoring the original data. The offline check asks the current worker to validate its complete asset list and repair missing files on request.

During a tab drag, only displaced neighbors transition. At release the new order accounts for complete rows. Animating only the remaining offset avoids a second full-row jump. Sample 16 frames after release to catch transient errors that an end-state assertion misses. Keep motion optional and allow ordinary swipes to scroll a short menu. The release benchmarks isolate worker time, UI readiness, retained heap, frame cadence and CPU draw commands. A single aggregate timing would hide the cost of generating the sample.

## 016 · CARD-DISTRIBUTION — Rebuild from the release tag and review before publishing

Separate construction from attachment. A read-only job checks out the tagged source, builds its portable page, derives two synthetic HARs from its six-request lesson and assembles the reviewed demo media. An isolated job with repository write access checks the files and attaches them only to an existing draft. It never runs the application build. A manual review remains between attachment and publication. Ordering the ZIP entries and fixing timestamps and permissions made it possible to compare two independent Linux builds byte for byte. This adds a small packaging script while keeping site bundles and raw captures out of Git.

## 017 · CARD-LIVE — Make each demo a direct, verifiable link

Keep the application at one static project path. The guide, tour and built-in examples use short, fixed query values, so a fresh visitor can open any of them without a server-side route or a shared HAR. The same shell serves each entry point. Validate the publish job and the public site's assets separately from CI, then exercise the public links in a fresh browser. This catches a skipped deployment or a broken worker path even when the build passes.

## 018 · CARD-SIDEBAR — Let a swipe interrupt the menu in place

A swipe that begins on a tab used to be ignored by the drawer. A long horizontal movement could arm the reorder timer. A 7 px movement threshold now cancels a pending hold on either axis. A held tab keeps its vertical drag, while an ordinary vertical swipe scrolls the list.

Read the current workspace offset on contact. Drive the menu, page, corners and bottom navigation from one fraction, at most once per animation frame. Keeping the dock mounted costs four buttons but lets it move back into view without a jump. It stays inert and hidden from assistive technology while the menu is open. At release, inspect at most 12 recent samples within 85 ms to distinguish a deliberate reversal from lift-off jitter. A pause makes distance decide. Gesture state is constant-sized and independent of the recording.

## 019 · CARD-INSPECTOR — Keep one live table behind the request sheet

Keep the virtual rows, time axis and canvas mounted when a phone opens a request. A placeholder preserves the document height. Bottom padding lets the last row scroll above the sheet. This draws a few extra rows behind the sheet but avoids cloning the chart or resizing it on each gesture frame. A resize observer reveals the selection after rotation.

Only the handle starts a pull. Sample the visible edge on contact and coalesce height updates on the fixed sheet with requestAnimationFrame. Its contents still use native scrolling. Gesture bookkeeping is constant in time and space per event, independent of the recording size. Browser layout of the sheet still has a cost. Pulling down from full height stops at the list first, so one accidental flick cannot discard the selection.

WebKit could begin a native mouse drag on a later pull and stop delivering pointer movements. Cancel the browser default only after the grip has accepted the primary pointer. This preserves button activation, text selection and native scrolling in the body.

## 020 · CARD-COMPARE — Keep request identity separate from table position

A pair in one recording has two stable entry IDs. Sorting changes their row positions, and a scroll may unmount either row. The inspector resolves both IDs with a map built once per ordered list. The map costs O(n) space and construction time. Lookups take expected constant time. Suggestions scan at most the filtered recording and display six rows. Both choices reset together on a filter or recording change. The tour saves and restores the original pair.

Subtract A from B on each of eight normalized phases. The chart uses a single time scale. A missing wait stays unknown while an explicit zero remains zero. The largest phase difference can point in the opposite direction to the total when phases offset each other. The copy function receives only measurements and fixed phase keys, keeping even unmasked URLs, headers and bodies out of its input.

## 021 · CARD-POLISH — Synchronize long jumps before paint

The normal scroll path batches range changes in animation frames. A jump between distant requests can move the viewport completely beyond the old range. The original implementation briefly exposed empty space while waiting for the next scroll event. A programmatic jump now reads the browser's actual offset and commits the new rows and canvas in the same layout cycle. This adds synchronous work to a jump. The browser test samples the very next frame to catch regressions.

Cache layout bounds until size or pixel density changes. Subtract the phone sheet's bottom padding and keep the virtual range at a fixed height near either end of a long recording. This retains a few extra rows at the boundaries in exchange for a stable canvas allocation. Rendering stays proportional to the visible rows plus a fixed buffer. The separate Overview calculation maintains two stable top-five lists in one pass, with O(n) time and constant extra space. [Measurements](BENCHMARKS.md) separate that computation from input handling, parsing and rendering.

## 022 · CARD-POLISH — Verify the first filter update after lazy loading

An immediate assertion after selecting 4xx occasionally read the previous 120 requests. The component test now waits for the request count and HTTP error count by label. A single matching number could otherwise satisfy the wrong expectation. The browser test holds the Overview module until the fallback is visible, then clicks 4xx on the first DOM insertion of the control. Checking the pressed state, both metrics, the empty result and reset in Chromium and WebKit catches a lost click. The tests use observable state without adding fixed delays or changing the application's scheduling.
