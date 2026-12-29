import ParseWorker from '../../workers/harParser.worker.ts?worker'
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
  const worker = new ParseWorker()
  const entries: NormalizedEntry[] = []
  let reader: FileReader | undefined
  let settled = false
  let cancel = () => {}
  const result = new Promise<ParseResult>((resolve, reject) => {
    function stop() {
      settled = true
      reader?.abort()
      reader = undefined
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
    const post = (input: ParseTask['input']) => {
      if (settled) return
      try {
        worker.postMessage({ ...task, input }, input instanceof ArrayBuffer ? [input] : [])
      } catch {
        fail(new Error('Unable to start import. Pick the file again.'))
      }
    }
    // A local WebKit document and its blob worker can have distinct opaque origins.
    // Read the selected file asynchronously here and transfer ownership of the bytes.
    if (import.meta.env.MODE === 'standalone' && task.input instanceof File) {
      const readError = () => fail(new Error('Could not read the selected recording.'))
      reader = new FileReader()
      reader.onerror = readError
      reader.onload = () => {
        if (reader?.result instanceof ArrayBuffer) post(reader.result)
        else readError()
      }
      try {
        reader.readAsArrayBuffer(task.input)
      } catch {
        readError()
      }
    } else post(task.input)
  })
  return { result, cancel }
}
