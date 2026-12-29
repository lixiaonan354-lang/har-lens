import { ArrowDownUp, ChevronDown, Search } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useWorkspace } from '../../app/store/workspace'
import { useTranslate } from '../../i18n/useLocale'
import { CopyButton } from '../../shared/CopyButton'
import { bytes, duration, entryName } from '../../shared/format'
import { phaseKeys, type NormalizedEntry } from '../../shared/types/har'
import {
  compareRequests,
  comparisonText,
  difference,
  phaseLabel,
  observedTime,
  suggestions,
  type RequestComparison,
} from './compare'
import { phaseInfo } from './timeline'

interface Props {
  baseline: NormalizedEntry
  entry: NormalizedEntry
  rows: NormalizedEntry[]
}

function tone(delta: number | null) {
  return !delta ? '' : delta > 0 ? 'increase' : 'decrease'
}

function Identity({ entry, side }: { entry: NormalizedEntry; side: 'A' | 'B' }) {
  return (
    <span className="compare-name" title={entry.domain + entry.pathname}>
      <span className="compare-badge">{side}</span>
      <b className="truncate">{entryName(entry)}</b>
      <span className="compare-number">#{entry.id}</span>
      {side === 'B' && <ChevronDown size={15} />}
      <strong>{observedTime(entry) === null ? '—' : duration(entry.durationMs)}</strong>
    </span>
  )
}

function Bar({ entry, scale }: { entry: NormalizedEntry; scale: number }) {
  return (
    <span className="compare-track" aria-hidden="true">
      {phaseKeys.map((key) => (
        <i
          key={key}
          style={{
            width: (entry.phases[key] / scale) * 100 + '%',
            background: phaseInfo[key].color,
          }}
        />
      ))}
    </span>
  )
}

function ChooseRequest({ rows, baseline }: Pick<Props, 'rows' | 'baseline'>) {
  const tr = useTranslate()
  const inspect = useWorkspace((s) => s.inspect)
  const [query, setQuery] = useState('')
  const term = useDeferredValue(query)
  const options = useMemo(() => suggestions(rows, baseline, term), [rows, baseline, term])
  return (
    <section className="compare-picker" aria-label={tr('Choose request B')}>
      <div data-side="A">
        <Identity entry={baseline} side="A" />
      </div>
      {rows.length < 2 ? (
        <p role="status">{tr('Only one request is visible. Show at least two to compare.')}</p>
      ) : (
        <>
          <p>{tr('Choose B in the waterfall or search below.')}</p>
          <label className="compare-search">
            <Search size={17} />
            <input
              type="search"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={tr('Search requests for B')}
              placeholder={tr('Name, domain or #number')}
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return
                if (event.key === 'Enter') {
                  const first = (query === term ? options : suggestions(rows, baseline, query))[0]
                  if (first) inspect(first.id, baseline.id)
                }
                if (event.key === 'Escape' && query) {
                  event.preventDefault()
                  setQuery('')
                }
              }}
            />
          </label>
          <div aria-busy={term !== query}>
            {options.length === 0 && <p role="status">{tr('No other requests match.')}</p>}
            {options.map((item) => (
              <button
                key={item.id}
                disabled={term !== query}
                onClick={() => inspect(item.id, baseline.id)}
                className="compare-option"
                title={item.domain + item.pathname}
              >
                <span>
                  <b className="truncate">{entryName(item)}</b>
                  <small className="truncate">
                    #{item.id} · {duration(item.startTimeMs)} · {item.domain}
                  </small>
                </span>
                <strong>{observedTime(item) === null ? '—' : duration(item.durationMs)}</strong>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function Metrics({ result }: { result: RequestComparison }) {
  const tr = useTranslate()
  function cells(row: RequestComparison['total'], format = duration) {
    return (
      <>
        <td>{row.a === null ? '—' : format(row.a)}</td>
        <td>{row.b === null ? '—' : format(row.b)}</td>
        <td className={tone(row.delta)}>{difference(row.delta, format)}</td>
      </>
    )
  }
  return (
    <table className="compare-metrics" aria-label={tr('Request comparison')}>
      <thead>
        <tr>
          <th scope="col">{tr('Metric')}</th>
          <th scope="col">A</th>
          <th scope="col">B</th>
          <th scope="col">B − A</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">{tr('Duration')}</th>
          {cells(result.total)}
        </tr>
        <tr>
          <th scope="row">{tr('Transferred')}</th>
          {cells(result.transfer, bytes)}
        </tr>
        {result.phases.map((row) => (
          <tr key={row.key} data-phase={row.key}>
            <th scope="row">
              <i style={{ background: phaseInfo[row.key].color }} />
              {phaseLabel(row.key, tr)}
            </th>
            {cells(row)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function RequestCompare({ baseline, entry, rows }: Props) {
  const tr = useTranslate()
  const inspect = useWorkspace((s) => s.inspect)
  if (baseline.id === entry.id) return <ChooseRequest rows={rows} baseline={baseline} />

  const result = compareRequests(baseline, entry)
  const delta = result.total.delta
  const largest = result.largest
  const scale = Math.max(baseline.durationMs, entry.durationMs) || 1
  const missing = !baseline.hasWait || !entry.hasWait

  return (
    <section className="compare-result" aria-label={tr('Request comparison')}>
      <div className="compare-head">
        <div aria-live="polite" aria-atomic="true">
          <span className="sr-only">
            A #{baseline.id}, B #{entry.id}.{' '}
          </span>
          <h3 className={tone(delta)}>
            {delta === null
              ? tr('Duration unavailable')
              : delta === 0
                ? tr('Same duration')
                : tr(
                    delta > 0 ? 'B took {0} longer' : 'B took {0} less',
                    duration(Math.abs(delta)),
                  )}
          </h3>
          {largest && (
            <p>
              <i style={{ background: phaseInfo[largest.key].color }} />
              {tr('Largest change')} · {phaseLabel(largest.key, tr)} {difference(largest.delta)}
            </p>
          )}
        </div>
        <button
          className="compare-swap"
          aria-label={tr('Swap A and B')}
          title={tr('Swap A and B')}
          onClick={() => inspect(baseline.id, entry.id)}
        >
          <ArrowDownUp size={19} />
        </button>
      </div>
      <div className="compare-chart">
        <div data-side="A">
          <Identity entry={baseline} side="A" />
          <Bar entry={baseline} scale={scale} />
        </div>
        <button
          data-side="B"
          title={tr('Choose another B')}
          onClick={() => inspect(baseline.id, baseline.id)}
        >
          <Identity entry={entry} side="B" />
          <Bar entry={entry} scale={scale} />
          <span className="sr-only">{tr('Choose another B')}</span>
        </button>
      </div>
      <Metrics result={result} />
      {missing && (
        <p className="compare-hint">{tr('A dash means the recording lacks timing data.')}</p>
      )}
      <div className="compare-copy">
        <CopyButton label={tr('Copy comparison')} getText={() => comparisonText(result, tr)} />
        <span>{tr('Metrics only. No URLs or headers.')}</span>
      </div>
    </section>
  )
}
