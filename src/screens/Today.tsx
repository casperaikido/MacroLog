import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon.tsx'
import { TargetPie } from '../components/charts/PieChart.tsx'
import { ProgressRing } from '../components/charts/ProgressRing.tsx'
import { MACRO_COLOR, MACRO_LABEL, KCAL_COLOR } from '../components/charts/colors.ts'
import { GramsSheet } from '../components/GramsSheet.tsx'
import { PickerSheet } from '../components/PickerSheet.tsx'
import { useEntries, useMeals, useProducts, useRecentIds, useTargets } from '../state/useData.ts'
import { useSelectedDate } from '../state/selectedDate.tsx'
import {
  MACRO_KEYS,
  sum,
  targetKcal,
  fmtGrams,
  fmtKcal,
  per100gFromSnapshot,
  sodiumFromSalt,
  emptyNutrients,
  type Nutrients,
} from '../lib/nutrition.ts'
import { indexById, resolveMeal } from '../lib/meals.ts'
import { addDays, formatDateHeader, isISODate, todayISO } from '../lib/dates.ts'
import { deleteEntry, logProduct, logMeal, updateEntryGrams } from '../db/diary.ts'
import type { DiaryEntry, Product } from '../db/types.ts'
import { t } from '../strings.ts'
import './Today.css'

