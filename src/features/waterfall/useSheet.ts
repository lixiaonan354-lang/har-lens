import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { dismissSheet } from './gestures'

export function useSheet(panel: RefObject<HTMLElement | null>, close: () => void) {
  const origin = useRef<{ id: number; y: number; time: number } | null>(null)
  const frame = useRef(0)
  const distance = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      !panel.current ||
      (e.target instanceof Element && e.target.closest('button, dialog'))
    )
      return
    if (getComputedStyle(panel.current).getPropertyValue('--is-sheet').trim() !== '1') return
    e.currentTarget.setPointerCapture(e.pointerId)
    origin.current = { id: e.pointerId, y: e.clientY, time: e.timeStamp }
    distance.current = 0
    panel.current.classList.add('pulling')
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
    sheet.classList.remove('pulling')
    sheet.style.removeProperty('--pull')
    if (
      e.type === 'pointerup' &&
      dismissSheet(e.clientY - start.y, e.timeStamp - start.time, sheet.clientHeight)
    )
      close()
  }
  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  }
}
