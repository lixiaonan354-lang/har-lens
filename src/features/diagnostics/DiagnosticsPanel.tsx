import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CodeXml,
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
import { count, bytes, duration } from '../../shared/format'
import { download } from '../../shared/report'
import type { HarDataset } from '../../shared/types/har'
import { weights, repeatPenalty, maxPenalty } from './engine'
import { aiFixContext, diagnosticsJson, diagnosticsMarkdown, impactLabel } from './exporter'
import { categories, severities, type Diagnostics, type Severity } from './types'
import { Profiles, Simulator, FixToggle, TopActions, Roi } from './AdvisorControls'
import { simulate, type Plan, type Projection, type Action } from './simulator'
import { usePlans } from './usePlans'
import './diagnostics.css'
import './advisor.css'

const scoreColor = (score: number) =>
  score >= 85 ? 'var(--color-teal)' : score >= 55 ? 'var(--color-warn)' : 'var(--color-danger)'
const icons = { critical: CircleAlert, warning: TriangleAlert, info: Info }

function Health({ report, projection }: { report: Diagnostics; projection: Projection }) {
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
          {projection.projectedScoreGain > 0 && (
            <circle
              cx={63}
              cy={63}
              r={61}
              stroke="var(--color-teal)"
              fill="none"
              strokeWidth={2.5}
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={projection.projectedScore + ' 100'}
              transform="rotate(-90 63 63)"
            />
          )}
        </svg>
        <div>
          <strong style={{ color: tone }}>{report.score}</strong>
          <span>
            {projection.projectedScoreGain
              ? '→ ' + projection.projectedScore + ' projected'
              : 'out of 100'}
          </span>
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
                <strong>
                  {report.subscores[k]}
                  {projection.projectedSubscores[k] !== report.subscores[k] && (
                    <em> → {projection.projectedSubscores[k]}</em>
                  )}
                </strong>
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
              What-If assumes selected issues are resolved. It recalculates penalties from the
              remaining findings. Estimates count the largest byte saving per request and the
              largest individual time reduction to limit overlap.
            </p>
            <p>
              Text compression assumes 60% less body data. Large images and code can save up to 45%
              and 25% respectively. Caching assumes half of eligible public requests are warm.
              Server and connection fixes halve excess wait and setup time. Verify with a fresh
              recording.
            </p>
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

function ExportPanel({
  dataset,
  plan,
  projection,
}: {
  dataset: HarDataset
  plan: Plan
  projection: Projection
}) {
  const { report } = plan
  const [json, setJson] = useState(false)
  const text = () =>
    json
      ? diagnosticsJson(dataset, report, plan, projection)
      : diagnosticsMarkdown(dataset, report, plan, projection)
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
        <ShieldCheck size={15} /> Reports omit raw headers, queries and bodies. Check paths before
        sharing. AI context omits URLs too.
      </p>
      <div className="export-actions">
        <button
          className="btn primary"
          onClick={() => download('har-lens-diagnostics.' + (json ? 'json' : 'md'), text())}
        >
          <Download size={16} />
          Export {format}
        </button>
        <CopyButton label={'Copy ' + format} getText={text} />
        <CopyButton label="Copy AI Fix Context" getText={() => aiFixContext(plan)} />
      </div>
    </section>
  )
}

