import { useTranslate } from '../i18n/useLocale'
import { BookOpen, Plus, CirclePlay, GitCompareArrows } from 'lucide-react'
import type { ReactNode } from 'react'
import { TracePreview } from '../features/demo/TracePreview'
import type { DemoPreset } from '../features/demo/presets'
import type { WorkspaceTab } from './navigation'

const titles: Record<WorkspaceTab, string> = {
  overview: 'Network recordings',
  waterfall: 'Request waterfall',
  diagnostics: 'Performance diagnostics',
  diff: 'Compare recordings',
}

function OpenFolder() {
  return (
    <svg width="82" height="72" viewBox="0 0 82 72" fill="none" className="open-folder" aria-hidden>
      <path
        d="M8 26V19.5A5.5 5.5 0 0 1 13.5 14H29C34 14 34 20 40 20H66A6 6 0 0 1 72 26V54A8 8 0 0 1 64 62H16A8 8 0 0 1 8 54Z"
        fill="#535353"
        stroke="#9b9b9b"
        strokeWidth="1.3"
      />
      <g className="folder-doc">
        <rect
          x="23"
          y="12"
          width="37"
          height="48"
          rx="5"
          fill="#a6a6a6"
          stroke="#d8d8d8"
          transform="rotate(-12 41 36)"
        />
        <rect
          x="25"
          y="9"
          width="37"
          height="48"
          rx="5"
          fill="#f5f5f5"
          transform="rotate(10 43 33)"
        />
        <path d="m36 17 11 2m-7 4 14 2" stroke="#9a9a9a" strokeWidth="2.6" strokeLinecap="round" />
      </g>
      <g className="folder-lid">
        <path
          d="M7.5 34A5 5 0 0 1 12.5 29H70A5 5 0 0 1 75 34.5L71.2 55.5A8 8 0 0 1 63.2 62H17A8 8 0 0 1 9.2 55Z"
          fill="#494949"
          stroke="#d6d6d6"
          strokeWidth="1.5"
        />
        <path
          d="M41 39v13m-5.5-5L41 52.5 46.5 47"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
}

export function Welcome({
  tab,
  children,
  onTour,
  onGuide,
  onOpen,
  onCompare,
  onBrowse,
}: {
  tab: WorkspaceTab
  children: ReactNode
  onTour: () => void
  onGuide: () => void
  onOpen: (demo: DemoPreset, id?: string) => void
  onCompare: () => void
  onBrowse: () => void
}) {
  const tr = useTranslate()
  const apple = /Mac|iPad|iPhone/.test(navigator.platform)
  return (
    <div className="welcome">
      <div className="library-title">
        <h1>{tr.label(titles[tab])}</h1>
        <button className="tour-btn" title={tr('Interactive showcase tour')} onClick={onTour}>
          <CirclePlay size={17} /> {tr('Start showcase tour')}
        </button>
      </div>
      <div className="library-body">
        <section className="dropzone">
          <OpenFolder />
          <h2>
            <span className="drop-title">{tr('Drop your HAR file here')}</span>
            <span className="touch-title">{tr('Open a HAR file')}</span>
          </h2>
          <p>{tr('No upload. Files stay on this device.')}</p>
          <div className="welcome-actions">
            <button className="btn primary" onClick={onBrowse}>
              <Plus size={18} /> {tr('Browse files')} <kbd>{apple ? '⌘ O' : 'Ctrl O'}</kbd>
            </button>
            <button className="help-link" onClick={onGuide} aria-haspopup="dialog">
              <BookOpen size={17} /> {tr('New to HAR?')}
            </button>
          </div>
        </section>
        <section className="samples">
          <div className="samples-head">
            <h2>{tr('Sample recordings')}</h2>
            <button className="compare-shortcut" onClick={onCompare}>
              <GitCompareArrows size={16} /> {tr('Compare v1 and v2')}
            </button>
          </div>
          {children}
        </section>
      </div>
      <TracePreview onOpen={onOpen} />
    </div>
  )
}
