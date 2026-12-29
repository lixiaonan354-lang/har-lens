# CARD-PREVIEW → CARD-05-ADDON

Branch `main`, implementation `checkpoint/card-preview`. See TASK_BOARD.md for commit IDs.

- All six original milestones are backed up on GitHub. Preserve those tags. The incremental brief arrived during the showcase pass. The remaining three rows track its scope and the final release.
- Tabs and the four-step demo load on demand. The tour saves and restores the open datasets, filters and shield state. Use `?tour=1`, `?demo=slow`, `?demo=fast`, `?demo=stress` or `?demo=diff` to start directly. Shortcuts include ?, / and Escape.
- Type checking, lint, 61 tests and production build passed. Chromium exercised the tour at 320, 390, 1000 and 1440 px and downloaded a diff. The tour still needs the interactive advisor step in CARD-FINAL.
- Next, implement the sensitivity profiles and advisory model in diagnostics. Derive context from existing response headers, pathnames, MIME types and timing phases. Keep the worker payload and the six original checkpoints intact.
