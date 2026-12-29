import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  CircleHelp,
  Download,
  Info,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { useWorkspace } from '../../app/store/workspace'
import { CopyButton } from '../../shared/CopyButton'
import { Dialog } from '../../shared/Dialog'
import { count } from '../../shared/format'
import { download } from '../../shared/report'
import type { HarDataset } from '../../shared/types/har'
import { diagnose, weights, repeatPenalty, maxPenalty } from './engine'
import { diagnosticsJson, diagnosticsMarkdown, impactLabel } from './exporter'
import { categories, severities, type Diagnostics, type Finding, type Severity } from './types'
import './diagnostics.css'

const scoreColor = (score: number) =>
  score >= 85 ? 'var(--color-teal)' : score >= 55 ? 'var(--color-warn)' : 'var(--color-danger)'
const icons = { critical: CircleAlert, warning: TriangleAlert, info: Info }

function Health({ report }: { report: Diagnostics }) {
  const [help, setHelp] = useState(false)
  const tone = scoreColor(report.score)
  return (
    <section className="panel health">
      <div className="score-meter">
        <svg viewBox="0 0 126 126" aria-hidden="true">
          <circle cx={63} cy={63} r={55} fill="none" stroke="#2d2d3a" strokeWidth={9} />
          {report.score !== 0 && (
            <circle
              cx={63}
              cy={63}
              r={55}
              fill="none"
              stroke={tone}
              strokeWidth={9}
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={report.score + ' 100'}
              transform="rotate(-90 63 63)"
            />
          )}
        </svg>
        <div>
          <strong style={{ color: tone }}>{report.score}</strong>
          <span>out of 100</span>
        </div>
      </div>
      <div className="score-details">
        <div className="flex justify-between items-center gap-2">
          <h2>Health score</h2>
          <button className="text-btn" onClick={() => setHelp(true)}>
            <CircleHelp size={14} /> How it works
          </button>
        </div>
        <div className="subscores">
          {categories.map((k) => (
            <div key={k}>
              <div>
                {k}
                <strong>{report.subscores[k]}</strong>
              </div>
              <span>
                <i
                  style={{
                    width: report.subscores[k] + '%',
                    background: scoreColor(report.subscores[k]),
                  }}
                />
              </span>
            </div>
          ))}
        </div>
      </div>
      {help && (
        <Dialog title="How scoring works" onClose={() => setHelp(false)}>
          <div className="score-help">
            <p>
              Each category starts at 100. Its score cannot drop below zero. The overall score is
              the rounded average of all four categories.
            </p>
            <p>
              For each finding, subtract the base penalty below, plus {repeatPenalty} points for
              each additional affected request, up to {maxPenalty} extra points.
            </p>
            {severities.map((k) => (
              <div className="flex justify-between capitalize" key={k}>
                <strong>{k}</strong>−{weights[k]} points
              </div>
            ))}
            <p>
              Rules run against the full recording. This is a HAR Lens heuristic. It does not
              measure Core Web Vitals or the time a user sees the page render.
            </p>
          </div>
        </Dialog>
      )}
    </section>
  )
}

function ExportPanel({ dataset, report }: { dataset: HarDataset; report: Diagnostics }) {
  const [json, setJson] = useState(false)
  const text = () =>
    json ? diagnosticsJson(dataset, report) : diagnosticsMarkdown(dataset, report)
  const format = json ? 'JSON' : 'Markdown'
  return (
    <section className="panel export-options">
      <div className="panel-heading">
        <h2>Export report</h2>
        <div className="segmented">
          <button aria-pressed={!json} onClick={() => setJson(false)}>
            Markdown
          </button>
          <button aria-pressed={json} onClick={() => setJson(true)}>
            JSON
          </button>
        </div>
      </div>
      <p className="subtle">
        <ShieldCheck size={15} /> No headers, query values or bodies. Review paths before sharing.
      </p>
      <div className="flex gap-3 flex-wrap">
        <button
          className="btn primary"
          onClick={() => download('har-lens-diagnostics.' + (json ? 'json' : 'md'), text())}
        >
          <Download size={16} />
          Export {format}
        </button>
        <CopyButton label={'Copy ' + format} getText={text} />
      </div>
    </section>
  )
}

function FindingCard({
  finding: f,
  urls,
  initial,
}: {
  finding: Finding
  urls: Map<string, string>
  initial: boolean
}) {
  const [expanded, setExpanded] = useState(initial)
  const isolate = useWorkspace((s) => s.isolate)
  const inspect = useWorkspace((s) => s.inspect)
  const Icon = icons[f.severity]
  return (
    <article className={'panel finding ' + f.severity}>
      <button
        className="finding-trigger"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <span className="severity">
          <Icon size={15} />
          {f.severity}
        </span>
        <strong>{f.title}</strong>
        <span className="issue-count">
          {count(f.entryIds.length)} {f.entryIds.length === 1 ? 'request' : 'requests'}
        </span>
        <span className="penalty">
          {f.category} −{f.deduction}
        </span>
        <ChevronDown size={17} />
      </button>
      {expanded && (
        <div className="finding-content">
          <div className="advice">
            <h3>{impactLabel(f.impact)}</h3>
            <p>{f.explanation}</p>
            <h4>Recommended fix</h4>
            <p>{f.recommendation}</p>
          </div>
          <div className="issue-entries">
            <h4>Affected requests</h4>
            {f.entryIds.slice(0, 4).map((id) => (
              <button
                key={id}
                title={urls.get(id)}
                onClick={() => {
                  isolate(f.entryIds)
                  inspect(id)
                }}
              >
                <span>#{id}</span>
                <span className="truncate">{urls.get(id)}</span>
              </button>
            ))}
            {f.entryIds.length > 4 && (
              <div className="subtle">+ {count(f.entryIds.length - 4)} more</div>
            )}
            <button className="text-btn" onClick={() => isolate(f.entryIds)}>
              Inspect in Waterfall <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </article>
  )
}

export default function DiagnosticsPanel({ dataset }: { dataset: HarDataset }) {
  const report = useMemo(() => diagnose(dataset), [dataset])
  const urls = useMemo(() => new Map(dataset.entries.map((e) => [e.id, e.url])), [dataset])
  const [filter, setFilter] = useState<Severity | 'all'>('all')
  const matches = report.findings.filter((f) => filter === 'all' || f.severity === filter)
  return (
    <div className="diagnostics">
      <div className="diagnostic-summary">
        <Health report={report} />
        <ExportPanel dataset={dataset} report={report} />
      </div>
      <div className="findings-heading">
        <div className="flex gap-3 items-center">
          <h2>Findings</h2>
          <span className="subtle">
            {report.ruleCount} rules · {count(dataset.entries.length)} requests
          </span>
        </div>
        <div className="chip-set">
          {(['all', ...severities] as const).map((key) => (
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {key}{' '}
              <span>
                {key === 'all'
                  ? report.findings.length
                  : report.findings.filter((f) => f.severity === key).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="findings">
        {matches.map((f, i) => (
          <FindingCard key={filter + f.id} finding={f} urls={urls} initial={i === 0} />
        ))}
        {matches.length === 0 && (
          <div className="empty-message panel">
            <CheckCircle2 size={30} className="text-teal" />
            <h2>{filter === 'all' ? 'No issues flagged' : 'No ' + filter + ' findings'}</h2>
            <p className="subtle">
              These checks cover recorded network behavior. Rendering and JavaScript execution need
              separate profiling.
            </p>
            {filter !== 'all' && (
              <button className="btn secondary" onClick={() => setFilter('all')}>
                Show all findings
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
