import { useSheet } from './useSheet'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, LockKeyhole, ShieldCheck, ShieldAlert, X } from 'lucide-react'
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

const tabs = ['Timing', 'Headers', 'Summary'] as const
type InspectorTab = (typeof tabs)[number]
interface Props {
  entry: NormalizedEntry
  onClose: () => void
  previous?: () => void
  next?: () => void
  snapshot: boolean
}

function Timing({ entry: e }: { entry: NormalizedEntry }) {
  const phases = phaseKeys.filter((k) => !['other', 'send'].includes(k) || e.phases[k] > 0)
  const dominant = phases.reduce((a, b) => (e.phases[a] >= e.phases[b] ? a : b))
  return (
    <section>
      <div className="timing-total">
        <span>Total duration</span>
        <strong>{duration(e.durationMs)}</strong>
      </div>
      <div className="phase-stack">
        {phases.map((k) => (
          <i key={k} style={{ background: phaseInfo[k].color, flex: e.phases[k] }} />
        ))}
      </div>
      {phases.map((k) => {
        const fraction = e.durationMs ? e.phases[k] / e.durationMs : 0
        const { name, color } = phaseInfo[k]
        return (
          <div key={k} className="phase-row">
            <span>
              <i style={{ background: color }} />
              {name}
            </span>
            <span className="phase-track">
              <i style={{ width: 100 * fraction + '%', background: color }} />
            </span>
            <span>{Number(e.phases[k].toFixed(3))} ms</span>
            <span>{(100 * fraction).toFixed(1)}%</span>
          </div>
        )
      })}
      {e.durationMs > 0 ? (
        <div className="timing-note">
          <strong>
            {phaseInfo[dominant].name} · {Math.round((e.phases[dominant] * 100) / e.durationMs)}% of
            duration
          </strong>
          <p>{phaseInfo[dominant].advice}</p>
        </div>
      ) : (
        <p className="subtle">No duration was reported for this request.</p>
      )}
    </section>
  )
}

function Pairs({ title, pairs }: { title: string; pairs: NameValue[] }) {
  return (
    <section className="header-list">
      <h3>
        {title} <span>{pairs.length}</span>
      </h3>
      {pairs.length === 0 ? (
        <p className="subtle">No fields recorded</p>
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
    'Content encoding': e.contentEncoding || 'None',
    'Cache control': e.cacheControl || 'Not recorded',
  }
  return (
    <section className="summary-tab">
      <dl>
        {Object.entries(info).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {curl && (
        <>
          <CopyButton label="Copy as cURL" getText={() => curl} />
          <p className="subtle">
            Copies a sanitized command for a POSIX shell. Credentials and request bodies are
            excluded. Review it before running.
          </p>
        </>
      )}
    </section>
  )
}

export function RequestInspector({ entry, onClose, previous, next, snapshot }: Props) {
  const [tab, setTab] = useState<InspectorTab>('Timing')
  const panel = useRef<HTMLElement>(null)
  const sheet = useSheet(panel, onClose)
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
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [entry.id])
  return (
    <>
      <button
        className="inspector-scrim"
        tabIndex={-1}
        aria-label="Dismiss request"
        onClick={onClose}
      />
      <aside className="inspector" aria-label="Request inspector" tabIndex={-1} ref={panel}>
        <div className="inspector-top" {...sheet}>
          <h2>Request inspector</h2>
          <div className="flex items-center gap-1">
            <button
              className="icon-btn"
              title="Previous request"
              aria-label="Previous request"
              disabled={!previous}
              onClick={previous}
            >
              <ChevronUp />
            </button>
            <button
              className="icon-btn"
              title="Next request"
              aria-label="Next request"
              disabled={!next}
              onClick={next}
            >
              <ChevronDown />
            </button>
            <button
              className="icon-btn"
              title="Close inspector (Esc)"
              aria-label="Close inspector"
              onClick={onClose}
            >
              <X />
            </button>
          </div>
        </div>
        <div className="inspector-content">
          <div className="request-id">
            <span style={{ color: categoryColor[entry.resourceCategory] }}>
              {categoryShort[entry.resourceCategory]}
            </span>
            <h3>{entryName(entry)}</h3>
          </div>
          <span className="inspector-url">{fields.url}</span>
          <div className="request-meta">
            <span>{entry.method}</span>
            <strong className={entry.status >= 400 || !entry.status ? 'text-danger' : 'text-teal'}>
              {entry.status || 'Failed'} {entry.statusText}
            </strong>
            <span>{duration(entry.startTimeMs)} start</span>
          </div>
          <div className="inspector-tabs">
            {tabs.map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>
          {tab === 'Timing' ? (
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
                {snapshot ? 'Masked snapshot' : shield ? 'Privacy Shield on' : 'Privacy Shield off'}
              </button>
              <Pairs title="Request headers" pairs={fields.requestHeaders} />
              <Pairs title="Response headers" pairs={fields.responseHeaders} />
              {fields.queryString.length > 0 && (
                <Pairs title="Query parameters" pairs={fields.queryString} />
              )}
            </>
          )}
        </div>
      </aside>
    </>
  )
}
