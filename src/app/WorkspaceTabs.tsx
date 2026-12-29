import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { useTranslate } from '../i18n/useLocale'
import { reducedMotion } from '../shared/motion'
import { slideSlop } from './sidebarMotion'
import type { WorkspaceTab } from './navigation'
import type { TabOrder } from './useTabOrder'

interface Props {
  tab: WorkspaceTab
  order: TabOrder
  onTab: (tab: WorkspaceTab) => void
  reorder: (from: number, to: number) => void
  dock?: boolean
  inactive?: boolean
}
interface Drag {
  from: number
  to: number
  startX: number
  startY: number
  timer: number
  held: boolean
  offset: number
  pitch: number
  element: HTMLButtonElement
}

export function WorkspaceTabs({
  tab,
  order,
  onTab,
  reorder,
  dock = false,
  inactive = false,
}: Props) {
  const tr = useTranslate()
  const ref = useRef<HTMLElement>(null)
  const drag = useRef<Drag | null>(null)
  const suppress = useRef(false)
  const hint = tr('Hold and drag to reorder, or press Alt + ↑ / ↓')
  useEffect(() => {
    const nav = ref.current
    if (!nav || dock) return
    // A held tab owns the vertical drag. Letting the browser start a fling here
    // can make it consume the user's next tap as a request to stop scrolling.
    const hold = (event: TouchEvent) => {
      if (drag.current?.held && event.touches.length === 1 && event.cancelable)
        event.preventDefault()
    }
    nav.addEventListener('touchmove', hold, { passive: false })
    return () => {
      nav.removeEventListener('touchmove', hold)
      window.clearTimeout(drag.current?.timer)
    }
  }, [dock])
  function begin(e: PointerEvent<HTMLButtonElement>, from: number) {
    suppress.current = false
    if (dock || e.button !== 0 || !e.isPrimary || drag.current) return
    const element = e.currentTarget
    const pitch = element.offsetHeight + 4
    element.setPointerCapture?.(e.pointerId)
    const timer = window.setTimeout(() => {
      if (!drag.current) return
      drag.current.held = true
      element.dataset.held = ''
      suppress.current = true
    }, 320)
    drag.current = {
      timer,
      startX: e.clientX,
      startY: e.clientY,
      held: false,
      offset: 0,
      from,
      to: from,
      pitch,
      element,
    }
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d || !e.isPrimary) return
    const delta = e.clientY - d.startY
    if (!d.held) {
      if (Math.max(Math.abs(delta), Math.abs(e.clientX - d.startX)) >= slideSlop) {
        suppress.current = true
        end(false)
      }
      return
    }
    const to = Math.max(0, Math.min(order.length - 1, d.from + Math.round(delta / d.pitch)))
    d.offset = Math.max(
      -d.from * d.pitch - 8,
      Math.min(delta, (order.length - 1 - d.from) * d.pitch + 8),
    )
    d.element.style.translate = '0 ' + d.offset + 'px'
    if (d.to === to) return
    d.to = to
    ref.current?.querySelectorAll('button').forEach((button, i) => {
      if (i === d.from) return
      const sign = i > d.from && i <= to ? -1 : i < d.from && i >= to ? 1 : 0
      button.style.translate = '0 ' + sign * d.pitch + 'px'
    })
  }
  function end(commit: boolean) {
    const d = drag.current
    if (!d) return
    window.clearTimeout(d.timer)
    drag.current = null
    if (!d.held) return
    delete d.element.dataset.held
    ref.current?.querySelectorAll('button').forEach((el) => {
      el.style.translate = ''
    })
    // The DOM order absorbs whole rows. Settle only the remaining finger offset.
    const remainder = d.offset - (commit ? (d.to - d.from) * d.pitch : 0)
    if (Math.abs(remainder) > 1 && !reducedMotion() && typeof d.element.animate === 'function') {
      d.element.animate([{ transform: 'translateY(' + remainder + 'px)' }, { transform: 'none' }], {
        duration: 200,
        easing: 'cubic-bezier(.2,.86,.24,1)',
      })
    }
    if (commit) reorder(d.from, d.to)
  }
  return (
    <nav
      ref={ref}
      inert={inactive}
      aria-hidden={inactive || undefined}
      style={{ '--tab-index': order.findIndex((t) => t.id === tab) } as CSSProperties}
      className={dock ? 'tab-dock' : 'rail-tabs'}
      aria-label={tr('Workspace')}
    >
      {order.map(({ id, title, icon: Icon }, i) => (
        <button
          key={id}
          type="button"
          aria-current={tab === id ? 'page' : undefined}
          title={dock ? undefined : hint}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          onPointerDown={(e) => begin(e, i)}
          onPointerMove={move}
          onPointerUp={() => end(true)}
          onPointerCancel={() => end(false)}
          onLostPointerCapture={() => end(false)}
          onKeyDown={(e) => {
            if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
              e.preventDefault()
              reorder(i, i + (e.key === 'ArrowUp' ? -1 : 1))
            }
          }}
          onContextMenu={(e) => {
            if (drag.current) e.preventDefault()
          }}
          onClick={(e) => {
            if (!suppress.current || e.detail === 0) onTab(id)
            suppress.current = false
          }}
        >
          <Icon size={21} />
          <span>{tr.label(title)}</span>
        </button>
      ))}
    </nav>
  )
}
