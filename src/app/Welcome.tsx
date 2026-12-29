import { useTranslate } from '../i18n/useLocale'
import { BookOpen, FolderOpen, CirclePlay, GitCompareArrows } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Dialog } from '../shared/Dialog'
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
  onOpen,
  onCompare,
  onBrowse,
}: {
  tab: WorkspaceTab
  children: ReactNode
  onTour: () => void
  onOpen: (id?: string) => void
  onCompare: () => void
  onBrowse: () => void
}) {
  const tr = useTranslate()

  const [help, setHelp] = useState(false)
  const apple = /Mac|iPad|iPhone/.test(navigator.platform)
  return (
    <div className="welcome">
      <div className="library-title">
        <h1>{tr.label(titles[tab])}</h1>
        <div className="welcome-actions">
          <button className="help-link" onClick={() => setHelp(true)}>
            <BookOpen size={16} /> {tr('How to export a HAR')}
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
      {help && (
        <Dialog title={tr('Export a HAR recording')} onClose={() => setHelp(false)}>
          <ol className="steps">
            <li>{tr('Open the page in Chrome, Edge or Safari on your computer.')}</li>
            <li>
              {tr('Open developer tools with')} <kbd>F12</kbd> {tr('or')} <kbd>⌥ ⌘ I</kbd>{' '}
              {tr('and choose')} <strong>{tr('Network')}</strong>
              {tr.language === 'zh-CN' ? '。' : '.'}
            </li>
            <li>{tr('Clear the log, reload the page, then wait for the requests to finish.')}</li>
            <li>
              {tr('Choose')} <strong>{tr('Export HAR (sanitized)')}</strong>{' '}
              {tr('in Chrome or Edge, or')} <strong>{tr('Export')}</strong>{' '}
              {tr('in Safari. In Firefox, right-click the request list and choose')}{' '}
              <strong>{tr('Save All As HAR')}</strong>
              {tr.language === 'zh-CN' ? '。' : '.'}
            </li>
          </ol>
          <p className="subtle">
            {tr(
              'On iPhone or iPad, save the recording in Files and tap Browse files. Check for personal details before sharing a HAR.',
            )}
          </p>
        </Dialog>
      )}
    </div>
  )
}
