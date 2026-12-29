import { useTranslate } from '../../i18n/useLocale'
import { useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  ChevronRight,
  Download,
  FileChartColumn,
  FileUp,
  GitCompareArrows,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useWorkspace } from '../../app/store/workspace'
import type { HarDataset } from '../../shared/types/har'
import { bytes, count } from '../../shared/format'
import { download } from '../../shared/report'
import type { ImportSlot } from '../parser/useImport'
import { buildRows, defaults, type Comparison, type Thresholds } from './diffEngine'
import { useComparison } from './useComparison'
import { diffMarkdown, metrics, percentage, signed } from './report'
import { PairTable } from './PairTable'
import './diff.css'

interface Props {
  onFile: (file: File, slot: ImportSlot) => void
  onDemo: () => void
}

function Slot({
  dataset,
  slot,
  onFile,
  onClear,
}: {
  dataset: HarDataset | null
  slot: ImportSlot
  onFile: Props['onFile']
  onClear: () => void
}) {
  const tr = useTranslate()

  const ref = useRef<HTMLInputElement>(null)
  const [hover, setHover] = useState(false)
  const label = tr(slot === 'baseline' ? 'Baseline' : 'Target')
  const Icon = dataset ? FileChartColumn : FileUp
  return (
    <div
      className={'diff-slot ' + slot + (dataset ? ' loaded' : '') + (hover ? ' hovered' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setHover(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(false)
      }}
      onDrop={(e) => {
        e.stopPropagation()
        e.preventDefault()
        setHover(false)
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0], slot)
      }}
    >
      <input
        type="file"
        aria-label={tr('{0} HAR file', label)}
        accept=".har,.json,application/json,application/octet-stream"
        ref={ref}
        hidden
        onChange={(e) => {
          if (e.target.files?.[0]) onFile(e.target.files[0], slot)
          e.target.value = ''
        }}
      />
      <button type="button" className="slot-load" onClick={() => ref.current?.click()}>
        <span className="sr-only">{tr(dataset ? 'Replace' : 'Load')} </span>
        <span className="file-icon">
          <Icon size={21} />
        </span>
        <span className="slot-text">
          <span>
            {label} · {slot === 'baseline' ? 'v1' : 'v2'}
          </span>
          <strong className="truncate">
            {dataset ? tr.recording(dataset.name) : tr('Drop a HAR file or browse')}
          </strong>
        </span>
        {dataset && (
          <span className="slot-size">
            {count(dataset.entries.length)} {tr('requests ·')}{' '}
            {bytes(dataset.summary.totalTransferBytes)}
          </span>
        )}
      </button>
      {dataset && (
        <button className="icon-btn" aria-label={tr('Clear {0}', label)} onClick={onClear}>
          <X />
        </button>
      )}
    </div>
  )
}

function Summary({ report }: { report: Comparison }) {
  const tr = useTranslate()

  return (
    <section className="diff-kpis" aria-label={tr('Performance changes')}>
      {metrics.map(({ key, label, format }) => {
        const d = report.metrics[key]
        const gain = key === 'health' ? d.value : -d.value
        const tone = gain === 0 ? 'text-muted' : gain > 0 ? 'text-teal' : 'text-danger'
        return (
          <div className="panel" key={key}>
            <h3>{tr.label(label)}</h3>
            <strong className={tone}>
              {key === 'health' || key === 'requests' || d.percent === null
                ? signed(d.value, format)
                : percentage(d)}
              {key === 'health' ? ' ' + tr('pts') : ''}
            </strong>
            <span>
              {format(d.before)} <ChevronRight size={14} /> {format(d.after)}
            </span>
          </div>
        )
      })}
    </section>
  )
}

interface ResultProps {
  a: HarDataset
  b: HarDataset
  ignoreOrigin: boolean
  thresholds: Thresholds
}

