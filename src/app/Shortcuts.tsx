import { useTranslate } from '../i18n/useLocale'
import { Dialog } from '../shared/Dialog'

export function Shortcuts({ close, openGuide }: { close: () => void; openGuide: () => void }) {
  const tr = useTranslate()

  const keys = [
    ['?', 'Show keyboard shortcuts'],
    ['⌘ / Ctrl + K', 'Search tools and requests'],
    ['⌘ / Ctrl + O', 'Open a HAR file'],
    ['/', 'Focus the request search'],
    ['↑ ↓', 'Select a request in Waterfall'],
    ['Esc', 'Close the inspector or current dialog'],
    ['Shift + click', 'Sort Waterfall by another column'],
  ]
  return (
    <Dialog title={tr('Keyboard shortcuts')} onClose={close}>
      <dl className="shortcuts">
        {keys.map(([key, label]) => (
          <div key={key}>
            <dt>{tr.label(label ?? '')}</dt>
            <dd>
              <kbd>{key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      <p className="subtle">
        {tr(
          'Drag the timeline overview to zoom in. Shift-drag the selection to pan, or double-click to reset.',
        )}
      </p>
      <button className="text-btn mt-4" onClick={openGuide}>
        {tr('New to HAR?')}
      </button>
    </Dialog>
  )
}
