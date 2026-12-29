import { useTranslate } from '../../i18n/useLocale'
import { useTimelineTouch } from './useTimelineTouch'
import { ArrowDown, ArrowUp, ArrowUpDown, ChartGantt } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useWorkspace } from '../../app/store/workspace'
import {
  bytes,
  categoryShort,
  categoryColor,
  count,
  duration,
  entryName,
} from '../../shared/format'
import { phaseKeys, type NormalizedEntry, type PhaseKey } from '../../shared/types/har'
import { paintTimeline } from './paint'
import { useViewport } from './useViewport'
import {
  columns,
  hitTest,
  phaseInfo,
  project,
  rowHeight,
  ticksFor,
  type TimeWindow,
  type SortField,
  type SortRule,
  type Marker,
} from './timeline'

interface Props {
  extent: number
  onRange: (range: TimeWindow) => void
  entries: NormalizedEntry[]
  selectedIndex: number
  pinnedId: string | null
  sort: SortRule[]
  onSort: (key: SortField, multi: boolean) => void
  range: TimeWindow
  markers: Marker[]
}
const columnKeys = Object.keys(columns) as SortField[]

const RequestRow = memo(function RequestRow({
  e,
  index,
  selected,
  nameOnly,
  letter,
}: {
  e: NormalizedEntry
  index: number
  selected: boolean
  nameOnly: boolean
  letter?: 'A' | 'B'
}) {
  const tr = useTranslate()
  // Read the pin when activating. A swap only changes the two badges.
  function activate() {
    const { inspect, pinnedEntryId } = useWorkspace.getState()
    inspect(e.id, pinnedEntryId)
  }
  return (
    <button
      className="request-row"
      aria-pressed={selected}
      onClick={activate}
      data-side={letter}
      data-index={index}
      data-striped={index % 2 ? '' : undefined}
      tabIndex={-1}
      style={{ height: rowHeight }}
    >
      <span className="sr-only">{tr('Inspect request')} </span>
      <span className="request-columns">
        <span className="row-name">
          {letter ? (
            <span className="compare-badge">{letter}</span>
          ) : (
            <span style={{ color: categoryColor[e.resourceCategory] }}>
              {tr.label(categoryShort[e.resourceCategory])}
            </span>
          )}
          <span title={e.url}>{entryName(e)}</span>
        </span>
        {!nameOnly && (
          <>
            <span className={'col-status status-' + Math.floor(e.status / 100)}>
              {e.status || tr('Failed')}
            </span>
            <span className="col-transferSize">{bytes(e.transferSize)}</span>
            <span className="col-wait">{e.hasWait ? duration(e.phases.wait) : '—'}</span>
            <span className="col-durationMs">{duration(e.durationMs)}</span>
            <span className="col-startTimeMs">{duration(e.startTimeMs)}</span>
          </>
        )}
      </span>
    </button>
  )
})

