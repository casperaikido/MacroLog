import type { Nutrients, MacroTargets } from '../lib/nutrition.ts'
import type { ISODate } from '../lib/dates.ts'

export type { Nutrients, MacroTargets, ISODate }

/** A food, with its nutrients always per 100 g. */
export type Product = {
  id: string
  /** EAN/UPC, when the product was scanned. Unique across products that have one. */
  barcode?: string
  name: string
  brand?: string
  per100g: Nutrients
  /** The last amount eaten, prefilled next time. */
  defaultGrams?: number
  favorite: boolean
  createdAt: number
  updatedAt: number
}

export type MealItem = {
  productId: string
  grams: number
}

/** A fixed combination of products, logged in one tap. */
export type Meal = {
  id: string
  name: string
  items: MealItem[]
  favorite: boolean
  createdAt: number
  updatedAt: number
}

export type DiaryKind = 'product' | 'meal'

/**
 * One logged thing on one day.
 *
 * `name` and `totals` are snapshots taken when it was logged, so editing or
 * deleting the product afterwards never rewrites what you ate last Tuesday.
 */
export type DiaryEntry = {
  id: string
  date: ISODate
  kind: DiaryKind
  /** The product or meal this came from. May no longer exist. */
  refId: string
  name: string
  /** Product: grams eaten. Meal: the meal's total grams. */
  grams: number
  /** Absolute amounts eaten, not per 100 g. */
  totals: Nutrients
  createdAt: number
}

export type Settings = {
  id: 'settings'
  targets: MacroTargets
}
