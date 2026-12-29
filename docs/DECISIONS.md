# Architecture decisions

## 001 · CARD-01 — Feature boundaries in a static application

Keep the shell, navigation and theme in `src/app`, put product behavior in `src/features` and reserve `src/shared` for domain types, UI primitives and formatting. Vite's relative asset paths support static hosts. All fonts and graphics ship with the application. This costs a few kilobytes compared to system fonts, but keeps rendering consistent and avoids third-party runtime requests. Pure functions can use Vitest's faster Node environment. Component tests opt into jsdom.
