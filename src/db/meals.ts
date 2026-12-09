import { db, newId } from './db.ts'
import { getProducts } from './products.ts'
import type { Meal, MealItem } from './types.ts'
import { indexById, resolveMeal, copyName, type ResolvedMeal } from '../lib/meals.ts'

export type MealInput = {
  name: string
  items: MealItem[]
  favorite?: boolean
}

export async function getMeal(id: string): Promise<Meal | undefined> {
  return db.meals.get(id)
}

export async function createMeal(input: MealInput): Promise<Meal> {
  const now = Date.now()
  const meal: Meal = {
    id: newId(),
    name: input.name.trim(),
    items: input.items.map((item) => ({ productId: item.productId, grams: item.grams })),
    favorite: input.favorite ?? false,
    createdAt: now,
    updatedAt: now,
  }
  await db.meals.add(meal)
  return meal
}

export async function updateMeal(id: string, input: MealInput): Promise<Meal> {
  const existing = await db.meals.get(id)
  if (!existing) throw new Error('That meal no longer exists.')
  const updated: Meal = {
    ...existing,
    name: input.name.trim(),
    items: input.items.map((item) => ({ productId: item.productId, grams: item.grams })),
    favorite: input.favorite ?? existing.favorite,
    updatedAt: Date.now(),
  }
  await db.meals.put(updated)
  return updated
}

/**
 * Deletes a meal. Days it was already logged on keep their entries, which hold
 * their own snapshot of what was eaten.
 */
export async function deleteMeal(id: string): Promise<void> {
  await db.meals.delete(id)
}

export async function duplicateMeal(id: string): Promise<Meal> {
  const original = await db.meals.get(id)
  if (!original) throw new Error('That meal no longer exists.')
  const names = (await db.meals.toArray()).map((meal) => meal.name)
  return createMeal({
    name: copyName(original.name, names),
    items: original.items.map((item) => ({ ...item })),
    favorite: false,
  })
}

export async function toggleMealFavorite(id: string): Promise<void> {
  const meal = await db.meals.get(id)
  if (!meal) return
  await db.meals.update(id, { favorite: !meal.favorite, updatedAt: Date.now() })
}

/** A meal with its live totals, read straight from the current products. */
export async function resolveMealById(id: string): Promise<{ meal: Meal; resolved: ResolvedMeal } | undefined> {
  const meal = await db.meals.get(id)
  if (!meal) return undefined
  const products = await getProducts(meal.items.map((item) => item.productId))
  return { meal, resolved: resolveMeal(meal.items, indexById(products)) }
}
