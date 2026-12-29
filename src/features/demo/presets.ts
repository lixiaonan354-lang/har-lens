export const demos = [
  { id: 'slow', name: 'Slow E-Commerce v1', count: 120, description: 'Slow APIs and heavy assets' },
  { id: 'fast', name: 'Optimized E-Commerce v2', count: 95, description: 'Smaller, faster assets' },
  {
    id: 'stress',
    name: '10,000-Request Stress Test',
    count: 10000,
    description: 'Large-scale waterfall',
  },
] as const
export type DemoId = (typeof demos)[number]['id']
export type DemoPreset = (typeof demos)[number]
