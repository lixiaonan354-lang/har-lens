import { ArrowUpRight } from 'lucide-react'
import { bytes, categoryColor, categoryShort, duration } from '../../shared/format'
import { summaries } from './metadata'

export function TracePreview({ onOpen }: { onOpen: (id?: string) => void }) {
  const { rows } = summaries.slow
  const timeScale = 5000
  return (
    <section className="trace-preview">
      <div className="preview-heading">
        <h2>Waterfall preview</h2>
        <span>Slow E-Commerce v1</span>
        <button className="text-btn" onClick={() => onOpen()}>
          Open Waterfall <ArrowUpRight size={15} />
        </button>
      </div>
      <div className="trace-table">
        <div className="trace-record trace-columns" aria-hidden="true">
          <span>Request</span>
          <span className="trace-bytes">Transfer</span>
          <div className="trace-axis">
            {[0, 1, 2, 3, 4].map((t) => (
              <span key={t}>{t} s</span>
            ))}
          </div>
          <span>Duration</span>
        </div>
        {rows.map((row) => (
          <button
            key={row.id}
            className="trace-record"
            onClick={() => onOpen(row.id)}
            title={'Inspect ' + row.name}
          >
            <span className="trace-name">
              <i style={{ color: categoryColor[row.type] }}>{categoryShort[row.type]}</i>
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
        <span>Connection &amp; send</span>
        <span>Waiting</span>
        <span>Download</span>
      </div>
    </section>
  )
}
