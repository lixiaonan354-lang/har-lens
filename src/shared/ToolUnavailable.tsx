import { useTranslate } from '../i18n/useLocale'
import { Dialog } from './Dialog'

// A tab may stay open across a deploy. Never auto-reload and discard its in-memory HAR.
export function ToolUnavailable({ close }: { close?: () => void }) {
  const tr = useTranslate()
  const title = tr('Couldn’t load this tool')
  const body = (
    <>
      <p className="subtle my-3">
        {tr('Check your connection. Reloading updates the app and closes the current recording.')}
      </p>
      <button className="btn secondary" onClick={() => window.location.reload()}>
        {tr('Reload app')}
      </button>
    </>
  )
  if (close)
    return (
      <Dialog title={title} onClose={close}>
        {body}
      </Dialog>
    )
  return (
    <div className="empty-message" data-tool-unavailable role="alert">
      <h2>{title}</h2>
      {body}
    </div>
  )
}
