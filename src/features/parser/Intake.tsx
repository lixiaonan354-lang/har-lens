import { useTranslate } from '../../i18n/useLocale'
import { AlertCircle, FileClock, Trash2, X } from 'lucide-react'
import { useWorkspace } from '../../app/store/workspace'
import { count } from '../../shared/format'
import { Dialog } from '../../shared/Dialog'
import type { ParseProgress } from './parse'
import { clearSessions, deleteSession } from './sessionStorage'

const progressLabel = {
  reading: 'Reading recording',
  parsing: 'Decoding HAR',
  normalizing: 'Processing requests',
  indexing: 'Indexing timeline',
  ready: 'Ready',
}

export function ImportStatus({
  progress,
  error,
  onCancel,
  onDismiss,
}: {
  progress: ParseProgress | null
  error: string
  onCancel: () => void
  onDismiss: () => void
}) {
  const tr = useTranslate()

  return (
    <>
      {progress && (
        <Dialog title={tr.label(progressLabel[progress.stage])} onClose={onCancel}>
          <div className="progress-box">
            <progress value={progress.percent} max={100} aria-label={tr('Parsing progress')} />
            <div className="flex items-center justify-between">
              <span role="status">{progress.percent}%</span>
              <button className="btn secondary" onClick={onCancel}>
                {tr('Cancel')}
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {error && (
        <div className="import-error" role="alert">
          <AlertCircle size={17} />
          <span>{tr.label(error)}</span>
          <button aria-label={tr('Dismiss')} onClick={onDismiss} className="icon-btn">
            <X />
          </button>
        </div>
      )}
    </>
  )
}

export function Sessions({
  onRestore,
  onError,
}: {
  onRestore: (id: string) => void
  onError: (s: string) => void
}) {
  const tr = useTranslate()

  const recent = useWorkspace((s) => s.recent)
  const refresh = useWorkspace((s) => s.refreshRecent)
  if (!recent.length) return null
  async function remove(id?: string) {
    const ok = await (id ? deleteSession(id) : clearSessions())
    if (!ok)
      onError('Your browser could not remove this recording. Check site storage permissions.')
    await refresh()
  }
  return (
    <section className="sessions">
      <div className="flex items-center justify-between gap-4">
        <h2>{tr('Local history')}</h2>
        <button className="text-btn" onClick={() => void remove()}>
          {tr('Clear all')}
        </button>
      </div>
      <div className="flex flex-wrap gap-3">
        {recent.map((row) => (
          <div key={row.id} className="session">
            <button
              onClick={() => onRestore(row.id)}
              title={new Date(row.createdAt).toLocaleString(tr.language)}
            >
              <FileClock size={15} />
              <strong className="truncate">{row.name}</strong> <span>{count(row.count)}</span>
            </button>
            <button
              onClick={() => void remove(row.id)}
              aria-label={tr('Delete {0}', row.name)}
              className="icon-btn"
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </div>
      <p className="subtle">
        {tr('Only masked snapshots are saved. Reopen the original file to inspect hidden values.')}
      </p>
    </section>
  )
}
