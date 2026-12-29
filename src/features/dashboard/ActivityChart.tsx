import { useTranslate } from '../../i18n/useLocale'
import { useMemo, useState } from 'react'
import { duration } from '../../shared/format'
import type { NormalizedEntry } from '../../shared/types/har'

import { activity, slots } from './activity'
const width = 736
const height = 156

export function ActivityChart({ entries, span }: { entries: NormalizedEntry[]; span: number }) {
  const tr = useTranslate()

  const counts = useMemo(() => activity(entries, span), [entries, span])
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...counts)
  const ceiling = Math.ceil(max / 4) * 4
  return (
    <section className="panel activity-panel">
      <div className="panel-heading">
        <h2>{tr('Network activity')}</h2>
        <span className="subtle">
          {tr('Requests per')} {duration(span / slots)}
        </span>
      </div>
      <div className="histogram-wrap">
        <div className="histogram-scale">
          {[4, 3, 2, 1, 0].map((i) => (
            <span key={i}>{(ceiling * i) / 4}</span>
          ))}
        </div>
        <div className="histogram-body">
          <svg
            role="img"
            aria-label={tr('Request activity, up to {0} overlapping each interval', max)}
            viewBox={'0 0 ' + width + ' ' + height}
            preserveAspectRatio="none"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setHover(
                Math.min(
                  slots - 1,
                  Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * slots)),
                ),
              )
            }}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id="activity" x2="0" y2="1">
                <stop stopColor="#7fc2ff" />
                <stop offset="1" stopColor="#3a90df" stopOpacity=".58" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={i}
                x1="0"
                x2={width}
                y1={(i * height) / 4}
                y2={(i * height) / 4}
                stroke="#303141"
                strokeDasharray={i === 4 ? '' : '3 4'}
              />
            ))}
            {counts.map((n, i) => {
              const h = (n / ceiling) * height
              return (
                <rect
                  key={i}
                  x={i * 8 + 1}
                  y={height - h}
                  height={h}
                  width={6}
                  rx={1.8}
                  fill={hover === i ? '#e3d9ff' : 'url(#activity)'}
                />
              )
            })}
          </svg>
          {hover !== null && (
            <div
              className="histogram-tip"
              style={{ left: Math.max(12, Math.min(88, (100 * hover) / slots)) + '%' }}
            >
              {duration((hover * span) / slots)} ·{' '}
              {tr(counts[hover] === 1 ? '{0} request' : '{0} requests', counts[hover] ?? 0)}
            </div>
          )}
          <div className="histogram-labels">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i}>{duration((i * span) / 4)}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
