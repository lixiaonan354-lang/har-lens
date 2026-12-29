export const categories = [
  'document',
  'script',
  'stylesheet',
  'image',
  'font',
  'xhr',
  'media',
  'other',
] as const
export type ResourceCategory = (typeof categories)[number]
export const phaseKeys = [
  'blocked',
  'dns',
  'connect',
  'ssl',
  'send',
  'wait',
  'receive',
  'other',
] as const
export type PhaseKey = (typeof phaseKeys)[number]
export type Phases = Record<PhaseKey | 'total', number>

export interface NameValue {
  name: string
  value: string
  redacted?: boolean
}

export interface RequestFields {
  url: string
  requestHeaders: NameValue[]
  responseHeaders: NameValue[]
  queryString: NameValue[]
}

export interface NormalizedEntry extends RequestFields {
  id: string
  origin: string
  pathname: string
  domain: string
  method: string
  status: number
  statusText: string
  mimeType: string
  resourceCategory: ResourceCategory
  transferSize: number
  encodedSize: number
  decodedSize: number
  startTimeMs: number
  durationMs: number
  phases: Phases
  hasWait: boolean
  protocol: string
  cacheControl: string
  contentEncoding: string
  isRenderBlocking: boolean
  protectedCount: number
  /** Present only for freshly loaded, sensitive fields. Never saved or exported. */
  privateFields?: RequestFields
}

export interface Breakdown {
  key: string
  count: number
  bytes: number
}

export interface HarDatasetSummary {
  totalRequests: number
  totalTransferBytes: number
  totalDecodedBytes: number
  totalDurationMs: number
  medianTtfbMs: number
  p95TtfbMs: number
  errorCount: number
  failedCount: number
  protectedCount: number
  minStartMs: number
  maxEndMs: number
  totalSpanMs: number
  byCategory: Breakdown[]
  byDomain: Breakdown[]
  byStatus: Breakdown[]
  byProtocol: Breakdown[]
  onContentLoadMs: number | null
  onLoadMs: number | null
  fileSizeBytes: number
  parseTimeMs: number
  entryCount: number
  skippedCount: number
  invalidTimes: number
}

export interface HarDataset {
  id: string
  name: string
  createdAt: number
  summary: HarDatasetSummary
  entries: NormalizedEntry[]
  snapshot?: boolean
}

export type DatasetInfo = Omit<HarDataset, 'entries'>
export type SessionInfo = Pick<HarDataset, 'id' | 'name' | 'createdAt'> & { count: number }
