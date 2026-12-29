import { Dialog } from '../shared/Dialog'

export function Shortcuts({ close }: { close: () => void }) {
  const keys = [
    ['?', 'Show keyboard shortcuts'],
    ['⌘ / Ctrl + O', 'Open a HAR file'],
    ['/', 'Focus the request search'],
    ['↑ ↓', 'Select a request in Waterfall'],
    ['Esc', 'Close the inspector or current dialog'],
    ['Shift + click', 'Sort Waterfall by another column'],
  ]
  return (
    <Dialog title="Keyboard shortcuts" onClose={close}>
      <dl className="shortcuts">
        {keys.map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              <kbd>{key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      <p className="subtle">
        Drag the timeline overview to zoom in. Shift-drag the selection to pan, or double-click to
        reset.
      </p>
    </Dialog>
  )
}
