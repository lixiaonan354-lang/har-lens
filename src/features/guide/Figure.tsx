import { useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  CircleCheck,
  Ellipsis,
  FileCode2,
  FileJson,
  FolderClosed,
  Funnel,
  Globe,
  LockKeyhole,
  MousePointer2,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Slash,
} from 'lucide-react'
import type { Bilingual, CaptureBrowser, Device, GuideStep } from './lesson'
import { practiceName } from './practice'

interface Props {
  step: GuideStep
  browser: CaptureBrowser
  device: Device
  t: Bilingual
  description: string
}

function Press() {
  return (
    <i className="pointer-action">
      <MousePointer2 size={20} strokeWidth={1.5} fill="white" />
    </i>
  )
}
function Panel({ browser, device, t }: Props) {
  const mac = browser === 'Safari (Mac)' || device === 'Mac'
  return (
    <div className="lesson-tools">
      <div className="lesson-keys">
        {(mac ? ['⌥', '⌘', 'I'] : ['F12']).map((k) => (
          <kbd key={k}>{k}</kbd>
        ))}
      </div>
      <div className="lesson-tabs lesson-floating">
        <span>{browser === 'Firefox' ? t('Inspector', '查看器') : t('Elements', '元素')}</span>
        <span>{t('Console', '控制台')}</span>
        <strong>
          {t('Network', '网络')}
          <Press />
        </strong>
        <span>»</span>
      </div>
    </div>
  )
}
function Record({ t }: Props) {
  return (
    <div className="lesson-record lesson-floating">
      <div className="lesson-address">
        <div className="lesson-reload">
          <RotateCw size={17} />
          <Press />
        </div>
        <span>
          <LockKeyhole size={13} />
          store.example
        </span>
        <Ellipsis size={17} />
      </div>
      <div className="lesson-stream">
        <div>
          <i className="record-light" />
          {t('Network', '网络')}
        </div>
        {['index.html', 'layout.css', 'shop.js'].map((path) => (
          <div key={path} className="stream-line">
            <span>{path}</span>
            <span>200</span>
            <i />
          </div>
        ))}
      </div>
    </div>
  )
}
function Export({ browser, t }: Props) {
  const firefox = browser === 'Firefox'
  const safari = browser === 'Safari (Mac)'
  return (
    <div className="lesson-export">
      <div className="lesson-tools-bar lesson-floating">
        {firefox ? (
          <>
            <FileCode2 size={17} />
            <span>index.html</span>
            <i className="ok">200</i>
            <strong>
              <Ellipsis size={19} />
              <Press />
            </strong>
          </>
        ) : (
          <>
            <i className="record-light" />
            <Slash size={14} />
            <span className="lesson-filter">
              <Funnel size={13} />
              {t('Filter', '筛选')}
            </span>
            <ArrowUpFromLine size={18} />
            <strong>
              <ArrowDownToLine size={19} />
              {safari && t('Export', '导出')}
              <Press />
            </strong>
          </>
        )}
      </div>
      <div className="lesson-caption">
        {firefox
          ? t('Save All As HAR', '全部另存为 HAR')
          : safari
            ? t('Export HAR', '导出 HAR')
            : t('Export HAR (sanitized)', '导出 HAR（已清理）')}
      </div>
      <div className="lesson-save">
        <FileJson size={18} />
        store.example.har
        <Check size={16} />
      </div>
    </div>
  )
}
function Find({ device, t }: Props) {
  const apple = device === 'iPhone / iPad'
  return (
    <div className="guide-files lesson-floating">
      <div className="lesson-directory">
        <FolderClosed size={21} />
        <strong>{apple ? t('Downloads', '下载项') : t('Downloads', '下载')}</strong>
        <span className="lesson-query">
          <Search size={15} />
          <i>.har</i>
        </span>
      </div>
      <div className="lesson-found">
        <FileJson size={22} />
        <span>{practiceName}</span>
        <CircleCheck size={19} />
      </div>
      <div className="lesson-other">
        <FileCode2 size={20} />
        store.example.har
      </div>
    </div>
  )
}

function Open({ t }: Props) {
  return (
    <div className="guide-open">
      <div className="lesson-choose">
        <Plus size={16} />
        {t('Browse files', '浏览文件')}
        <Press />
      </div>
      <div className="lesson-summary lesson-floating">
        <div>
          <FileJson size={17} />
          {practiceName}
          <CircleCheck size={17} />
        </div>
        <div className="lesson-result">
          <div>
            <small>{t('Total requests', '请求总数')}</small>
            <b>6</b>
          </div>
          <div className="lesson-sample">
            {[Globe, FileCode2, FileJson].map((Icon, i) => (
              <div key={i}>
                <Icon size={12} />
                <i />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
const illustrations = { tools: Panel, record: Record, export: Export, find: Find, open: Open }

export function Figure(props: Props) {
  const [iteration, replay] = useState(0)
  const Illustration = illustrations[props.step]
  return (
    <div className="lesson-stage">
      <div
        className="lesson-figure"
        role="img"
        aria-label={props.description}
        key={iteration + '-' + props.browser + props.device}
      >
        <Illustration {...props} />
      </div>
      <button
        type="button"
        className="lesson-replay"
        aria-label={props.t('Replay step', '重播这一步')}
        title={props.t('Replay step', '重播这一步')}
        onClick={() => replay((i) => i + 1)}
      >
        <RotateCcw size={15} />
      </button>
    </div>
  )
}
