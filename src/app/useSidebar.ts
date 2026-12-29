import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { reducedMotion } from '../shared/motion'
import {
  releaseVelocity,
  resolveSlide,
  settleDuration,
  slideSlop,
  type SlideSample,
} from './sidebarMotion'

const query = '(min-width: 1120px)'
const desktop = () => window.matchMedia?.(query).matches ?? true
function subscribe(listener: () => void) {
  const media = window.matchMedia?.(query)
  media?.addEventListener('change', listener)
  return () => media?.removeEventListener('change', listener)
}

interface Drag {
  id: number
  startX: number
  startY: number
  width: number
  position: number
  horizontal: boolean
  samples: SlideSample[]
}

// One horizontal gesture drives all three layers. Scroll, zoom, table and inspector
// events stay with their original owner. No workspace render runs on touchmove.
export function useSidebar() {
  const wide = useSyncExternalStore(subscribe, desktop, () => true)
  const frame = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const settleTimer = useRef(0)
  const opener = useRef<HTMLButtonElement>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [shown, setShown] = useState(false)
  const pinned = wide && !collapsed
  const open = !wide && shown
  const toggle = () => (wide ? setCollapsed((s) => !s) : setShown((s) => !s))
  const close = () => setShown(false)

  useEffect(() => {
    const media = window.matchMedia?.(query)
    media?.addEventListener('change', close)
    return () => {
      window.clearTimeout(settleTimer.current)
      media?.removeEventListener('change', close)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const panel = rail.current
    const trigger = opener.current
    const items = () => panel?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
    panel?.focus({ preventScroll: true })
    const keydown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        setShown(false)
      }
      if (e.key !== 'Tab') return
      const list = items()
      if (!list?.length) return
      const first = list[0],
        last = list[list.length - 1]
      if (e.shiftKey && (document.activeElement === panel || document.activeElement === first)) {
        last?.focus()
        e.preventDefault()
      } else if (!e.shiftKey && document.activeElement === last) {
        first?.focus()
        e.preventDefault()
      }
    }
    document.addEventListener('keydown', keydown)
    return () => {
      document.removeEventListener('keydown', keydown)
      if (!document.querySelector('dialog[open]')) trigger?.focus({ preventScroll: true })
    }
  }, [open])

  useLayoutEffect(() => {
    const root = frame.current
    const sidebar = rail.current
    const content = stage.current
    if (!root || !sidebar || !content || wide) return
    let drag: Drag | undefined
    let task = 0
    const reset = () => {
      if (!drag) return
      cancelAnimationFrame(task)
      task = 0
      drag = undefined
      root.removeAttribute('data-tracking')
      root.style.removeProperty('--slide')
    }
    const draw = () => {
      task = 0
      if (!drag) return
      root.style.setProperty('--slide', String(drag.position / drag.width))
      root.toggleAttribute('data-tracking', true)
    }
    const down = (e: TouchEvent) => {
      reset()
      const p = e.touches[0]
      const el = e.target
      if (
        e.touches.length !== 1 ||
        !p ||
        !(el instanceof Element) ||
        document.querySelector('dialog[open], .inspector')
      )
        return
      if (
        el.closest(
          'input, textarea, select, [contenteditable=true], .map-plot, .scroll-viewport, .chip-set, .pair-list, .code-block, pre',
        )
      )
        return

      // Measure once. A second swipe can catch the moving page before it
      // reaches the end of a transition, without jumping to either endpoint.
      const width = sidebar.getBoundingClientRect().width
      if (!width) return
      const position = Math.max(0, Math.min(width, content.getBoundingClientRect().left))
      const edge = Math.min(104, innerWidth * 0.29)
      if (!open && p.clientX > Math.max(edge, position + 24)) return
      drag = {
        id: p.identifier,
        startX: p.clientX,
        startY: p.clientY,
        position,
        width,
        horizontal: false,
        samples: [{ x: p.clientX, time: e.timeStamp }],
      }
      if (Math.abs(position - (open ? width : 0)) > 0.5) draw()
    }
    const move = (e: TouchEvent) => {
      if (!drag) return
      const p = e.touches[0]
      // A held tab owns the drag. A regular swipe across that very same
      // button can close the menu, or scroll it normally on short screens.
      if (!p || e.touches.length !== 1 || p.identifier !== drag.id || e.defaultPrevented)
        return reset()
      const { width, position, samples } = drag
      if (!drag.horizontal) {
        const dx = p.clientX - drag.startX
        const dy = Math.abs(p.clientY - drag.startY)
        if (Math.max(Math.abs(dx), dy) < slideSlop) return
        if (
          !e.cancelable ||
          dy * 1.25 > Math.abs(dx) ||
          (position <= 0.5 && dx < 0) ||
          (position >= width - 0.5 && dx > 0)
        )
          return reset()
        drag.horizontal = true
      }
      if (e.cancelable) e.preventDefault()
      const step = p.clientX - samples.at(-1)!.x
      drag.position = Math.min(width, Math.max(0, position + step))
      // Bound the trail even on long holds and high-frequency digitizers.
      if (samples.length >= 12) samples.shift()
      samples.push({ x: p.clientX, time: e.timeStamp })
      if (!task) task = requestAnimationFrame(draw)
    }
    const up = (e: TouchEvent) => {
      const last = e.changedTouches[0]
      if (!drag?.horizontal || !last || last.identifier !== drag.id || e.touches.length)
        return reset()
      if (e.cancelable) e.preventDefault()
      const { width, position, samples } = drag
      const x = Math.min(width, Math.max(0, position + last.clientX - samples.at(-1)!.x))
      const velocity = releaseVelocity(samples, { x: last.clientX, time: e.timeStamp })
      const target = resolveSlide(open, x - (open ? width : 0), velocity, width)
      const remaining = Math.abs((target ? 1 : 0) - x / width)
      if (remaining && !reducedMotion()) {
        const ms = settleDuration(remaining, velocity)
        window.clearTimeout(settleTimer.current)
        root.style.setProperty('--slide-time', ms + 'ms')
        settleTimer.current = window.setTimeout(
          () => root.style.removeProperty('--slide-time'),
          ms + 50,
        )
      }
      // When the endpoint changes, let React commit aria/inert and remove
      // tracking in the same layout pass. An aborted swipe needs no render.
      if (target === open) reset()
      else setShown(target)
    }
    root.addEventListener('touchstart', down, { passive: true })
    root.addEventListener('touchmove', move, { passive: false })
    root.addEventListener('touchend', up, { passive: false })
    root.addEventListener('touchcancel', reset)
    window.addEventListener('blur', reset)
    window.addEventListener('resize', reset)
    return () => {
      reset()
      root.removeEventListener('touchstart', down)
      root.removeEventListener('touchmove', move)
      root.removeEventListener('touchend', up)
      root.removeEventListener('touchcancel', reset)
      window.removeEventListener('blur', reset)
      window.removeEventListener('resize', reset)
    }
  }, [open, wide])
  return { frame, rail, stage, opener, pinned, open, wide, toggle, close }
}
