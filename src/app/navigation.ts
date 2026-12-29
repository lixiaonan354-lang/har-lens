import { ChartNoAxesGantt, GitCompareArrows, LayoutGrid, Activity } from 'lucide-react'

export const tabs = [
  { id: 'overview', title: 'Overview', icon: LayoutGrid },
  { id: 'waterfall', title: 'Waterfall', icon: ChartNoAxesGantt },
  { id: 'diagnostics', title: 'Diagnostics', icon: Activity },
  { id: 'diff', title: 'Version Diff', icon: GitCompareArrows },
] as const

export type WorkspaceTab = (typeof tabs)[number]['id']
