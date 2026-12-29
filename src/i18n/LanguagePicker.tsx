import { createPortal } from 'react-dom'
import { useState } from 'react'
import { Check, Globe2, MonitorSmartphone } from 'lucide-react'
import { Dialog } from '../shared/Dialog'
import { useLocale, useTranslate } from './useLocale'
import { languageFor } from './locale'

const names = { en: 'English', 'zh-CN': '简体中文' }

export function LanguagePicker() {
  const [open, setOpen] = useState(false)
  const { preferred, system, select } = useLocale()
  const tr = useTranslate()
  const shortName = tr.language === 'zh-CN' ? '简中' : 'EN'
  const current = names[languageFor('system', system)]
  return (
    <>
      <button
        type="button"
        className="language-trigger"
        aria-haspopup="dialog"
        aria-label={tr('Choose language') + ' · ' + shortName}
        aria-expanded={open}
        title={tr('Language') + ' · ' + names[tr.language]}
        onClick={() => setOpen(true)}
      >
        <Globe2 size={18} />
        <span>{shortName}</span>
      </button>
      {open &&
        createPortal(
          <Dialog title={tr('Language')} className="language-dialog" onClose={() => setOpen(false)}>
            <div className="language-options">
              {(['system', 'zh-CN', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={preferred === code}
                  onClick={() => {
                    select(code)
                    setOpen(false)
                  }}
                >
                  {code === 'system' ? (
                    <>
                      <MonitorSmartphone size={17} />
                      <span>{tr('System default')}</span>
                      <small>{current}</small>
                    </>
                  ) : (
                    <span lang={code}>{names[code]}</span>
                  )}
                  {preferred === code && <Check size={18} />}
                </button>
              ))}
            </div>
          </Dialog>,
          document.body,
        )}
    </>
  )
}
