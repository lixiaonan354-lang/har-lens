import { useTranslate } from '../i18n/useLocale'
import { useEffect, useRef, useState } from 'react'
import { Check, Copy } from 'lucide-react'

import './copy.css'

export function CopyButton({ label, getText }: { label: string; getText: () => string }) {
  const tr = useTranslate()
  const [status, setStatus] = useState('')
  const timeout = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timeout.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(getText())
      setStatus('Copied to clipboard')
    } catch {
      setStatus('Clipboard blocked. Allow clipboard access and try again.')
    }
    window.clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => setStatus(''), 2500)
  }
  return (
    <>
      <button className="btn secondary" onClick={() => void copy()}>
        {status.startsWith('Copied') ? <Check size={15} /> : <Copy size={15} />}
        {label}
      </button>
      {status && (
        <div
          role="status"
          className={status.startsWith('Copied') ? 'copy-toast' : 'copy-toast blocked'}
        >
          {tr.label(status)}
        </div>
      )}
    </>
  )
}
