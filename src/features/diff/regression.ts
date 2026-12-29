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
const zhHints: typeof hints = {
  ttfbDelta: ['TTFB', '检查后端查询和缓存命中情况'],
  downloadDelta: ['下载', '核对传输量、压缩方式和吞吐量'],
  dnsDelta: ['DNS', '检查域名变化和 DNS 缓存复用'],
  tcpDelta: ['TCP', '检查连接复用和网络延迟'],
  tlsDelta: ['TLS', '检查会话复用和证书链'],
  blockedDelta: ['排队', '检查并发请求数和连接上限'],
  sendDelta: ['上传', '对比请求体积和上行速率'],
  otherDelta: ['未归类耗时', '比较录制内容的完整性和计时精度'],
}
const phases = Object.keys(hints) as Phase[]

export function regressionHint(
  deltas: PhaseDeltas,
  timeRegressed: boolean,
  addedBytes: number,
  comparableWait: boolean,
  zh = false,
) {
  if (!timeRegressed)
    return zh
      ? '传输量增加 ' + bytes(addedBytes) + '，请对比响应内容和压缩方式。'
      : 'Transfer grew by ' + bytes(addedBytes) + ' — compare payloads and compression.'
  let largest: Phase | undefined
  for (const key of phases) {
    if (deltas[key] > (largest ? deltas[largest] : 0)) largest = key
  }
  if (!largest)
    return zh
      ? '耗时变长，请检查两份录制是否都包含完整的计时信息。'
      : 'Duration increased — check the timing coverage in both recordings.'
  if (largest === 'ttfbDelta' && !comparableWait)
    return zh
      ? 'TTFB 数据不完整，请选用两份计时完整的录制再对比等待时间。'
      : 'TTFB data is incomplete — compare server wait in two fully timed recordings.'
  const [label, action] = (zh ? zhHints : hints)[largest]
  if (zh) return label + ' +' + duration(deltas[largest]) + '，请' + action + '。'
  return label + ' +' + duration(deltas[largest]) + ' — ' + action + '.'
}