function FindingCard({
  action,
  urls,
  expanded,
  toggle,
}: {
  action: Action
  urls: Map<string, string>
  expanded: boolean
  toggle: () => void
}) {
  const {
    finding: f,
    advice,
    estimatedTimeSavedMs,
    estimatedBytesSaved,
    projectedScoreGain,
  } = action
  const isolate = useWorkspace((s) => s.isolate)
  const inspect = useWorkspace((s) => s.inspect)
  const Icon = icons[f.severity]
  return (
    <article id={'issue-' + f.id} className={'panel finding ' + f.severity}>
      <div className="finding-bar">
        <button className="finding-trigger" aria-expanded={expanded} onClick={toggle}>
          <span className="severity">
            <Icon size={15} />
            {f.severity}
          </span>
          <strong>{f.title}</strong>
          <Roi value={advice.priority} />
          <span className="issue-count">
            {count(f.entryIds.length)} {f.entryIds.length === 1 ? 'request' : 'requests'}
          </span>
          <span className="penalty">
            {f.category} −{f.deduction}
          </span>
          <ChevronDown size={17} />
        </button>
        <FixToggle action={action} />
      </div>
      {expanded && (
        <div className="finding-content">
          <div className="advice">
            <h3>{impactLabel(f.impact)}</h3>
            <p>{f.explanation}</p>
            <h4>Recommended fix</h4>
            <p>{f.recommendation}</p>
            <div className="single-savings">
              Est. alone · {bytes(estimatedBytesSaved)} · {duration(estimatedTimeSavedMs)} · +
              {projectedScoreGain} pts
            </div>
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
          <section className="fix-snippet">
            <div>
              <h4>
                <CodeXml size={16} /> Fix snippet <span>{advice.language}</span>
              </h4>
              <CopyButton label="Copy Snippet" getText={() => advice.snippet} />
            </div>
            <p>{advice.context}</p>
            <pre tabIndex={0} aria-label={advice.action}>
              <code>{advice.snippet}</code>
            </pre>
          </section>
        </div>
      )}
    </article>
  )
}

function Findings({ actions, urls }: { actions: Action[]; urls: Map<string, string> }) {
  const [filter, setFilter] = useState<Severity | 'all'>('all')
  const [expanded, setExpanded] = useState<string[]>(() =>
    actions.slice(0, 1).map((a) => a.finding.id),
  )
  const matches = actions.filter(({ finding: f }) => filter === 'all' || f.severity === filter)
  function reveal(id: string) {
    setFilter('all')
    setExpanded([id])
    requestAnimationFrame(() => {
      const panel = document.getElementById('issue-' + id)
      panel?.querySelector<HTMLButtonElement>('.finding-trigger')?.focus({ preventScroll: true })
      panel?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
    })
  }
  return (
    <>
      <TopActions actions={actions} open={reveal} />
      <div className="findings-heading">
        <div className="flex gap-3 items-center">
          <h2>Findings</h2>
          <span className="subtle">Toggle What-If to preview each fix</span>
        </div>
        <div className="chip-set">
          {(['all', ...severities] as const).map((key) => (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key)
                setExpanded(
                  actions
                    .filter((a) => key === 'all' || a.finding.severity === key)
                    .slice(0, 1)
                    .map((a) => a.finding.id),
                )
              }}
            >
              {key}{' '}
              <span>
                {key === 'all'
                  ? actions.length
                  : actions.filter((a) => a.finding.severity === key).length}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="findings">
        {matches.map((a) => {
          const id = a.finding.id
          const on = expanded.includes(id)
          return (
            <FindingCard
              key={id}
              action={a}
              urls={urls}
              expanded={on}
              toggle={() => setExpanded(on ? expanded.filter((x) => x !== id) : [...expanded, id])}
            />
          )
        })}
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
    </>
  )
}

export default function DiagnosticsPanel({ dataset }: { dataset: HarDataset }) {
  const { plans, failed } = usePlans(dataset)
  const audit = useWorkspace((s) => s.audit)
  const urls = useMemo(() => new Map(dataset.entries.map((e) => [e.id, e.url])), [dataset])
  if (failed)
    return (
      <p role="alert" className="empty-message panel">
        Diagnostics could not start. Reopen this tab to retry. Your recording remains in memory.
      </p>
    )
  if (!plans)
    return (
      <p role="status" className="empty-message panel">
        Checking {count(dataset.entries.length)} requests across three profiles…
      </p>
    )
  const plan = plans[audit.sensitivity]
  const projection = simulate(plan, new Set(audit.enabled))
  return (
    <div className="diagnostics">
      <Profiles />
      <div className="diagnostic-summary">
        <Health report={plan.report} projection={projection} />
        <ExportPanel dataset={dataset} plan={plan} projection={projection} />
      </div>
      <Simulator plan={plan} projection={projection} />
      <Findings actions={plan.actions} urls={urls} key={audit.sensitivity} />
    </div>
  )
}
