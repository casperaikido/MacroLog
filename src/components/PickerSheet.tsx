import { useMemo, useState } from 'react'
import { Sheet } from './Sheet.tsx'
import { filterList, type ListFilter, type Searchable } from '../lib/search.ts'
import { t } from '../strings.ts'

const filters: { key: ListFilter; label: string }[] = [
  { key: 'all', label: t.common.all },
  { key: 'favorites', label: t.common.favorites },
  { key: 'recent', label: t.common.recent },
]

/**
 * Picking something from a list: a food to log, a meal to log, an ingredient
 * to add. Same search and chips as the Foods screen, in a sheet.
 */
export function PickerSheet<T extends Searchable>({
  open,
  title,
  items,
  recentIds,
  describe,
  onPick,
  onClose,
  emptyText,
  // "All" rather than "Recent": favorites already float to the top there,
  // and Recent is empty the first few times the picker is ever opened.
  initialFilter = 'all',
}: {
  open: boolean
  title: string
  items: readonly T[]
  recentIds: readonly string[]
  describe: (item: T) => string
  onPick: (item: T) => void
  onClose: () => void
  emptyText: string
  initialFilter?: ListFilter
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ListFilter>(initialFilter)

  const visible = useMemo(
    () => filterList(items, { query, filter, recentIds }),
    [items, query, filter, recentIds],
  )

  return (
    <Sheet open={open} title={title} onClose={onClose} fullHeight>
      <div className="stack">
        <input
          type="search"
          inputMode="search"
          placeholder={t.foods.searchPlaceholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
          aria-label={t.common.search}
        />

        <div className="chips" role="group">
          {filters.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="chip"
              aria-pressed={filter === chip.key}
              onClick={() => setFilter(chip.key)}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="empty"><p>{emptyText}</p></div>
        ) : (
          <ul className="list list--long">
            {visible.map((item) => (
              <li key={item.id} className="list-item">
                <button type="button" className="list-item__tap" onClick={() => onPick(item)}>
                  <span className="list-item__name">{item.name}</span>
                  <span className="list-item__meta">{describe(item)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
