import type { Sensitivity } from '../../features/diagnostics/rules/profiles'
import { useMemo } from 'react'
import { create } from 'zustand'
import { listSessions } from '../../features/parser/sessionStorage'
import type { HarDataset, SessionInfo } from '../../shared/types/har'
import type { WorkspaceTab } from '../navigation'
import { defaults, filterEntries, type Filters } from './filters'

export interface AuditSettings {
  sensitivity: Sensitivity
  enabled: string[]
}
export const standardAudit: AuditSettings = { sensitivity: 'Standard', enabled: [] }

export interface WorkspaceState {
  audit: AuditSettings
  setAudit: (audit: AuditSettings) => void
  primaryDataset: HarDataset | null
  comparisonDataset: HarDataset | null
  activeTab: WorkspaceTab
  privacyShieldEnabled: boolean
  filters: Filters
  selectedEntryId: string | null
  pinnedEntryId: string | null
  recent: SessionInfo[]
  remember: boolean
  open: (dataset: HarDataset, tab?: WorkspaceTab) => void
  setPair: (primaryDataset: HarDataset | null, comparisonDataset: HarDataset | null) => void
  close: () => void
  navigate: (tab: WorkspaceTab) => void
  toggleShield: () => void
  setRemember: (value: boolean) => void
  updateFilters: (patch: Partial<Filters>) => void
  clearFilters: () => void
  inspect: (id: string | null, pinnedId?: string | null) => void
  isolate: (ids: string[]) => void
  refreshRecent: () => Promise<void>
}

const noInspection = { selectedEntryId: null, pinnedEntryId: null }

export const useWorkspace = create<WorkspaceState>((set) => ({
  audit: standardAudit,
  setAudit: (audit) => set({ audit }),
  primaryDataset: null,
  comparisonDataset: null,
  activeTab: 'overview',
  privacyShieldEnabled: true,
  filters: defaults,
  ...noInspection,
  recent: [],
  remember: false,
  open: (dataset, tab = 'overview') =>
    set({
      audit: standardAudit,
      primaryDataset: dataset,
      comparisonDataset: null,
      ...noInspection,
      activeTab: tab,
      filters: defaults,
    }),
  setPair: (primaryDataset, comparisonDataset) =>
    set((s) => ({
      audit: primaryDataset === s.primaryDataset ? s.audit : standardAudit,
      primaryDataset,
      comparisonDataset,
      activeTab: 'diff',
      ...noInspection,
      filters: primaryDataset === s.primaryDataset ? s.filters : defaults,
    })),
  close: () =>
    set({
      audit: standardAudit,
      primaryDataset: null,
      comparisonDataset: null,
      activeTab: 'overview',
      ...noInspection,
      filters: defaults,
    }),
  navigate: (activeTab) => set({ activeTab, ...noInspection }),
  toggleShield: () => set((s) => ({ privacyShieldEnabled: !s.privacyShieldEnabled })),
  setRemember: (remember) => set({ remember }),
  updateFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch }, ...noInspection })),
  clearFilters: () => set({ filters: defaults, ...noInspection }),
  inspect: (selectedEntryId, pinnedId = null) =>
    set({
      selectedEntryId,
      pinnedEntryId: selectedEntryId === null ? null : pinnedId,
      activeTab: 'waterfall',
    }),
  isolate: (ids) =>
    set({
      filters: { ...defaults, onlyEntryIds: ids },
      activeTab: 'waterfall',
      ...noInspection,
    }),
  refreshRecent: async () => set({ recent: await listSessions() }),
}))

export function useFilteredEntries(dataset: HarDataset) {
  const filters = useWorkspace((s) => s.filters)
  return useMemo(() => filterEntries(dataset.entries, filters), [dataset, filters])
}
