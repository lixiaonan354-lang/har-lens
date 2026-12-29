import { useTranslate } from '../i18n/useLocale'
import { useEffect, useId, useRef, type ReactNode, type KeyboardEventHandler } from 'react'
import { X } from 'lucide-react'
import { useSheet } from './useSheet'

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
  tools?: ReactNode
  className?: string
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>
}

export function Dialog({
  title,
  onClose,
  children,
  tools,
  onKeyDown,
  className = '',
}: DialogProps) {
  const tr = useTranslate()

  const ref = useRef<HTMLDialogElement>(null)
  const sheet = useSheet(ref, onClose)
  const titleId = useId()
  useEffect(() => {
    const element = ref.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'modal ' + className}
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      onCancel={(event) => {
        event.stopPropagation()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="modal-body">
        <div className="dialog-top flex items-center justify-between gap-3" {...sheet}>
          <h2 id={titleId}>{title}</h2>
          {tools}
          <button className="icon-btn" aria-label={tr('Close')} onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
