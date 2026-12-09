import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { TextField, NumberField, Messages } from '../components/NumberField.tsx'
import { MacroSummary, MinorNutrients } from '../components/MacroSummary.tsx'
import { PickerSheet } from '../components/PickerSheet.tsx'
import { BarcodeScanner } from '../components/BarcodeScanner.tsx'
import { ProductFormSheet } from '../components/ProductFormSheet.tsx'
import { MACRO_COLOR, MACRO_LABEL } from '../components/charts/colors.ts'
import { useMeal, useProducts, useRecentIds } from '../state/useData.ts'
import { indexById, resolveMeal } from '../lib/meals.ts'
import { MACRO_KEYS, energyPercent, roundPercentages, fmtGrams, fmtKcal } from '../lib/nutrition.ts'
import { parseDecimal, toInputValue } from '../lib/numbers.ts'
import { hasErrors, validateMeal } from '../lib/validation.ts'
import { createMeal, updateMeal } from '../db/meals.ts'
import { findByBarcode } from '../db/products.ts'
import type { MealItem, Product } from '../db/types.ts'
import { t } from '../strings.ts'

/**
 * Building a meal: a name and a set of foods with their amounts.
 *
 * The totals underneath are live — they are read from the products as they
 * are now, not stored — so a meal always reflects what is actually in it.
 */
