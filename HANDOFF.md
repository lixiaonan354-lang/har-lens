# CARD-06 → CARD-FINAL

Branch `main`, implementation `checkpoint/card-06`. See TASK_BOARD.md for commit IDs.

- Version Diff has two independent slots, one-click paired demos, a dedicated matching worker, global deltas, phase comparisons, filters, configurable thresholds, pagination and PR-ready Markdown.
- Four gates passed with 61 tests. Chromium checked swap, threshold changes, report contents and mobile layouts. It also paired 10,000 renamed scripts with their original versions. The single demo regression is the reviews endpoint, +184 ms waiting and +172 ms overall.
- CARD-FINAL should add the four-step showcase, accessibility shortcuts, bundle splitting, repeatable browser tests and benchmark documentation, deployment and release notes. The source build uses relative assets. Check the finished app on a nested URL and on the deployed site.
