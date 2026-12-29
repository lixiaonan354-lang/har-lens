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
  const [help, setHelp] = useState(false)
  const apple = /Mac|iPad|iPhone/.test(navigator.platform)
  return (
    <div className="welcome">
      <div className="library-title">
        <h1>{titles[tab]}</h1>
        <div className="welcome-actions">
          <button className="help-link" onClick={() => setHelp(true)}>
            <BookOpen size={16} /> How to export a HAR
          </button>
          <button className="tour-btn" title="Interactive showcase tour" onClick={onTour}>
            <CirclePlay size={16} /> Start showcase tour
          </button>
        </div>
      </div>
      <div className="library-body">
        <section className="dropzone">
          <img src={recording} alt="" width={126} height={101} draggable={false} />
          <h2>
            <span className="drop-title">Drop your HAR file here</span>
            <span className="touch-title">Open a HAR file</span>
          </h2>
          <p>Open a .har or .json recording locally.</p>
          <button className="btn primary" onClick={onBrowse}>
            <FolderOpen size={17} /> Browse files <kbd>{apple ? '⌘ O' : 'Ctrl O'}</kbd>
          </button>
        </section>
        <section className="samples">
          <h2>Sample recordings</h2>
          {children}
          <button className="compare-shortcut" onClick={onCompare}>
            <GitCompareArrows size={16} /> Compare v1 and v2
          </button>
        </section>
      </div>
      <TracePreview onOpen={onOpen} />
      {help && (
        <Dialog title="Export a HAR recording" onClose={() => setHelp(false)}>
          <ol className="steps">
            <li>Open the page in Chrome, Edge or Safari on your computer.</li>
            <li>
              Open developer tools with <kbd>F12</kbd> or <kbd>⌥ ⌘ I</kbd> and choose{' '}
              <strong>Network</strong>.
            </li>
            <li>Clear the log, reload the page, then wait for the requests to finish.</li>
            <li>
              Choose <strong>Export HAR (sanitized)</strong> in Chrome or Edge, or{' '}
              <strong>Export</strong> in Safari. In Firefox, right-click the request list and choose{' '}
              <strong>Save All As HAR</strong>.
            </li>
          </ol>
          <p className="subtle">
            On iPhone or iPad, save the recording in Files and tap Browse files. Check for personal
            details before sharing a HAR.
          </p>
        </Dialog>
      )}
    </div>
  )
}
