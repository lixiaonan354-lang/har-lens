import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { reducedMotion } from './motion'

export function useSheet(panel: RefObject<HTMLElement | null>, close: () => void) {
  const origin = useRef<{ id: number; y: number; time: number } | null>(null)
  const frame = useRef(0)
  const distance = useRef(0)
  const exiting = useRef<Animation | null>(null)
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      exiting.current?.cancel()
    },
    [],
  )
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      !panel.current ||
      exiting.current ||
      !(e.target instanceof Element) ||
      !e.currentTarget.contains(e.target) ||
      e.target.closest('button, select, input, a')
    )
      return
    if (getComputedStyle(panel.current).getPropertyValue('--is-sheet').trim() !== '1') return
    e.currentTarget.setPointerCapture(e.pointerId)
    origin.current = { id: e.pointerId, y: e.clientY, time: e.timeStamp }
    distance.current = 0
    panel.current.classList.add('pulling')
    panel.current.setAttribute('data-dragged', '')
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (origin.current?.id !== e.pointerId) return
    distance.current = Math.max(0, e.clientY - origin.current.y)
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        panel.current?.style.setProperty('--pull', distance.current + 'px')
      })
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    const start = origin.current
    if (!start || start.id !== e.pointerId) return
    origin.current = null
    cancelAnimationFrame(frame.current)
    frame.current = 0
    const sheet = panel.current
    if (!sheet) return
    const delta = e.clientY - start.y
    const dismiss =
      e.type === 'pointerup' && dismissSheet(delta, e.timeStamp - start.time, sheet.clientHeight)
    if (dismiss && !reducedMotion() && typeof sheet.animate === 'function') {
      // Continue from the release position. Avoid a snap to the top before unmounting.
      const motion = sheet.animate(
        [
          { transform: 'translateY(' + delta + 'px)' },
          { transform: 'translateY(calc(100% + 58px))' },
        ],
        { duration: 180, easing: 'cubic-bezier(.23,.61,.42,1)', fill: 'forwards' },
      )
      exiting.current = motion
      motion.onfinish = () => {
        if (sheet.isConnected) close()
      }
      return
    }
    sheet.classList.remove('pulling')
    sheet.style.removeProperty('--pull')
    if (dismiss) close()
  }
  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  }
}

export function dismissSheet(distance: number, elapsed: number, height: number) {
  return (
    distance >= Math.min(132, height * 0.22) ||
    (distance >= 38 && distance / Math.max(1, elapsed) > 0.65)
  )
}
