import { useLayoutEffect, useState, type RefObject } from 'react'
import { visibleSlice } from './timeline'

interface Viewport {
  start: number
  end: number
  width: number
  dpr: number
  gutter: number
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
    dpr: 1,
    gutter: 0,
  })
  useLayoutEffect(() => {
    const el = view.current
    const meta = metadata.current
    if (!el || !meta) return
    let frame = 0
    let dprQuery = window.matchMedia('(resolution: ' + devicePixelRatio + 'dppx)')
    const sync = () => {
      frame = 0
      const { start, end } = visibleSlice(el.scrollTop, el.clientHeight, length)
      const gutter = el.offsetWidth - el.clientWidth
      const width = Math.max(
        0,
        el.getBoundingClientRect().width - gutter - meta.getBoundingClientRect().width,
      )
      const dpr = window.devicePixelRatio || 1
      update((old) =>
        old.start === start &&
        old.end === end &&
        old.width === width &&
        old.dpr === dpr &&
        old.gutter === gutter
          ? old
          : { start, end, width, dpr, gutter },
      )
    }
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(sync)
    }
    const onDpr = () => {
      dprQuery.removeEventListener('change', onDpr)
      dprQuery = window.matchMedia('(resolution: ' + devicePixelRatio + 'dppx)')
      dprQuery.addEventListener('change', onDpr)
      queue()
    }
    dprQuery.addEventListener('change', onDpr)
    const resize = new ResizeObserver(queue)
    resize.observe(el)
    resize.observe(meta)
    el.addEventListener('scroll', queue, { passive: true })
    queue()
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      el.removeEventListener('scroll', queue)
      dprQuery.removeEventListener('change', onDpr)
      resize.disconnect()
    }
  }, [length, view, metadata])
  return windowState
}