function Results({ a, b, ignoreOrigin, thresholds }: ResultProps) {
  const tr = useTranslate()

  const { comparison, failed } = useComparison(a, b, ignoreOrigin)
  const data = useMemo(
    () => (comparison ? buildRows(comparison, a, b, thresholds) : null),
    [comparison, a, b, thresholds],
  )
  if (failed)
    return (
      <div role="alert" className="empty-message panel">
        {tr('Comparison failed. Check your recordings or reload the page.')}
      </div>
    )
  if (!comparison || !data)
    return (
      <div className="empty-message panel" role="status">
        {tr('Matching requests…')}
      </div>
    )
  const save = () =>
    download('har-lens-diff.md', diffMarkdown(comparison, data.rows, thresholds, ignoreOrigin, tr))
  return (
    <>
      <Summary report={comparison} />
      <div className="change-heading">
        <div>
          <h2>{tr('Request changes')}</h2>
          <span className="subtle">{tr('Baseline above target · Expand for phase timings')}</span>
        </div>
        <button
          className="btn secondary"
          onClick={save}
          data-export-diff=""
          title={tr(
            'Exports up to 50 changes without headers, bodies or query values. Review paths before sharing.',
          )}
        >
          <Download size={16} /> {tr('Export Diff Markdown')}
        </button>
      </div>
      <PairTable data={data} />
    </>
  )
}

export default function VersionDiff({ onFile, onDemo }: Props) {
  const tr = useTranslate()

  const a = useWorkspace((s) => s.primaryDataset)
  const b = useWorkspace((s) => s.comparisonDataset)
  const setPair = useWorkspace((s) => s.setPair)
  const [ignore, setIgnore] = useState(false)
  const [config, setConfig] = useState(false)
  const [thresholds, setThresholds] = useState<Thresholds>(defaults)
  return (
    <div className="workspace diff">
      <div className="diff-title">
        <div>
          <h1>{tr('Version diff')}</h1>
          <p>{tr('Compare two recordings to find improvements and regressions.')}</p>
        </div>
        <button className="btn primary compare-demo" onClick={onDemo}>
          <Play size={15} fill="currentColor" />
          {tr('Compare Demo v1 vs v2')}
        </button>
      </div>
      <div className="slots">
        <Slot dataset={a} slot="baseline" onFile={onFile} onClear={() => setPair(null, b)} />
        <button
          className="icon-btn framed"
          disabled={!a && !b}
          onClick={() => setPair(b, a)}
          title={tr('Swap versions')}
          aria-label={tr('Swap versions')}
        >
          <ArrowLeftRight />
        </button>
        <Slot dataset={b} slot="target" onFile={onFile} onClear={() => setPair(a, null)} />
      </div>
      <div className="comparison-settings">
        <label title={tr('Compare staging and production even when their hostnames differ.')}>
          <input type="checkbox" checked={ignore} onChange={(e) => setIgnore(e.target.checked)} />{' '}
          {tr('Ignore origin')}
        </label>
        <button className="text-btn" onClick={() => setConfig(!config)} aria-expanded={config}>
          <SlidersHorizontal size={14} />
          {tr('Thresholds')}
        </button>
        <span>
          {thresholds.relative}
          {tr('% and')} {thresholds.ms} {tr('ms or')} {thresholds.bytes / 1024} KB
        </span>
      </div>
      {config && (
        <section className="panel thresholds">
          <p>
            {tr(
              'A change must pass both a relative and an absolute threshold for the same metric. A regression in either metric takes priority.',
            )}
          </p>
          <div>
            {(
              [
                ['relative', 'Relative (%)', 1],
                ['ms', 'Duration (ms)', 1],
                ['bytes', 'Transfer (KB)', 1024],
              ] as const
            ).map(([key, label, scale]) => (
              <label key={key}>
                {tr.label(label)}
                <input
                  type="number"
                  className="input"
                  min="0"
                  step="any"
                  value={thresholds[key] / scale}
                  onChange={(e) =>
                    setThresholds({
                      ...thresholds,
                      [key]: Math.max(0, Math.min(1e9, Number(e.target.value))) * scale,
                    })
                  }
                />
              </label>
            ))}
            <button className="text-btn" onClick={() => setThresholds(defaults)}>
              <RotateCcw size={14} /> {tr('Reset')}
            </button>
          </div>
        </section>
      )}
      {a && b ? (
        <Results
          key={a.id + b.id + ignore}
          a={a}
          b={b}
          ignoreOrigin={ignore}
          thresholds={thresholds}
        />
      ) : (
        <section className="panel empty-message empty-diff">
          <GitCompareArrows size={36} className="text-accent" />
          <h2>
            {tr(
              a
                ? 'Add a target recording'
                : b
                  ? 'Add a baseline recording'
                  : 'Choose two HAR recordings',
            )}
          </h2>
          <p>
            {tr(
              'Requests are paired by method and URL first, then by normalized paths. Possible matches are labeled so you can verify them.',
            )}
          </p>
        </section>
      )}
    </div>
  )
}
