import { bytes, duration } from '../../shared/format'
import type { phaseDeltas } from './diffEngine'

type PhaseDeltas = ReturnType<typeof phaseDeltas>
type Phase = keyof PhaseDeltas
// Break equal deltas deterministically. Keep the wording investigative as HAR cannot prove cause.
const hints: Record<Phase, readonly [string, string]> = {
  ttfbDelta: ['TTFB', 'check backend queries and cache misses'],
  downloadDelta: ['Download', 'compare transfer size, compression and throughput'],
  dnsDelta: ['DNS', 'check hostname changes and resolver reuse'],
  tcpDelta: ['TCP', 'check connection reuse and network latency'],
  tlsDelta: ['TLS', 'check session resumption and certificate chains'],
  blockedDelta: ['Queueing', 'check request concurrency and connection limits'],
  sendDelta: ['Upload', 'compare request payloads and upstream speed'],
  otherDelta: ['Unattributed time', 'compare recorder coverage and timing precision'],
}
const phases = Object.keys(hints) as Phase[]

export function regressionHint(
  deltas: PhaseDeltas,
  timeRegressed: boolean,
  addedBytes: number,
  comparableWait: boolean,
) {
  if (!timeRegressed)
    return 'Transfer grew by ' + bytes(addedBytes) + ' — compare payloads and compression.'
  let largest: Phase | undefined
  for (const key of phases) {
    if (deltas[key] > (largest ? deltas[largest] : 0)) largest = key
  }
  if (!largest) return 'Duration increased — check the timing coverage in both recordings.'
  if (largest === 'ttfbDelta' && !comparableWait)
    return 'TTFB data is incomplete — compare server wait in two fully timed recordings.'
  const [label, action] = hints[largest]
  return label + ' +' + duration(deltas[largest]) + ' — ' + action + '.'
}
