import { useTranslate } from '../../i18n/useLocale'
import { ChevronRight, ShoppingBag, Zap, Layers } from 'lucide-react'
import { demos, type DemoPreset } from './presets'
import { count, bytes, duration } from '../../shared/format'
import { summaries } from './metadata'

export function DemoList({
  onSelect,
  compact = false,
}: {
  onSelect: (demo: DemoPreset) => void
  compact?: boolean
}) {
  const tr = useTranslate()

  return (
    <div className={compact ? 'demo-list compact' : 'demo-list'}>
      {demos.map((d) => {
        const Icon = { slow: ShoppingBag, fast: Zap, stress: Layers }[d.id]
        const { totalSpanMs, totalTransferBytes, bars } = summaries[d.id]
        return (
          <button className={'demo-card ' + d.id} key={d.id} onClick={() => onSelect(d)}>
            <i className="sample-icon">
              <Icon size={20} />
            </i>
            <span>
              <strong>{tr.label(d.name)}</strong>
              <span className="demo-detail">
                {count(d.count)} {tr('requests ·')} {bytes(totalTransferBytes)} ·{' '}
                {duration(totalSpanMs)}
              </span>
            </span>
            <svg className="sample-spark" viewBox="0 0 91 26" aria-hidden="true">
              {bars.map((height, i) => (
                <rect key={i} x={i * 4} y={26 - height} width={2.6} rx={1} height={height} />
              ))}
            </svg>
            <ChevronRight className="demo-arrow" size={16} />
          </button>
        )
      })}
    </div>
  )
}
