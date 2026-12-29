import { useCallback, useLayoutEffect, useState, type RefObject } from 'react'
import { visibleSlice } from './timeline'

interface Bounds {
  width: number
  height: number
  dpr: number
  gutter: number
  nameOnly: boolean
}

interface Viewport extends Bounds {
  start: number
  end: number
}

function windowFor(old: Viewport, bounds: Bounds, top: number, length: number): Viewport {
  const { start, end } = visibleSlice(top, bounds.height, length)
  if (
    old.start === start &&
    old.end === end &&
    old.width === bounds.width &&
    old.height === bounds.height &&
    old.dpr === bounds.dpr &&
    old.gutter === bounds.gutter &&
    old.nameOnly === bounds.nameOnly
  )
    return old
  return { ...bounds, start, end }
}

export function useViewport(
  view: RefObject<HTMLDivElement | null>,
  metadata: RefObject<HTMLDivElement | null>,
  length: number,
) {
  const [windowState, update] = useState<Viewport>({
    start: 0,
    end: 0,
    width: 0,
    height: 0,
    dpr: 1,
    gutter: 0,
    nameOnly: false,
  })
  // Jumping between distant selections can outrun the entire overscan.
  // Commit the new rows and canvas before paint, without waiting for a scroll event.
  const syncScroll = useCallback(
    (top: number) => update((old) => windowFor(old, old, top, length)),
    [length],
  )
  useLayoutEffect(() => {
    const el = view.current
    const meta = metadata.current
    if (!el || !meta) return
    let frame = 0
    // Duration is the last value column to disappear on narrow layouts.
    const durationColumn = meta.querySelector<HTMLElement>('.col-durationMs')
    let bounds: Bounds | undefined
    let dprQuery = window.matchMedia('(resolution: ' + devicePixelRatio + 'dppx)')
    const sync = () => {
      frame = 0
      // Only resize and density changes need a new layout measurement.
      // In split view bottom padding sits under the sheet, outside the visible rows.
      if (!bounds) {
        const gutter = el.offsetWidth - el.clientWidth
        const height = Math.max(0, el.clientHeight - parseFloat(getComputedStyle(el).paddingBottom))
        const width = Math.max(
          0,
          el.getBoundingClientRect().width - gutter - meta.getBoundingClientRect().width,
        )
        const nameOnly = durationColumn?.offsetWidth === 0
        bounds = { gutter, height, width, dpr: window.devicePixelRatio || 1, nameOnly }
      }
      const measured = bounds
      const top = el.scrollTop
      update((old) => windowFor(old, measured, top, length))
    }
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(sync)
    }
    const resizeViewport = () => {
      bounds = undefined
      queue()
    }
    const onDpr = () => {
      dprQuery.removeEventListener('change', onDpr)
      dprQuery = window.matchMedia('(resolution: ' + devicePixelRatio + 'dppx)')
      dprQuery.addEventListener('change', onDpr)
      resizeViewport()
    }
    dprQuery.addEventListener('change', onDpr)
    const resize = new ResizeObserver(resizeViewport)
    resize.observe(el)
    resize.observe(meta)
    if (durationColumn) resize.observe(durationColumn)
    el.addEventListener('scroll', queue, { passive: true })
    queue()
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      el.removeEventListener('scroll', queue)
      dprQuery.removeEventListener('change', onDpr)
      resize.disconnect()
    }
  }, [length, view, metadata])
  return { ...windowState, syncScroll }
}
