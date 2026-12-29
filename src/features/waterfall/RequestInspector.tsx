import { LanguagePicker } from '../../i18n/LanguagePicker'
import { useTranslate } from '../../i18n/useLocale'
import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ChevronDown,
  ChevronUp,
  LockKeyhole,
  Maximize2,
  Minimize2,
  ShieldCheck,
  ShieldAlert,
  X,
} from 'lucide-react'
import { phaseKeys, type NameValue, type NormalizedEntry } from '../../shared/types/har'
import {
  bytes,
  categoryColor,
  categoryShort,
  compression,
  duration,
  entryName,
} from '../../shared/format'
import { CopyButton } from '../../shared/CopyButton'
import { displayedFields } from '../parser/privacyShield'
import { useWorkspace } from '../../app/store/workspace'
import { phaseInfo } from './timeline'
import { safeCurl } from './curl'
import { useInspectorSheet } from './useInspectorSheet'
import { RequestCompare } from './RequestCompare'
import './compare.css'

const tabs = ['Timing', 'Headers', 'Summary', 'Compare'] as const
type InspectorTab = (typeof tabs)[number]
interface Props {
  entry: NormalizedEntry
  baseline?: NormalizedEntry
  rows: NormalizedEntry[]
  previousId?: string
  nextId?: string
  snapshot: boolean
}

function Timing({ entry: e }: { entry: NormalizedEntry }) {
  const tr = useTranslate()

  const total = (
    <div className="timing-total">
      <span>{tr('Total duration')}</span>
      <strong>{duration(e.durationMs)}</strong>
    </div>
  )
  if (e.durationMs <= 0)
    return (
      <section>
        {total}
        <p className="subtle mt-3">{tr('No duration was reported for this request.')}</p>
      </section>
    )

  const phases = phaseKeys.filter((k) => !['other', 'send'].includes(k) || e.phases[k] > 0)
  const dominant = phases.reduce((a, b) => (e.phases[a] >= e.phases[b] ? a : b))
  const share = Math.round((e.phases[dominant] * 100) / e.durationMs)
  return (
    <section className="timing-breakdown">
      {total}
      <div className="phase-stack">
        {phases.map((k) => (
          <i key={k} style={{ background: phaseInfo[k].color, flex: e.phases[k] }} />
        ))}
      </div>
      {phases.map((k) => {
        const fraction = e.phases[k] / e.durationMs
        const { name, color } = phaseInfo[k]
        return (
          <div key={k} className="phase-row">
            <span>
              <i style={{ background: color }} />
              {tr.label(name)}
            </span>
            <span className="phase-track">
              <i style={{ width: 100 * fraction + '%', background: color }} />
            </span>
            <span>{Number(e.phases[k].toFixed(3))} ms</span>
            <span>{(100 * fraction).toFixed(1)}%</span>
          </div>
        )
      })}
      <div className="timing-note">
        <strong className="timing-label">
          {tr.label(phaseInfo[dominant].name)} · {share}
          {tr('% of duration')}
        </strong>
        <div className="timing-lead">
          <i style={{ background: phaseInfo[dominant].color }} />
          {tr.label(phaseInfo[dominant].name)}
          <span>{Number(e.phases[dominant].toFixed(3))} ms</span>
          <strong>{share}%</strong>
        </div>
        <p>{tr.label(phaseInfo[dominant].advice)}</p>
      </div>
    </section>
  )
}

