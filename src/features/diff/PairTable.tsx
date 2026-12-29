import { useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Search, Lightbulb } from 'lucide-react'
import { bytes, count, duration, entryName } from '../../shared/format'
import { phaseKeys, type NormalizedEntry } from '../../shared/types/har'
import { phaseInfo } from '../waterfall/timeline'
import { changeKinds, type ChangeKind, type DiffRow, type buildRows } from './diffEngine'
import { percentage, signed } from './report'

const pageLength = 25
const labels = {
  regressed: 'Regressed',
  improved: 'Improved',
  unchanged: 'Unchanged',
  added: 'Added',
  removed: 'Removed',
  all: 'All',
}
const kinds = ['all', ...changeKinds] as const

function PairBars({ row }: { row: DiffRow }) {
  const span = Math.max(1, row.time.before, row.time.after)
  return (
    <span className="pair-bars" aria-hidden="true">
      {[row.before, row.after].map((e, i) => (
        <span key={i}>
          {e &&
            phaseKeys.map(
              (key) =>
                e.phases[key] > 0 && (
                  <i
                    key={key}
                    style={{
                      width: (e.phases[key] / span) * 100 + '%',
                      background: phaseInfo[key].color,
                    }}
                  />
                ),
            )}
        </span>
      ))}
    </span>
  )
}
function values(
  before: NormalizedEntry | undefined,
  after: NormalizedEntry | undefined,
  metric: 'durationMs' | 'transferSize',
) {
  const format = metric === 'durationMs' ? duration : bytes
  return (
    <span className="pair-values">
      <span>{before ? format(before[metric]) : '—'}</span>
      <span>{after ? format(after[metric]) : '—'}</span>
    </span>
  )
}
function changeColor(value: number) {
  return value < 0 ? 'text-teal' : value > 0 ? 'text-danger' : 'text-muted'
}

function Details({ row }: { row: DiffRow }) {
  const { before, after } = row
  return (
    <div className="pair-details">
      <div className="request-pair">
        <div>
          <strong>Baseline</strong>
          <span>{before ? before.method + ' ' + before.url : 'Not in baseline'}</span>
        </div>
        <div>
          <strong>Target</strong>
          <span>{after ? after.method + ' ' + after.url : 'Not in target'}</span>
        </div>
        <p className="subtle">
          {row.confidence === 'heuristic'
            ? 'Possible match based on file tokens, MIME type and position. Verify the paths.'
            : row.confidence === 'normalized'
              ? 'Matched after normalizing the resource path and query keys.'
              : row.confidence === 'exact'
                ? 'Matched by request method and URL.'
                : 'No corresponding request in the other recording.'}
        </p>
      </div>
      {before && after && (
        <div className="phase-comparison">
          <div>
            <strong>Phase</strong>
            <strong>Baseline</strong>
            <strong>Target</strong>
            <strong>Change</strong>
          </div>
          {phaseKeys.map((key) => {
            const a = before.phases[key],
              b = after.phases[key]
            if (key === 'other' && !a && !b) return null
            return (
              <div key={key}>
                <span>
                  <i style={{ background: phaseInfo[key].color }} />
                  {phaseInfo[key].name}
                </span>
                <span>{duration(a)}</span>
                <span>{duration(b)}</span>
                <span className={changeColor(b - a)}>{signed(b - a, duration)}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function Pair({ row, initial }: { row: DiffRow; initial: boolean }) {
  const [open, setOpen] = useState(initial)
  const entry = (row.after ?? row.before)!
  const label = entryName(entry)
  const hasPair = row.before && row.after
  return (
    <div className="pair">
      <button className="pair-grid pair-row" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={'pair-kind ' + row.kind}>{labels[row.kind]}</span>
        <span className="pair-name">
          <span className="truncate">{label}</span>
          <span className="truncate">{entry.domain}</span>
        </span>
        <span className={'confidence ' + row.confidence}>{row.confidence}</span>
        {values(row.before, row.after, 'durationMs')}
        <span className={'pair-change ' + (hasPair ? changeColor(row.time.value) : 'text-muted')}>
          {hasPair ? percentage(row.time) : '—'}
        </span>
        {values(row.before, row.after, 'transferSize')}
        <span className={'pair-change ' + (hasPair ? changeColor(row.size.value) : 'text-muted')}>
          {hasPair ? percentage(row.size) : '—'}
        </span>
        <PairBars row={row} />
        <ChevronDown size={16} />
      </button>
      {row.hint && (
        <p className="regression-hint">
          <Lightbulb size={15} />
          <strong>Regression hint</strong>
          <span>{row.hint}</span>
        </p>
      )}
      {open && <Details row={row} />}
    </div>
  )
}
export function PairTable({ data }: { data: ReturnType<typeof buildRows> }) {
  const [filter, setFilter] = useState<ChangeKind | 'all'>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const result = useMemo(() => {
    const rows = filter === 'all' ? data.rows : data.buckets[filter]
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) => r.before?.url.toLowerCase().includes(q) || r.after?.url.toLowerCase().includes(q),
    )
  }, [data, filter, query])
  const pages = Math.max(1, Math.ceil(result.length / pageLength))
  const active = Math.min(page, pages - 1)
  return (
    <section className="panel pair-table">
      <div className="pair-controls">
        <div className="chip-set">
          {kinds.map((k) => (
            <button
              key={k}
              onClick={() => {
                setFilter(k)
                setPage(0)
              }}
              aria-pressed={filter === k}
            >
              {labels[k]}
              <span>{count(k === 'all' ? data.rows.length : data.buckets[k].length)}</span>
            </button>
          ))}
        </div>
        <label className="search-box">
          <Search size={15} />
          <input
            id="request-search"
            type="search"
            placeholder="Find request"
            aria-label="Find request"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(0)
            }}
          />
        </label>
      </div>
      <div className="pair-grid pair-head">
        <span>Result</span>
        <span>Request</span>
        <span>Match</span>
        <span>Duration</span>
        <span>Time Δ</span>
        <span>Transfer</span>
        <span>Size Δ</span>
        <span>Baseline / Target</span>
        <span />
      </div>
      {result.slice(active * pageLength, (active + 1) * pageLength).map((r, i) => (
        <Pair
          key={filter + '-' + (r.before?.id ?? 'x') + '-' + (r.after?.id ?? 'x')}
          row={r}
          initial={active === 0 && i === 0 && r.kind === 'regressed'}
        />
      ))}
      {result.length === 0 && (
        <div className="empty-message">
          <h2>No matching changes</h2>
          <button
            className="btn secondary"
            onClick={() => {
              setQuery('')
              setFilter('all')
              setPage(0)
            }}
          >
            Show all
          </button>
        </div>
      )}
      <div className="pair-paging">
        <span>
          {count(result.length)} {result.length === 1 ? 'result' : 'results'} · Page {active + 1} of{' '}
          {pages}
        </span>
        <button
          className="icon-btn"
          onClick={() => setPage(active - 1)}
          disabled={!active}
          aria-label="Previous page"
        >
          <ChevronLeft />
        </button>
        <button
          className="icon-btn"
          onClick={() => setPage(active + 1)}
          disabled={active >= pages - 1}
          aria-label="Next page"
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  )
}
