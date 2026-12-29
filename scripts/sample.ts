import { demoArchive } from '../src/features/demo/generate.ts'
import { normalizeEntry, object, timestamp } from '../src/features/parser/normalize.ts'
import { summarize } from '../src/features/parser/summary.ts'
import { activity } from '../src/features/dashboard/activity.ts'
import { entryName } from '../src/shared/format.ts'
import type { DemoId } from '../src/features/demo/presets.ts'

// Produce display metadata during a build. The browser still imports all examples via the worker.
function sample(id: DemoId) {
  const log = object(object(JSON.parse(demoArchive(id))).log)
  const raw: unknown[] = Array.isArray(log.entries) ? log.entries : []
  const origin = timestamp(object(raw[0]).startedDateTime)
  const entries = raw.map((value, i) =>
    normalizeEntry(value, String(i + 1), timestamp(object(value).startedDateTime) - origin)!,
  )
  const { totalSpanMs, totalTransferBytes } = summarize(entries)
  const histogram = activity(entries, totalSpanMs)
  const peak = Math.max(...histogram, 1)
  const bars = Array.from({ length: 23 }, (_, i) =>
    Math.max(2, Math.round((25 * Math.max(...histogram.slice(i * 4, i * 4 + 4))) / peak)),
  )
  const selected =
    id === 'stress'
      ? entries.filter((_, index) => [0, 691, 2105, 3918, 6204, 8460].includes(index))
      : entries
          .filter((e) =>
            [
              '/',
              '/assets/app.a1b2c3.css',
              '/assets/app.9f8e7d.css',
              '/assets/main.a1b2c3.js',
              '/assets/main.9f8e7d.js',
              '/images/hero.png',
              '/images/hero.webp',
              '/v1/recommendations',
              '/v1/cart',
            ].includes(e.pathname),
          )
          .slice(0, 6)
  const rows = selected.map((e) => ({
    id: e.id,
    name: entryName(e),
    type: e.resourceCategory,
    duration: e.durationMs,
    bytes: e.transferSize,
    start: e.startTimeMs,
    phases: [
      e.phases.blocked + e.phases.dns + e.phases.connect + e.phases.ssl + e.phases.send,
      e.phases.wait,
      e.phases.receive,
    ],
  }))
  return { totalSpanMs, totalTransferBytes, bars, rows }
}
export function sampleMetadata() {
  return { slow: sample('slow'), fast: sample('fast'), stress: sample('stress') }
}