export function MealBuilder() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isNew = id === 'new' || id === undefined
  const existing = useMeal(isNew ? undefined : id)
  const products = useProducts()
  const recent = useRecentIds()

  const [name, setName] = useState('')
  const [items, setItems] = useState<MealItem[]>([])
  const [loaded, setLoaded] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const [picking, setPicking] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [newProductBarcode, setNewProductBarcode] = useState<string | null>(null)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingGrams, setEditingGrams] = useState('')

  // Fill the form once the meal has loaded.
  useEffect(() => {
    if (isNew) {
      setLoaded(true)
      return
    }
    if (loaded || existing === undefined) return
    if (existing === null) {
      navigate('/meals', { replace: true })
      return
    }
    setName(existing.name)
    setItems(existing.items.map((item) => ({ ...item })))
    setLoaded(true)
  }, [existing, isNew, loaded, navigate])

  const productIndex = useMemo(() => indexById(products ?? []), [products])
  const resolved = useMemo(() => resolveMeal(items, productIndex), [items, productIndex])
  const percents = roundPercentages(energyPercent(resolved.totals))

  const check = validateMeal({ name, items })

  const addProduct = (product: Product) => {
    setItems((current) => [
      ...current,
      { productId: product.id, grams: product.defaultGrams ?? 100 },
    ])
  }

  const handleScan = async (code: string) => {
    const product = await findByBarcode(code)
    setScanning(false)
    if (product) addProduct(product)
    else setNewProductBarcode(code)
  }

  const save = async () => {
    setSubmitted(true)
    if (hasErrors(check)) return
    if (isNew) await createMeal({ name, items })
    else if (id) await updateMeal(id, { name, items })
    navigate('/meals')
  }

  const commitGrams = () => {
    const grams = parseDecimal(editingGrams)
    if (editingIndex === null || grams === null || grams <= 0) {
      setEditingIndex(null)
      return
    }
    setItems((current) =>
      current.map((item, index) => (index === editingIndex ? { ...item, grams } : item)),
    )
    setEditingIndex(null)
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <button type="button" className="icon-btn" onClick={() => navigate('/meals')} aria-label={t.common.back}>
          <Icon name="chevronLeft" />
        </button>
        <h1 style={{ flex: 1 }}>{isNew ? t.meals.builderNew : t.meals.builderEdit}</h1>
        <button type="button" className="btn btn--small btn--primary" onClick={() => void save()}>
          {t.common.save}
        </button>
      </header>

      <div className="stack">
        <TextField
          label={t.meals.name}
          value={name}
          onChange={setName}
          placeholder={t.meals.namePlaceholder}
          required
        />

        <section>
          <div className="row row--between" style={{ marginBottom: 'var(--gap-sm)' }}>
            <div className="card-title" style={{ margin: 0 }}>{t.meals.ingredients}</div>
          </div>

          {items.length === 0 ? (
            <div className="empty"><p>{t.meals.noIngredients}</p></div>
          ) : (
            <ul className="list">
              {resolved.ingredients.map((ingredient, index) => (
                <li key={`${ingredient.productId}-${index}`} className="list-item">
                  <button
                    type="button"
                    className="list-item__tap"
                    onClick={() => {
                      setEditingIndex(index)
                      setEditingGrams(toInputValue(ingredient.grams))
                    }}
                  >
                    <span className="list-item__name">
                      {ingredient.product?.name ?? t.meals.missingProduct}
                    </span>
                    <span className="list-item__meta num">
                      {fmtGrams(ingredient.grams)} g · {fmtKcal(ingredient.totals.kcal)} kcal
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                    aria-label={`${t.meals.removeIngredient}: ${ingredient.product?.name ?? ''}`}
                  >
                    <Icon name="close" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="row" style={{ marginTop: 'var(--gap)' }}>
            <button type="button" className="btn btn--block" onClick={() => setPicking(true)}>
              <Icon name="search" size={18} />
              {t.meals.addBySearch}
            </button>
            <button type="button" className="btn btn--block" onClick={() => setScanning(true)}>
              <Icon name="scan" size={18} />
              {t.meals.addByScan}
            </button>
          </div>
        </section>

        <section className="card">
          <div className="card-title">{t.meals.totals}</div>
          <MacroSummary totals={resolved.totals} size="large" />
          <div style={{ marginTop: 'var(--gap)' }} className="stack">
            <MinorNutrients totals={resolved.totals} />
            <div className="row small" style={{ gap: 'var(--gap-md)' }}>
              <span className="faint num">{fmtGrams(resolved.grams)} g total</span>
              <span className="spacer" />
              {MACRO_KEYS.map((key) => (
                <span key={key} style={{ color: MACRO_COLOR[key] }} className="num">
                  {MACRO_LABEL[key].slice(0, 1)} {percents[key]}%
                </span>
              ))}
            </div>
          </div>
        </section>

        <Messages errors={submitted ? check.errors : []} warnings={check.warnings} />
      </div>

      <PickerSheet
        open={picking}
        title={t.meals.chooseFood}
        items={products ?? []}
        recentIds={recent?.products ?? []}
        describe={(product) => `${fmtKcal(product.per100g.kcal)} kcal / 100 g`}
        onPick={(product) => {
          addProduct(product)
          setPicking(false)
        }}
        onClose={() => setPicking(false)}
        emptyText={t.foods.empty}
      />

      <Sheet open={scanning} title={t.meals.addByScan} onClose={() => setScanning(false)}>
        {/* Mounted only while the sheet is open, so the camera stops with it. */}
        {scanning ? <BarcodeScanner onDetected={(code) => void handleScan(code)} autoStart /> : null}
      </Sheet>

      <ProductFormSheet
        open={newProductBarcode !== null}
        barcode={newProductBarcode ?? undefined}
        onClose={() => setNewProductBarcode(null)}
        onSaved={(product) => addProduct(product)}
      />

      <Sheet
        open={editingIndex !== null}
        title={t.grams.title}
        onClose={() => setEditingIndex(null)}
        footer={
          <button type="button" className="btn btn--primary btn--block" onClick={commitGrams}>
            {t.common.done}
          </button>
        }
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            commitGrams()
          }}
        >
          <NumberField
            label={t.grams.amount}
            value={editingGrams}
            onChange={setEditingGrams}
            suffix="g"
            autoFocus
          />
          <button type="submit" className="visually-hidden">{t.common.done}</button>
        </form>
      </Sheet>
    </div>
  )
}
