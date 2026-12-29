import { useState } from 'react'
import { tabs } from './navigation'
export type TabOrder = (typeof tabs)[number][]
const key = 'har-lens.tabs'
export function restoreTabs(preference: string | null): TabOrder {
  const requested = preference?.split(',') ?? []
  const restored = requested.flatMap((id) => tabs.filter((t) => t.id === id))
  return requested.length === tabs.length &&
    restored.length === tabs.length &&
    new Set(restored).size === tabs.length
    ? restored
    : [...tabs]
}
export function useTabOrder() {
  const [order, setOrder] = useState<TabOrder>(() => {
    try {
      return restoreTabs(localStorage.getItem(key))
    } catch {
      return [...tabs]
    }
  })
  function reorder(from: number, to: number) {
    const next = [...order]
    const select = next[from]
    if (select && from !== to && to >= 0 && to < next.length) {
      next.splice(from, 1)
      next.splice(to, 0, select)
      setOrder(next)
      try {
        localStorage.setItem(key, next.map((t) => t.id).join(','))
      } catch {
        /* Allow private mode. */
      }
    }
  }
  function restore() {
    setOrder([...tabs])
    try {
      localStorage.removeItem(key)
    } catch {
      /* State still updates in private mode. */
    }
  }
  return { order, reorder, restore }
}
