import { ChevronDown, Play, ShieldCheck, ShieldOff, Compass } from 'lucide-react'
import { tabs, type WorkspaceTab } from './navigation'

interface AppHeaderProps {
  tab: WorkspaceTab
  onTab: (tab: WorkspaceTab) => void
  shield: boolean
  onToggle: () => void
  onDemo: () => void
  onTour: () => void
}

export function AppHeader({ tab, onTab, shield, onToggle, onDemo, onTour }: AppHeaderProps) {
  const Shield = shield ? ShieldCheck : ShieldOff
  return (
    <header className="app-header">
      <div className="header-inner">
        <button className="brand" onClick={() => onTab('overview')} aria-label="HAR Lens home">
          <img
            alt=""
            src={document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ?? './lens.svg'}
            width="35"
            height="35"
          />
          HAR Lens
        </button>
        <nav aria-label="Workspace">
          {tabs.map(({ id, title, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => onTab(id)}
            >
              <Icon size={17} />
              {title}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          <button
            className="header-tour"
            onClick={onTour}
            title="Interactive showcase tour"
            aria-label="Showcase tour"
          >
            <Compass size={17} />
            <span>Tour</span>
          </button>
          <button
            className="shield"
            role="switch"
            aria-label="Privacy Shield"
            aria-checked={shield}
            onClick={onToggle}
            title={shield ? 'Sensitive fields are masked' : 'Sensitive fields are visible'}
          >
            <Shield size={17} />
            <span>Privacy Shield</span>
            <i />
          </button>
          <button className="btn primary demo-btn" onClick={onDemo}>
            <Play size={15} fill="currentColor" /> Load Demo <ChevronDown size={15} />
          </button>
        </div>
      </div>
    </header>
  )
}
