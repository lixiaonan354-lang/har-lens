import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

const query = '(min-width: 1120px)'
const desktop = () => window.matchMedia?.(query).matches ?? true
function subscribe(listener: () => void) {
  const media = window.matchMedia?.(query)
  media?.addEventListener('change', listener)
  return () => media?.removeEventListener('change', listener)
}

export function resolveSlide(fromOpen: boolean, delta: number, velocity: number, width: number) {
  if (Math.abs(delta) > 22 && Math.abs(velocity) > 0.44) return velocity > 0
  return (fromOpen ? width : 0) + delta > width * (fromOpen ? 0.62 : 0.38)
}

// One horizontal gesture drives both layers. Scroll, zoom, table and inspector
// events stay with their original owner. No workspace render runs on touchmove.
export function useSidebar() {
  const wide = useSyncExternalStore(subscribe, desktop, () => true)
  const frame = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLElement>(null)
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
    return () => media?.removeEventListener('change', close)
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

  useEffect(() => {
    const root = frame.current
    const sidebar = rail.current
    if (!root || !sidebar || wide) return
    let active = false,
      horizontal = false,
      startX = 0,
      startY = 0,
      width = 1,
      dist = 0,
      velocity = 0,
      time = 0
    let task = 0
    const reset = () => {
      cancelAnimationFrame(task)
      task = 0
      active = false
      horizontal = false
      root.removeAttribute('data-tracking')
      root.style.removeProperty('--drag-x')
      root.style.removeProperty('--rail-x')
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
          'input, textarea, select, .map-plot, .scroll-viewport, .chip-set, .pair-list, .code-block, pre, [data-reorder]',
        )
      )
        return
      if (!open && p.clientX > Math.min(104, innerWidth * 0.29)) return
      active = true
      startX = p.clientX
      startY = p.clientY
      time = e.timeStamp
      width = sidebar.offsetWidth
      velocity = dist = 0
    }
    const move = (e: TouchEvent) => {
      if (!active) return
      const p = e.touches[0]
      if (!p || e.touches.length !== 1) return reset()
      const dx = p.clientX - startX
      if (!horizontal) {
        const dy = Math.abs(p.clientY - startY)
        if (Math.max(Math.abs(dx), dy) < 7) return
        if (dy * 1.25 > Math.abs(dx) || (open ? dx > 0 : dx < 0)) return reset()
        horizontal = true
        root.setAttribute('data-tracking', '')
      }
      if (e.cancelable) e.preventDefault()
      velocity = (dx - dist) / Math.max(4, e.timeStamp - time)
      time = e.timeStamp
      dist = dx
      if (task) return
      task = requestAnimationFrame(() => {
        task = 0
        const x = Math.min(width, Math.max(0, dist + (open ? width : 0)))
        root.style.setProperty('--drag-x', x + 'px')
        root.style.setProperty('--rail-x', (x - width) * 0.23 + 'px')
      })
    }
    const up = (e: TouchEvent) => {
      if (horizontal) {
        if (e.cancelable) e.preventDefault()
        setShown(resolveSlide(open, dist, e.timeStamp - time < 85 ? velocity : 0, width))
      }
      reset()
    }
    root.addEventListener('touchstart', down, { passive: true })
    root.addEventListener('touchmove', move, { passive: false })
    root.addEventListener('touchend', up, { passive: false })
    root.addEventListener('touchcancel', reset)
    return () => {
      reset()
      root.removeEventListener('touchstart', down)
      root.removeEventListener('touchmove', move)
      root.removeEventListener('touchend', up)
      root.removeEventListener('touchcancel', reset)
    }
  }, [open, wide])
  return { frame, rail, opener, pinned, open, wide, toggle, close }
}
