import { useTranslate, useDocumentLanguage } from '../i18n/useLocale'
import { OfflineAccess } from './OfflineAccess'
import { Suspense, useDeferredValue, useEffect, useEffectEvent, useRef, useState } from 'react'
import { lazyTool } from '../shared/lazyTool'
import { useShowcase } from './useShowcase'
import { Shortcuts } from './Shortcuts'
import { demos } from '../features/demo/presets'
import { samplePair, type OpenSample } from '../features/demo/metadata'
import { LockKeyhole, ArrowUpRight, Keyboard } from 'lucide-react'
import { AppHeader } from './AppHeader'
import { Welcome } from './Welcome'
import { useWorkspace } from './store/workspace'
import { Workspace } from './Workspace'
import { useImport } from '../features/parser/useImport'
import { ImportStatus, Sessions } from '../features/parser/Intake'
import { DemoList } from '../features/demo/DemoList'
import { Dialog } from '../shared/Dialog'
import './workspace.css'

const VersionDiff = lazyTool(() => import('../features/diff/VersionDiff'))
const ImportGuide = lazyTool(
  () => import('../features/guide/ImportGuide'),
  (props) => props.onClose(),
)
const Showcase = lazyTool(
  () => import('./Showcase'),
  (props) => props.exit(),
)

// Avoid flashing a second dialog or wiping out a chart during a fast code split.
function Loading({ onClose }: { onClose?: () => void }) {
  const tr = useTranslate()
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 350)
    return () => window.clearTimeout(timer)
  }, [])
  if (!visible) return null
  if (onClose)
    return (
      <Dialog title={tr('Opening guide…')} onClose={onClose}>
        {null}
      </Dialog>
    )
  return (
    <p role="status" className="tool-loading">
      {tr('Opening tool…')}
    </p>
  )
}

