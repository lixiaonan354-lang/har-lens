import { FileChartColumn, FileUp, ShieldAlert, ShieldCheck, X, Zap } from 'lucide-react'
import { useFilteredEntries, useWorkspace } from './store/workspace'
import { Dashboard } from '../features/dashboard/Dashboard'
import { FilterBar } from '../shared/FilterBar'
import type { HarDataset } from '../shared/types/har'
import { count, duration } from '../shared/format'

export function Workspace({ dataset, onBrowse }: { dataset: HarDataset; onBrowse: () => void }) {
  const entries = useFilteredEntries(dataset)
  const close = useWorkspace((s) => s.close)
  const tab = useWorkspace((s) => s.activeTab)
  const shield = useWorkspace((s) => s.privacyShieldEnabled)
  const selected = useWorkspace((s) => s.selectedEntryId)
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
          <button className="btn secondary" onClick={onBrowse}>
            <FileUp size={16} /> Import HAR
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
      {tab === 'waterfall' && (
        <div className="empty-message panel">
          <h2>Request timeline</h2>
          <p>
            {selected
              ? entries.find((e) => e.id === selected)?.url
              : count(entries.length) + ' requests selected'}
          </p>
        </div>
      )}
      {tab === 'diagnostics' && (
        <div className="empty-message panel">
          <h2>HTTP errors</h2>
          <p>{s.errorCount} requests returned 4xx or 5xx</p>
        </div>
      )}
      {tab === 'diff' && (
        <div className="empty-message panel">
          <h2>Baseline loaded</h2>
          <p>{dataset.name}</p>
        </div>
      )}
    </>
  )
}
