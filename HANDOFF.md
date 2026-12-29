# CARD-VISUAL → CARD-FINAL

Branch `main`, implementation `checkpoint/card-visual`. See TASK_BOARD.md for commit IDs.

The user supplied a dark, minimal navigation reference. The desktop sidebar collapses. On a phone the same workspace slides to the right. Hold and drag or use Alt + ↑ / ↓ to order tabs. Settings offers reset, language, local masking and reduced motion. Ctrl/Cmd + K opens local search. The home preview can switch v1, v2 and 10k. The illustrated guide accepts left/right keys and swipes, with one-shot motion, replay and a readable final frame.

Type checking, lint and formatting, 102 unit tests, the static build and the standalone HTML build passed. Browser checks cover the drawer, long press, local search, keyboard shortcuts, practice file and the main tools. An axe scan covered the main workspaces, guide, settings and search. A layout sweep covered six views in both languages at 32 widths between 320 and 1440 pixels. This is simulated mobile input with Chromium and WebKit. No physical-device measurements have been made.

For CARD-FINAL, audit production chunks and lifecycle cleanup. Add reproducible benchmark and publication configuration, finish the English README, showcase script and release assets. Run the full production test suite and verify remote branch and annotated tag. GitHub Pages must be enabled in repository settings by the owner.
