import { db, newId } from './db.ts'
import { getProducts, setDefaultGrams } from './products.ts'
import type { DiaryEntry, ISODate, Meal, Product } from './types.ts'
import { scale, rescale } from '../lib/nutrition.ts'
import { indexById, resolveMeal } from '../lib/meals.ts'
import { distinctRecentIds } from '../lib/search.ts'

/**
 * Logging always writes a snapshot of what was eaten. Nothing here reads back
 * through to a product, so editing a food later cannot rewrite a past day.
 */

export async function entriesForDate(date: ISODate): Promise<DiaryEntry[]> {
  return db.diary.where('date').equals(date).sortBy('createdAt')
}

export async function entriesInRange(from: ISODate, to: ISODate): Promise<DiaryEntry[]> {
  return db.diary.where('date').between(from, to, true, true).toArray()
}

export async function getEntry(id: string): Promise<DiaryEntry | undefined> {
  return db.diary.get(id)
}

/** Logs an amount of a product, and remembers the amount for next time. */
export async function logProduct(
  product: Product,
  grams: number,
  date: ISODate,
): Promise<DiaryEntry> {
  const entry: DiaryEntry = {
    id: newId(),
    date,
    kind: 'product',
    refId: product.id,
    name: product.name,
    grams,
    totals: scale(product.per100g, grams),
    createdAt: Date.now(),
  }
  await db.diary.add(entry)
  await setDefaultGrams(product.id, grams)
  return entry
}

/**
 * Logs a whole meal as one entry, at the grams it was saved with.
 * Its totals are worked out from the products as they are right now, then
 * frozen into the entry.
 */
export async function logMeal(meal: Meal, date: ISODate): Promise<DiaryEntry> {
  const products = await getProducts(meal.items.map((item) => item.productId))
  const resolved = resolveMeal(meal.items, indexById(products))

  const entry: DiaryEntry = {
    id: newId(),
    date,
    kind: 'meal',
    refId: meal.id,
    name: meal.name,
    grams: resolved.grams,
    totals: resolved.totals,
    createdAt: Date.now(),
  }
  await db.diary.add(entry)
  return entry
}

/**
 * Corrects the amount of a logged product.
 *
 * The snapshot is rescaled from itself rather than re-read from the product,
 * so a correction made today uses the values the entry was logged with.
 */
export async function updateEntryGrams(id: string, grams: number): Promise<void> {
  const entry = await db.diary.get(id)
  if (!entry) return
  await db.diary.update(id, {
    grams,
    totals: rescale(entry.totals, entry.grams, grams),
  })
}

export async function deleteEntry(id: string): Promise<void> {
  await db.diary.delete(id)
}

/** The newest entries, for working out what was logged recently. */
export async function recentEntries(limit = 200): Promise<DiaryEntry[]> {
  return db.diary.orderBy('createdAt').reverse().limit(limit).toArray()
}

/** The last 20 distinct products and meals logged, newest first. */
export async function recentIds(limit = 20): Promise<{ products: string[]; meals: string[] }> {
  const entries = await recentEntries()
  return {
    products: distinctRecentIds(entries, 'product', limit),
    meals: distinctRecentIds(entries, 'meal', limit),
  }
}
