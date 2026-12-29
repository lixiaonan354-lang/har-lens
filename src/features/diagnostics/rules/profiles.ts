import type { HarDataset, NormalizedEntry } from '../../../shared/types/har'

export const sensitivities = ['Relaxed', 'Standard', 'Strict'] as const
export type Sensitivity = (typeof sensitivities)[number]

export interface Budgets {
  waitMs: number
  imageKiB: number
  bundleKiB: number
  handshakeMs: number
  hashedTtlSeconds: number
}

export const profiles: Record<Sensitivity, Budgets> = {
  Relaxed: { waitMs: 800, imageKiB: 500, bundleKiB: 350, handshakeMs: 350, hashedTtlSeconds: 3600 },
  Standard: {
    waitMs: 500,
    imageKiB: 250,
    bundleKiB: 200,
    handshakeMs: 200,
    hashedTtlSeconds: 86400,
  },
  Strict: {
    waitMs: 250,
    imageKiB: 120,
    bundleKiB: 100,
    handshakeMs: 100,
    hashedTtlSeconds: 604800,
  },
}

export function assetLimit(e: NormalizedEntry, budget: Budgets) {
  if (e.resourceCategory === 'image') return budget.imageKiB * 1024
  if (e.resourceCategory === 'script' || e.resourceCategory === 'stylesheet')
    return budget.bundleKiB * 1024
  return Infinity
}

/** A bounded filename token is a clue, never proof that a build revs every change. */
export function hasBuildHash(path: string) {
  const name = path.slice(path.lastIndexOf('/') + 1)
  return /[.-](?:[a-f0-9]{6,64}|(?=[a-z0-9]{6,32}\.)(?=[a-z0-9]*[0-9])(?=[a-z0-9]*[a-z])[a-z0-9]+)\.(?:m?js|css|woff2?|png|jpe?g|svg|webp|avif|gif|ico|mp4)$/i.test(
    name,
  )
}
export function handshake(e: NormalizedEntry) {
  return e.phases.dns + e.phases.connect + e.phases.ssl
}
export function firstOrigin({ entries }: HarDataset) {
  return entries.find((e) => e.resourceCategory === 'document')?.origin ?? entries[0]?.origin
}
