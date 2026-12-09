import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db.ts'
import { DEFAULT_TARGETS } from '../db/settings.ts'
import { entriesForDate, recentIds } from '../db/diary.ts'
import { indexById } from '../lib/meals.ts'
import type { ISODate } from '../lib/dates.ts'

/**
 * Live reads of the database.
 *
 * Dexie re-runs each of these whenever the data behind it changes, so logging
 * something on Scan updates Today without either screen knowing about the other.
 */

/** Every product, held in memory: searching a thousand of them is instant. */
export function useProducts() {
  return useLiveQuery(() => db.products.toArray(), [], undefined)
}

export function useProductIndex() {
  const products = useProducts()
  return products ? indexById(products) : undefined
}

export function useMeals() {
  return useLiveQuery(() => db.meals.toArray(), [], undefined)
}

export function useMeal(id: string | undefined) {
  return useLiveQuery(
    async () => (id ? ((await db.meals.get(id)) ?? null) : null),
    [id],
    undefined,
  )
}

export function useProduct(id: string | undefined) {
  return useLiveQuery(
    async () => (id ? ((await db.products.get(id)) ?? null) : null),
    [id],
    undefined,
  )
}

export function useEntries(date: ISODate) {
  return useLiveQuery(() => entriesForDate(date), [date], undefined)
}

export function useEntriesInRange(from: ISODate, to: ISODate) {
  return useLiveQuery(
    () => db.diary.where('date').between(from, to, true, true).toArray(),
    [from, to],
    undefined,
  )
}

export function useRecentIds() {
  return useLiveQuery(() => recentIds(), [], undefined)
}

/** The saved targets, or the defaults until they have been set. */
export function useTargets() {
  return useLiveQuery(async () => (await db.settings.get('settings'))?.targets ?? DEFAULT_TARGETS, [], undefined)
}

/** Undefined while loading, then whether targets have ever been saved. */
export function useHasSettings() {
  return useLiveQuery(async () => (await db.settings.get('settings')) !== undefined, [], undefined)
}
