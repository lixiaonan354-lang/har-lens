# CARD-02 → CARD-03

Branch `main`, implementation `checkpoint/card-02`. See TASK_BOARD.md for commit IDs.

- Added HAR domain models, reusable summarization, redaction and the worker protocol. The parser client returns a cancellable job. A transferred ArrayBuffer is consumed.
- Four gates passed. 19 tests cover timing, errors, a 5,000-entry archive, privacy, abort and storage. A real browser parsed a synthetic 55 MiB file, sent all five stages and successfully cancelled a separate job.
- CARD-03 should connect startParse to the UI, add a worker demo source and share filters across tabs. Session storage is optional, and persisted snapshots intentionally cannot reveal masked values. Read the privacy notes in ADR 002.
