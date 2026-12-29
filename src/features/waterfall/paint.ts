import { phaseKeys, type NormalizedEntry } from '../../shared/types/har'
import { phaseInfo, project, rowHeight, type TimeWindow, type Marker } from './timeline'

const dash = [4, 4]
const solid: number[] = []

export interface DrawOptions {
  entries: NormalizedEntry[]
  start: number
  end: number
  width: number
  range: TimeWindow
  ticks: number[]
  markers: Marker[]
  dpr: number
}

export function paintTimeline(canvas: HTMLCanvasElement, opts: DrawOptions) {
  const { entries, start, end, width, range, ticks, markers, dpr } = opts
  const height = (end - start) * rowHeight
  if (width <= 0 || height <= 0) return
  const pixelWidth = Math.round(width * dpr)
  const pixelHeight = Math.round(height * dpr)
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#353535'
  for (const tick of ticks)
    ctx.fillRect(Math.floor(project(tick, range, width) * dpr) / dpr, 0, 1 / dpr, height)
  const scale = width / (range.end - range.start)
  for (let i = start; i < end; i++) {
    const e = entries[i]
    if (!e || e.startTimeMs > range.end || e.startTimeMs + e.durationMs < range.start) continue
    const y = (i - start) * rowHeight + (rowHeight - 13) / 2
    let x = project(e.startTimeMs, range, width)
    if (e.durationMs * scale < 1) {
      ctx.fillStyle = '#b6a2ff'
      ctx.fillRect(Math.max(0, x), y, 1.3, 13)
      continue
    }
    // Round the outer ends only. Phase boundaries and subpixel requests stay exact.
    const span = e.durationMs * scale
    const round = span >= 8 && typeof ctx.roundRect === 'function'
    if (round) {
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(x, y, span, 13, 3.5)
      ctx.clip()
    }
    for (const key of phaseKeys) {
      const size = e.phases[key] * scale
      if (!size) continue
      if (x < width && x + size > 0) {
        const from = Math.max(0, x)
        ctx.fillStyle = phaseInfo[key].color
        ctx.fillRect(from, y, Math.min(x + size, width) - from, 13)
      }
      x += size
      if (x >= width) break
    }
    if (round) ctx.restore()
  }
  ctx.setLineDash(dash)
  for (const marker of markers) {
    const x = project(marker.time, range, width)
    if (x < 0 || x > width) continue
    ctx.lineWidth = 1.2
    ctx.strokeStyle = marker.color
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  ctx.setLineDash(solid)
}
