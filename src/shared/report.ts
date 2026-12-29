/** Keep only reviewed HTTP origin and path. Never publish query values or fragments. */
export function reportUrl(raw: string) {
  try {
    const value = new URL(raw)
    if (value.protocol !== 'https:' && value.protocol !== 'http:') return '[non-HTTP resource]'
    return value.origin + value.pathname
  } catch {
    return '[unknown resource]'
  }
}

/** Prevent arbitrary URL content from escaping a Markdown inline code span or table. */
export function mdCell(value: string) {
  return value
    .replaceAll('|', '%7C')
    .replaceAll(String.fromCharCode(96), '%60')
    .replace(/[\r\n]/g, ' ')
}

export function download(filename: string, text: string) {
  const mime = filename.endsWith('.har')
    ? 'application/octet-stream'
    : filename.endsWith('.json')
      ? 'application/json'
      : 'text/markdown'
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
