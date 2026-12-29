import { useTranslate } from '../../i18n/useLocale'
import { ArrowUpRight, Columns2 } from 'lucide-react'
import { bytes, categoryColor, categoryShort, duration } from '../../shared/format'
import { useState } from 'react'
import { demos, type DemoPreset } from './presets'
import { summaries, samplePair, type OpenSample } from './metadata'

export function TracePreview({ onOpen }: { onOpen: OpenSample }) {
  const tr = useTranslate()

  const [demo, choose] = useState<DemoPreset>(demos[0])
  const { rows, totalSpanMs } = summaries[demo.id]
  const seconds = Math.ceil(totalSpanMs / 500) / 10
  const timeScale = seconds * 5000
  return (
    <section className="trace-preview">
      <div className="preview-heading">
        <h2>{tr('Waterfall preview')}</h2>
        <div className="trace-select" role="group" aria-label={tr('Sample recordings')}>
          {demos.map((d, i) => (
            <button
              key={d.id}
              title={tr.label(d.name)}
              aria-label={tr('Preview {0}', (d.id === 'stress' ? '10k · ' : '') + tr.label(d.name))}
              aria-pressed={d === demo}
              onClick={() => choose(d)}
            >
              {['v1', 'v2', '10k'][i]}
            </button>
          ))}
        </div>
        <button className="text-btn" aria-label={tr('Open Waterfall')} onClick={() => onOpen(demo)}>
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
                {Number((t * seconds).toFixed(1))} {tr('s')}
              </span>
            ))}
          </div>
          <span>{tr('Duration')}</span>
        </div>
        {rows.map((row, index) => (
          <button
            key={index}
            className="trace-record"
            onClick={() => onOpen(demo, { id: row.id })}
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
        <button className="compare-shortcut" onClick={() => onOpen(demo, samplePair(demo))}>
          <Columns2 size={15} /> {tr('Compare requests')}
        </button>
      </div>
    </section>
  )
}
