import { useTranslate } from '../i18n/useLocale'
import { BookOpen, FolderOpen, CirclePlay, GitCompareArrows } from 'lucide-react'
import type { ReactNode } from 'react'
import { TracePreview } from '../features/demo/TracePreview'
import recording from './recording.svg'
import type { WorkspaceTab } from './navigation'

const titles: Record<WorkspaceTab, string> = {
  overview: 'Network recordings',
  waterfall: 'Request waterfall',
  diagnostics: 'Performance diagnostics',
  diff: 'Compare recordings',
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
  onOpen: (id?: string) => void
  onCompare: () => void
  onBrowse: () => void
}) {
  const tr = useTranslate()

  const apple = /Mac|iPad|iPhone/.test(navigator.platform)
  return (
    <div className="welcome">
      <div className="library-title">
        <h1>{tr.label(titles[tab])}</h1>
        <div className="welcome-actions">
          <button className="help-link" onClick={onGuide} aria-haspopup="dialog">
            <BookOpen size={16} /> {tr('New to HAR?')}
          </button>
          <button className="tour-btn" title={tr('Interactive showcase tour')} onClick={onTour}>
            <CirclePlay size={16} /> {tr('Start showcase tour')}
          </button>
        </div>
      </div>
      <div className="library-body">
        <section className="dropzone">
          <img src={recording} alt="" width={126} height={101} draggable={false} />
          <h2>
            <span className="drop-title">{tr('Drop your HAR file here')}</span>
            <span className="touch-title">{tr('Open a HAR file')}</span>
          </h2>
          <p>{tr('Open a .har or .json recording locally.')}</p>
          <button className="btn primary" onClick={onBrowse}>
            <FolderOpen size={17} /> {tr('Browse files')} <kbd>{apple ? '⌘ O' : 'Ctrl O'}</kbd>
          </button>
        </section>
        <section className="samples">
          <h2>{tr('Sample recordings')}</h2>
          {children}
          <button className="compare-shortcut" onClick={onCompare}>
            <GitCompareArrows size={16} /> {tr('Compare v1 and v2')}
          </button>
        </section>
      </div>
      <TracePreview onOpen={onOpen} />
    </div>
  )
}
