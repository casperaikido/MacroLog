import { useEffect, useState } from 'react'
import { Sheet } from './Sheet.tsx'
import { NumberField, TextField, Messages } from './NumberField.tsx'
import { parseDecimal, toInputValue } from '../lib/numbers.ts'
import { hasErrors, validateProduct } from '../lib/validation.ts'
import { kcalFromMacros, fmtKcal } from '../lib/nutrition.ts'
import {
  createProduct,
  updateProduct,
  DuplicateBarcodeError,
  type ProductInput,
} from '../db/products.ts'
import type { Product } from '../db/types.ts'
import { t } from '../strings.ts'

type Fields = {
  name: string
  brand: string
  barcode: string
  kcal: string
  protein: string
  carbs: string
  fat: string
  fiber: string
  sugar: string
  salt: string
}

const empty: Fields = {
  name: '', brand: '', barcode: '',
  kcal: '', protein: '', carbs: '', fat: '', fiber: '', sugar: '', salt: '',
}

function fieldsFrom(product: Product): Fields {
  return {
    name: product.name,
    brand: product.brand ?? '',
    barcode: product.barcode ?? '',
    kcal: toInputValue(product.per100g.kcal),
    protein: toInputValue(product.per100g.protein),
    carbs: toInputValue(product.per100g.carbs),
    fat: toInputValue(product.per100g.fat),
    fiber: toInputValue(product.per100g.fiber),
    sugar: toInputValue(product.per100g.sugar),
    salt: toInputValue(product.per100g.salt),
  }
}

/**
 * Adding or editing a food. Everything is per 100 g, which is how labels are
 * written, so nothing has to be converted while typing it in.
 */
export function ProductFormSheet({
  open,
  product,
  barcode,
  onClose,
  onSaved,
}: {
  open: boolean
  /** The food being edited, or undefined when adding a new one. */
  product?: Product | undefined
  /** Prefilled barcode, when this was opened by a scan that found nothing. */
  barcode?: string | undefined
  onClose: () => void
  onSaved?: (product: Product) => void
}) {
  const [fields, setFields] = useState<Fields>(empty)
  const [submitted, setSubmitted] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setFields(product ? fieldsFrom(product) : { ...empty, barcode: barcode ?? '' })
    setSubmitted(false)
    setSaveError(null)
  }, [open, product, barcode])

  const set = (key: keyof Fields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }))

  const nutrients = {
    kcal: parseDecimal(fields.kcal),
    protein: parseDecimal(fields.protein) as number,
    carbs: parseDecimal(fields.carbs) as number,
    fat: parseDecimal(fields.fat) as number,
    fiber: parseDecimal(fields.fiber),
    sugar: parseDecimal(fields.sugar),
    salt: parseDecimal(fields.salt),
  }

  const check = validateProduct({
    name: fields.name,
    brand: fields.brand,
    barcode: fields.barcode,
    nutrients,
  })

  // What the kcal field would be filled with if left empty.
  const calculatedKcal = kcalFromMacros(
    nutrients.protein ?? 0,
    nutrients.carbs ?? 0,
    nutrients.fat ?? 0,
  )

  const save = async () => {
    setSubmitted(true)
    setSaveError(null)
    if (hasErrors(check)) return

    const input: ProductInput = {
      name: fields.name,
      brand: fields.brand,
      barcode: fields.barcode,
      nutrients,
      ...(product ? { favorite: product.favorite } : {}),
    }

    try {
      const saved = product
        ? await updateProduct(product.id, input)
        : await createProduct(input)
      onSaved?.(saved)
      onClose()
    } catch (error) {
      setSaveError(
        error instanceof DuplicateBarcodeError ? error.message : t.errors.generic,
      )
    }
  }

  return (
    <Sheet
      open={open}
      title={product ? t.product.editTitle : t.product.newTitle}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn--primary btn--block" onClick={save}>
          {t.common.save}
        </button>
      }
    >
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <TextField
          label={t.product.name}
          value={fields.name}
          onChange={set('name')}
          placeholder={t.product.namePlaceholder}
          required
        />
        <TextField label={t.product.brandOptional} value={fields.brand} onChange={set('brand')} />
        <TextField
          label={t.product.barcodeOptional}
          value={fields.barcode}
          onChange={set('barcode')}
          inputMode="numeric"
        />

        <h3 style={{ marginTop: 'var(--gap-sm)' }}>{t.product.nutrientsTitle}</h3>

        <NumberField
          label={t.common.kcal}
          value={fields.kcal}
          onChange={set('kcal')}
          placeholder={t.product.kcalPlaceholder}
          hint={
            fields.kcal.trim() === ''
              ? `${t.product.kcalCalculated} ${fmtKcal(calculatedKcal)} kcal.`
              : undefined
          }
        />

        <div className="field-row">
          <NumberField label={t.common.protein} value={fields.protein} onChange={set('protein')} suffix="g" required />
          <NumberField label={t.common.carbs} value={fields.carbs} onChange={set('carbs')} suffix="g" required />
        </div>
        <div className="field-row">
          <NumberField label={t.common.fat} value={fields.fat} onChange={set('fat')} suffix="g" required />
          <NumberField label={t.common.fiber} value={fields.fiber} onChange={set('fiber')} suffix="g" />
        </div>
        <div className="field-row">
          <NumberField label={t.common.sugar} value={fields.sugar} onChange={set('sugar')} suffix="g" />
          <NumberField label={t.common.salt} value={fields.salt} onChange={set('salt')} suffix="g" />
        </div>

        <Messages
          errors={[...(submitted ? check.errors : []), ...(saveError ? [saveError] : [])]}
          warnings={check.warnings}
        />

        <button type="submit" className="visually-hidden">{t.common.save}</button>
      </form>
    </Sheet>
  )
}
