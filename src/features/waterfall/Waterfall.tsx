import { useTranslate } from '../../i18n/useLocale'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useWorkspace } from '../../app/store/workspace'
import { NothingMatched } from '../../shared/FilterBar'
import { duration } from '../../shared/format'
import { phaseKeys, type HarDataset, type NormalizedEntry } from '../../shared/types/har'
import {
  columns,
  defaultSort,
  nextSort,
  phaseInfo,
  rowHeight,
  sortEntries,
  type SortField,
  type TimeWindow,
} from './timeline'
import { RequestInspector } from './RequestInspector'
import { Minimap } from './Minimap'
import { TimelineTable } from './TimelineTable'
import './waterfall.css'
import './inspector.css'

export default function Waterfall({
  dataset,
  entries,
}: {
  dataset: HarDataset
  entries: NormalizedEntry[]
}) {
  const tr = useTranslate()

  const { summary } = dataset
  const markers = useMemo(
    () => [
      ...(summary.onContentLoadMs === null
        ? []
        : [{ time: summary.onContentLoadMs, name: 'DOMContentLoaded', color: '#60bfff' }]),
      ...(summary.onLoadMs === null
        ? []
        : [{ time: summary.onLoadMs, name: 'Load', color: '#ff859b' }]),
    ],
    [summary],
  )
  const extent =
    Math.max(1, summary.maxEndMs, summary.onLoadMs ?? 0, summary.onContentLoadMs ?? 0) * 1.02
  const [range, setRange] = useState<TimeWindow>({ start: 0, end: extent })
  const [sort, setSort] = useState(defaultSort)
  const rows = useMemo(() => sortEntries(entries, sort), [entries, sort])
  const selected = useWorkspace((s) => s.selectedEntryId)
  const pinned = useWorkspace((s) => s.pinnedEntryId)
  const inspect = useWorkspace((s) => s.inspect)
  const positions = useMemo(() => {
    const map = new Map<string, number>()
    rows.forEach((row, i) => map.set(row.id, i))
    return map
  }, [rows])
  const index = selected === null ? -1 : (positions.get(selected) ?? -1)
  const entry = rows[index]
  const baseline = pinned === null ? undefined : rows[positions.get(pinned) ?? -1]
  // B can move through the current sort order without stopping on A.
  const previous = rows[index - (rows[index - 1]?.id === pinned ? 2 : 1)]
  const next = rows[index + (rows[index + 1]?.id === pinned ? 2 : 1)]
  const keys = useMemo(
    () =>
      phaseKeys.filter(
        (k) => !['send', 'other'].includes(k) || entries.some((e) => e.phases[k] > 0),
      ),
    [entries],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        document.querySelector('dialog[open], .app-shell[data-open]')
      )
        return
      if (e.key === 'Escape' && selected) {
        inspect(null)
        return
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input, select, textarea, [contenteditable=true]')
      )
        return
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      const target = index < 0 ? rows[0] : e.key === 'ArrowDown' ? next : previous
      if (target) {
        e.preventDefault()
        inspect(target.id, pinned)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [index, rows, selected, inspect, pinned, previous, next])
  if (!rows.length) return <NothingMatched />
  return (
    <section
      className="panel waterfall"
      style={{ '--rows-height': rows.length * rowHeight + 'px' } as CSSProperties}
    >
      <Minimap entries={entries} extent={extent} range={range} onChange={setRange} />
      <div className="phase-legend">
        {keys.map((key) => (
          <span key={key}>
            <i style={{ background: phaseInfo[key].color }} />
            {tr.label(phaseInfo[key].name)}
          </span>
        ))}
        <div className="page-markers">
          {markers.map((m) => (
            <span key={m.name}>
              <i style={{ borderColor: m.color }} />
              {m.name === 'Load' ? tr('Page load') : m.name} · {duration(m.time)}
            </span>
          ))}
        </div>
        <select
          className="input small-sort"
          aria-label={tr('Sort requests by')}
          value={sort[0]?.key}
          onChange={(e) => setSort(nextSort([], e.target.value as SortField))}
        >
          {Object.entries(columns).map(([key, title]) => (
            <option key={key} value={key}>
              {tr('Sort by')} {tr.label(title)}
            </option>
          ))}
        </select>
      </div>
      <div className="timeline-slot">
        <TimelineTable
          extent={extent}
          onRange={setRange}
          entries={rows}
          selectedIndex={index}
          pinnedId={pinned}
          sort={sort}
          onSort={(key, multi) => setSort(nextSort(sort, key, multi))}
          range={range}
          markers={markers}
        />
      </div>
      {entry && (
        <RequestInspector
          entry={entry}
          baseline={baseline}
          rows={rows}
          snapshot={!!dataset.snapshot}
          onClose={() => inspect(null)}
          previous={previous ? () => inspect(previous.id, pinned) : undefined}
          next={next ? () => inspect(next.id, pinned) : undefined}
        />
      )}
    </section>
  )
}
