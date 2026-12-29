import { useTranslate } from '../../i18n/useLocale'
import { ArrowUpRight, FlaskConical, RotateCcw, Zap, SlidersHorizontal } from 'lucide-react'
import { useWorkspace } from '../../app/store/workspace'
import { bytes, duration } from '../../shared/format'
import { priorities, type Priority } from './advisor'
import { profiles, sensitivities } from './rules/profiles'
import { quickWins, type Action, type Plan, type Projection } from './simulator'

export function Profiles({ compact = false }: { compact?: boolean }) {
  const tr = useTranslate()

  const audit = useWorkspace((s) => s.audit)
  const set = useWorkspace((s) => s.setAudit)
  const budget = profiles[audit.sensitivity]
  return (
    <div className="audit-profiles">
      {!compact && (
        <strong>
          <SlidersHorizontal size={15} />
          {tr('Sensitivity')}
        </strong>
      )}
      <div className="segmented" role="group" aria-label={tr('Sensitivity')}>
        {sensitivities.map((mode) => (
          <button
            key={mode}
            aria-pressed={audit.sensitivity === mode}
            onClick={() => set({ ...audit, sensitivity: mode })}
          >
            {tr(mode)}
          </button>
        ))}
      </div>
      {!compact && (
        <p className="subtle">
          <span>
            TTFB <b>{budget.waitMs} ms</b>
          </span>
          <span>
            {tr('Images')} <b>{budget.imageKiB} KiB</b>
          </span>
          <span>
            JS &amp; CSS <b>{budget.bundleKiB} KiB</b>
          </span>
          <span>
            {tr('Handshake')} <b>{budget.handshakeMs} ms</b>
          </span>
        </p>
      )}
    </div>
  )
}

export function Roi({ value }: { value: Priority }) {
  const tr = useTranslate()
  return <span className={'roi roi-' + priorities.indexOf(value)}>{tr(value)}</span>
}

export function FixToggle({ action }: { action: Action }) {
  const tr = useTranslate()

  const audit = useWorkspace((s) => s.audit)
  const set = useWorkspace((s) => s.setAudit)
  const { id, title } = action.finding
  const on = audit.enabled.includes(id)
  return (
    <button
      type="button"
      className="fix-toggle"
      aria-label={tr('What-If') + ' · ' + tr.label(title)}
      role="switch"
      aria-checked={on}
      onClick={() =>
        set({
          ...audit,
          enabled: on ? audit.enabled.filter((x) => x !== id) : [...audit.enabled, id],
        })
      }
    >
      <span>{tr('What-If')}</span>
      <i />
    </button>
  )
}

export function Simulator({ plan, projection: s }: { plan: Plan; projection: Projection }) {
  const tr = useTranslate()

  const audit = useWorkspace((state) => state.audit)
  const set = useWorkspace((state) => state.setAudit)
  const wins = quickWins(plan)
  const allOn = wins.every((id) => audit.enabled.includes(id))
  return (
    <section
      className={'panel simulation' + (s.selected.length ? ' previewing' : '')}
      aria-label={tr('What-If simulator')}
    >
      <div className="sim-title">
        <h2>
          <FlaskConical size={18} /> {tr('What-If')}
        </h2>
        <span className="subtle">
          {s.selected.length} {tr('of')} {plan.actions.length} {tr('selected')}
        </span>
      </div>
      <div className="sim-values" aria-live="polite" aria-atomic="true">
        <div>
          <span>{tr('Projected health score')}</span>
          <strong data-projected-score>{s.projectedScore}</strong>
          <small>
            {s.projectedScoreGain ? '+' + s.projectedScoreGain + ' ' + tr('pts') : '/ 100'}
          </small>
        </div>
        <div>
          <span>{tr('Est. transfer saved')}</span>
          <strong>{bytes(s.estimatedBytesSaved)}</strong>
        </div>
        <div>
          <span>{tr('Est. load time saved')}</span>
          <strong>{duration(s.estimatedTimeSavedMs)}</strong>
        </div>
      </div>
      <div className="sim-actions">
        <button
          className="btn secondary"
          disabled={allOn}
          onClick={() => set({ ...audit, enabled: [...new Set([...audit.enabled, ...wins])] })}
        >
          <Zap size={15} /> {tr('Apply All Quick Wins')}
        </button>
        <button
          className="text-btn"
          disabled={!audit.enabled.length}
          onClick={() => set({ ...audit, enabled: [] })}
        >
          <RotateCcw size={13} /> {tr('Reset Simulation')}
        </button>
      </div>
    </section>
  )
}

export function TopActions({ actions, open }: { actions: Action[]; open: (id: string) => void }) {
  const tr = useTranslate()

  if (!actions.length) return null
  return (
    <section className="actions-strip" aria-label={tr('Fix-first action plan')}>
      <h2>
        {tr(actions.length >= 3 ? 'Top 3 fixes' : 'Fix first')}{' '}
        <span className="subtle">{tr('Ranked by return on effort')}</span>
      </h2>
      <div>
        {actions
          .slice(0, 3)
          .map(
            (
              {
                finding: f,
                advice: a,
                estimatedBytesSaved: size,
                estimatedTimeSavedMs: ms,
                projectedScoreGain: gain,
              },
              i,
            ) => (
              <button
                className="panel action-link"
                key={f.id}
                onClick={() => open(f.id)}
                aria-controls={'issue-' + f.id}
              >
                <span className="rank">0{i + 1}</span>
                <span className="action-detail">
                  <strong>{tr.label(a.action)}</strong>
                  <span>
                    <Roi value={a.priority} />
                    {size ? bytes(size) : ms ? duration(ms) : '+' + gain + ' ' + tr('pts')}
                  </span>
                </span>
                <ArrowUpRight size={16} />
              </button>
            ),
          )}
      </div>
    </section>
  )
}
