import type { DemoId } from '../features/demo/presets'
import type { DatasetInfo, NormalizedEntry } from '../shared/types/har'
import type { ParserInput, ParseProgress } from '../features/parser/parse'

export interface ParseTask {
  input: ParserInput | { demo: DemoId }
  name: string
  save: boolean
}
export type ParserEvent =
  | { kind: 'progress'; progress: ParseProgress }
  | { kind: 'batch'; entries: NormalizedEntry[] }
  | { kind: 'complete'; info: DatasetInfo; storageFailed: boolean }
  | { kind: 'error'; message: string }
