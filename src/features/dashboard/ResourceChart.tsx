import { useTranslate } from '../../i18n/useLocale'
import { useState } from 'react'
import { useWorkspace } from '../../app/store/workspace'
import { bytes, categoryColor, categoryName, count } from '../../shared/format'
import type { HarDatasetSummary, ResourceCategory } from '../../shared/types/har'

export function ResourceChart({ summary: s }: { summary: HarDatasetSummary }) {
  const tr = useTranslate()

  const [metric, setMetric] = useState<'count' | 'bytes'>('bytes')
  const update = useWorkspace((s) => s.updateFilters)
  const total = metric === 'count' ? s.totalRequests : s.totalTransferBytes
  const label = metric === 'count' ? 'Requests' : 'Transferred'
  const buckets = [...s.byCategory].sort((a, b) => b[metric] - a[metric])
  const segments = buckets.map((b, i) => {
    const offset = buckets.slice(0, i).reduce((sum, row) => sum + row[metric], 0)
    return {
      ...b,
      category: b.key as ResourceCategory,
      offset: (offset / Math.max(total, 1)) * 100,
      share: (b[metric] / Math.max(total, 1)) * 100,
    }
  })
  return (
    <section className="panel resources">
      <div className="panel-heading">
        <h2>{tr('Resource breakdown')}</h2>
        <div className="segmented">
          <button aria-pressed={metric === 'bytes'} onClick={() => setMetric('bytes')}>
            {tr('Size')}
          </button>
          <button aria-pressed={metric === 'count'} onClick={() => setMetric('count')}>
            {tr('Count')}
          </button>
        </div>
      </div>
      <div className="resource-body">
        <div className="donut">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="51" stroke="#292a38" fill="none" strokeWidth="12" />
            {segments.map((b) => (
              <circle
                key={b.key}
                cx="60"
                cy="60"
                r="51"
                pathLength="100"
                strokeWidth="12"
                stroke={categoryColor[b.category]}
                fill="none"
                transform="rotate(-90 60 60)"
                strokeDasharray={
                  Math.max(0, b.share - Math.min(b.share * 0.1, segments.length > 1 ? 0.68 : 0)) +
                  ' 100'
                }
                strokeDashoffset={-b.offset}
              />
            ))}
          </svg>
          <div>
            <strong>{metric === 'count' ? count(total) : bytes(total)}</strong>
            <span>{tr.label(label)}</span>
          </div>
        </div>
        <div className="resource-legend">
          {segments.map((b) => (
            <button
              key={b.key}
              onClick={() => update({ categories: [b.category] })}
              title={tr('Filter by {0}', tr.label(categoryName[b.category]))}
            >
              <i style={{ background: categoryColor[b.category] }} />
              {tr.label(categoryName[b.category])}
              <span>{metric === 'count' ? count(b.count) : bytes(b.bytes)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
