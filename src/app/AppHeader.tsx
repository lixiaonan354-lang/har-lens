import { LanguagePicker } from '../i18n/LanguagePicker'
import { useTranslate } from '../i18n/useLocale'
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
  const tr = useTranslate()

  const Shield = shield ? ShieldCheck : ShieldOff
  return (
    <header className="app-header">
      <div className="header-inner">
        <button
          className="brand"
          onClick={() => onTab('overview')}
          aria-label={tr('HAR Lens home')}
        >
          <img
            alt=""
            src={document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.href ?? './lens.svg'}
            width="35"
            height="35"
          />
          HAR Lens
        </button>
        <nav aria-label={tr('Workspace')}>
          {tabs.map(({ id, title, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => onTab(id)}
            >
              <Icon size={17} />
              {tr.label(title)}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          <LanguagePicker />
          <button
            className="header-tour"
            onClick={onTour}
            title={tr('Interactive showcase tour')}
            aria-label={tr('Showcase tour')}
          >
            <Compass size={17} />
            <span>{tr('Tour')}</span>
          </button>
          <button
            className="shield"
            role="switch"
            aria-label={tr('Privacy Shield')}
            aria-checked={shield}
            onClick={onToggle}
            title={tr(shield ? 'Sensitive fields are masked' : 'Sensitive fields are visible')}
          >
            <Shield size={17} />
            <span>{tr('Privacy Shield')}</span>
            <i />
          </button>
          <button className="btn primary demo-btn" aria-label={tr('Load Demo')} onClick={onDemo}>
            <Play size={15} fill="currentColor" />
            <span>{tr('Load Demo')}</span>
            <ChevronDown size={15} />
          </button>
        </div>
      </div>
    </header>
  )
}
