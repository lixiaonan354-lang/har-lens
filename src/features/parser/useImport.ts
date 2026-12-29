import { useCallback, useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../../app/store/workspace'
import type { ParseTask } from '../../workers/messages'
import { startParse, type ParseJob } from './client'
import type { ParseProgress } from './parse'
import { demos, type DemoPreset } from '../demo/presets'
import { readSession } from './sessionStorage'

export type ImportSlot = 'baseline' | 'target'
function demoTask(demo: DemoPreset): ParseTask {
  return { input: { demo: demo.id }, name: demo.name, save: false }
}

export function useImport() {
  const [progress, setProgress] = useState<ParseProgress | null>(null)
  const [error, setError] = useState('')
  const job = useRef<ParseJob | null>(null)
  const version = useRef(0)
  const refresh = useWorkspace((s) => s.refreshRecent)
  const invalidate = useCallback(() => {
    version.current++
    job.current?.cancel()
    job.current = null
  }, [])
  useEffect(() => {
    void refresh()
    return invalidate
  }, [refresh, invalidate])
  function cancel() {
    invalidate()
    setProgress(null)
  }
  async function run(task: ParseTask, slot?: ImportSlot | 'overview', second?: ParseTask) {
    cancel()
    const runId = version.current
    setError('')
    setProgress({ stage: 'reading', percent: 1 })
    const parse = (input: ParseTask, offset: number) => {
      const current = startParse(input, (p) =>
        setProgress({ ...p, percent: second ? Math.floor(p.percent / 2) + offset : p.percent }),
      )
      job.current = current
      return current.result
    }
    try {
      const { dataset, storageFailed } = await parse(task, 0)
      if (runId !== version.current) return false
      const workspace = useWorkspace.getState()
      if (second) {
        const target = await parse(second, 50)
        if (runId !== version.current) return false
        workspace.setPair(dataset, target.dataset)
      } else if (slot === 'overview') {
        workspace.open(dataset)
      } else if (slot || workspace.activeTab === 'diff') {
        const putBaseline = slot ? slot === 'baseline' : !workspace.primaryDataset
        workspace.setPair(
          putBaseline ? dataset : workspace.primaryDataset,
          putBaseline ? workspace.comparisonDataset : dataset,
        )
      } else workspace.open(dataset, workspace.activeTab)
      if (storageFailed) setError('Loaded in memory. Local history is full or unavailable.')
      if (task.save) void refresh()
      return true
    } catch (reason) {
      if (runId !== version.current || (reason instanceof Error && reason.name === 'AbortError'))
        return false
      setError(reason instanceof Error ? reason.message : 'Import failed. Choose another HAR file.')
      return false
    } finally {
      if (runId === version.current) {
        job.current = null
        setProgress(null)
      }
    }
  }
  async function restore(id: string) {
    cancel()
    const runId = version.current
    const dataset = await readSession(id)
    if (runId !== version.current) return
    if (dataset) {
      setError('')
      const s = useWorkspace.getState()
      if (s.activeTab === 'diff')
        s.setPair(s.primaryDataset ?? dataset, s.primaryDataset ? dataset : s.comparisonDataset)
      else s.open(dataset)
    } else setError('The saved recording is no longer available. Load the original HAR file again.')
    void refresh()
  }
  function loadFile(file: File, slot?: ImportSlot | 'overview') {
    if (!/\.(har|json)$/i.test(file.name)) {
      setError('Choose a .har or .json network recording.')
      return
    }
    void run({ input: file, name: file.name, save: useWorkspace.getState().remember }, slot)
  }
  function loadDemo(demo: DemoPreset) {
    return run(demoTask(demo))
  }
  function compareDemo() {
    return run(demoTask(demos[0]), 'baseline', demoTask(demos[1]))
  }
  return { loadDemo, loadFile, compareDemo, progress, error, setError, cancel, restore }
}
