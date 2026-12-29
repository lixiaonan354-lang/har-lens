import type { HarDataset, NormalizedEntry } from '../../shared/types/har'
import type { ParseTask, ParserEvent } from '../../workers/messages'
import type { ProgressHandler } from './parse'

export interface ParseResult {
  dataset: HarDataset
  storageFailed: boolean
}
export interface ParseJob {
  result: Promise<ParseResult>
  cancel: () => void
}

/** One worker per job lets cancel interrupt even a synchronous JSON.parse. A passed ArrayBuffer is consumed. */
export function startParse(task: ParseTask, onProgress: ProgressHandler): ParseJob {
  const worker = new Worker(new URL('../../workers/harParser.worker.ts', import.meta.url), {
    type: 'module',
  })
  const entries: NormalizedEntry[] = []
  let settled = false
  let cancel = () => {}
  const result = new Promise<ParseResult>((resolve, reject) => {
    function stop() {
      settled = true
      worker.onmessage = null
      worker.onerror = null
      worker.onmessageerror = null
      worker.terminate()
    }
    function fail(error: Error) {
      if (settled) return
      stop()
      reject(error)
    }
    cancel = () => fail(new DOMException('Import cancelled', 'AbortError'))
    worker.onerror = () =>
      fail(new Error('The parser could not run. Reload the page and try again.'))
    worker.onmessageerror = () =>
      fail(new Error('Could not transfer the parsed data. Try a smaller recording.'))
    worker.onmessage = ({ data }: MessageEvent<ParserEvent>) => {
      if (settled) return
      switch (data.kind) {
        case 'progress':
          onProgress(data.progress)
          break
        case 'batch':
          entries.push(...data.entries)
          break
        case 'error':
          fail(new Error(data.message))
          break
        case 'complete':
          stop()
          resolve({ dataset: { ...data.info, entries }, storageFailed: data.storageFailed })
      }
    }
    try {
      worker.postMessage(task, task.input instanceof ArrayBuffer ? [task.input] : [])
    } catch {
      fail(new Error('Unable to start import. Pick the file again.'))
    }
  })
  return { result, cancel }
}
