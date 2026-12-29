# CARD-06-ADDON → CARD-FINAL

Branch `main`, implementation `checkpoint/card-06-addon`. See TASK_BOARD.md for commit IDs.

- Every regression now has a one-line hint in the table, including collapsed rows, and the PR export reuses the same text. The demo reviews API shows +184 ms TTFB offset by −12 ms queuing. A size-only regression directs attention to the payload.
- All four gates passed with 88 tests. Chromium checked the hint, export, filters, swapping, ten viewport widths and a 10,000-pair comparison with changed build hashes.
- CARD-FINAL can now complete the tour with profile, simulation and copy controls, add the production browser suite, measure stress performance, finish static delivery and publish the release notes. The existing `?tour=1` route and lazy tabs are at the preview checkpoint. Keep all previous tags.
