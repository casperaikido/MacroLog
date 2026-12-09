/**
 * Working out what a meal contains. Pure: it is given the products it needs.
 *
 * A meal's totals are always calculated live from its current ingredients, so
 * fixing a product's label fixes every meal built on it. Only the diary keeps
 * snapshots.
 */

import { scale, sum, emptyNutrients, type Nutrients } from './nutrition.ts'

export type IngredientProduct = {
  id: string
  name: string
  brand?: string | undefined
  per100g: Nutrients
}

export type MealItemLike = {
  productId: string
  grams: number
}

export type ResolvedIngredient = {
  productId: string
  grams: number
  /** Missing when the product is gone, which deletion normally prevents. */
  product: IngredientProduct | undefined
  totals: Nutrients
}

export type ResolvedMeal = {
  ingredients: ResolvedIngredient[]
  totals: Nutrients
  /** Total weight of the meal: what gets logged as its grams. */
  grams: number
  /** Ids of ingredients whose product could not be found. */
  missing: string[]
}

/** Indexes products by id, for resolving meals. */
export function indexById<T extends { id: string }>(products: readonly T[]): Map<string, T> {
  return new Map(products.map((product) => [product.id, product]))
}

/** Puts a meal's ingredients together with their products and totals it up. */
export function resolveMeal(
  items: readonly MealItemLike[],
  products: ReadonlyMap<string, IngredientProduct>,
): ResolvedMeal {
  const ingredients: ResolvedIngredient[] = items.map((item) => {
    const product = products.get(item.productId)
    return {
      productId: item.productId,
      grams: item.grams,
      product,
      totals: product ? scale(product.per100g, item.grams) : emptyNutrients(),
    }
  })

  return {
    ingredients,
    totals: sum(ingredients.map((ingredient) => ingredient.totals)),
    grams: items.reduce((total, item) => total + Math.max(0, item.grams || 0), 0),
    missing: ingredients
      .filter((ingredient) => ingredient.product === undefined)
      .map((ingredient) => ingredient.productId),
  }
}

/** A one-line summary of a meal's ingredients, for the meal list. */
export function describeIngredients(meal: ResolvedMeal, limit = 3): string {
  const names = meal.ingredients.map((i) => i.product?.name ?? 'Missing food')
  if (names.length === 0) return 'No ingredients'
  if (names.length <= limit) return names.join(', ')
  return `${names.slice(0, limit).join(', ')} +${names.length - limit}`
}

/** "Breakfast copy", "Breakfast copy 2", ... — a name not already taken. */
export function copyName(name: string, existing: readonly string[]): string {
  const taken = new Set(existing.map((n) => n.toLowerCase()))
  const base = `${name} copy`
  if (!taken.has(base.toLowerCase())) return base
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base} ${i}`
    if (!taken.has(candidate.toLowerCase())) return candidate
  }
  return base
}
