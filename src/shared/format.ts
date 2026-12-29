import type { NormalizedEntry, ResourceCategory } from './types/har'

const integers = new Intl.NumberFormat('en-US')
export const count = (value: number) => integers.format(value)

export function duration(ms: number) {
  if (ms === 0) return '0 ms'
  if (Math.abs(ms) < 0.01) return '<0.01 ms'
  if (Math.abs(ms) < 1000) return Number(ms.toFixed(2)) + ' ms'
  return (ms / 1000).toFixed(2) + ' s'
}
export function bytes(size: number) {
  const n = Math.abs(size)
  if (n < 1024) return Math.round(size) + ' B'
  if (n < 1048576) return Number((size / 1024).toFixed(1)) + ' KB'
  if (n < 1073741824) return (size / 1048576).toFixed(2) + ' MB'
  return (size / 1073741824).toFixed(2) + ' GB'
}

export function compression(encoded: number, decoded: number) {
  if (!decoded || encoded > decoded) return '—'
  return Math.round((1 - encoded / decoded) * 100) + '%'
}

export const entryName = (e: NormalizedEntry) => e.pathname.split('/').at(-1) || e.domain + '/'
export const categoryName: Record<ResourceCategory, string> = {
  document: 'HTML',
  script: 'JavaScript',
  stylesheet: 'CSS',
  image: 'Images',
  font: 'Fonts',
  xhr: 'Fetch / XHR',
  media: 'Media',
  other: 'Other',
}
export const categoryShort: Record<ResourceCategory, string> = {
  document: 'Doc',
  script: 'JS',
  stylesheet: 'CSS',
  image: 'Img',
  font: 'Font',
  xhr: 'XHR',
  media: 'Media',
  other: 'Other',
}
export const categoryColor: Record<ResourceCategory, string> = {
  script: '#a78bfa',
  stylesheet: '#61c3eb',
  image: '#53d8ad',
  font: '#f5b66c',
  xhr: '#6e95ff',
  document: '#ef80a9',
  media: '#d485f1',
  other: '#8a91af',
}
