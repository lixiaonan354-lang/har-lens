# CARD-05 → CARD-06

Branch `main`, implementation `checkpoint/card-05`. See TASK_BOARD.md for commit IDs.

- Diagnostics, eight rule modules in a registry, transparent score deductions, deep links to the filtered waterfall, and masked Markdown and JSON exports are implemented.
- All gates passed, 46 tests. Chromium verified a six-ID deep link, both downloads against their clipboard equivalents with Privacy Shield off, score change from 36 to 100, and widths from 320 to 1440 px. These are synthetic recordings.
- CARD-06 should use diagnose for score deltas and reportUrl for safe PR summaries. Preserve the baseline when opening a comparison. Add explicit baseline and candidate slots and the one-click paired recording.
