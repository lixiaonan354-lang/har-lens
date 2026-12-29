# CARD-01 → CARD-02

Branch `main`, implementation `checkpoint/card-01`. See TASK_BOARD.md for commit IDs.

- Vite, strict TypeScript with unchecked index protection, Tailwind 4, React, locally bundled typefaces, ESLint, Prettier, Vitest and Testing Library. Node 24 matches CI.
- `src/app/App.tsx` owns tab and shield state. AppHeader is controlled. Welcome and DropPrompt are the empty state. Demo and browse triggers intentionally report their current availability until CARD-03.
- Passed typecheck, lint with zero warnings, one smoke test and production build. Inspected Chromium at phone and laptop widths.
- CARD-02 should add domain types, the worker and client, redaction, IndexedDB storage and engine tests. Keep UI wiring for CARD-03. Never use real HARs as committed fixtures.
