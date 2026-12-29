import { useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../../app/store/workspace'
import type { ParseTask } from '../../workers/messages'
import { startParse, type ParseJob } from './client'
import type { ParseProgress } from './parse'
import type { DemoPreset } from '../demo/presets'
import { readSession } from './sessionStorage'

export function useImport() {
  const [progress, setProgress] = useState<ParseProgress | null>(null)
  const [error, setError] = useState('')
  const job = useRef<ParseJob | null>(null)
  const refresh = useWorkspace((s) => s.refreshRecent)
  useEffect(() => {
    void refresh()
    return () => {
      job.current?.cancel()
      job.current = null
    }
  }, [refresh])
  function cancel() {
    job.current?.cancel()
    job.current = null
    setProgress(null)
  }
  async function run(task: ParseTask) {
    cancel()
    setError('')
    setProgress({ stage: 'reading', percent: 1 })
    try {
      const current = startParse(task, setProgress)
      job.current = current
      const { dataset, storageFailed } = await current.result
      if (current !== job.current) return
      const workspace = useWorkspace.getState()
      workspace.open(dataset, workspace.activeTab)
      if (storageFailed) setError('Loaded in memory. Local history is full or unavailable.')
      if (task.save) void refresh()
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return
      setError(reason instanceof Error ? reason.message : 'Import failed. Choose another HAR file.')
    }
    job.current = null
    setProgress(null)
  }
  async function restore(id: string) {
    cancel()
    const dataset = await readSession(id)
    if (dataset) {
      setError('')
      useWorkspace.getState().open(dataset)
    } else setError('The saved recording is no longer available. Load the original HAR file again.')
    void refresh()
  }
  function loadFile(file: File) {
    if (!/\.(har|json)$/i.test(file.name)) {
      setError('Choose a .har or .json network recording.')
      return
    }
    void run({ input: file, name: file.name, save: useWorkspace.getState().remember })
  }
  function loadDemo(demo: DemoPreset) {
    void run({ input: { demo: demo.id }, name: demo.name, save: false })
  }
  return { loadDemo, loadFile, progress, error, setError, cancel, restore }
}
