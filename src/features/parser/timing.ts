import type { Phases } from '../../shared/types/har'

export function nonNegative(n: unknown, fallback = 0): number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : fallback
}

/** HAR 1.2 includes TLS inside connect. A few producers record it separately. */
export function normalizeTimings(raw: Record<string, unknown>, reported: unknown): Phases {
  const blocked = nonNegative(raw.blocked)
  const dns = nonNegative(raw.dns)
  const combined = nonNegative(raw.connect)
  const ssl = nonNegative(raw.ssl)
  const send = nonNegative(raw.send)
  const wait = nonNegative(raw.wait)
  const receive = nonNegative(raw.receive)
  const common = blocked + dns + ssl + send + wait + receive
  const duration = nonNegative(reported)
  const tcp = Math.max(0, combined - ssl)
  // Only deviate from the spec if the declared total supports the alternative.
  const separate =
    Math.abs(common + combined - duration) <= 1 &&
    Math.abs(common + combined - duration) < Math.abs(common + tcp - duration)
  const connect = separate ? combined : tcp
  const measured = common + connect
  const other = Math.max(0, duration - measured)
  return { blocked, dns, connect, ssl, send, wait, receive, other, total: measured + other }
}