export function Today() {
  const navigate = useNavigate()
  const { date, setDate, isToday } = useSelectedDate()
  const targets = useTargets()
  const entries = useEntries(date)
  const products = useProducts()
  const meals = useMeals()
  const recent = useRecentIds()

  const [editingEntry, setEditingEntry] = useState<DiaryEntry | null>(null)
  const [pickingFood, setPickingFood] = useState(false)
  const [pickingMeal, setPickingMeal] = useState(false)
  const [loggingProduct, setLoggingProduct] = useState<Product | null>(null)

  const totals: Nutrients = useMemo(
    () => sum((entries ?? []).map((entry) => entry.totals)),
    [entries],
  )

  const productIndex = useMemo(() => indexById(products ?? []), [products])

  if (!targets) return null

  const kcalTarget = targetKcal(targets)

  const logPickedProduct = async (grams: number) => {
    if (!loggingProduct) return
    await logProduct(loggingProduct, grams, date)
    setLoggingProduct(null)
  }

  const changeEntryGrams = async (grams: number) => {
    if (!editingEntry) return
    await updateEntryGrams(editingEntry.id, grams)
    setEditingEntry(null)
  }

  return (
    <div className="screen">
      <header className="today__header">
        <button
          type="button"
          className="icon-btn"
          onClick={() => setDate(addDays(date, -1))}
          aria-label={t.today.previousDay}
        >
          <Icon name="chevronLeft" />
        </button>

        <div className="today__date">
          <h1>{formatDateHeader(date)}</h1>
          <label className="today__date-picker">
            <span className="visually-hidden">{t.today.pickDate}</span>
            <Icon name="calendar" size={18} />
            <input
              type="date"
              value={date}
              max={addDays(todayISO(), 365)}
              onChange={(event) => {
                if (isISODate(event.target.value)) setDate(event.target.value)
              }}
            />
          </label>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setDate(addDays(date, 1))}
          aria-label={t.today.nextDay}
        >
          <Icon name="chevronRight" />
        </button>

        <Link to="/settings" className="icon-btn" aria-label={t.common.settings}>
          <Icon name="settings" size={20} />
        </Link>
      </header>

      {!isToday ? (
        <button type="button" className="btn btn--small today__back-to-today" onClick={() => setDate(todayISO())}>
          {t.today.title}
        </button>
      ) : null}

      <div className="stack">
        <section className="card">
          <div className="card-title">{t.today.targetSplit}</div>
          <TargetPie targets={targets} />
        </section>

        <section className="card">
          <div className="rings">
            {MACRO_KEYS.map((key) => (
              <ProgressRing
                key={key}
                label={MACRO_LABEL[key]}
                eaten={totals[key]}
                target={targets[key]}
                color={MACRO_COLOR[key]}
              />
            ))}
            <ProgressRing
              label={t.common.kcal}
              eaten={totals.kcal}
              target={kcalTarget}
              color={KCAL_COLOR}
              unit="kcal"
              decimals={false}
            />
          </div>
        </section>

        <section className="card card--tight">
          <div className="card-title">{t.today.secondary}</div>
          <div className="today__secondary">
            <SecondaryStat
              label={t.common.fiber}
              value={fmtGrams(totals.fiber)}
              {...(targets.fiber !== undefined ? { of: fmtGrams(targets.fiber) } : {})}
            />
            <SecondaryStat label={t.common.sugar} value={fmtGrams(totals.sugar)} />
            <SecondaryStat label={t.common.salt} value={fmtGrams(totals.salt)} />
            <SecondaryStat label={t.common.sodium} value={fmtGrams(sodiumFromSalt(totals.salt))} />
          </div>
        </section>

        <div className="today__actions">
          <button type="button" className="btn btn--primary" onClick={() => navigate('/scan')}>
            <Icon name="scan" size={19} />
            {t.today.scan}
          </button>
          <button type="button" className="btn" onClick={() => setPickingFood(true)}>
            <Icon name="plus" size={19} />
            {t.today.addFood}
          </button>
          <button type="button" className="btn" onClick={() => setPickingMeal(true)}>
            <Icon name="meals" size={19} />
            {t.today.logMeal}
          </button>
        </div>

        <section>
          <div className="card-title">{t.today.entries}</div>
          {entries === undefined ? null : entries.length === 0 ? (
            <div className="empty">
              <h3>{t.today.noEntries}</h3>
              <p>{t.today.noEntriesHint}</p>
            </div>
          ) : (
            <ul className="list">
              {entries.map((entry) => (
                <li key={entry.id} className="list-item">
                  <button
                    type="button"
                    className="list-item__tap"
                    onClick={() => {
                      // Only a product entry can have its amount changed; a
                      // meal is logged whole, at the grams it was saved with.
                      if (entry.kind === 'product') setEditingEntry(entry)
                    }}
                    aria-label={
                      entry.kind === 'product'
                        ? `${t.today.changeAmount}: ${entry.name}`
                        : entry.name
                    }
                  >
                    <span className="list-item__name">
                      {entry.kind === 'meal' ? <Icon name="meals" size={14} /> : null} {entry.name}
                    </span>
                    <span className="list-item__meta num">
                      {fmtGrams(entry.grams)} g · {fmtKcal(entry.totals.kcal)} kcal
                    </span>
                  </button>
                  <span className="list-item__value small dim">
                    {MACRO_KEYS.map((key) => (
                      <span key={key} style={{ color: MACRO_COLOR[key] }} className="num today__entry-macro">
                        {fmtGrams(entry.totals[key])}
                      </span>
                    ))}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => void deleteEntry(entry.id)}
                    aria-label={`${t.today.deleteEntry}: ${entry.name}`}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Correcting an amount already logged. */}
      <GramsSheet
        open={editingEntry !== null}
        name={editingEntry?.name ?? ''}
        per100g={
          editingEntry
            ? per100gFromSnapshot(editingEntry.totals, editingEntry.grams)
            : emptyNutrients()
        }
        initialGrams={editingEntry?.grams ?? 100}
        confirmLabel={t.grams.update}
        onConfirm={(grams) => void changeEntryGrams(grams)}
        onClose={() => setEditingEntry(null)}
      />

      <PickerSheet
        open={pickingFood}
        title={t.today.addFood}
        items={products ?? []}
        recentIds={recent?.products ?? []}
        describe={(product) => `${fmtKcal(product.per100g.kcal)} kcal / 100 g`}
        onPick={(product) => {
          setPickingFood(false)
          setLoggingProduct(product)
        }}
        onClose={() => setPickingFood(false)}
        emptyText={t.foods.empty}
      />

      <GramsSheet
        open={loggingProduct !== null}
        name={loggingProduct?.name ?? ''}
        per100g={loggingProduct?.per100g ?? emptyNutrients()}
        initialGrams={loggingProduct?.defaultGrams ?? 100}
        confirmLabel={t.grams.addToDiary}
        note={t.grams.forDate(formatDateHeader(date))}
        onConfirm={(grams) => void logPickedProduct(grams)}
        onClose={() => setLoggingProduct(null)}
      />

      <PickerSheet
        open={pickingMeal}
        title={t.today.logMeal}
        items={meals ?? []}
        recentIds={recent?.meals ?? []}
        describe={(meal) => {
          const resolved = resolveMeal(meal.items, productIndex)
          return `${fmtGrams(resolved.grams)} g · ${fmtKcal(resolved.totals.kcal)} kcal`
        }}
        onPick={(meal) => {
          setPickingMeal(false)
          void logMeal(meal, date)
        }}
        onClose={() => setPickingMeal(false)}
        emptyText={t.meals.empty}
      />
    </div>
  )
}

function SecondaryStat({ label, value, of }: { label: string; value: string; of?: string }) {
  return (
    <div className="today__stat">
      <div className="today__stat-label">{label}</div>
      <div className="num">
        {value}
        {of ? <span className="faint"> / {of}</span> : null} g
      </div>
    </div>
  )
}
