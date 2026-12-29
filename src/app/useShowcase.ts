import { useState } from 'react'
import type { HarDataset } from '../shared/types/har'
import { demos } from '../features/demo/presets'
import type { useImport } from '../features/parser/useImport'
import { defaults } from './store/filters'
import { useWorkspace, type WorkspaceState } from './store/workspace'

type Original = Pick<
  WorkspaceState,
  | 'audit'
  | 'primaryDataset'
  | 'comparisonDataset'
  | 'activeTab'
  | 'filters'
  | 'selectedEntryId'
  | 'pinnedEntryId'
  | 'privacyShieldEnabled'
>
type Importer = ReturnType<typeof useImport>
export interface TourState {
  step: number
  stress: boolean
  baseline: HarDataset
  target: HarDataset
  original: Original
}

function snapshot(): Original {
  const {
    audit,
    primaryDataset,
    comparisonDataset,
    activeTab,
    filters,
    selectedEntryId,
    pinnedEntryId,
    privacyShieldEnabled,
  } = useWorkspace.getState()
  return {
    audit,
    primaryDataset,
    comparisonDataset,
    activeTab,
    filters,
    selectedEntryId,
    pinnedEntryId,
    privacyShieldEnabled,
  }
}

export function useShowcase(intake: Importer) {
  const [tour, setTour] = useState<TourState | null>(null)
  function present(next: TourState) {
    const { step, baseline, target } = next
    useWorkspace.setState({
      primaryDataset: baseline,
      comparisonDataset: target,
      activeTab: (['overview', 'waterfall', 'diagnostics', 'diff'] as const)[step] ?? 'overview',
      filters: defaults,
      privacyShieldEnabled: true,
      pinnedEntryId: null,
      selectedEntryId:
        step === 1
          ? (baseline.entries.find((e) => e.pathname === '/v1/recommendations')?.id ?? null)
          : null,
    })
    setTour(next)
  }
  async function start() {
    if (tour) return
    const original = snapshot()
    const ok = await intake.compareDemo()
    const { primaryDataset: baseline, comparisonDataset: target } = useWorkspace.getState()
    if (ok && baseline && target) present({ step: 0, baseline, target, original, stress: false })
  }
  async function stress() {
    if (!tour) return
    if (await intake.loadDemo(demos[2])) setTour({ ...tour, stress: true })
  }
  function exit(finished = false) {
    if (!tour) return
    intake.cancel()
    const original = tour.original
    if (!finished || original.primaryDataset || original.comparisonDataset)
      useWorkspace.setState(original)
    else useWorkspace.setState({ privacyShieldEnabled: original.privacyShieldEnabled })
    setTour(null)
  }
  function go(step: number) {
    if (!tour) return
    intake.cancel()
    present({ ...tour, step, stress: false })
  }
  return { tour, start, stress, exit, go }
}
