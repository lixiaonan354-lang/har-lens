import { LanguagePicker } from '../i18n/LanguagePicker'
import { useTranslate } from '../i18n/useLocale'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Download, Layers3, X } from 'lucide-react'
import { count, duration } from '../shared/format'
import type { TourState } from './useShowcase'
import { TourAdvisor } from './TourAdvisor'
import './showcase.css'

interface Props {
  tour: TourState
  go: (step: number) => void
  exit: (finished?: boolean) => void
  stress: () => void
}
interface Rect {
  left: number
  top: number
  width: number
  height: number
  unavailable: boolean
}
const selectors = ['.record-title', '.inspector .inspector-content', '.health', '.diff-kpis']
const titles = [
  'Parse locally, mask sensitive data',
  'Follow the slowest phase',
  'See what to fix first',
  'Find a regression in a faster release',
]

function useSpotlight(step: number) {
  const [rect, setRect] = useState<Rect | null>(null)
  useLayoutEffect(() => {
    let frame = 0
    const selector = selectors[step] ?? '.metrics'
    let node: HTMLElement | null = null
    const card = document.querySelector<HTMLElement>('.tour-card')
    const measure = () => {
      if (!node?.isConnected) return
      const box = node.getBoundingClientRect()
      const ceiling = card?.getBoundingClientRect()
      const left = Math.max(6, box.left - 8)
      const top = Math.max(6, box.top - 8)
      const overlaps = ceiling && box.right + 12 > ceiling.left && left - 12 < ceiling.right
      const limit = overlaps ? ceiling.top - 14 : window.innerHeight - 6
      setRect({
        unavailable: node.hasAttribute('data-tool-unavailable'),
        left,
        top,
        width: Math.max(1, Math.min(box.right + 8, window.innerWidth - 6) - left),
        height: Math.max(12, Math.min(box.bottom + 8, limit) - top),
      })
    }
    const measureSoon = () => {
      if (!node) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const resize = new ResizeObserver(measureSoon)
    const locate = () => {
      const target = document.querySelector<HTMLElement>(selector + ', [data-tool-unavailable]')
      if (!target) return
      observer.disconnect()
      node = target
      if (step !== 1) {
        const offset = step === 3 && window.innerHeight > 800 ? 120 : 70
        const y = window.scrollY + target.getBoundingClientRect().top
        if (window.innerWidth < 960 || window.innerHeight < 780 || step === 3)
          window.scrollTo({ top: Math.max(0, y - offset), behavior: 'instant' })
      }
      resize.observe(target)
      if (card) resize.observe(card)
      measureSoon()
    }
    // Lazy chunks can mount after a scroll or resize. Only stop looking when the anchor exists.
    const observer = new MutationObserver(locate)
    const start = requestAnimationFrame(() => {
      observer.observe(document.body, { childList: true, subtree: true })
      locate()
    })
    window.addEventListener('resize', measureSoon)
    window.addEventListener('scroll', measureSoon, true)
    card?.addEventListener('animationend', measureSoon)
    return () => {
      cancelAnimationFrame(start)
      cancelAnimationFrame(frame)
      observer.disconnect()
      resize.disconnect()
      window.removeEventListener('resize', measureSoon)
      window.removeEventListener('scroll', measureSoon, true)
      card?.removeEventListener('animationend', measureSoon)
    }
  }, [step])
  return rect
}

function Step({ tour, go, exit, stress }: Props) {
  const tr = useTranslate()

  const { step, baseline } = tour
  const ref = useRef<HTMLDialogElement>(null)
  const rect = useSpotlight(step)
  const info = baseline.summary
  const descriptions = [
    tr(
      '{0} requests parsed in {1}. Privacy Shield masked {2} sensitive fields. The file stayed in this browser.',
      count(info.totalRequests),
      duration(Math.round(info.parseTimeMs * 10) / 10),
      info.protectedCount,
    ),
    tr(
      'Waiting for the first byte took 1,620 ms on the recommendations API. The green segment separates server wait from download time.',
    ),
    tr('Change sensitivity, switch on What-If and copy a fix generated from the server headers.'),
    tr(
      'The reviews API waited 184 ms longer despite a faster page load. Expand a matched pair or export a Markdown table for a pull request.',
    ),
  ]
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  const isLast = step === 3
  return (
    <dialog
      className="tour-layer"
      aria-label={tr('Interactive showcase tour')}
      ref={ref}
      onCancel={() => exit()}
    >
      {rect && (
        <div
          className="tour-spotlight"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
        />
      )}
      <article className={'tour-card step-' + step}>
        <div className="tour-top">
          <span>
            {tr('SHOWCASE ·')} {step + 1} / 4
          </span>
          <div>
            {titles.map((t, i) => (
              <i key={t} className={i <= step ? 'active' : ''} />
            ))}
          </div>
          <LanguagePicker />
          <button aria-label={tr('Exit tour')} className="icon-btn" onClick={() => exit()}>
            <X />
          </button>
        </div>
        <h2>{tr.label(titles[step] ?? '')}</h2>
        <p>{rect?.unavailable ? tr('Couldn’t load this tool') : descriptions[step]}</p>
        {step === 2 && !rect?.unavailable && <TourAdvisor dataset={baseline} />}
        {step === 1 && !rect?.unavailable && (
          <button className="text-btn extra" onClick={stress}>
            <Layers3 size={15} />
            {tr('Try 10,000 requests')}
          </button>
        )}
        {isLast && !rect?.unavailable && (
          <button
            className="text-btn extra"
            disabled={!rect}
            onClick={() => {
              const download = document.querySelector<HTMLButtonElement>('[data-export-diff]')
              if (download) {
                download.click()
                setSaved(true)
              }
            }}
          >
            <Download size={15} />
            {tr(saved ? 'Exported · Download again' : 'Export Diff Markdown')}
          </button>
        )}
        <div className="tour-actions">
          {step === 0 ? (
            <button className="text-btn" onClick={() => exit()}>
              {tr('Skip tour')}
            </button>
          ) : (
            <button className="text-btn" onClick={() => go(step - 1)}>
              <ArrowLeft size={14} />
              {tr('Back')}
            </button>
          )}
          <button
            className="btn primary"
            onClick={() => (isLast ? exit(true) : go(step + 1))}
            disabled={!rect}
          >
            {tr(isLast ? 'Finish' : 'Next')}
            <ArrowRight size={15} />
          </button>
        </div>
      </article>
    </dialog>
  )
}

export default function Showcase(props: Props) {
  const tr = useTranslate()

  const { tour, exit, go } = props
  useEffect(() => {
    if (!tour.stress) return
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.inspector,dialog[open]')) exit()
    }
    document.addEventListener('keydown', handle, true)
    return () => document.removeEventListener('keydown', handle, true)
  }, [tour.stress, exit])
  if (tour.stress)
    return (
      <aside className="tour-stress" aria-label={tr('Interactive showcase tour')}>
        <span>{tr('Scroll or sort 10,000 requests')}</span>
        <button className="text-btn" onClick={() => go(1)}>
          {tr('Back')}
        </button>
        <button className="btn primary" onClick={() => go(2)}>
          {tr('Next')} <ArrowRight size={14} />
        </button>
        <button aria-label={tr('Exit tour')} className="icon-btn" onClick={() => exit()}>
          <X />
        </button>
      </aside>
    )
  return <Step key={tour.step} {...props} />
}
