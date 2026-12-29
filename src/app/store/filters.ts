import type { NormalizedEntry, ResourceCategory } from '../../shared/types/har'

export interface Filters {
  search: string
  categories: ResourceCategory[]
  statusGroups: number[]
  domain: string
  minDurationMs: number
  onlyEntryIds: string[] | null
}
export const defaults: Filters = {
  search: '',
  categories: [],
  statusGroups: [],
  domain: '',
  minDurationMs: 0,
  onlyEntryIds: null,
}

export function filterCount(f: Filters): number {
  return (
    Number(!!f.search.trim()) +
    f.categories.length +
    f.statusGroups.length +
    Number(!!f.domain) +
    Number(f.minDurationMs > 0) +
    Number(f.onlyEntryIds !== null)
  )
}

export function filterEntries(rows: NormalizedEntry[], f: Filters): NormalizedEntry[] {
  if (!filterCount(f)) return rows
  const search = f.search.trim().toLowerCase()
  const ids = f.onlyEntryIds ? new Set(f.onlyEntryIds) : null
  return rows.filter(
    (e) =>
      (!ids || ids.has(e.id)) &&
      (!f.domain || e.domain === f.domain) &&
      (!f.categories.length || f.categories.includes(e.resourceCategory)) &&
      (!f.statusGroups.length || f.statusGroups.includes(Math.floor(e.status / 100))) &&
      e.durationMs >= f.minDurationMs &&
      (!search || e.url.toLowerCase().includes(search) || e.method.toLowerCase().includes(search)),
  )
}
