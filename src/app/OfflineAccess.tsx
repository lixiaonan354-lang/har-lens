import { useEffect, useState } from 'react'
import { CloudDownload, CircleCheck } from 'lucide-react'
import { Dialog } from '../shared/Dialog'
import { hasOfflineCopy, removeOfflineCopy, saveOfflineCopy, type OfflineStatus } from './offline'

export function OfflineAccess() {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<OfflineStatus>('checking')
  const ready = state === 'ready'
  const supported = window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
  useEffect(() => {
    if (!open || !supported) return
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
  }, [open, supported])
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
      <button aria-label="Offline access" onClick={() => setOpen(true)}>
        {ready ? <CircleCheck size={15} /> : <CloudDownload size={16} />}
        {ready ? 'Saved offline' : 'Offline access'}
      </button>
      {open && (
        <Dialog title="Offline access" onClose={() => setOpen(false)} className="offline-dialog">
          <p>
            Save this app and its sample recordings on this device. Imported HAR files stay out of
            the app cache.
          </p>
          {supported ? (
            <div aria-live="polite">
              {ready && (
                <p className="ready">
                  <CircleCheck size={16} /> Ready to use offline
                </p>
              )}
              {state === 'error' && (
                <p>
                  Couldn’t update the offline copy. Check your connection and browser storage, then
                  try again.
                </p>
              )}
              <button
                className={ready ? 'btn secondary' : 'btn primary'}
                disabled={state === 'checking' || state === 'saving'}
                onClick={toggle}
              >
                {state === 'checking'
                  ? 'Checking…'
                  : state === 'saving'
                    ? 'Updating…'
                    : ready
                      ? 'Remove offline copy'
                      : 'Enable offline access'}
              </button>
            </div>
          ) : (
            <p role="status">
              Open the HTTPS site in a browser that allows local storage and service workers.
            </p>
          )}
          <h3>On iPhone and iPad</h3>
          <p>
            In Safari, open Share and choose <strong>Add to Home Screen</strong>. Launch HAR Lens
            from its icon while online and enable offline access there.
          </p>
          <p className="subtle">
            Local history is managed separately. Close all tabs and reopen the app to use a
            downloaded update.
          </p>
        </Dialog>
      )}
    </>
  )
}
