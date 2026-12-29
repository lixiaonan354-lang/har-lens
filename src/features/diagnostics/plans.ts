import type { DatasetInfo, HarDataset, NormalizedEntry } from '../../shared/types/har'
import { diagnose } from './engine'
import { buildPlan, type Plan } from './simulator'
import type { Sensitivity } from './rules/profiles'

export type Plans = Record<Sensitivity, Plan>
export type AuditInput = { entries: NormalizedEntry[] } | { info: DatasetInfo }
export type AuditOutput = { plans: Plans } | { failed: true }

export function preparePlans(dataset: HarDataset): Plans {
  const prepare = (mode: Sensitivity) => buildPlan(dataset, diagnose(dataset, mode))
  return { Standard: prepare('Standard'), Relaxed: prepare('Relaxed'), Strict: prepare('Strict') }
}

/** Keep only the header signals needed by the advisor. Drop secrets even with the shield off. */
export function projectEntry(e: NormalizedEntry): NormalizedEntry {
  return {
    ...e,
    privateFields: undefined,
    queryString: [],
    requestHeaders: e.requestHeaders
      .filter((h) => /^(authorization|cookie|x-api-key)$/i.test(h.name))
      .map(({ name }) => ({ name, value: '' })),
    responseHeaders: e.responseHeaders
      .filter((h) => /^(server|x-cache|cf-ray|x-amz-cf-id|x-served-by|set-cookie)$/i.test(h.name))
      .map(({ name, value }) => ({
        name,
        value: /^(server|x-cache|x-served-by)$/i.test(name) ? value : '',
      })),
  }
}
