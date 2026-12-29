import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { lazyTool } from '../shared/lazyTool'
import {
  BookOpen,
  CirclePlay,
  Compass,
  Keyboard,
  PanelLeft,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShieldOff,
  Languages,
  MoveVertical,
  RotateCcw,
} from 'lucide-react'
import { LanguagePicker } from '../i18n/LanguagePicker'
import { useTranslate } from '../i18n/useLocale'
import { Dialog } from '../shared/Dialog'
import { WorkspaceTabs } from './WorkspaceTabs'
import { useTabOrder } from './useTabOrder'
import { useSidebar } from './useSidebar'
import { tabs, type WorkspaceTab } from './navigation'

const QuickSearch = lazyTool(
  () => import('./QuickSearch'),
  (props) => props.onClose(),
)
interface AppHeaderProps {
  tab: WorkspaceTab
  showingTour: boolean
  comparing: boolean
  onTab: (tab: WorkspaceTab) => void
  shield: boolean
  onToggle: () => void
  onDemo: () => void
  onTour: () => void
  onGuide: () => void
  onShortcuts: () => void
  onBrowse: () => void
  children: ReactNode
}

function readMotion() {
  try {
    return localStorage.getItem('har-lens.reduce-motion') === 'true'
  } catch {
    return false
  }
}

