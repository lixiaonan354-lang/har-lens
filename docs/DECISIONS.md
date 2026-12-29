# Architecture decisions

## 001 · CARD-01 — Feature boundaries in a static application

Keep the shell, navigation and theme in `src/app`, put product behavior in `src/features` and reserve `src/shared` for domain types, UI primitives and formatting. Vite's relative asset paths support static hosts. All fonts and graphics ship with the application. This costs a few kilobytes compared to system fonts, but keeps rendering consistent and avoids third-party runtime requests. Pure functions can use Vitest's faster Node environment. Component tests opt into jsdom.

## 002 · CARD-02 — Account for network time and data lifetime

HAR 1.2 puts TLS inside connect. The pure TCP phase is max(0, connect − ssl) unless the reported duration more closely fits a separate TCP phase within 1 ms. Keep sending separate and put any positive residual time in Other. Missing or −1 timings contribute zero. Unavailable waits are excluded from median and nearest-rank P95. The earliest valid entry anchors the timeline. Invalid timestamps fall back to zero and are counted. Page markers reference the first recorded page, adjusted to the same clock.

One disposable worker per import allows immediate cancellation even during synchronous JSON parsing. Reading and parsing take O(B) for B input bytes. Normalization scans entries plus their metadata. Sorting waits and breakdowns takes O(n log n). Peak worker memory includes the decoded file and parsed JSON. It is not a streaming parser. After parsing, response bodies and POST data are discarded, and the main thread receives metadata in batches of at most 256 entries. Inspecting a 55 MiB synthetic response in Chromium returned 809 serialized bytes for its single entry.

Mask known credentials at ingestion. A separate in-memory field set enables explicit inspection of the current file. Remove that set on persistence, and keep the five newest masked snapshots. Save and evict atomically in one transaction. A separate metadata store avoids loading the datasets to list them. Masking is not anonymization. Paths, filenames, domain names and unknown custom headers can still identify a user.
