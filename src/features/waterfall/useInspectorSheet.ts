import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { reducedMotion } from '../../shared/motion'
import { inspectorStop, type InspectorLevel } from './gestures'

interface Pull {
  id: number
  startY: number
  startTime: number
  height: number
  level: InspectorLevel | 'single'
  distance: number
  frame: number
}

export function useInspectorSheet(panel: RefObject<HTMLElement | null>, close: () => void) {
  const [level, setLevel] = useState<InspectorLevel>('peek')
  const pull = useRef<Pull | null>(null)
  const exiting = useRef<Animation | null>(null)

  const reset = useCallback(() => {
    const drag = pull.current
    if (!drag) return
    cancelAnimationFrame(drag.frame)
    pull.current = null
    panel.current?.classList.remove('pulling')
    panel.current?.style.removeProperty('height')
  }, [panel])

  useEffect(() => {
    // A second contact, even outside the handle, yields the gesture to the browser.
    window.addEventListener('pointerdown', reset, true)
    window.addEventListener('resize', reset)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('pointerdown', reset, true)
      window.removeEventListener('resize', reset)
      window.removeEventListener('blur', reset)
      reset()
      exiting.current?.cancel()
    }
  }, [reset])

  function toggle() {
    reset()
    setLevel((current) => (current === 'peek' ? 'expanded' : 'peek'))
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    const sheet = panel.current
    if (
      !sheet ||
      !e.isPrimary ||
      e.button !== 0 ||
      exiting.current ||
      !(e.target instanceof Element) ||
      !e.currentTarget.contains(e.target)
    )
      return
    const style = getComputedStyle(sheet)
    if (style.getPropertyValue('--is-sheet').trim() !== '1') return
    // Touch hit testing can retarget the grip to a nearby button. Only leave
    // the event to that button when the finger is actually over the controls.
    const control = e.target.closest('button')
    if (control && e.clientY >= control.getBoundingClientRect().top) return
    // WebKit can start a native drag on a later pull and stop sending pointer
    // moves. Suppress that default only once the handle owns the gesture.
    e.preventDefault()
    // Pick up an interrupted animation at the visible edge. No layout reads during moves.
    const height = window.innerHeight - sheet.getBoundingClientRect().top
    e.currentTarget.setPointerCapture(e.pointerId)
    pull.current = {
      id: e.pointerId,
      startY: e.clientY,
      startTime: e.timeStamp,
      level: style.getPropertyValue('--split').trim() === '1' ? level : 'single',
      height,
      distance: 0,
      frame: 0,
    }
    sheet.style.setProperty('height', height + 'px')
    sheet.classList.add('pulling')
    sheet.setAttribute('data-dragged', '')
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const drag = pull.current
    if (!drag || drag.id !== e.pointerId) return
    drag.distance = e.clientY - drag.startY
    if (!drag.frame)
      drag.frame = requestAnimationFrame(() => {
        drag.frame = 0
        panel.current?.style.setProperty('height', Math.max(0, drag.height - drag.distance) + 'px')
      })
  }

  function end(e: PointerEvent<HTMLDivElement>) {
    const drag = pull.current
    const sheet = panel.current
    if (!drag || drag.id !== e.pointerId || !sheet) return
    if (e.type !== 'pointerup') return reset()
    const stop = inspectorStop(
      drag.level,
      e.clientY - drag.startY,
      e.timeStamp - drag.startTime,
      drag.height,
    )
    if (stop === 'closed') {
      if (reducedMotion() || !sheet.animate) return close()
      // Leave the release position in place until the animation unmounts the panel.
      cancelAnimationFrame(drag.frame)
      pull.current = null
      const motion = sheet.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(calc(100% + 40px))' }],
        { duration: 185, easing: 'cubic-bezier(.23,.61,.42,1)', fill: 'forwards' },
      )
      exiting.current = motion
      motion.onfinish = () => {
        if (sheet.isConnected) close()
      }
      return
    }
    reset()
    if (stop !== 'single') setLevel(stop)
  }

  return {
    level,
    toggle,
    handle: {
      onPointerDown,
      onPointerMove,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
    },
  }
}
