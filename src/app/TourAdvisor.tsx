import { useTranslate } from '../i18n/useLocale'
import { useWorkspace } from './store/workspace'
import { Profiles, FixToggle } from '../features/diagnostics/AdvisorControls'
import { usePlans } from '../features/diagnostics/usePlans'
import { simulate } from '../features/diagnostics/simulator'
import { CopyButton } from '../shared/CopyButton'
import { bytes, duration } from '../shared/format'
import type { HarDataset } from '../shared/types/har'

export function TourAdvisor({ dataset }: { dataset: HarDataset }) {
  const tr = useTranslate()

  const audit = useWorkspace((s) => s.audit)
  const { plans } = usePlans(dataset)
  const plan = plans?.[audit.sensitivity]
  const fix = plan?.actions.find((a) => a.finding.id === 'missing-compression')
  if (!plan || !fix) return <p>{tr('Preparing the example…')}</p>
  const projection = simulate(plan, new Set(audit.enabled))
  return (
    <div className="tour-advisor">
      <Profiles compact />
      <div className="tour-fix">
        <strong>
          {fix.advice.language} {tr('compression')}
        </strong>
        <FixToggle action={fix} />
      </div>
      <p aria-live="polite">
        {tr(
          'Score {0} → {1} · {2} · {3} est. saved',
          plan.report.score,
          projection.projectedScore,
          bytes(projection.estimatedBytesSaved),
          duration(projection.estimatedTimeSavedMs),
        )}
      </p>
      <CopyButton label={tr('Copy Fix Snippet')} getText={() => fix.advice.snippet} />
    </div>
  )
}
