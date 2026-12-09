import { db, newId } from './db.ts'
import type { Product, Meal } from './types.ts'
import { resolveNutrients, type NutrientInput } from '../lib/nutrition.ts'

export type ProductInput = {
  name: string
  brand?: string | undefined
  barcode?: string | undefined
  nutrients: NutrientInput
  favorite?: boolean
  defaultGrams?: number | undefined
}

/** Raised instead of deleting a product that meals are built from. */
export class ProductInUseError extends Error {
  readonly meals: Meal[]
  constructor(meals: Meal[]) {
    super(`This food is used in ${meals.length} meal${meals.length === 1 ? '' : 's'}.`)
    this.name = 'ProductInUseError'
    this.meals = meals
  }
}

/** Raised when a barcode already belongs to another product. */
export class DuplicateBarcodeError extends Error {
  readonly existing: Product
  constructor(existing: Product) {
    super(`That barcode is already saved as "${existing.name}".`)
    this.name = 'DuplicateBarcodeError'
    this.existing = existing
  }
}

/** Trims a barcode, treating blank as absent. */
export function cleanBarcode(barcode: string | undefined | null): string | undefined {
  const trimmed = (barcode ?? '').trim()
  return trimmed === '' ? undefined : trimmed
}

function optional(key: string, value: string | number | undefined) {
  return value === undefined ? {} : { [key]: value }
}

export async function getProduct(id: string): Promise<Product | undefined> {
  return db.products.get(id)
}

export async function getProducts(ids: readonly string[]): Promise<Product[]> {
  const found = await db.products.bulkGet([...ids])
  return found.filter((p): p is Product => p !== undefined)
}

export async function findByBarcode(barcode: string): Promise<Product | undefined> {
  const clean = cleanBarcode(barcode)
  if (clean === undefined) return undefined
  return db.products.where('barcode').equals(clean).first()
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const now = Date.now()
  const barcode = cleanBarcode(input.barcode)
  const brand = input.brand?.trim() || undefined

  if (barcode !== undefined) {
    const existing = await findByBarcode(barcode)
    if (existing) throw new DuplicateBarcodeError(existing)
  }

  const product: Product = {
    id: newId(),
    name: input.name.trim(),
    per100g: resolveNutrients(input.nutrients).per100g,
    favorite: input.favorite ?? false,
    createdAt: now,
    updatedAt: now,
    ...optional('barcode', barcode),
    ...optional('brand', brand),
    ...optional('defaultGrams', input.defaultGrams),
  }
  await db.products.add(product)
  return product
}

/**
 * Saves an edit. Diary entries keep the values they were logged with, so this
 * never changes what any past day says.
 */
export async function updateProduct(id: string, input: ProductInput): Promise<Product> {
  const existing = await db.products.get(id)
  if (!existing) throw new Error('That food no longer exists.')

  const barcode = cleanBarcode(input.barcode)
  const brand = input.brand?.trim() || undefined

  if (barcode !== undefined && barcode !== existing.barcode) {
    const clash = await findByBarcode(barcode)
    if (clash && clash.id !== id) throw new DuplicateBarcodeError(clash)
  }

  const updated: Product = {
    id: existing.id,
    name: input.name.trim(),
    per100g: resolveNutrients(input.nutrients).per100g,
    favorite: input.favorite ?? existing.favorite,
    createdAt: existing.createdAt,
    updatedAt: Date.now(),
    ...optional('barcode', barcode),
    ...optional('brand', brand),
    ...optional('defaultGrams', input.defaultGrams ?? existing.defaultGrams),
  }
  // put, not update: it has to drop a barcode or brand that was cleared.
  await db.products.put(updated)
  return updated
}

/** The meals that would break if this product went away. */
export async function mealsUsingProduct(productId: string): Promise<Meal[]> {
  const meals = await db.meals.toArray()
  return meals.filter((meal) => meal.items.some((item) => item.productId === productId))
}

/** Deletes a product, unless a meal is built from it. */
export async function deleteProduct(id: string): Promise<void> {
  const blocking = await mealsUsingProduct(id)
  if (blocking.length > 0) throw new ProductInUseError(blocking)
  await db.products.delete(id)
}

export async function toggleProductFavorite(id: string): Promise<void> {
  const product = await db.products.get(id)
  if (!product) return
  await db.products.update(id, { favorite: !product.favorite, updatedAt: Date.now() })
}

/** Remembers the amount last eaten, to prefill it next time. */
export async function setDefaultGrams(id: string, grams: number): Promise<void> {
  if (!Number.isFinite(grams) || grams <= 0) return
  await db.products.update(id, { defaultGrams: grams, updatedAt: Date.now() })
}
