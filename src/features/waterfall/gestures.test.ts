import { expect, it } from 'vitest'
import { dismissSheet } from '../../shared/useSheet'
import { panWindow, pinch, pinchWindow } from './gestures'

const start = { start: 0, end: 1000 }
it('keeps the midpoint under the fingers when zooming and moving', () => {
  const from = pinch({ x: 50, y: 0 }, { x: 150, y: 0 })
  const to = pinch({ x: 0, y: 0 }, { x: 200, y: 0 })
  expect(pinchWindow(start, 1000, 400, from, to)).toEqual({ start: 125, end: 625 })
  expect(pinchWindow(start, 1000, 400, from, { ...to, center: 150 })).toEqual({
    start: 62.5,
    end: 562.5,
  })
  expect(pinchWindow(start, 1000, 0, from, to)).toBe(start)
})
it('keeps panning and near-zero pinch spans inside the trace', () => {
  expect(panWindow({ start: 120, end: 220 }, 1000, -200)).toEqual({ start: 0, end: 100 })
  expect(panWindow({ start: 120, end: 220 }, 1000, 920)).toEqual({ start: 900, end: 1000 })
  const tiny = pinch({ x: 100, y: 0 }, { x: 100, y: 0 })
  expect(tiny.distance).toBeGreaterThan(0)
  expect(pinchWindow(start, 1000, 400, { center: 150, distance: 200 }, tiny)).toEqual(start)
})
it('dismisses a sheet on deliberate drags and fast downward flicks only', () => {
  expect(dismissSheet(15, 10, 600)).toBe(false)
  expect(dismissSheet(-121, 90, 600)).toBe(false)
  expect(dismissSheet(50, 600, 600)).toBe(false)
  expect(dismissSheet(50, 60, 600)).toBe(true)
  expect(dismissSheet(144, 600, 600)).toBe(true)
})
