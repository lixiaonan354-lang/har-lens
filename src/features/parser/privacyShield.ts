import type { NormalizedEntry, NameValue, RequestFields } from '../../shared/types/har'

export const mask = '[redacted]'
const headerKeys = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'cookie2',
  'set-cookie',
  'set-cookie2',
  'x-api-key',
  'api-key',
  'x-auth-token',
  'x-csrf-token',
  'x-xsrf-token',
  'x-access-token',
])
const queryKeys = new Set([
  'token',
  'accesstoken',
  'apikey',
  'key',
  'secret',
  'password',
  'auth',
  'session',
  'sessionid',
  'idtoken',
  'refreshtoken',
  'signature',
  'sig',
  'jwt',
  'code',
  'clientsecret',
  'credential',
  'passwd',
  'authkey',
  'authorization',
  'authtoken',
  'csrf',
  'xsrf',
  'sid',
  'sessionkey',
  'passphrase',
  'ticket',
  'privatekey',
  'xamzsignature',
  'xamzcredential',
  'xamzsecuritytoken',
  'xgoogsignature',
  'xgoogcredential',
])

function sensitive(name: string, header: boolean) {
  const key = name.trim().toLowerCase()
  const compact = key.replace(/[^a-z0-9]/g, '')
  return (
    (header && headerKeys.has(key)) ||
    queryKeys.has(compact) ||
    /(?:token|password|secret|apikey|signature|credential|sessionid|cookie|authorization)$/.test(
      compact,
    )
  )
}

// Mask nested redirects as a whole, including relative URLs and one extra layer of encoding.
function hiddenQuery(name: string, value: string) {
  if (sensitive(name, false)) return true
  const path = value
    .trim()
    .replace(/%3[fF]/g, '?')
    .replace(/%23/g, '#')
    .replace(/%40/g, '@')
  return /[?#]/.test(path) || /^(?:[a-z]+:)?\/\/[^/]*@/i.test(path)
}

export function safeUrl(raw: string): string {
  try {
    const url = new URL(raw)
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol))
      return url.protocol + '[omitted]'
    url.username = ''
    url.password = ''
    url.hash = ''
    const query = new URLSearchParams()
    let changed = false
    for (const [key, value] of url.searchParams) {
      if (hiddenQuery(key, value)) {
        query.append(key, mask)
        changed = true
      } else query.append(key, value)
    }
    if (changed) url.search = query.toString()
    return url.href
  } catch {
    return '[invalid URL]'
  }
}

export function protectFields(fields: RequestFields) {
  let count = 0
  const hide = (pair: NameValue): NameValue => {
    count++
    return { name: pair.name, value: mask, redacted: true }
  }
  const header = (pair: NameValue): NameValue => {
    if (sensitive(pair.name, true) || /^\s*(?:Bearer|Basic)\s+/i.test(pair.value)) return hide(pair)
    if (
      ['referer', 'referrer', 'location', 'content-location', ':path', 'link'].includes(
        pair.name.trim().toLowerCase(),
      ) &&
      /[?#@]/.test(pair.value)
    )
      return hide(pair)
    return pair
  }
  const visible: RequestFields = {
    url: safeUrl(fields.url),
    requestHeaders: fields.requestHeaders.map(header),
    responseHeaders: fields.responseHeaders.map(header),
    queryString: fields.queryString.map((p) => (hiddenQuery(p.name, p.value) ? hide(p) : p)),
  }
  return { visible, count }
}

export function displayedFields(entry: NormalizedEntry, shield: boolean): RequestFields {
  return !shield && entry.privateFields ? entry.privateFields : entry
}
