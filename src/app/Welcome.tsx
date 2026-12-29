import { BookOpen, ArrowRight, FolderOpen, UploadCloud, CirclePlay } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Dialog } from '../shared/Dialog'
import loupe from './loupe.svg'
import type { WorkspaceTab } from './navigation'

const copy: Record<WorkspaceTab, [string, string, string]> = {
  overview: [
    'Your network,',
    'under the lens.',
    'Visualize HAR files, find performance bottlenecks, and compare releases. All in your browser.',
  ],
  waterfall: [
    'Every request,',
    'phase by phase.',
    'Open a HAR file to explore the timing of each connection, from DNS lookup to the last byte.',
  ],
  diagnostics: [
    'Spot the cost of',
    'slow requests.',
    'Open a HAR file to check response times, caching, payload sizes, and failed requests.',
  ],
  diff: [
    'Compare two',
    'page loads.',
    'Start with a baseline HAR recording to track improvements and regressions in your next release.',
  ],
}

export function Welcome({
  tab,
  children,
  onTour,
}: {
  tab: WorkspaceTab
  children: ReactNode
  onTour: () => void
}) {
  const [help, setHelp] = useState(false)
  const [first, second, detail] = copy[tab]
  return (
    <div className="welcome">
      <section className="hero">
        <div className="hero-text">
          <h1>
            {first}
            <br />
            <span>{second}</span>
          </h1>
          <p>{detail}</p>
          <div className="welcome-actions">
            <button className="btn tour-btn" onClick={onTour}>
              <CirclePlay size={17} /> Start showcase tour
            </button>
            <button className="help-link" onClick={() => setHelp(true)}>
              <BookOpen size={16} /> How to export a HAR <ArrowRight size={15} />
            </button>
          </div>
        </div>
        <img src={loupe} alt="" width="650" height="342" className="hero-loupe" />
      </section>
      {children}
      {help && (
        <Dialog title="Export a HAR recording" onClose={() => setHelp(false)}>
          <ol className="steps">
            <li>Open the page you want to measure in Chrome or Edge.</li>
            <li>
              Open DevTools with <kbd>F12</kbd> or <kbd>⌥ ⌘ I</kbd> and choose{' '}
              <strong>Network</strong>.
            </li>
            <li>Clear the log, reload the page, then wait for the requests to finish.</li>
            <li>
              Click <strong>Export HAR (sanitized)</strong> in the Network toolbar and save the
              file. In Firefox, right-click the request list and choose{' '}
              <strong>Save All As HAR</strong>.
            </li>
          </ol>
          <p className="subtle">
            HAR files may contain personal data. Review the recording before sharing it with anyone.
          </p>
        </Dialog>
      )}
    </div>
  )
}

export function DropPrompt({ onBrowse }: { onBrowse: () => void }) {
  return (
    <section className="dropzone">
      <div className="upload-icon">
        <UploadCloud size={31} />
      </div>
      <div className="drop-copy">
        <h2>Drop your HAR file here</h2>
        <p>Supports .har and .json files</p>
      </div>
      <button className="btn secondary" onClick={onBrowse}>
        <FolderOpen size={17} /> Browse files
      </button>
    </section>
  )
}
