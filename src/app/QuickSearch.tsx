import { useId, useRef, useState, useEffect } from 'react'
import {
  BookOpen,
  CirclePlay,
  CornerDownLeft,
  FilePlus2,
  Globe,
  Search,
  type LucideIcon,
} from 'lucide-react'
import { useTranslate } from '../i18n/useLocale'
import { Dialog } from '../shared/Dialog'
import { duration, entryName } from '../shared/format'
import { tabs, type WorkspaceTab } from './navigation'
import { useWorkspace } from './store/workspace'

interface Result {
  icon: LucideIcon
  label: string
  detail?: string
  run: () => void
}
interface Props {
  onClose: () => void
  onTab: (tab: WorkspaceTab) => void
  onBrowse: () => void
  onGuide: () => void
  onDemo: () => void
}

export default function QuickSearch({ onClose, onTab, onGuide, onDemo, onBrowse }: Props) {
  const tr = useTranslate()
  const [text, setText] = useState('')
  const [index, setIndex] = useState(0)
  const id = useId()
  const query = text.trim().toLowerCase()
  const data = useWorkspace((s) => s.primaryDataset)
  const box = useRef<HTMLInputElement>(null)
  const actions: Result[] = [
    ...tabs.map(({ title, icon, id }) => ({ label: tr.label(title), icon, run: () => onTab(id) })),
    { label: tr('Open file'), icon: FilePlus2, run: onBrowse },
    { label: tr('Get started'), icon: BookOpen, run: onGuide },
    { label: tr('Load a demo'), icon: CirclePlay, run: onDemo },
  ]
  const results = actions.filter((a) => a.label.toLowerCase().includes(query))
  // Search only displayed fields. Never show raw query strings, headers, or privateFields.
  if (query && data) {
    for (const entry of data.entries) {
      if (results.length >= 10) break
      if (!(entry.domain + entry.pathname).toLowerCase().includes(query)) continue
      results.push({
        label: entryName(entry),
        detail: entry.domain + ' · ' + duration(entry.durationMs),
        icon: Globe,
        run: () => {
          const state = useWorkspace.getState()
          state.clearFilters()
          state.inspect(entry.id)
        },
      })
    }
  }
  const active = Math.max(0, Math.min(index, results.length - 1))
  useEffect(() => {
    box.current?.focus()
  }, [])
  useEffect(() => {
    document.getElementById(id + '-' + active)?.scrollIntoView({ block: 'nearest' })
  }, [active, id, text])
  function select(item: Result | undefined) {
    if (!item) return
    onClose()
    item.run()
  }
  return (
    <Dialog className="command-panel" title={tr('Search')} onClose={onClose}>
      <div className="command-input">
        <Search size={20} />
        <input
          role="combobox"
          aria-label={tr('Find a request or tool')}
          autoComplete="off"
          placeholder={tr('Find a request or tool')}
          value={text}
          ref={box}
          onChange={(e) => {
            setText(e.target.value)
            setIndex(0)
          }}
          aria-expanded
          aria-controls={id}
          aria-activedescendant={results.length ? id + '-' + active : undefined}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || !results.length) return
            if (event.key === 'Enter') {
              event.preventDefault()
              select(results[active])
            }
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault()
              setIndex(
                (active + results.length + (event.key === 'ArrowUp' ? -1 : 1)) % results.length,
              )
            }
          }}
        />
      </div>
      <div role="listbox" id={id} aria-label={tr('Search')} className="command-results">
        {results.map(({ label, icon: Icon, detail }, i) => (
          <button
            role="option"
            id={id + '-' + i}
            tabIndex={-1}
            aria-selected={active === i}
            key={i}
            onClick={() => select(results[i])}
            onMouseMove={() => setIndex(i)}
          >
            <Icon size={18} />
            <span className="truncate">{label}</span>
            {detail && <small className="truncate">{detail}</small>}
            {i === active && <CornerDownLeft size={16} />}
          </button>
        ))}
      </div>
      {!results.length && <p role="status">{tr('No matches')}</p>}
    </Dialog>
  )
}
