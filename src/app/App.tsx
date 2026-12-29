import { useState } from 'react'
import { LockKeyhole, ArrowUpRight } from 'lucide-react'
import { AppHeader } from './AppHeader'
import { Welcome, DropPrompt } from './Welcome'
import type { WorkspaceTab } from './navigation'

export function App() {
  const [tab, setTab] = useState<WorkspaceTab>('overview')
  const [shield, setShield] = useState(true)
  const [notice, setNotice] = useState('')
  return (
    <>
      <AppHeader
        tab={tab}
        onTab={setTab}
        shield={shield}
        onToggle={() => setShield(!shield)}
        onDemo={() => setNotice('Demo recordings will be available with the dashboard.')}
      />
      <main>
        <Welcome tab={tab}>
          <DropPrompt
            onBrowse={() =>
              setNotice('Local import will be available when the parser is connected.')
            }
          />
          <p role="status" className="subtle mt-5 text-center">
            {notice}
          </p>
        </Welcome>
      </main>
      <footer className="site-footer">
        <span>
          <LockKeyhole size={14} /> Your data stays on this device
        </span>
        <a href="https://github.com/lixiaonan354-lang/har-lens" target="_blank" rel="noreferrer">
          GitHub <ArrowUpRight size={14} />
        </a>
      </footer>
    </>
  )
}
