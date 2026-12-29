import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, Download, Plus, Info, ShieldCheck } from 'lucide-react'
import { LanguagePicker } from '../../i18n/LanguagePicker'
import { useTranslate } from '../../i18n/useLocale'
import { Dialog } from '../../shared/Dialog'
import { download } from '../../shared/report'
import { Figure } from './Figure'
import {
  browsers,
  devices,
  captureSteps,
  openSteps,
  lesson,
  likelyBrowser,
  likelyDevice,
  type Bilingual,
} from './lesson'
import { practiceArchive, practiceName } from './practice'
import './guide.css'

interface GuideProps {
  onClose: () => void
  onFile: (file: File) => void
}

export default function ImportGuide({ onClose, onFile }: GuideProps) {
  const tr = useTranslate()
  const t: Bilingual = (en, zh) => (tr.language === 'zh-CN' ? zh : en)
  const [browser, setBrowser] = useState(() => likelyBrowser(navigator.userAgent))
  const [device, setDevice] = useState(() =>
    likelyDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints),
  )
  const [capture, setCapture] = useState(() => device === 'Windows' || device === 'Mac')
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [practice, setPractice] = useState(false)
  const steps = capture ? captureSteps : openSteps
  const step = steps[index]!
  const recording = step !== 'find' && step !== 'open'
  const current = lesson(step, browser, device, t)
  const picker = useRef<HTMLInputElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const finger = useRef<{ x: number; y: number } | null>(null)
  const last = step === 'open'
  const TipIcon = last || step === 'export' ? ShieldCheck : Info
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
  }, [step])
  function start(needFile: boolean) {
    setCapture(needFile)
    setDirection(needFile ? -1 : 1)
    setIndex(0)
  }
  function move(by: number) {
    if (index + by < 0 || index + by >= steps.length) return
    setDirection(by)
    setIndex(index + by)
  }
  const downloadLabel = practice
    ? t('Download the practice HAR again', '重新下载练习文件')
    : t('Download a practice HAR', '下载练习文件')
  const progress = t(
    'Step ' + (index + 1) + ' of ' + steps.length,
    '第 ' + (index + 1) + ' / ' + steps.length + ' 步',
  )
  return (
    <Dialog
      title={t('Your first HAR', '新手图解')}
      className="import-guide"
      onClose={onClose}
      tools={<LanguagePicker />}
      onKeyDown={(e) => {
        if (!(e.target instanceof Element) || e.target.closest('dialog') !== e.currentTarget) return
        if (e.target instanceof HTMLSelectElement || e.metaKey || e.ctrlKey || e.altKey) return
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault()
          move(e.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div className="guide-content">
        <div className="guide-scroll" ref={scroll}>
          <div className="guide-paths" role="group" aria-label={t('Starting point', '学习起点')}>
            <button aria-pressed={capture} onClick={() => start(true)}>
              {t('I need a HAR', '还没有文件')}
            </button>
            <button aria-pressed={!capture} onClick={() => start(false)}>
              {t('I have a file', '已有文件')}
            </button>
          </div>
          <div className="guide-progress">
            <span>{progress}</span>
            {!last && (
              <div className="lesson-picker">
                <select
                  value={recording ? browser : device}
                  aria-label={recording ? t('Desktop browser', '电脑浏览器') : t('Device', '设备')}
                  onChange={(e) => {
                    const value = e.target.value
                    if (recording) {
                      setBrowser(browsers.find((b) => b === value) ?? browsers[0])
                      if (value === 'Safari (Mac)' && device === 'Windows') setDevice('Mac')
                    } else setDevice(devices.find((d) => d === value) ?? devices[0])
                  }}
                >
                  {(recording ? browsers : devices).map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </div>
            )}
          </div>
          <div
            className="guide-page"
            key={step}
            data-direction={direction > 0 ? 'forward' : 'back'}
            onTouchStart={(e) => {
              const f = e.touches[0]
              finger.current = f && e.touches.length === 1 ? { x: f.clientX, y: f.clientY } : null
            }}
            onTouchMove={(e) => {
              const f = e.touches[0]
              const start = finger.current
              if (!f || !start || e.touches.length !== 1) return
              const dx = f.clientX - start.x
              if (Math.abs(dx) < Math.abs(f.clientY - start.y) * 1.7) return
              const atEdge = (last && dx < 0) || (index === 0 && dx > 0)
              const shift = Math.tanh(dx / 135) * (atEdge ? 13 : 46)
              e.currentTarget.style.setProperty('--swipe', shift + 'px')
            }}
            onTouchCancel={(e) => {
              finger.current = null
              e.currentTarget.style.removeProperty('--swipe')
            }}
            onTouchEnd={(e) => {
              e.currentTarget.style.removeProperty('--swipe')
              const end = e.changedTouches[0],
                a = finger.current
              finger.current = null
              if (!end || !a || e.touches.length > 0) return
              const dx = end.clientX - a.x
              if (Math.abs(dx) > Math.max(46, 1.7 * Math.abs(end.clientY - a.y)))
                move(dx < 0 ? 1 : -1)
            }}
          >
            <Figure
              step={step}
              browser={browser}
              device={device}
              t={t}
              description={current.figure}
            />
            <div role="status" aria-atomic="true">
              <h3>{current.title}</h3>
              <p>
                {index === 0 && !practice && (
                  <>
                    {t(
                      'A HAR lists what a page loaded and how long it took. ',
                      'HAR 是网页的网络请求清单。',
                    )}
                  </>
                )}
                {current.instruction}
              </p>
              <p className="guide-tip">
                <TipIcon size={16} />
                {current.tip}
              </p>
            </div>
          </div>
          {practice && step === 'find' && (
            <p className="guide-downloaded" role="status">
              {t('Look for ', '请查找 ')}
              <strong>{practiceName}</strong>
            </p>
          )}
        </div>
        <button
          className="guide-download text-btn"
          title={downloadLabel}
          onClick={() => {
            download(practiceName, practiceArchive())
            setPractice(true)
            start(false)
          }}
        >
          <Download size={16} />
          <span className="download-full">{downloadLabel}</span>
          <span className="download-short">
            {t('Sample', '练习')}
            <span className="sr-only"> · {downloadLabel}</span>
          </span>
          <span className="download-meta">· {t('6 requests', '6 条请求')}</span>
        </button>
        <div className="guide-actions">
          <button
            className="lesson-back"
            aria-label={tr('Back')}
            title={tr('Back')}
            disabled={index === 0}
            onClick={() => move(-1)}
          >
            <ArrowLeft size={19} />
          </button>
          <div aria-hidden="true" className="guide-dots">
            {steps.map((s) => (
              <i key={s} className={s === step ? 'current' : ''} />
            ))}
          </div>
          {last ? (
            <button className="btn primary" onClick={() => picker.current?.click()}>
              <Plus size={18} /> {tr('Browse files')}
            </button>
          ) : (
            <button className="btn primary" onClick={() => move(1)}>
              {tr('Next')}
              <ArrowRight size={17} />
            </button>
          )}
          <input
            ref={picker}
            type="file"
            hidden
            aria-label={tr('Import recording')}
            accept=".har,.json,application/json,application/octet-stream"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) {
                onClose()
                onFile(file)
              }
            }}
          />
        </div>
      </div>
    </Dialog>
  )
}
