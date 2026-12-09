import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon.tsx'
import { ProductFormSheet } from '../components/ProductFormSheet.tsx'
import { ProductSheet } from '../components/ProductSheet.tsx'
import { GramsSheet } from '../components/GramsSheet.tsx'
import { useProducts, useRecentIds } from '../state/useData.ts'
import { useSelectedDate } from '../state/selectedDate.tsx'
import { filterList, type ListFilter } from '../lib/search.ts'
import { fmtKcal } from '../lib/nutrition.ts'
import { formatDateHeader } from '../lib/dates.ts'
import { toggleProductFavorite } from '../db/products.ts'
import { logProduct } from '../db/diary.ts'
import type { Product } from '../db/types.ts'
import { t } from '../strings.ts'

const filters: { key: ListFilter; label: string }[] = [
  { key: 'all', label: t.common.all },
  { key: 'favorites', label: t.common.favorites },
  { key: 'recent', label: t.common.recent },
]

/** The food list: everything saved on this phone, searchable. */
export function Foods() {
  const products = useProducts()
  const recent = useRecentIds()
  const { date } = useSelectedDate()

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ListFilter>('all')
  const [selected, setSelected] = useState<Product | null>(null)
  const [editing, setEditing] = useState<Product | null>(null)
  const [adding, setAdding] = useState(false)
  const [logging, setLogging] = useState<Product | null>(null)

  const visible = useMemo(
    () => filterList(products ?? [], { query, filter, recentIds: recent?.products ?? [] }),
    [products, query, filter, recent],
  )

  const log = async (grams: number) => {
    if (!logging) return
    await logProduct(logging, grams, date)
    setLogging(null)
    setSelected(null)
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>{t.foods.title}</h1>
        <button type="button" className="btn btn--small" onClick={() => setAdding(true)}>
          <Icon name="plus" size={18} />
          {t.foods.addProduct}
        </button>
      </header>

      <div className="stack">
        <div className="field">
          <label className="visually-hidden" htmlFor="food-search">{t.common.search}</label>
          <input
            id="food-search"
            type="search"
            inputMode="search"
            enterKeyHint="search"
            placeholder={t.foods.searchPlaceholder}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="chips" role="group" aria-label={t.common.search}>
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

        {products === undefined ? null : visible.length === 0 ? (
          <EmptyFoods hasAny={products.length > 0} filter={filter} query={query} />
        ) : (
          <>
            <div className="small faint">{t.foods.countLabel(visible.length)}</div>
            <ul className="list list--long">
              {visible.map((product) => (
                <li key={product.id} className="list-item">
                  <button
                    type="button"
                    className="list-item__tap"
                    onClick={() => setSelected(product)}
                  >
                    <span className="list-item__name">{product.name}</span>
                    <span className="list-item__meta">
                      {product.brand ? `${product.brand} · ` : ''}
                      <span className="num">{fmtKcal(product.per100g.kcal)}</span> kcal / 100 g
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ color: product.favorite ? 'var(--carbs)' : 'var(--text-faint)' }}
                    onClick={() => void toggleProductFavorite(product.id)}
                    aria-pressed={product.favorite}
                    aria-label={`${t.common.favorite}: ${product.name}`}
                  >
                    <Icon name={product.favorite ? 'starFilled' : 'star'} size={19} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <ProductSheet
        product={logging || editing ? null : selected}
        onClose={() => setSelected(null)}
        onLog={(product) => setLogging(product)}
        onEdit={(product) => setEditing(product)}
      />

      <GramsSheet
        open={logging !== null}
        name={logging?.name ?? ''}
        per100g={logging?.per100g ?? { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, salt: 0 }}
        initialGrams={logging?.defaultGrams ?? 100}
        confirmLabel={t.grams.addToDiary}
        note={t.grams.forDate(formatDateHeader(date))}
        onConfirm={(grams) => void log(grams)}
        onClose={() => setLogging(null)}
      />

      <ProductFormSheet
        open={adding || editing !== null}
        product={editing ?? undefined}
        onClose={() => {
          setAdding(false)
          setEditing(null)
        }}
      />
    </div>
  )
}

function EmptyFoods({
  hasAny,
  filter,
  query,
}: {
  hasAny: boolean
  filter: ListFilter
  query: string
}) {
  if (!hasAny) {
    return (
      <div className="empty">
        <h3>{t.foods.empty}</h3>
        <p>{t.foods.emptyHint}</p>
      </div>
    )
  }
  if (query.trim() !== '') return <div className="empty"><p>{t.foods.noMatches}</p></div>
  if (filter === 'favorites') return <div className="empty"><p>{t.foods.noFavorites}</p></div>
  return <div className="empty"><p>{t.foods.noRecent}</p></div>
}
