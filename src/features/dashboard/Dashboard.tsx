import { useTranslate } from '../../i18n/useLocale'
import { useMemo } from 'react'
import { AlertCircle, ArrowDownToLine, ArrowUpRight, Clock3, ListTree, Timer } from 'lucide-react'
import { useWorkspace } from '../../app/store/workspace'
import { NothingMatched } from '../../shared/FilterBar'
import {
  bytes,
  categoryColor,
  categoryShort,
  compression,
  count,
  duration,
  entryName,
} from '../../shared/format'
import type {
  Breakdown,
  HarDataset,
  HarDatasetSummary,
  NormalizedEntry,
} from '../../shared/types/har'
import { summarize } from '../parser/summary'
import { ActivityChart } from './ActivityChart'
import { ResourceChart } from './ResourceChart'
import './dashboard.css'

function Kpis({ summary: s, entries }: { summary: HarDatasetSummary; entries: NormalizedEntry[] }) {
  const tr = useTranslate()

  const savings = compression(
    entries.reduce((n, e) => n + e.encodedSize, 0),
    s.totalDecodedBytes,
  )
  const metrics = [
    {
      icon: ListTree,
      label: 'Total requests',
      value: count(s.totalRequests),
      detail: tr('{0} domains', count(s.byDomain.length)),
      tone: 'var(--color-accent)',
    },
    {
      icon: ArrowDownToLine,
      label: 'Transferred',
      value: bytes(s.totalTransferBytes),
      detail: tr('{0} decoded · {1} saved', bytes(s.totalDecodedBytes), savings),
      tone: 'var(--color-sky)',
    },
    {
      icon: Clock3,
      label: 'Load span',
      value: duration(s.totalSpanMs),
      detail: tr('First start to last byte'),
      tone: 'var(--color-teal)',
    },
    {
      icon: Timer,
      label: 'Median TTFB',
      value: duration(s.medianTtfbMs),
      detail: 'P95 · ' + duration(s.p95TtfbMs),
      tone: 'var(--color-warn)',
    },
    {
      icon: AlertCircle,
      label: 'HTTP errors',
      value: count(s.errorCount),
      detail: tr('4xx / 5xx · {0} failed', count(s.failedCount)),
      tone: s.errorCount || s.failedCount ? 'var(--color-danger)' : 'var(--color-teal)',
    },
  ]
  return (
    <section className="metrics" aria-label={tr('Performance metrics')}>
      {metrics.map(({ icon: Icon, label, value, detail, tone }) => (
        <div className="panel metric" key={label}>
          <div className="metric-label">
            <Icon size={16} color={label === 'HTTP errors' ? tone : 'currentColor'} />
            {tr.label(label)}
          </div>
          <strong style={label === 'HTTP errors' ? { color: tone } : undefined}>{value}</strong>
          <span>{detail}</span>
        </div>
      ))}
    </section>
  )
}

function Spotlight({
  title,
  field,
  entries,
}: {
  title: string
  field: 'durationMs' | 'transferSize'
  entries: NormalizedEntry[]
}) {
  const tr = useTranslate()

  const inspect = useWorkspace((s) => s.inspect)
  const items = useMemo(
    () => [...entries].sort((a, b) => b[field] - a[field]).slice(0, 5),
    [entries, field],
  )
  const max = items[0]?.[field] || 1
  const format = field === 'durationMs' ? duration : bytes
  return (
    <section className="panel spotlight">
      <div className="panel-heading">
        <h2>{title}</h2>
        <span className="subtle">
          {tr('Top')} {items.length}
        </span>
      </div>
      {items.map((e) => (
        <button className="spot-row" key={e.id} title={e.url} onClick={() => inspect(e.id)}>
          <span style={{ color: categoryColor[e.resourceCategory] }}>
            {tr.label(categoryShort[e.resourceCategory])}
          </span>
          <span className="truncate">{entryName(e)}</span>
          <span className="spot-track">
            <i
              style={{
                width: (e[field] / max) * 100 + '%',
                background: categoryColor[e.resourceCategory],
              }}
            />
          </span>
          <span>{format(e[field])}</span>
          <ArrowUpRight size={14} />
        </button>
      ))}
    </section>
  )
}

function Distribution({
  data,
  total,
  domains = false,
}: {
  data: Breakdown[]
  total: number
  domains?: boolean
}) {
  const tr = useTranslate()

  const setFilter = useWorkspace((s) => s.updateFilters)
  return (
    <section className="panel distribution">
      <div className="panel-heading">
        <h2>{tr(domains ? 'Top domains' : 'HTTP protocols')}</h2>
        <span className="subtle">{tr('Requests')}</span>
      </div>
      {data.slice(0, 5).map((b) => {
        const label = (
          <>
            <span className="truncate">{b.key}</span>
            <span className="spot-track">
              <i style={{ width: (100 * b.count) / total + '%' }} />
            </span>
            <span>
              {count(b.count)} · {Math.round((b.count / total) * 100)}%
            </span>
          </>
        )
        return domains ? (
          <button key={b.key} className="dist-row" onClick={() => setFilter({ domain: b.key })}>
            {label}
          </button>
        ) : (
          <div key={b.key} className="dist-row">
            {label}
          </div>
        )
      })}
    </section>
  )
}

export function Dashboard({
  dataset,
  entries,
}: {
  dataset: HarDataset
  entries: NormalizedEntry[]
}) {
  const tr = useTranslate()

  const summary = useMemo(
    () => (entries === dataset.entries ? dataset.summary : summarize(entries)),
    [entries, dataset],
  )
  if (!entries.length) return <NothingMatched />
  return (
    <div className="dashboard">
      <Kpis summary={summary} entries={entries} />
      <div className="analytics">
        <ActivityChart entries={entries} span={Math.max(1, dataset.summary.maxEndMs)} />
        <ResourceChart summary={summary} />
      </div>
      <div className="paired">
        <Spotlight entries={entries} field="durationMs" title={tr('Slowest requests')} />
        <Spotlight entries={entries} field="transferSize" title={tr('Largest assets')} />
        <Distribution data={summary.byDomain} total={summary.totalRequests} domains />
        <Distribution data={summary.byProtocol} total={summary.totalRequests} />
      </div>
    </div>
  )
}