function BarTooltip({
  view,
  range,
  entries,
  width,
}: {
  view: RefObject<HTMLDivElement | null>
  range: TimeWindow
  entries: NormalizedEntry[]
  width: number
}) {
  const tr = useTranslate()

  const [tip, setTip] = useState<{
    entry: NormalizedEntry
    key: PhaseKey
    x: number
    y: number
  } | null>(null)
  useEffect(() => {
    const target = view.current
    if (!target) return
    let frame = 0
    let px = 0,
      py = 0
    function clear() {
      window.cancelAnimationFrame(frame)
      frame = 0
      setTip(null)
    }
    const show = () => {
      frame = 0
      const rect = target.getBoundingClientRect()
      const hit = hitTest(
        entries,
        target.scrollTop,
        px - rect.left - target.clientWidth + width,
        py - rect.top,
        width,
        range,
      )
      const entry = hit && entries[hit.index]
      if (!hit || !entry) {
        setTip(null)
        return
      }
      setTip({
        entry,
        key: hit.key,
        x: Math.max(4, Math.min(window.innerWidth - 258, px + 14)),
        y: Math.max(4, py + 264 > window.innerHeight ? py - 259 : py + 14),
      })
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      px = event.clientX
      py = event.clientY
      if (!frame) frame = requestAnimationFrame(show)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerleave', clear)
    target.addEventListener('pointerdown', clear)
    target.addEventListener('scroll', clear, { passive: true })
    return () => {
      window.cancelAnimationFrame(frame)
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerleave', clear)
      target.removeEventListener('pointerdown', clear)
      target.removeEventListener('scroll', clear)
    }
  }, [entries, range, view, width])
  if (!tip) return null
  const { entry } = tip
  return (
    <div role="tooltip" className="phase-tip" style={{ left: tip.x, top: tip.y }}>
      <strong className="truncate">{entryName(entry)}</strong>
      {phaseKeys.map(
        (k) =>
          entry.phases[k] > 0 && (
            <div key={k} className={tip.key === k ? 'current' : ''}>
              <i style={{ background: phaseInfo[k].color }} />
              {tr.label(phaseInfo[k].name)}
              <span>{Number(entry.phases[k].toFixed(3))} ms</span>
            </div>
          ),
      )}
      <div className="tip-total">
        {tr('Total')} <span>{Number(entry.durationMs.toFixed(3))} ms</span>
      </div>
    </div>
  )
}

export function TimelineTable({
  entries,
  selectedIndex,
  pinnedId,
  sort,
  onSort,
  range,
  markers,
  extent,
  onRange,
}: Props) {
  const tr = useTranslate()

  const view = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const { start, end, width, height, gutter, dpr, nameOnly, syncScroll } = useViewport(
    view,
    header,
    entries.length,
  )
  const touch = useTimelineTouch('table', range, extent, onRange, width)
  const ticks = useMemo(() => ticksFor(range, width), [range, width])
  const last = Math.min(end, entries.length)
  useLayoutEffect(() => {
    const el = canvas.current
    if (!el) return
    // useViewport and brush updates are already frame-coalesced. Paint in the same
    // layout commit as the translated window to avoid showing the previous rows.
    paintTimeline(el, { entries, start, end: last, width, range, ticks, markers, dpr })
  }, [entries, start, last, width, range, ticks, markers, dpr])
  useLayoutEffect(() => {
    const el = view.current
    if (!el || !el.scrollTop) return
    el.scrollTop = 0
    syncScroll(0)
  }, [entries, syncScroll])
  useLayoutEffect(() => {
    const el = view.current
    if (!el || selectedIndex < 0 || !height) return
    const top = selectedIndex * rowHeight
    const offset = el.scrollTop
    if (top < offset || top + rowHeight > offset + height) {
      const before = Math.max(0, Math.floor((height - rowHeight) / (2 * rowHeight)))
      el.scrollTop = Math.max(0, top - before * rowHeight)
      syncScroll(el.scrollTop)
    }
  }, [selectedIndex, entries, height, syncScroll])

  return (
    <div className="timeline-table">
      {selectedIndex >= 0 && (
        <div className="timeline-caption">
          <ChartGantt size={18} />
          <h2>{tr('Waterfall')}</h2>
          <span>
            {count(selectedIndex + 1)} / {count(entries.length)}
          </span>
        </div>
      )}
      <div className="timeline-header" style={{ marginRight: gutter }}>
        <div className="request-columns" ref={header}>
          {columnKeys.map((key) => {
            const index = sort.findIndex((rule) => rule.key === key)
            const current = sort[index]
            const Icon = current ? (current.descending ? ArrowDown : ArrowUp) : ArrowUpDown
            return (
              <button
                key={key}
                className={'col-' + key}
                aria-pressed={!!current}
                title={tr(
                  'Sort by {0} · Shift-click to stack sort criteria',
                  tr.label(columns[key]),
                )}
                onClick={(e) => onSort(key, e.shiftKey)}
              >
                {tr.label(columns[key])}
                <Icon size={12} />
                {sort.length > 1 && current ? index + 1 : null}
              </button>
            )
          })}
        </div>
        <div className="time-axis">
          {ticks.map((t) => {
            const left = project(t, range, width)
            return left < width - 44 ? (
              <span key={t} style={{ left }}>
                {range.end - range.start < 100 ? Number(t.toFixed(3)) + ' ms' : duration(t)}
              </span>
            ) : null
          })}
        </div>
      </div>
      <div
        ref={view}
        className="scroll-viewport"
        onPointerDown={touch.down}
        onPointerMove={touch.move}
        onPointerUp={touch.end}
        onPointerCancel={touch.end}
        onLostPointerCapture={touch.end}
        onClickCapture={touch.blockAfterDrag}
        tabIndex={0}
        role="region"
        aria-label={tr('Network requests. Use arrow keys to select a request.')}
      >
        <div className="virtual-track" style={{ height: entries.length * rowHeight }}>
          <div
            className="row-window"
            style={{ transform: 'translateY(' + start * rowHeight + 'px)' }}
          >
            {entries.slice(start, last).map((e, i) => (
              <RequestRow
                key={e.id}
                e={e}
                index={i + start}
                selected={i + start === selectedIndex}
                nameOnly={nameOnly}
                letter={
                  pinnedId === e.id
                    ? 'A'
                    : pinnedId && i + start === selectedIndex
                      ? 'B'
                      : undefined
                }
              />
            ))}
            <canvas
              ref={canvas}
              className="waterfall-canvas"
              aria-hidden="true"
              style={{ width, height: Math.max(0, last - start) * rowHeight }}
            />
          </div>
        </div>
      </div>
      <BarTooltip entries={entries} range={range} view={view} width={width} />
    </div>
  )
}
