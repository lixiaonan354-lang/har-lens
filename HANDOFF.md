# CARD-OFFLINE → CARD-LANGUAGE

Branch `main`, implementation `checkpoint/card-offline`. See TASK_BOARD.md for commit IDs.

Production and portable builds passed, along with typecheck, lint, 92 unit tests and six focused browser tests. These include an on-demand 55 MiB body, cancellation, masked history, offline workers, accessibility, and the portable artifact on disk in WebKit. Local managed Chromium blocks file URLs, so the Chromium test fulfills the single file in an offline context here. CI also tests a direct local file. Next add the language selector, translations and subtle glass on overlays. Keep raw recording data and snippets unchanged. Final delivery will include both static and self-contained builds.
