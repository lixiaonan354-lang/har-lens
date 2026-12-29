export const slideSlop = 7

export interface SlideSample {
  x: number
  time: number
}

// Cover the last part of a flick even on high refresh rate screens. A pause
// expires the velocity, and a small wobble at lift-off must not reverse it.
export function releaseVelocity(samples: readonly SlideSample[], end: SlideSample) {
  let start = end
  let direction = 0
  for (let i = samples.length - 1; i >= 0; i--) {
    const point = samples[i]!
    if (end.time - point.time > 85) break
    if (!direction) {
      if (Math.abs(end.x - point.x) < 12) continue
      direction = Math.sign(end.x - point.x)
    }
    const distance = (start.x - point.x) * direction
    if (distance < -4) break
    if (distance >= 0) start = point
  }
  return (end.x - start.x) / Math.max(8, end.time - start.time)
}

export function resolveSlide(fromOpen: boolean, delta: number, velocity: number, width: number) {
  if (Math.abs(delta) > 22 && Math.abs(velocity) > 0.44) return velocity > 0
  return (fromOpen ? width : 0) + delta > width * (fromOpen ? 0.62 : 0.38)
}

// All layers follow the same ease-out. A mostly finished drag needs only a
// short settle, while a longer remaining journey gets more time.
export function settleDuration(remaining: number, velocity: number) {
  return Math.round(
    115 + (225 * Math.sqrt(remaining)) / (1 + Math.min(2, Math.abs(velocity)) * 0.35),
  )
}