export function AppHeader({
  tab,
  showingTour,
  comparing,
  onTab,
  shield,
  onToggle,
  onDemo,
  onTour,
  onGuide,
  onShortcuts,
  onBrowse,
  children,
}: AppHeaderProps) {
  const tr = useTranslate()
  const { frame, rail, stage, opener, pinned, open, wide, toggle, close } = useSidebar()
  const { order, reorder, restore } = useTabOrder()
  const [panel, setPanel] = useState<'settings' | 'search' | null>(null)
  const [reduce, setReduce] = useState(readMotion)
  useEffect(() => {
    document.documentElement.toggleAttribute('data-reduce-motion', reduce)
    try {
      if (reduce) localStorage.setItem('har-lens.reduce-motion', 'true')
      else localStorage.removeItem('har-lens.reduce-motion')
    } catch {
      /* Session-only preference. */
    }
  }, [reduce])
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== 'k') return
      if (document.querySelector('dialog[open],.inspector')) return
      e.preventDefault()
      setPanel('search')
    }
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])
  const Shield = shield ? ShieldCheck : ShieldOff
  const active = tr.label(tabs.find((t) => t.id === tab)?.title ?? '')
  const controls = {
    tab,
    onTab: (value: WorkspaceTab) => {
      close()
      onTab(value)
    },
    order,
    reorder,
  }
  function action(run: () => void) {
    return () => {
      close()
      run()
    }
  }
  const show = () => setPanel('search')
  const hide = () => {
    setPanel(null)
    close()
  }
  return (
    <div
      className="app-shell"
      data-pinned={pinned ? '' : undefined}
      data-open={open ? '' : undefined}
      ref={frame}
    >
      <aside
        id="menu"
        tabIndex={-1}
        className="rail"
        ref={rail}
        inert={!open && !pinned}
        aria-hidden={!open && !pinned}
        role={open ? 'dialog' : undefined}
        aria-modal={open || undefined}
        aria-label={tr('Workspace')}
      >
        <div className="rail-top">
          <button
            className="brand"
            aria-label={tr('HAR Lens home')}
            onClick={action(() => onTab('overview'))}
          >
            HAR Lens
          </button>
          <button
            className="icon-btn hide-menu"
            onClick={toggle}
            aria-label={tr(open ? 'Close menu' : 'Hide sidebar')}
          >
            <PanelLeft />
          </button>
        </div>
        <div className="rail-scroll">
          <div className="rail-label">
            <span>{tr('Workspace')}</span>
          </div>
          <div className="rail-hint">{tr('Hold to reorder')}</div>
          <WorkspaceTabs {...controls} />
          <div className="rail-tools">
            <div className="rail-label">{tr('More')}</div>
            <button onClick={action(onGuide)}>
              <BookOpen />
              {tr('Get started')}
            </button>
            <button onClick={action(onDemo)}>
              <CirclePlay />
              {tr('Sample recordings')}
            </button>
            <button onClick={action(onTour)}>
              <Compass />
              {tr('Interactive showcase tour')}
            </button>
            <button onClick={action(onShortcuts)}>
              <Keyboard />
              {tr('Shortcuts')}
            </button>
          </div>
        </div>
        <div className="rail-footer">
          <button
            aria-label={tr('Settings')}
            title={tr('Settings')}
            onClick={() => setPanel('settings')}
          >
            <Settings />
          </button>
          <button className="rail-search" title={tr('Find a request or tool')} onClick={show}>
            <Search />
            {tr('Search')}
          </button>
          <button aria-label={tr('Open file')} title={tr('Open file')} onClick={action(onBrowse)}>
            <Plus />
          </button>
        </div>
      </aside>
      <div
        ref={stage}
        className="stage"
        inert={open}
        data-tour={showingTour ? '' : undefined}
        data-comparing={comparing ? '' : undefined}
      >
        <header className="app-header">
          <div className="header-inner">
            {!pinned && (
              <button
                ref={opener}
                className="menu-trigger"
                onClick={toggle}
                aria-controls="menu"
                aria-expanded={open}
                aria-label={tr(wide ? 'Show sidebar' : 'Open menu')}
              >
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path
                    d="M4 8.5H20M4 15.5H16"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
            {pinned ? (
              <span className="current-tool">{active}</span>
            ) : (
              <button className="brand" onClick={() => onTab('overview')}>
                HAR Lens
              </button>
            )}
            <div className="header-actions">
              <LanguagePicker />
              <button
                className="header-tour"
                onClick={onTour}
                title={tr('Interactive showcase tour')}
                aria-label={tr('Showcase tour')}
              >
                <Compass size={19} />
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
                <Shield size={19} />
                <span>{tr('Privacy Shield')}</span>
                <i />
              </button>
              <button
                className="demo-btn"
                aria-label={tr('Load Demo')}
                title={tr('Load Demo')}
                onClick={onDemo}
              >
                <CirclePlay size={19} />
                <span>{tr('Load Demo')}</span>
              </button>
            </div>
          </div>
        </header>
        {children}
      </div>
      {!pinned && <WorkspaceTabs {...controls} dock inactive={open} />}
      {open && (
        <button
          className="outside-menu"
          tabIndex={-1}
          onClick={close}
          aria-label={tr('Close menu')}
        />
      )}
      {panel === 'settings' && (
        <Dialog title={tr('Settings')} onClose={() => setPanel(null)} className="preferences">
          <div className="preferences-row">
            <Languages size={20} />
            <span>{tr('Language')}</span>
            <LanguagePicker />
          </div>
          <button
            className="preferences-row"
            onClick={onToggle}
            role="switch"
            aria-checked={shield}
          >
            <Shield size={20} />
            <span>
              {tr('Privacy Shield')}
              <small>{tr('Masked fields are hidden in this browser.')}</small>
            </span>
            <i className="option-switch" />
          </button>
          <button
            className="preferences-row"
            onClick={() => setReduce(!reduce)}
            role="switch"
            aria-checked={reduce}
          >
            <MoveVertical size={20} />
            <span>
              {tr('Reduce motion')}
              <small>{tr('Keep using system accessibility settings.')}</small>
            </span>
            <i className="option-switch" />
          </button>
          <button
            className="preferences-row"
            onClick={() => {
              restore()
              setPanel(null)
            }}
          >
            <RotateCcw size={20} />
            {tr('Reset tab order')}
          </button>
        </Dialog>
      )}
      {panel === 'search' && (
        <Suspense fallback={null}>
          <QuickSearch
            onClose={hide}
            onTab={onTab}
            onBrowse={onBrowse}
            onGuide={onGuide}
            onDemo={onDemo}
          />
        </Suspense>
      )}
    </div>
  )
}