function Pairs({ title, pairs }: { title: string; pairs: NameValue[] }) {
  const tr = useTranslate()

  return (
    <section className="header-list">
      <h3>
        {title} <span>{pairs.length}</span>
      </h3>
      {pairs.length === 0 ? (
        <p className="subtle">{tr('No fields recorded')}</p>
      ) : (
        <dl>
          {pairs.map((h, i) => (
            <div key={i}>
              <dt>{h.name}</dt>
              <dd className={h.redacted ? 'redacted' : ''}>
                {h.redacted && <LockKeyhole size={13} />}
                {h.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

function Summary({ entry: e, url }: { entry: NormalizedEntry; url: string }) {
  const tr = useTranslate()

  const curl = safeCurl(e)
  const info = {
    'Request URL': url,
    Origin: e.origin,
    Method: e.method,
    Status: e.status + ' ' + e.statusText,
    Protocol: e.protocol,
    'MIME type': e.mimeType,
    Transferred: bytes(e.transferSize),
    'Encoded body': bytes(e.encodedSize),
    'Decoded body': bytes(e.decodedSize),
    'Compression savings': compression(e.encodedSize, e.decodedSize),
    'Content encoding': e.contentEncoding || tr('None'),
    'Cache control': e.cacheControl || tr('Not recorded'),
  }
  return (
    <section className="summary-tab">
      <dl>
        {Object.entries(info).map(([label, value]) => (
          <div key={label}>
            <dt>{tr.label(label)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {curl && (
        <>
          <CopyButton label={tr('Copy as cURL')} getText={() => curl} />
          <p className="subtle">
            {tr(
              'Copies a sanitized command for a POSIX shell. Credentials and request bodies are excluded. Review it before running.',
            )}
          </p>
        </>
      )}
    </section>
  )
}

export const RequestInspector = memo(function RequestInspector({
  entry,
  baseline,
  rows,
  previousId,
  nextId,
  snapshot,
}: Props) {
  const tr = useTranslate()

  const [detail, setDetail] = useState<Exclude<InspectorTab, 'Compare'>>('Timing')
  const tab = baseline ? 'Compare' : detail
  const inspect = useWorkspace((s) => s.inspect)
  const onClose = () => inspect(null)
  function selectTab(nextTab: InspectorTab) {
    if (tab === nextTab) return
    if (nextTab === 'Compare') {
      inspect(entry.id, entry.id)
    } else {
      if (baseline) inspect(entry.id)
      setDetail(nextTab)
    }
  }
  const panel = useRef<HTMLElement>(null)
  const { level, toggle: toggleLevel, handle } = useInspectorSheet(panel, onClose)
  const expanded = level === 'expanded'
  const ResizeIcon = expanded ? Minimize2 : Maximize2
  const shield = useWorkspace((s) => s.privacyShieldEnabled)
  const toggle = useWorkspace((s) => s.toggleShield)
  const fields = displayedFields(entry, shield || snapshot)
  const Shield = shield || snapshot ? ShieldCheck : ShieldAlert
  useEffect(() => {
    const focused = document.activeElement
    panel.current?.focus({ preventScroll: true })
    return () => {
      if (focused instanceof HTMLElement && focused.isConnected)
        focused.focus({ preventScroll: true })
    }
  }, [])
  useLayoutEffect(() => {
    if (!panel.current) return
    panel.current.scrollTop = 0
    // Choosing a suggestion unmounts the focused input or button.
    if (document.activeElement === document.body) panel.current.focus({ preventScroll: true })
  }, [entry.id, tab])
  return (
    <>
      <button
        className="inspector-scrim"
        tabIndex={-1}
        aria-label={tr('Dismiss request')}
        onClick={onClose}
      />
      <aside
        className="inspector"
        data-level={level}
        aria-label={tr('Request inspector')}
        tabIndex={-1}
        ref={panel}
      >
        <div className="inspector-top" {...handle}>
          <h2>{tr('Request inspector')}</h2>
          <button
            className="sheet-toggle"
            aria-label={tr(expanded ? 'Collapse request details' : 'Expand request details')}
            aria-expanded={expanded}
            onClick={toggleLevel}
          >
            <ResizeIcon size={16} />
            {tr(expanded ? 'Collapse' : 'Expand')}
          </button>
          <div className="flex items-center gap-1">
            <LanguagePicker />
            <button
              className="icon-btn"
              title={tr('Previous request')}
              aria-label={tr('Previous request')}
              disabled={!previousId}
              onClick={() => previousId && inspect(previousId, baseline?.id)}
            >
              <ChevronUp />
            </button>
            <button
              className="icon-btn"
              title={tr('Next request')}
              aria-label={tr('Next request')}
              disabled={!nextId}
              onClick={() => nextId && inspect(nextId, baseline?.id)}
            >
              <ChevronDown />
            </button>
            <button
              className="icon-btn"
              title={tr('Close inspector (Esc)')}
              aria-label={tr('Close inspector')}
              onClick={onClose}
            >
              <X />
            </button>
          </div>
        </div>
        <div className="inspector-content" data-comparing={baseline ? '' : undefined}>
          {!baseline && (
            <>
              <div className="request-id" aria-live="polite" aria-atomic="true">
                <span style={{ color: categoryColor[entry.resourceCategory] }}>
                  {tr.label(categoryShort[entry.resourceCategory])}
                </span>
                <h3>{entryName(entry)}</h3>
              </div>
              <span className="inspector-url">{fields.url}</span>
              <div className="request-meta">
                <span>{entry.method}</span>
                <strong
                  className={entry.status >= 400 || !entry.status ? 'text-danger' : 'text-teal'}
                >
                  {entry.status || tr('Failed')} {entry.statusText}
                </strong>
                <span>
                  {duration(entry.startTimeMs)} {tr('start')}
                </span>
              </div>
            </>
          )}
          <div
            className="inspector-tabs"
            style={
              {
                '--tab-width': 100 / tabs.length + '%',
                '--tab-offset': tabs.indexOf(tab) * 100 + '%',
              } as CSSProperties
            }
          >
            {tabs.map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => selectTab(t)}>
                {tr(t)}
              </button>
            ))}
          </div>
          {baseline ? (
            <RequestCompare baseline={baseline} entry={entry} rows={rows} />
          ) : tab === 'Timing' ? (
            <Timing entry={entry} />
          ) : tab === 'Summary' ? (
            <Summary entry={entry} url={fields.url} />
          ) : (
            <>
              <button
                className={'inspector-shield ' + (shield || snapshot ? '' : 'off')}
                onClick={toggle}
                disabled={snapshot}
              >
                <Shield size={16} />
                {tr(
                  snapshot
                    ? 'Masked snapshot'
                    : shield
                      ? 'Privacy Shield on'
                      : 'Privacy Shield off',
                )}
              </button>
              <Pairs title={tr('Request headers')} pairs={fields.requestHeaders} />
              <Pairs title={tr('Response headers')} pairs={fields.responseHeaders} />
              {fields.queryString.length > 0 && (
                <Pairs title={tr('Query parameters')} pairs={fields.queryString} />
              )}
            </>
          )}
        </div>
      </aside>
    </>
  )
})
