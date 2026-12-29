import { useTranslate } from '../i18n/useLocale'
import { useState } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useWorkspace } from '../app/store/workspace'
import { filterCount } from '../app/store/filters'
import { categoryShort, count } from './format'
import type { HarDataset, ResourceCategory } from './types/har'

const resourceOrder: ResourceCategory[] = [
  'script',
  'stylesheet',
  'image',
  'xhr',
  'document',
  'font',
  'media',
  'other',
]

function toggle<T>(list: T[], item: T) {
  return list.includes(item) ? list.filter((v) => v !== item) : [...list, item]
}

export function FilterBar({ dataset, matched }: { dataset: HarDataset; matched: number }) {
  const tr = useTranslate()

  const [expanded, setExpanded] = useState(false)
  const filters = useWorkspace((s) => s.filters)
  const update = useWorkspace((s) => s.updateFilters)
  const clear = useWorkspace((s) => s.clearFilters)
  const selected = filterCount(filters)
  return (
    <section className="filter-area" aria-label={tr('Filter requests')}>
      <div className="filter-row">
        <label className="search-box">
          <Search size={16} />
          <input
            id="request-search"
            type="search"
            placeholder={tr('Search requests')}
            aria-label={tr('Search requests')}
            value={filters.search}
            onChange={(e) => update({ search: e.target.value })}
          />
          <kbd>/</kbd>
        </label>
        <div className="chip-set type-chips">
          <button
            aria-pressed={!filters.categories.length}
            onClick={() => update({ categories: [] })}
          >
            {tr('All')}
          </button>
          {resourceOrder.map((category) => (
            <button
              key={category}
              aria-pressed={filters.categories.includes(category)}
              onClick={() => update({ categories: toggle(filters.categories, category) })}
            >
              {tr.label(categoryShort[category])}
            </button>
          ))}
        </div>
        <div className="chip-set status-chips">
          {[2, 3, 4, 5].map((n) => (
            <button
              key={n}
              aria-pressed={filters.statusGroups.includes(n)}
              onClick={() => update({ statusGroups: toggle(filters.statusGroups, n) })}
            >
              {n}
              {tr('xx')}
            </button>
          ))}
        </div>
        <button
          className="btn secondary filter-more"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal size={15} /> {tr('Filters')} {selected > 0 && <span>{selected}</span>}
        </button>
      </div>
      {(expanded || selected > 0) && (
        <div className="filter-details">
          {(expanded || filters.domain) && (
            <select
              className="input"
              value={filters.domain}
              aria-label={tr('Filter by domain')}
              onChange={(e) => update({ domain: e.target.value })}
            >
              <option value="">{tr('All domains')}</option>
              {dataset.summary.byDomain.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.key}
                </option>
              ))}
            </select>
          )}
          {(expanded || filters.minDurationMs > 0) && (
            <label>
              {tr('Min duration')}{' '}
              <input
                type="number"
                min="0"
                max="999999999"
                value={filters.minDurationMs || ''}
                placeholder="0"
                aria-label={tr('Minimum duration in milliseconds')}
                className="input"
                onChange={(e) => update({ minDurationMs: Math.max(0, Number(e.target.value)) })}
              />{' '}
              ms
            </label>
          )}
          {expanded && (
            <button
              className="text-btn"
              aria-pressed={filters.statusGroups.includes(0)}
              onClick={() => update({ statusGroups: toggle(filters.statusGroups, 0) })}
            >
              {tr('Failed (0)')}
            </button>
          )}
          {filters.onlyEntryIds !== null && (
            <button className="badge" onClick={() => update({ onlyEntryIds: null })}>
              {tr('From diagnostics')} <X size={13} />
            </button>
          )}
          {selected > 0 && (
            <>
              <span className="ml-auto">
                {count(matched)} {tr('of')} {count(dataset.entries.length)} {tr('requests')}
              </span>
              <button onClick={clear} className="text-btn">
                <X size={14} /> {tr('Clear filters')}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}

export function NothingMatched() {
  const tr = useTranslate()

  const clear = useWorkspace((s) => s.clearFilters)
  return (
    <div className="empty-message panel">
      <h2>{tr('No matching requests')}</h2>
      <p className="subtle">{tr('Try a shorter search or remove a filter.')}</p>
      <button className="btn secondary" onClick={clear}>
        {tr('Reset filters')}
      </button>
    </div>
  )
}
