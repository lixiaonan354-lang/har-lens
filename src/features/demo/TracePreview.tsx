import { useTranslate } from '../../i18n/useLocale'
import { ArrowUpRight } from 'lucide-react'
import { bytes, categoryColor, categoryShort, duration } from '../../shared/format'
import { summaries } from './metadata'

export function TracePreview({ onOpen }: { onOpen: (id?: string) => void }) {
  const tr = useTranslate()

  const { rows } = summaries.slow
  const timeScale = 5000
  return (
    <section className="trace-preview">
      <div className="preview-heading">
        <h2>{tr('Waterfall preview')}</h2>
        <span>{tr('Slow E-Commerce v1')}</span>
        <button className="text-btn" onClick={() => onOpen()}>
          {tr('Open Waterfall')} <ArrowUpRight size={15} />
        </button>
      </div>
      <div className="trace-table">
        <div className="trace-record trace-columns" aria-hidden="true">
          <span>{tr('Request')}</span>
          <span className="trace-bytes">{tr('Transfer')}</span>
          <div className="trace-axis">
            {[0, 1, 2, 3, 4].map((t) => (
              <span key={t}>
                {t} {tr('s')}
              </span>
            ))}
          </div>
          <span>{tr('Duration')}</span>
        </div>
        {rows.map((row) => (
          <button
            key={row.id}
            className="trace-record"
            onClick={() => onOpen(row.id)}
            title={tr('Inspect {0}', row.name)}
          >
            <span className="trace-name">
              <i style={{ color: categoryColor[row.type] }}>{tr.label(categoryShort[row.type])}</i>
              <span className="truncate">{row.name}</span>
            </span>
            <span className="trace-bytes">{bytes(row.bytes)}</span>
            <span className="trace-rail">
              <span
                style={{
                  marginLeft: (row.start * 100) / timeScale + '%',
                  width: (row.duration * 100) / timeScale + '%',
                }}
              >
                {row.phases.map((ms, i) => (
                  <i key={i} style={{ flex: ms }} />
                ))}
              </span>
            </span>
            <span>{duration(row.duration)}</span>
          </button>
        ))}
      </div>
      <div className="trace-legend">
        <span>{tr('Connection & send')}</span>
        <span>{tr('Waiting')}</span>
        <span>{tr('Download')}</span>
      </div>
    </section>
  )
}
