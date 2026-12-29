import type { NormalizedEntry } from '../../shared/types/har'
import { safeUrl } from '../parser/privacyShield'

// POSIX single-quoting. Never paste untrusted control characters into a terminal.
function quote(value: string) {
  return "'" + value.replaceAll("'", "'\\''") + "'"
}

const allowed = new Set(['accept', 'accept-language', 'content-type'])
export function safeCurl(entry: NormalizedEntry): string | null {
  const url = safeUrl(entry.url)
  if (!/^https?:\/\//i.test(url) || !/^[A-Z]{1,16}$/.test(entry.method)) return null
  const args = ['curl', '--globoff', '--request', quote(entry.method)]
  for (const header of entry.requestHeaders) {
    if (header.redacted || !allowed.has(header.name.toLowerCase()) || /\p{Cc}/u.test(header.value))
      continue
    args.push('--header', quote(header.name + ': ' + header.value))
  }
  args.push('--url', quote(url))
  return args.join(' ')
}
