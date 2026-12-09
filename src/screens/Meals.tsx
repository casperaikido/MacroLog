import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon.tsx'
import { Sheet, ConfirmSheet } from '../components/Sheet.tsx'
import { MacroSummary, MinorNutrients } from '../components/MacroSummary.tsx'
import { useMeals, useProducts } from '../state/useData.ts'
import { useSelectedDate } from '../state/selectedDate.tsx'
import { indexById, resolveMeal, describeIngredients } from '../lib/meals.ts'
import { fmtGrams, fmtKcal } from '../lib/nutrition.ts'
import { formatDateHeader } from '../lib/dates.ts'
import { deleteMeal, duplicateMeal, toggleMealFavorite } from '../db/meals.ts'
import { logMeal } from '../db/diary.ts'
import type { Meal } from '../db/types.ts'
import { t } from '../strings.ts'

/** The saved meals, each one a tap away from the diary. */
export function Meals() {
  const navigate = useNavigate()
  const meals = useMeals()
  const products = useProducts()
  const { date } = useSelectedDate()

  const [selected, setSelected] = useState<Meal | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [logged, setLogged] = useState<string | null>(null)

  const productIndex = useMemo(() => indexById(products ?? []), [products])
  const sorted = useMemo(
    () => [...(meals ?? [])].sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1
      return a.name.localeCompare(b.name)
    }),
    [meals],
  )

  const selectedResolved = selected ? resolveMeal(selected.items, productIndex) : null

  const log = async (meal: Meal) => {
    await logMeal(meal, date)
    setSelected(null)
    setLogged(t.meals.logged(meal.name))
    window.setTimeout(() => setLogged(null), 2000)
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>{t.meals.title}</h1>
        <button type="button" className="btn btn--small" onClick={() => navigate('/meals/new')}>
          <Icon name="plus" size={18} />
          {t.meals.add}
        </button>
      </header>

      {logged ? <div className="card card--tight center" style={{ marginBottom: 'var(--gap)' }}>{logged}</div> : null}

      {meals === undefined ? null : sorted.length === 0 ? (
        <div className="empty">
          <h3>{t.meals.empty}</h3>
          <p>{t.meals.emptyHint}</p>
        </div>
      ) : (
        <ul className="list list--long">
          {sorted.map((meal) => {
            const resolved = resolveMeal(meal.items, productIndex)
            return (
              <li key={meal.id} className="list-item">
                <button type="button" className="list-item__tap" onClick={() => setSelected(meal)}>
                  <span className="list-item__name">{meal.name}</span>
                  <span className="list-item__meta">
                    <span className="num">{fmtGrams(resolved.grams)} g</span>
                    {' · '}
                    <span className="num">{fmtKcal(resolved.totals.kcal)}</span> kcal
                    {' · '}
                    {describeIngredients(resolved, 2)}
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ color: meal.favorite ? 'var(--carbs)' : 'var(--text-faint)' }}
                  onClick={() => void toggleMealFavorite(meal.id)}
                  aria-pressed={meal.favorite}
                  aria-label={`${t.common.favorite}: ${meal.name}`}
                >
                  <Icon name={meal.favorite ? 'starFilled' : 'star'} size={19} />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <Sheet
        open={selected !== null && !confirmingDelete}
        title={selected?.name ?? ''}
        onClose={() => setSelected(null)}
        footer={
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() => selected && void log(selected)}
          >
            {t.meals.log} · {formatDateHeader(date)}
          </button>
        }
      >
        {selected && selectedResolved ? (
          <div className="stack">
            <div className="card card--tight">
              <div className="card-title">{t.meals.totals}</div>
              <MacroSummary totals={selectedResolved.totals} />
              <div style={{ marginTop: 'var(--gap)' }}>
                <MinorNutrients totals={selectedResolved.totals} />
              </div>
            </div>

            <ul className="list">
              {selectedResolved.ingredients.map((ingredient, index) => (
                <li key={`${ingredient.productId}-${index}`} className="list-item">
                  <span className="list-item__main">
                    <span className="list-item__name">
                      {ingredient.product?.name ?? t.meals.missingProduct}
                    </span>
                    <span className="list-item__meta num">
                      {fmtGrams(ingredient.grams)} g · {fmtKcal(ingredient.totals.kcal)} kcal
                    </span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="row">
              <button
                type="button"
                className="btn btn--small"
                onClick={() => navigate(`/meals/${selected.id}`)}
              >
                <Icon name="edit" size={17} />
                {t.common.edit}
              </button>
              <button
                type="button"
                className="btn btn--small"
                onClick={async () => {
                  await duplicateMeal(selected.id)
                  setSelected(null)
                }}
              >
                <Icon name="copy" size={17} />
                {t.meals.duplicate}
              </button>
              <span className="spacer" />
              <button
                type="button"
                className="btn btn--small btn--danger"
                onClick={() => setConfirmingDelete(true)}
              >
                <Icon name="trash" size={17} />
                {t.common.delete}
              </button>
            </div>
          </div>
        ) : null}
      </Sheet>

      <ConfirmSheet
        open={confirmingDelete}
        title={selected ? t.meals.deleteConfirm(selected.name) : ''}
        message={t.meals.deleteExplain}
        confirmLabel={t.common.delete}
        onConfirm={async () => {
          if (selected) await deleteMeal(selected.id)
          setSelected(null)
        }}
        onClose={() => setConfirmingDelete(false)}
      />
    </div>
  )
}
