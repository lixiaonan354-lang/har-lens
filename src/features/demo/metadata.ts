import type { sampleMetadata } from '../../../scripts/sample'
import type { DemoPreset } from './presets'

declare const __DEMO_SUMMARIES__: ReturnType<typeof sampleMetadata>
export const summaries = __DEMO_SUMMARIES__

interface Selection {
  id: string
  pinnedId?: string
}
export type OpenSample = (demo: DemoPreset, selection?: Selection) => void

export function samplePair(demo: DemoPreset): Selection | undefined {
  const { rows } = summaries[demo.id]
  const a = rows.find((row) => row.name.startsWith('hero.')) ?? rows[0]
  const b = rows.find((row) => row.name === 'recommendations') ?? rows[1]
  return a && b ? { pinnedId: a.id, id: b.id } : undefined
}
