import { useTranslate } from '../../i18n/useLocale'
import { useTimelineTouch } from './useTimelineTouch'
import { panWindow } from './gestures'
import { memo, useCallback, useEffect, useMemo, useRef, type PointerEvent } from 'react'
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react'
import type { NormalizedEntry } from '../../shared/types/har'
import { count, duration } from '../../shared/format'
import { activity, slots } from '../dashboard/activity'
import { clampWindow, project, zoom, type TimeWindow } from './timeline'

interface Props {
  entries: NormalizedEntry[]
  extent: number
  range: TimeWindow
  onChange: (range: TimeWindow) => void
}

export const Minimap = memo(function Minimap({ entries, extent, range, onChange }: Props) {
  const tr = useTranslate()

  const touch = useTimelineTouch('overview', range, extent, onChange)
  const ref = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const queue = useCallback(
    (next: TimeWindow) => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => onChange(next))
    },
    [onChange],
  )
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const drag = useRef<{
    anchor: number
    window: TimeWindow
    mode: 'new' | 'left' | 'right' | 'pan'
  } | null>(null)
  const activityPath = useMemo(() => {
    const points = activity(entries, extent)
    const high = Math.max(...points, 1)
    return (
      'M0 40 ' +
      points.map((v, i) => 'L' + (i + 0.5) * 10 + ' ' + (38 - (34 * v) / high)).join(' ') +
      ' L' +
      slots * 10 +
      ' 40Z'
    )
  }, [entries, extent])
  const reset = () => {
    cancelAnimationFrame(frame.current)
    onChange({ start: 0, end: extent })
  }
  function time(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(extent, ((e.clientX - rect.left) / rect.width) * extent))
  }
  function startDrag(e: PointerEvent<HTMLDivElement>) {
    touch.down(e)
    if (e.pointerType === 'touch') return
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const anchor = time(e)
    const pad = (6 / e.currentTarget.clientWidth) * extent
    const mode =
      Math.abs(range.start - anchor) < pad
        ? 'left'
        : Math.abs(range.end - anchor) < pad
          ? 'right'
          : e.shiftKey && range.start < anchor && range.end > anchor
            ? 'pan'
            : 'new'
    drag.current = { anchor, window: range, mode }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch') return touch.move(e)
    if (!drag.current) return
    const now = time(e)
    const { window: w, mode, anchor } = drag.current
    if (mode === 'pan') queue(clampWindow(w.start + now - anchor, w.end + now - anchor, extent))
    else if (mode === 'left') queue(clampWindow(Math.min(now, w.end - 1), w.end, extent))
    else if (mode === 'right') queue(clampWindow(w.start, Math.max(now, w.start + 1), extent))
    else if (Math.abs(now - anchor) > extent / 500) queue(clampWindow(now, anchor, extent))
  }
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const time = ((e.clientX - el.getBoundingClientRect().left) / el.clientWidth) * extent
      const anchor = Math.max(0, Math.min(1, (time - range.start) / (range.end - range.start)))
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1
      const span = range.end - range.start
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        queue(panWindow(range, extent, (span * e.deltaX * scale) / el.clientWidth))
        return
      }
      const factor = Math.exp(
        Math.max(-0.7, Math.min(0.7, e.deltaY * scale * (e.ctrlKey ? 0.013 : 0.003))),
      )
      queue(zoom(range, factor, extent, anchor))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [extent, queue, range])

  return (
    <div className="minimap">
      <div className="map-heading">
        <div className="flex items-center gap-3">
          <h2>{tr('Request waterfall')}</h2>
          <span className="badge">{count(entries.length)}</span>
        </div>
        <div className="map-actions">
          <span>
            {duration(range.start)} – {duration(range.end)}
          </span>
          <button
            className="icon-btn"
            disabled={range.end - range.start >= extent}
            aria-label={tr('Zoom out')}
            onClick={() => onChange(zoom(range, 2, extent))}
          >
            <ZoomOut />
          </button>
          <button
            className="icon-btn"
            disabled={range.end - range.start <= 1}
            aria-label={tr('Zoom in')}
            onClick={() => onChange(zoom(range, 0.5, extent))}
          >
            <ZoomIn />
          </button>
          <button
            className="icon-btn"
            title={tr('Reset zoom')}
            aria-label={tr('Reset zoom')}
            onClick={reset}
          >
            <RotateCcw />
          </button>
        </div>
      </div>
      <div
        className="map-plot"
        ref={ref}
        onPointerDown={startDrag}
        onPointerMove={move}
        onPointerCancel={(e) => {
          touch.end(e)
          drag.current = null
        }}
        onLostPointerCapture={(e) => {
          touch.end(e)
          drag.current = null
        }}
        onPointerUp={(e) => {
          touch.end(e)
          drag.current = null
        }}
        onDoubleClick={reset}
        title={tr(
          'Drag to select a time range. Shift-drag to pan. Scroll to zoom. Double-click to reset.',
        )}
      >
        <svg viewBox={'0 0 ' + slots * 10 + ' 40'} aria-hidden="true" preserveAspectRatio="none">
          <defs>
            <linearGradient id="map-fill" x2="0" y2="1">
              <stop stopColor="#65aeed" stopOpacity=".65" />
              <stop offset="1" stopColor="#3d79ad" stopOpacity=".19" />
            </linearGradient>
          </defs>
          <path
            d={activityPath}
            fill="url(#map-fill)"
            stroke="#73baff"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div
          className="brush-selection"
          style={{
            left: project(range.start, { start: 0, end: extent }, 100) + '%',
            width: (100 * (range.end - range.start)) / extent + '%',
          }}
        />
      </div>
      <p className="touch-tip">{tr('Pinch to zoom · Drag to pan · Double-tap here to reset')}</p>
    </div>
  )
})
