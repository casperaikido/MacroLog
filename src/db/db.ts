import Dexie, { type EntityTable } from 'dexie'
import type { Product, Meal, DiaryEntry, Settings } from './types.ts'

/**
 * The whole of MacroLog's storage: one IndexedDB database on this phone.
 * Nothing is ever sent anywhere.
 */
export class MacroLogDB extends Dexie {
  products!: EntityTable<Product, 'id'>
  meals!: EntityTable<Meal, 'id'>
  diary!: EntityTable<DiaryEntry, 'id'>
  settings!: EntityTable<Settings, 'id'>

  constructor(name = 'macrolog') {
    super(name)
    // Version 1. Add a new .version() block for any later schema change
    // rather than editing this one, so existing phones upgrade cleanly.
    this.version(1).stores({
      // `&barcode` is unique, and Dexie leaves rows without one out of the
      // index, so any number of products can have no barcode at all.
      products: 'id, &barcode, name, favorite, updatedAt',
      meals: 'id, name, favorite, updatedAt',
      diary: 'id, date, createdAt, [kind+refId], [date+createdAt]',
      settings: 'id',
    })
  }
}

export const db = new MacroLogDB()

/**
 * Asks the browser to keep this data rather than evicting it under storage
 * pressure. iOS may say no; there is nothing to do about that but ask.
 */
export async function requestPersistence(): Promise<boolean> {
  if (!('storage' in navigator) || !navigator.storage?.persist) return false
  try {
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

/** A new id. `crypto.randomUUID` is available on every browser that runs this. */
export function newId(): string {
  return crypto.randomUUID()
}

/** Wipes everything, for the "Delete all data" button. */
export async function deleteAllData(): Promise<void> {
  await db.transaction('rw', db.products, db.meals, db.diary, db.settings, async () => {
    await Promise.all([
      db.products.clear(),
      db.meals.clear(),
      db.diary.clear(),
      db.settings.clear(),
    ])
  })
}
