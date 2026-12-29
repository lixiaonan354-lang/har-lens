import { demoArchive } from '../features/demo/generate'
import { parseArchive } from '../features/parser/parse'
import { persistSession } from '../features/parser/sessionStorage'
import type { ParseTask, ParserEvent } from './messages'

function emit(event: ParserEvent) {
  self.postMessage(event)
}

self.onmessage = async ({ data }: MessageEvent<ParseTask>) => {
  try {
    const input =
      typeof data.input === 'object' && 'demo' in data.input
        ? demoArchive(data.input.demo)
        : data.input
    const dataset = await parseArchive(input, data.name, (progress) =>
      emit({ kind: 'progress', progress }),
    )
    const { entries, ...info } = dataset
    const storageFailed = data.save && !(await persistSession(dataset))
    // Bound the cost of each structured clone on the receiving thread.
    const batch = 256
    for (let i = 0; i < entries.length; i += batch) {
      emit({ kind: 'batch', entries: entries.slice(i, i + batch) })
    }
    emit({ kind: 'progress', progress: { stage: 'ready', percent: 100 } })
    emit({ kind: 'complete', info, storageFailed })
  } catch (error) {
    emit({
      kind: 'error',
      message: error instanceof Error ? error.message : 'Could not read this archive.',
    })
  }
}
