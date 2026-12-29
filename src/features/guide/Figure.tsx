import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  Check,
  ChevronRight,
  CircleCheck,
  CircleSlash,
  Ellipsis,
  File,
  FileJson,
  FolderClosed,
  FolderOpen,
  Globe,
  Image as Picture,
  LockKeyhole,
  MousePointer2,
  RotateCw,
  Search,
  SlidersHorizontal,
  Wifi,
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

function Pointer() {
  return <MousePointer2 aria-hidden size={22} className="guide-pointer" fill="currentColor" />
}

function NetworkFigure({ step, browser, t }: Props) {
  const firefox = browser === 'Firefox'
  const safari = browser === 'Safari (Mac)'
  const tools = step === 'tools'
  const reload = step === 'record'
  const exporting = step === 'export'
  return (
    <div className="guide-window">
      <div className="guide-url">
        <div className="guide-lights">
          <i />
          <i />
          <i />
        </div>
        <ArrowLeft size={14} />
        <span className={reload ? 'guide-aim' : ''}>
          <RotateCw size={13} />
          {reload && <Pointer />}
        </span>
        <div>
          <LockKeyhole size={11} /> store.example
        </div>
        <Ellipsis size={15} />
      </div>
      <div className="guide-tabs">
        <span>{firefox ? t('Inspector', '查看器') : t('Elements', '元素')}</span>
        <span>{t('Console', '控制台')}</span>
        <strong className={tools ? 'guide-aim' : ''}>
          {t('Network', '网络')}
          {tools && <Pointer />}
        </strong>
        <span>»</span>
      </div>
      <div className="guide-toolbar">
        <i className="guide-dot" />
        <CircleSlash size={13} />
        <span />
        <SlidersHorizontal size={13} />
        <span className="guide-filter">{t('Filter', '筛选')}</span>
        {!firefox && (
          <>
            <ArrowUpFromLine size={15} />
            <span className={exporting ? 'guide-aim' : ''}>
              <ArrowDownToLine size={15} />
              {safari && t('Export', '导出')}
              {exporting && <Pointer />}
            </span>
          </>
        )}
      </div>
      <div className={'guide-requests' + (tools ? ' empty' : '')}>
        {tools ? (
          <div className="guide-empty">
            <Wifi size={20} />
            {t('Waiting for requests…', '等待网络请求…')}
          </div>
        ) : (
          ['index.html', 'layout.css', 'shop.js'].map((path, i) => (
            <div className="guide-entry" key={path}>
              <span>{path}</span>
              <span>200</span>
              <i style={{ marginLeft: 10 * i + '%', width: (i === 2 ? 60 : 37) + '%' }} />
            </div>
          ))
        )}
        {exporting && (
          <div className={'guide-bubble' + (firefox ? ' menu' : '')}>
            {firefox ? (
              <>
                <ArrowDownToLine size={14} />
                {t('Save All As HAR', '全部另存为 HAR')}
                <Pointer />
              </>
            ) : safari ? (
              t('Export HAR', '导出 HAR')
            ) : (
              t('Export HAR (sanitized)', '导出 HAR（已清理）')
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function FilesFigure({ device, t }: Props) {
  const apple = device === 'iPhone / iPad'
  const folders = apple
    ? t('Files', '文件')
    : device === 'Windows'
      ? t('File Explorer', '文件资源管理器')
      : device === 'Mac'
        ? t('Finder', '访达')
        : t('My Files', '文件管理')
  return (
    <div className="guide-window guide-files">
      <div className="guide-folder">
        <FolderClosed size={18} />
        {folders} <ChevronRight size={13} />
        <strong>{apple ? t('Downloads', '下载项') : t('Downloads', '下载')}</strong>
      </div>
      <div className="guide-search guide-aim">
        <Search size={14} />
        .har
        <Pointer />
      </div>
      <div className="guide-example-file">
        <FileJson size={20} />
        <strong>{practiceName}</strong>
        <Check size={17} />
      </div>
      <div className="guide-example-file old">
        <File size={18} />
        store.example.har
      </div>
    </div>
  )
}

function OpenFigure({ t }: Props) {
  return (
    <div className="guide-open">
      <div className="guide-pick guide-aim">
        <FolderOpen size={16} />
        {t('Browse files', '浏览文件')}
        <Pointer />
      </div>
      <ArrowRight size={19} className="guide-to" />
      <div className="guide-example-report">
        <div>
          <CircleCheck size={14} />
          {practiceName}
        </div>
        <small>{t('Total requests', '请求总数')}</small>
        <strong>6</strong>
        <div className="guide-mini-chart">
          {[Globe, File, Picture].map((Icon, i) => (
            <div key={i}>
              <Icon size={11} />
              <i style={{ marginLeft: i * 11 + '%', width: (i === 1 ? 34 : 52) + '%' }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function Figure(props: Props) {
  const { step, description } = props
  return (
    <div className="lesson-figure" role="img" aria-label={description}>
      {step === 'find' ? (
        <FilesFigure {...props} />
      ) : step === 'open' ? (
        <OpenFigure {...props} />
      ) : (
        <NetworkFigure {...props} />
      )}
    </div>
  )
}
