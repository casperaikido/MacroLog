/**
 * Form validation. Pure, so the forms and the tests agree on the rules.
 *
 * An `error` blocks saving. A `warning` is shown but saves anyway: a product
 * whose macros do not quite add up is usually a label that does not add up,
 * and refusing to save it would help nobody.
 */

import { exceedsHundredGrams, macroWeight, type NutrientInput } from './nutrition.ts'

export type ValidationResult = {
  errors: string[]
  warnings: string[]
}

export const ok: ValidationResult = { errors: [], warnings: [] }

export function hasErrors(result: ValidationResult): boolean {
  return result.errors.length > 0
}

export type ProductFormValues = {
  name: string
  brand?: string
  barcode?: string
  nutrients: NutrientInput
}

/** A barcode is 8 to 14 digits: EAN-8 through GTIN-14. */
export function isValidBarcode(barcode: string): boolean {
  return /^\d{8,14}$/.test(barcode.trim())
}

export function validateProduct(values: ProductFormValues): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []
  const n = values.nutrients

  if (values.name.trim() === '') errors.push('Name is required.')

  const required: [string, number | null | undefined][] = [
    ['Protein', n.protein],
    ['Carbs', n.carbs],
    ['Fat', n.fat],
  ]
  for (const [label, value] of required) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      errors.push(`${label} is required.`)
    }
  }

  const everyValue: [string, number | null | undefined][] = [
    ...required,
    ['kcal', n.kcal],
    ['Fiber', n.fiber],
    ['Sugar', n.sugar],
    ['Salt', n.salt],
  ]
  const negative = everyValue
    .filter(([, value]) => typeof value === 'number' && value < 0)
    .map(([label]) => label)
  if (negative.length > 0) {
    errors.push(`${negative.join(', ')} cannot be negative.`)
  }

  if (values.barcode !== undefined && values.barcode.trim() !== '' && !isValidBarcode(values.barcode)) {
    errors.push('A barcode is 8 to 14 digits.')
  }

  const weighable = {
    protein: n.protein ?? 0,
    carbs: n.carbs ?? 0,
    fat: n.fat ?? 0,
    fiber: n.fiber ?? 0,
  }
  if (exceedsHundredGrams(weighable)) {
    warnings.push(
      `Protein, carbs, fat and fiber add up to ${macroWeight(weighable).toFixed(1)} g per 100 g. Check the label.`,
    )
  }

  return { errors, warnings }
}

/** Grams eaten, or grams of an ingredient. */
export function validateGrams(grams: number | null): ValidationResult {
  if (grams === null || !Number.isFinite(grams)) {
    return { errors: ['Enter an amount in grams.'], warnings: [] }
  }
  if (grams < 0) return { errors: ['Grams cannot be negative.'], warnings: [] }
  if (grams === 0) return { errors: ['Enter more than 0 g.'], warnings: [] }
  if (grams > 10_000) {
    return { errors: [], warnings: [`${grams} g is a lot. Check the amount.`] }
  }
  return { errors: [], warnings: [] }
}

export type TargetFormValues = {
  protein: number | null
  carbs: number | null
  fat: number | null
  fiber?: number | null
}

export function validateTargets(values: TargetFormValues): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  const required: [string, number | null | undefined][] = [
    ['Protein', values.protein],
    ['Carbs', values.carbs],
    ['Fat', values.fat],
  ]
  for (const [label, value] of required) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      errors.push(`A ${label.toLowerCase()} target is required.`)
    } else if (value < 0) {
      errors.push(`${label} cannot be negative.`)
    }
  }
  if (values.fiber !== null && values.fiber !== undefined && values.fiber < 0) {
    errors.push('Fiber cannot be negative.')
  }

  const total = (values.protein ?? 0) + (values.carbs ?? 0) + (values.fat ?? 0)
  if (errors.length === 0 && total === 0) {
    errors.push('Set at least one target above 0.')
  }

  return { errors, warnings }
}

export type MealFormValues = {
  name: string
  items: { productId: string; grams: number }[]
}

export function validateMeal(values: MealFormValues): ValidationResult {
  const errors: string[] = []
  if (values.name.trim() === '') errors.push('Name is required.')
  if (values.items.length === 0) errors.push('Add at least one ingredient.')
  if (values.items.some((item) => !Number.isFinite(item.grams) || item.grams <= 0)) {
    errors.push('Every ingredient needs an amount above 0 g.')
  }
  return { errors, warnings: [] }
}
