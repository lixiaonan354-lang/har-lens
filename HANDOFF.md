# CARD-04 → CARD-05

Branch `main`, implementation `checkpoint/card-04`. See TASK_BOARD.md for commit IDs.

- Added a DPR-aware, virtualized waterfall and an inspector with Timing, Headers and Summary. The browser test exercised the brush, multi-sort, hover details, keyboard navigation, clipboard masking and the last row of 10,000 at seven viewport widths.
- All gates passed, 34 tests. A short Chromium production smoke run at 1366 × 870, DPR 1.5 measured 58.6 fps and at most 35 request rows. The capstone benchmark will use a separate repeatable protocol.
- CARD-05 should evaluate the full masked dataset and pass affected IDs to the workspace isolate action. Do not put privateFields in any export. Reuse the CopyButton and workspace panel styles.
