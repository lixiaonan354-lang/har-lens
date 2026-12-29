import type { HarDataset, NormalizedEntry } from '../../shared/types/har'
import { normalizeEntry, object, timestamp } from './normalize'
import { summarize } from './summary'
import { nonNegative } from './timing'

export type ParserInput = File | ArrayBuffer | string
export type ParseStage = 'reading' | 'parsing' | 'normalizing' | 'indexing' | 'ready'
export interface ParseProgress {
  stage: ParseStage
  percent: number
}
export type ProgressHandler = (progress: ParseProgress) => void

async function read(input: ParserInput, progress: ProgressHandler) {
  let text: string
  let bytes: number
  if (typeof input === 'string') {
    text = input
    bytes = new Blob([input]).size
  } else if (input instanceof ArrayBuffer) {
    text = new TextDecoder().decode(input)
    bytes = input.byteLength
  } else {
    text = await input.text()
    bytes = input.size
  }
  progress({ stage: 'parsing', percent: 18 })
  try {
    const json: unknown = JSON.parse(text.replace(/^\uFEFF/, ''))
    return { log: object(object(json).log), bytes }
  } catch {
    throw new Error('Invalid JSON. Export a complete HAR recording and try again.')
  }
}

export async function parseArchive(
  input: ParserInput,
  name: string,
  progress: ProgressHandler = () => {},
): Promise<HarDataset> {
  const start = performance.now()
  progress({ stage: 'reading', percent: 3 })
  const { log, bytes } = await read(input, progress)
  const rows: unknown[] = Array.isArray(log.entries) ? log.entries : []
  if (!rows.length)
    throw new Error(
      'No network requests found. Choose a HAR file with a non-empty log.entries array.',
    )
  progress({ stage: 'normalizing', percent: 35 })
  let first = Infinity
  const times = new Float64Array(rows.length)
  for (let i = 0; i < rows.length; i++) {
    const time = timestamp(object(rows[i]).startedDateTime)
    times[i] = time
    if (Number.isFinite(time)) first = Math.min(first, time)
  }
  const page = object(Array.isArray(log.pages) ? log.pages[0] : undefined)
  const pageStart = timestamp(page.startedDateTime)
  if (!Number.isFinite(first)) first = Number.isFinite(pageStart) ? pageStart : 0
  let invalidTimes = 0
  const entries: NormalizedEntry[] = []
  const chunk = Math.max(200, Math.ceil(rows.length / 35))
  for (let i = 0; i < rows.length; i++) {
    const time = times[i] ?? NaN
    const valid = Number.isFinite(time)
    const entry = normalizeEntry(rows[i], String(i + 1), valid ? time - first : 0)
    rows[i] = null // The parsed tree belongs only to this job. Release any large response now.
    if (entry) {
      entries.push(entry)
      if (!valid) invalidTimes++
    }
    if (i && i % chunk === 0)
      progress({ stage: 'normalizing', percent: 35 + Math.floor((48 * i) / rows.length) })
  }
  if (!entries.length)
    throw new Error('No valid requests. Check that the HAR contains absolute request URLs.')
  progress({ stage: 'indexing', percent: 85 })
  const summary = summarize(entries)
  const eventTime = (name: string) => {
    const time = nonNegative(object(page.pageTimings)[name], -1)
    const offset = Number.isFinite(pageStart) ? pageStart - first : 0
    return time < 0 || offset + time < 0 ? null : offset + time
  }
  summary.onContentLoadMs = eventTime('onContentLoad')
  summary.onLoadMs = eventTime('onLoad')
  summary.fileSizeBytes = bytes
  summary.parseTimeMs = performance.now() - start
  summary.skippedCount = rows.length - entries.length
  summary.invalidTimes = invalidTimes
  return { id: crypto.randomUUID(), name, createdAt: Date.now(), summary, entries }
}
