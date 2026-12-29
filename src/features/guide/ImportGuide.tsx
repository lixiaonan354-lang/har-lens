import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Download, FolderOpen, Info, ShieldCheck } from 'lucide-react'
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
  const [practice, setPractice] = useState(false)
  const steps = capture ? captureSteps : openSteps
  const step = steps[index]!
  const recording = step !== 'find' && step !== 'open'
  const current = lesson(step, browser, device, t)
  const picker = useRef<HTMLInputElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const last = step === 'open'
  const TipIcon = last || step === 'export' ? ShieldCheck : Info
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
  }, [step])
  function start(needFile: boolean) {
    setCapture(needFile)
    setIndex(0)
  }

  return (
    <Dialog
      title={t('Your first HAR', '新手图解')}
      className="import-guide"
      onClose={onClose}
      tools={<LanguagePicker />}
    >
      <div className="guide-scroll" ref={scroll}>
        <p className={index === 0 ? 'guide-intro' : 'guide-intro next-step'}>
          {t(
            'A HAR is a file that lists what a webpage loaded and how long each request took.',
            'HAR 是网页的网络请求清单，记录加载了哪些内容、各用了多久。',
          )}
        </p>
        <div className="guide-paths" role="group" aria-label={t('Starting point', '学习起点')}>
          <button aria-pressed={capture} onClick={() => start(true)}>
            {t('I need a HAR', '还没有文件')}
          </button>
          <button aria-pressed={!capture} onClick={() => start(false)}>
            {t('I have a file', '已有文件')}
          </button>
        </div>
        <div className="guide-progress">
          <div aria-hidden="true">
            {steps.map((s, i) => (
              <i key={s} className={i <= index ? 'filled' : ''} />
            ))}
          </div>
          <span>
            {t(
              'Step ' + (index + 1) + ' of ' + steps.length,
              '第 ' + (index + 1) + ' / ' + steps.length + ' 步',
            )}
          </span>
          {!last && (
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
          )}
        </div>
        <div className="guide-page" key={step}>
          <Figure
            step={step}
            browser={browser}
            device={device}
            t={t}
            description={current.figure}
          />
          <div role="status" aria-atomic="true">
            <h3>{current.title}</h3>
            <p>{current.instruction}</p>
            <p className="guide-tip">
              <TipIcon size={15} />
              {current.tip}
            </p>
          </div>
        </div>
        <button
          className="guide-download text-btn"
          onClick={() => {
            download(practiceName, practiceArchive())
            setPractice(true)
            start(false)
          }}
        >
          <Download size={15} />
          {practice
            ? t('Download the practice HAR again', '重新下载练习文件')
            : t('Download a practice HAR', '下载练习文件')}
          <span>· {t('6 requests', '6 条请求')}</span>
        </button>
        {practice && step === 'find' && (
          <p className="guide-downloaded" role="status">
            {t('Look for ', '请查找 ')}
            <strong>{practiceName}</strong>
          </p>
        )}
      </div>
      <div className="guide-actions">
        <button
          className="text-btn"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          <ArrowLeft size={15} />
          {tr('Back')}
        </button>
        {last ? (
          <button className="btn primary" onClick={() => picker.current?.click()}>
            <FolderOpen size={16} />
            {tr('Browse files')}
          </button>
        ) : (
          <button
            className="btn primary"
            onClick={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
          >
            {tr('Next')}
            <ArrowRight size={15} />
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
    </Dialog>
  )
}
