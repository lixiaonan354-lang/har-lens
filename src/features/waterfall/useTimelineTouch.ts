import { useEffect, useRef, type PointerEvent, type MouseEvent } from 'react'
import { clampWindow, type TimeWindow } from './timeline'
import { pinch, pinchWindow, panWindow, type Contact } from './gestures'

interface Gesture {
  origin: Contact
  start: TimeWindow
  width: number
  left: number
  pinched?: ReturnType<typeof pinch>
  mode: 'left' | 'right' | 'brush' | 'pan' | 'drag'
  moved: boolean
}

/** Local pointer tracking leaves vertical scrolling to the browser in the table. */
export function useTimelineTouch(
  surface: 'overview' | 'table',
  range: TimeWindow,
  extent: number,
  onChange: (window: TimeWindow) => void,
  plotWidth?: number,
) {
  const contacts = useRef(new Map<number, Contact>())
  const gesture = useRef<Gesture | null>(null)
  const skipClick = useRef(false)
  const lastTap = useRef<{ x: number; time: number } | null>(null)
  const frame = useRef(0)
  const queued = useRef<TimeWindow | null>(null)
  const overview = surface === 'overview'
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  function schedule(next: TimeWindow) {
    queued.current = next
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        if (queued.current) onChange(queued.current)
        queued.current = null
      })
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'touch') {
      skipClick.current = false
      return
    }
    const points = contacts.current
    if (points.size >= 2) return
    const box = e.currentTarget.getBoundingClientRect()
    const width = plotWidth || box.width
    const left = box.right - width
    if (width <= 0) return
    const origin = { x: e.clientX - left, y: e.clientY }
    const start = queued.current ?? range
    const at = (origin.x / width) * extent
    const pad = Math.min((extent * 14) / width, (start.end - start.start) / 3)
    points.set(e.pointerId, origin)
    const [a, b] = points.values()
    const zoomed = start.end - start.start < extent - 0.1
    const mode = !overview
      ? 'drag'
      : zoomed && Math.abs(at - start.start) < pad
        ? 'left'
        : zoomed && Math.abs(at - start.end) < pad
          ? 'right'
          : zoomed && at > start.start && at < start.end
            ? 'pan'
            : 'brush'
    gesture.current = {
      origin,
      start,
      width,
      left,
      mode,
      moved: !!b,
      pinched: a && b ? pinch(a, b) : undefined,
    }
    skipClick.current = !!b
    // On the table preserve tap targeting on the individual request buttons.
    if (overview) e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    const points = contacts.current
    if (!g || !points.has(e.pointerId)) return
    const x = e.clientX - g.left
    points.set(e.pointerId, { x, y: e.clientY })
    const [a, b] = points.values()
    if (g.pinched) {
      if (a && b) schedule(pinchWindow(g.start, extent, g.width, g.pinched, pinch(a, b)))
      return
    }
    const dx = x - g.origin.x,
      dy = e.clientY - g.origin.y
    if (!g.moved && (Math.abs(dx) < 6 || Math.abs(dy) > Math.abs(dx))) return
    g.moved = true
    skipClick.current = true
    const time = Math.max(0, Math.min(extent, (x / g.width) * extent))
    const { start, end } = g.start
    if (g.mode === 'left') schedule(clampWindow(Math.min(end - 1, time), end, extent))
    else if (g.mode === 'right') schedule(clampWindow(start, Math.max(start + 1, time), extent))
    else if (g.mode === 'brush')
      schedule(clampWindow((g.origin.x / g.width) * extent, time, extent))
    else schedule(panWindow(g.start, extent, (dx / g.width) * (overview ? extent : start - end)))
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!contacts.current.delete(e.pointerId)) return
    if (overview && g && !g.moved && e.type === 'pointerup') {
      const prev = lastTap.current
      if (prev && e.timeStamp - prev.time < 320 && Math.abs(e.clientX - prev.x) < 28) {
        schedule({ start: 0, end: extent })
        lastTap.current = null
      } else lastTap.current = { time: e.timeStamp, x: e.clientX }
    } else lastTap.current = null
    if (contacts.current.size === 0) gesture.current = null
  }
  function blockAfterDrag(e: MouseEvent<HTMLDivElement>) {
    if (skipClick.current && e.detail !== 0) {
      e.preventDefault()
      e.stopPropagation()
      skipClick.current = false
    }
  }
  return { down, move, end, blockAfterDrag }
}
