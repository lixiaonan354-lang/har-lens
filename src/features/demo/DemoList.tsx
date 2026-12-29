import { ArrowUpRight, Layers3, ShoppingBag, Zap } from 'lucide-react'
import { demos, type DemoPreset } from './presets'
import { count } from '../../shared/format'

const icons = { slow: ShoppingBag, fast: Zap, stress: Layers3 }

export function DemoList({
  onSelect,
  compact = false,
}: {
  onSelect: (demo: DemoPreset) => void
  compact?: boolean
}) {
  return (
    <div className={compact ? 'demo-list compact' : 'demo-list'}>
      {demos.map((d) => {
        const Icon = icons[d.id]
        return (
          <button className={'demo-card ' + d.id} key={d.id} onClick={() => onSelect(d)}>
            <span className="demo-icon">
              <Icon size={21} />
            </span>
            <span>
              <strong>{d.name}</strong>
              <span className="demo-detail">
                {d.id === 'stress' ? d.description : count(d.count) + ' requests'}
              </span>
            </span>
            <ArrowUpRight className="demo-arrow" size={17} />
          </button>
        )
      })}
    </div>
  )
}
