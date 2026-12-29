import { lazy, type ComponentType } from 'react'
import { ToolUnavailable } from './ToolUnavailable'

export function lazyTool<P>(
  load: () => Promise<{ default: ComponentType<P> }>,
  dismiss?: (props: P) => void,
) {
  return lazy(async (): Promise<{ default: ComponentType<P> }> => {
    try {
      return await load()
    } catch {
      return { default: (props) => <ToolUnavailable close={dismiss && (() => dismiss(props))} /> }
    }
  })
}