export function App() {
  useDocumentLanguage()
  const tr = useTranslate()

  const [showGuide, setShowGuide] = useState(false)
  const visibleGuide = useDeferredValue(showGuide)
  const [help, setHelp] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const [demosOpen, setDemosOpen] = useState(false)
  const [hover, setHover] = useState(false)
  const dataset = useWorkspace((s) => s.primaryDataset)
  const tab = useWorkspace((s) => s.activeTab)
  const visibleTab = useDeferredValue(tab)
  const comparing = useWorkspace((s) => s.pinnedEntryId !== null)
  const navigate = useWorkspace((s) => s.navigate)
  const shield = useWorkspace((s) => s.privacyShieldEnabled)
  const toggle = useWorkspace((s) => s.toggleShield)
  const remember = useWorkspace((s) => s.remember)
  const setRemember = useWorkspace((s) => s.setRemember)
  const intake = useImport()
  const browse = () => fileInput.current?.click()
  const guide = useShowcase(intake)
  const openSample: OpenSample = async (demo, selection) => {
    // Preview links start in the library. Set their destination before the
    // worker returns so the deferred tab never mounts an unused dashboard.
    navigate('waterfall')
    if ((await intake.loadDemo(demo)) && selection)
      useWorkspace.getState().inspect(selection.id, selection.pinnedId)
  }
  function compareSamples() {
    navigate('diff')
    return intake.compareDemo()
  }
  const launch = useEffectEvent(() => {
    const args = new URLSearchParams(window.location.search)
    if (args.get('guide') === '1') {
      setShowGuide(true)
      return
    }
    if (args.get('tour') === '1') {
      void guide.start()
      return
    }
    const preset = args.get('demo')
    if (preset === 'compare') {
      openSample(demos[0], samplePair(demos[0]))
      return
    }
    if (preset === 'diff') {
      void compareSamples()
      return
    }
    const data = demos.find((d) => d.id === preset)
    if (data) {
      if (data.id === 'stress') navigate('waterfall')
      void intake.loadDemo(data)
    }
  })
  useEffect(() => {
    const handle = window.setTimeout(() => launch(), 0)
    const shortcuts = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open], .app-shell[data-open]')) return
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'o') {
        event.preventDefault()
        fileInput.current?.click()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable=true]')
      )
        return
      if (event.key === '?') {
        event.preventDefault()
        setHelp(true)
      }
      if (event.key === '/') {
        const input = document.getElementById('request-search')
        if (input instanceof HTMLInputElement) {
          event.preventDefault()
          input.focus()
          input.select()
        }
      }
    }
    window.addEventListener('keydown', shortcuts)
    return () => {
      window.clearTimeout(handle)
      window.removeEventListener('keydown', shortcuts)
    }
  }, [])
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [visibleTab, dataset?.id])

  return (
    <>
      <AppHeader
        tab={tab}
        showingTour={!!guide.tour && !guide.tour.stress}
        comparing={comparing && visibleTab === 'waterfall'}
        onTab={navigate}
        shield={shield}
        onToggle={toggle}
        onDemo={() => setDemosOpen(true)}
        onTour={guide.tour ? () => guide.go(1) : guide.start}
        onShortcuts={() => setHelp(true)}
        onGuide={() => setShowGuide(true)}
        onBrowse={browse}
      >
        <main
          aria-busy={visibleTab !== tab}
          className={hover ? 'dragging' : ''}
          onDragOver={(e) => {
            e.preventDefault()
            if (tab !== 'diff' && e.dataTransfer.types.includes('Files')) setHover(true)
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHover(false)
          }}
          onDrop={(e) => {
            e.preventDefault()
            setHover(false)
            if (e.dataTransfer.files.length > 1)
              intake.setError('Please drop one recording at a time.')
            else if (e.dataTransfer.files[0]) intake.loadFile(e.dataTransfer.files[0])
          }}
        >
          <input
            ref={fileInput}
            type="file"
            hidden
            aria-label={tr('Import recording')}
            accept=".har,.json,application/json,application/octet-stream"
            onChange={(e) => {
              if (e.target.files?.[0]) intake.loadFile(e.target.files[0])
              e.target.value = ''
            }}
          />
          <ImportStatus
            progress={intake.progress}
            error={intake.error}
            onCancel={intake.cancel}
            onDismiss={() => intake.setError('')}
          />
          {demosOpen && (
            <Dialog title={tr('Load a demo')} onClose={() => setDemosOpen(false)}>
              <p className="subtle mt-2 mb-5">
                {tr('Try a synthetic recording using the same local parser as your files.')}
              </p>
              <DemoList
                compact
                onSelect={(demo) => {
                  setDemosOpen(false)
                  intake.loadDemo(demo)
                }}
              />
            </Dialog>
          )}
          {tab !== visibleTab && <Loading />}
          <Suspense
            fallback={
              <div className="empty-message" role="status">
                {tr('Opening workspace…')}
              </div>
            }
          >
            {visibleTab === 'diff' ? (
              <VersionDiff onDemo={intake.compareDemo} onFile={intake.loadFile} />
            ) : dataset ? (
              <div className="workspace">
                <Workspace dataset={dataset} tab={visibleTab} onBrowse={browse} />
              </div>
            ) : (
              <Welcome
                tab={visibleTab}
                onTour={guide.start}
                onGuide={() => setShowGuide(true)}
                onOpen={openSample}
                onCompare={compareSamples}
                onBrowse={browse}
              >
                <DemoList onSelect={intake.loadDemo} />
              </Welcome>
            )}
          </Suspense>
          <div className={dataset || tab === 'diff' ? 'workspace' : 'welcome'}>
            <Sessions onRestore={intake.restore} onError={intake.setError} />
          </div>
        </main>
        {guide.tour && (
          <Suspense fallback={null}>
            <Showcase tour={guide.tour} go={guide.go} exit={guide.exit} stress={guide.stress} />
          </Suspense>
        )}
        {help && (
          <Shortcuts
            close={() => setHelp(false)}
            openGuide={() => {
              setHelp(false)
              setShowGuide(true)
            }}
          />
        )}
        {showGuide && !visibleGuide && <Loading onClose={() => setShowGuide(false)} />}
        <Suspense fallback={null}>
          {showGuide && visibleGuide && (
            <ImportGuide
              onClose={() => setShowGuide(false)}
              onFile={(file) => intake.loadFile(file, 'overview')}
            />
          )}
        </Suspense>
        <footer className="site-footer">
          <span>
            <LockKeyhole size={14} /> {tr('Your data stays on this device')}
          </span>
          <div className="footer-tools">
            <label
              title={tr(
                'Keep up to five masked snapshots of imported files in this browser. Demo recordings are never saved.',
              )}
            >
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />{' '}
              {tr('Save masked history')}
            </label>
            {import.meta.env.PROD && import.meta.env.MODE !== 'standalone' && <OfflineAccess />}
            <button
              title={tr('Keyboard shortcuts (?)')}
              aria-label={tr('Keyboard shortcuts')}
              onClick={() => setHelp(true)}
            >
              <Keyboard size={16} />
              {tr('Shortcuts')}
            </button>
            <a
              href="https://github.com/lixiaonan354-lang/har-lens"
              target="_blank"
              rel="noreferrer"
            >
              GitHub <ArrowUpRight size={14} />
            </a>
          </div>
        </footer>
      </AppHeader>
    </>
  )
}
