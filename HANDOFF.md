# CARD-03 → CARD-04

Branch `main`, implementation `checkpoint/card-03`. See TASK_BOARD.md for commit IDs.

- Dashboard, intake, synthetic recordings, opt-in local history and shared filters are wired through the workspace store.
- All four gates passed with 28 tests. Chromium verified three demos, malformed input recovery, a file drop, toggling the shield, reloading a snapshot and clearing history at a 390 px viewport.
- CARD-04 should replace the temporary timeline summary in Workspace. Use the existing filtered entries and the store's inspect action. Overview spotlight items already select the request and navigate. Respect snapshot redaction in the inspector and always sanitize copy actions.
