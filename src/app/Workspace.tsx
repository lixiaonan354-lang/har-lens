import { lazy, Suspense } from 'react'
import { FileChartColumn, FileUp, ShieldAlert, ShieldCheck, X, Zap } from 'lucide-react'
import { useFilteredEntries, useWorkspace } from './store/workspace'
import { Dashboard } from '../features/dashboard/Dashboard'
import { FilterBar } from '../shared/FilterBar'
import type { HarDataset } from '../shared/types/har'
import { count, duration } from '../shared/format'

const Waterfall = lazy(() => import('../features/waterfall/Waterfall'))
const DiagnosticsPanel = lazy(() => import('../features/diagnostics/DiagnosticsPanel'))

export function Workspace({ dataset, onBrowse }: { dataset: HarDataset; onBrowse: () => void }) {
  const entries = useFilteredEntries(dataset)
  const close = useWorkspace((s) => s.close)
  const tab = useWorkspace((s) => s.activeTab)
  const shield = useWorkspace((s) => s.privacyShieldEnabled)
  const s = dataset.summary
  const masked = shield || dataset.snapshot
  const Shield = masked ? ShieldCheck : ShieldAlert
  return (
    <>
      <div className="workspace-head">
        <div className="record-title">
          <div className="file-icon">
            <FileChartColumn size={21} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate">{dataset.name}</h1>
            <div className="record-meta">
              <span>
                <Zap size={13} />{' '}
                {dataset.snapshot
                  ? 'Local snapshot'
                  : 'Parsed in ' + duration(Math.round(s.parseTimeMs * 10) / 10)}
              </span>
              <span className={masked ? 'text-teal' : 'text-warn'}>
                <Shield size={13} />
                {count(s.protectedCount)} {s.protectedCount === 1 ? 'field' : 'fields'}{' '}
                {masked ? 'masked' : 'visible'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="btn secondary"
            onClick={onBrowse}
            aria-label="Import HAR"
            title="Import HAR"
          >
            <FileUp size={16} /> <span>Import HAR</span>
          </button>
          <button
            className="icon-btn"
            onClick={close}
            aria-label="Close recording"
            title="Close recording"
          >
            <X />
          </button>
        </div>
      </div>
      {(s.skippedCount > 0 || s.invalidTimes > 0) && (
        <div className="record-warning">
          {s.skippedCount} invalid entries skipped · {s.invalidTimes} missing timestamps placed at 0
          ms
        </div>
      )}
      {(tab === 'overview' || tab === 'waterfall') && (
        <FilterBar dataset={dataset} matched={entries.length} />
      )}
      {tab === 'overview' && <Dashboard dataset={dataset} entries={entries} />}
      <Suspense
        fallback={
          <p role="status" className="subtle">
            Opening tool…
          </p>
        }
      >
        {tab === 'waterfall' && <Waterfall dataset={dataset} key={dataset.id} entries={entries} />}
        {tab === 'diagnostics' && <DiagnosticsPanel key={dataset.id} dataset={dataset} />}
      </Suspense>
    </>
  )
}
