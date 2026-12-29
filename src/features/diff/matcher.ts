import type { NormalizedEntry } from '../../shared/types/har'

export type Confidence = 'exact' | 'normalized' | 'heuristic' | 'added' | 'removed'
export interface Match {
  baseline: number | null
  target: number | null
  confidence: Confidence
}
export interface MatchOptions {
  ignoreOrigin: boolean
}
interface Signature {
  canonical: string
  bucket: string
  tokens: Set<string>
  mime: string
  position: number
}

const ephemeral = /^(?:_t|t|cb|v|ts|timestamp|utm_.*)$/i
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const asset = /[.-]([a-z0-9]{6,64})(?=\.(?:min\.)?(?:[cm]?js|css|woff2?|svg|png|webp|avif|jpe?g)$)/i
const staticTypes = new Set(['script', 'stylesheet', 'image', 'font', 'media'])

export function normalizePath(path: string) {
  return path
    .split('/')
    .map((segment) => {
      if (uuid.test(segment)) return ':uuid'
      if (/^\d+$/.test(segment)) return ':id'
      return segment.replace(asset, (full: string, token: string) => {
        const hash = /[a-z]/i.test(token) && (/\d/.test(token) || /^[a-f]{8,}$/i.test(token))
        return hash ? full.charAt(0) + '[hash]' : full
      })
    })
    .join('/')
}

export function canonicalUrl(raw: string, options: MatchOptions = { ignoreOrigin: false }) {
  const url = new URL(raw)
  const params = new URLSearchParams()
  for (const [key, value] of url.searchParams) if (!ephemeral.test(key)) params.append(key, value)
  // Stable key sort retains significant ordering of repeated values for the same key.
  params.sort()
  const origin = options.ignoreOrigin ? '' : url.origin
  return origin + normalizePath(url.pathname) + (params.size ? '?' + params.toString() : '')
}

function signature(e: NormalizedEntry, index: number, n: number, opts: MatchOptions): Signature {
  const normalized = canonicalUrl(e.url, opts)
  const path = normalizePath(e.pathname)
  const dir = path.slice(0, path.lastIndexOf('/') + 1)
  const file = path
    .slice(dir.length)
    .replace(/\.[^.]+$/, '')
    .replaceAll('[hash]', '')
  const tokens = new Set(
    file
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  )
  const query = normalized.includes('?') ? normalized.slice(normalized.indexOf('?')) : ''
  return {
    canonical: JSON.stringify([e.method, normalized, e.resourceCategory]),
    bucket: JSON.stringify([
      e.method,
      opts.ignoreOrigin ? '' : e.origin,
      e.resourceCategory,
      dir,
      query,
    ]),
    tokens,
    mime: e.mimeType,
    position: index / Math.max(1, n - 1),
  }
}

function similarity(a: Signature, b: Signature) {
  let intersection = 0
  for (const t of a.tokens) if (b.tokens.has(t)) intersection++
  if (!intersection) return 0
  const overlap = intersection / (a.tokens.size + b.tokens.size - intersection)
  const mimeScore = a.mime === b.mime ? 0.17 : 0.09
  return 0.68 * overlap + mimeScore + 0.15 * (1 - Math.abs(a.position - b.position))
}

/** Each exact or normalized bucket is consumed in file order, without Array.shift. */
function orderPass(
  left: Map<number, string>,
  right: Map<number, string>,
  match: (a: number, b: number) => void,
) {
  const queues = new Map<string, { cursor: number; indices: number[] }>()
  for (const [i, key] of right) {
    const q = queues.get(key)
    if (q) q.indices.push(i)
    else queues.set(key, { cursor: 0, indices: [i] })
  }
  for (const [i, key] of left) {
    const q = queues.get(key)
    if (q && q.cursor < q.indices.length) match(i, q.indices[q.cursor++]!)
  }
}

const radius = 12
function nearestCandidate(
  a: Signature,
  bucket: number[],
  targets: Map<number, Signature>,
  used: Uint8Array,
) {
  let lo = 0,
    hi = bucket.length
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (targets.get(bucket[mid]!)!.position < a.position) lo = mid + 1
    else hi = mid
  }
  let best = -1
  let score = 0.6
  // Examine at most 25 neighbors even when an origin has thousands of renamed files.
  for (let j = Math.max(0, lo - radius); j < Math.min(lo + radius + 1, bucket.length); j++) {
    const index = bucket[j]!
    if (used[index]) continue
    const confidence = similarity(a, targets.get(index)!)
    if (confidence > score) {
      score = confidence
      best = index
    }
  }
  return best
}

export function matchRequests(
  a: NormalizedEntry[],
  b: NormalizedEntry[],
  options: MatchOptions = { ignoreOrigin: false },
): Match[] {
  const used = new Uint8Array(b.length)
  const results: Match[] = a.map((_, i) => ({ baseline: i, target: null, confidence: 'removed' }))
  const pair = (i: number, j: number, confidence: Confidence) => {
    used[j] = 1
    results[i] = { baseline: i, target: j, confidence }
  }
  const exact = (rows: NormalizedEntry[]) =>
    new Map(rows.map((e, i) => [i, e.method + ' ' + e.url]))
  orderPass(exact(a), exact(b), (i, j) => pair(i, j, 'exact'))

  const left = new Map<number, Signature>(),
    right = new Map<number, Signature>()
  a.forEach((e, i) => {
    if (results[i]?.target === null) left.set(i, signature(e, i, a.length, options))
  })
  b.forEach((e, i) => {
    if (!used[i]) right.set(i, signature(e, i, b.length, options))
  })
  const keys = (map: Map<number, Signature>) =>
    new Map(Array.from(map, ([i, v]) => [i, v.canonical]))
  orderPass(keys(left), keys(right), (i, j) => pair(i, j, 'normalized'))

  const buckets = new Map<string, number[]>()
  for (const [i, key] of right) {
    if (used[i] || !staticTypes.has(b[i]!.resourceCategory)) continue
    const group = buckets.get(key.bucket)
    if (group) group.push(i)
    else buckets.set(key.bucket, [i])
  }
  for (const [i, key] of left) {
    if (results[i]?.target !== null) continue
    const group = buckets.get(key.bucket)
    if (!group) continue
    const j = nearestCandidate(key, group, right, used)
    if (j !== -1) pair(i, j, 'heuristic')
  }
  b.forEach((_, i) => {
    if (!used[i]) results.push({ baseline: null, target: i, confidence: 'added' })
  })
  return results
}
