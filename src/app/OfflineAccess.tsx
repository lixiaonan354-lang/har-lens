import { useTranslate } from '../i18n/useLocale'
import { useEffect, useState } from 'react'
import { CloudDownload, CircleCheck } from 'lucide-react'
import { Dialog } from '../shared/Dialog'
import { hasOfflineCopy, removeOfflineCopy, saveOfflineCopy, type OfflineStatus } from './offline'

export function OfflineAccess() {
  const tr = useTranslate()

  const [open, setOpen] = useState(false)
  const [state, setState] = useState<OfflineStatus>('checking')
  const ready = state === 'ready'
  const supported = window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
  const saving = state === 'saving'
  useEffect(() => {
    if (!open || !supported || state !== 'checking') return
    let live = true
    void hasOfflineCopy().then(
      (available) => {
        if (live) setState(available ? 'ready' : 'available')
      },
      () => {
        if (live) setState('error')
      },
    )
    return () => {
      live = false
    }
  }, [open, supported, state])
  async function toggle() {
    setState('saving')
    try {
      if (ready) await removeOfflineCopy()
      else await saveOfflineCopy()
      setState(ready ? 'available' : 'ready')
    } catch {
      setState('error')
    }
  }
  return (
    <>
      <button
        aria-label={tr('Offline access')}
        onClick={() => {
          if (!saving) setState('checking')
          setOpen(true)
        }}
      >
        {ready ? <CircleCheck size={15} /> : <CloudDownload size={16} />}
        {tr(ready ? 'Saved offline' : 'Offline access')}
      </button>
      {open && (
        <Dialog
          title={tr('Offline access')}
          onClose={() => setOpen(false)}
          className="offline-dialog"
        >
          <p>
            {tr(
              'Save this app and its sample recordings on this device. Imported HAR files stay out of the app cache.',
            )}
          </p>
          {supported ? (
            <div aria-live="polite">
              {ready && (
                <p className="ready">
                  <CircleCheck size={16} /> {tr('Ready to use offline')}
                </p>
              )}
              {state === 'error' && (
                <p>
                  {tr(
                    'Couldn’t update the offline copy. Check your connection and browser storage, then try again.',
                  )}
                </p>
              )}
              <button
                className={ready ? 'btn secondary' : 'btn primary'}
                disabled={state === 'checking' || state === 'saving'}
                onClick={toggle}
              >
                {tr(
                  state === 'checking'
                    ? 'Checking…'
                    : state === 'saving'
                      ? 'Updating…'
                      : ready
                        ? 'Remove offline copy'
                        : 'Enable offline access',
                )}
              </button>
            </div>
          ) : (
            <p role="status">
              {tr(
                'Open the HTTPS site in a browser that allows local storage and service workers.',
              )}
            </p>
          )}
          <h3>{tr('On iPhone and iPad')}</h3>
          <p>
            {tr('In Safari, open Share and choose')} <strong>{tr('Add to Home Screen')}</strong>
            {tr('. Launch HAR Lens from its icon while online and enable offline access there.')}
          </p>
          <p className="subtle">
            {tr(
              'Local history is managed separately. Close all tabs and reopen the app to use a downloaded update.',
            )}
          </p>
        </Dialog>
      )}
    </>
  )
}
