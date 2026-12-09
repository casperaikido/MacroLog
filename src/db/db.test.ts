import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { db, deleteAllData, newId } from './db.ts'
import {
  createProduct,
  updateProduct,
  deleteProduct,
  findByBarcode,
  toggleProductFavorite,
  setDefaultGrams,
  getProduct,
  mealsUsingProduct,
  cleanBarcode,
  ProductInUseError,
  DuplicateBarcodeError,
} from './products.ts'
import {
  createMeal,
  updateMeal,
  deleteMeal,
  duplicateMeal,
  toggleMealFavorite,
  resolveMealById,
} from './meals.ts'
import {
  logProduct,
  logMeal,
  entriesForDate,
  entriesInRange,
  updateEntryGrams,
  deleteEntry,
  recentIds,
} from './diary.ts'
import { getTargets, saveTargets, hasSettings, DEFAULT_TARGETS } from './settings.ts'
import { fmtGrams, fmtKcal } from '../lib/nutrition.ts'

const chicken = {
  name: 'Chicken breast',
  brand: 'Delhaize',
  barcode: '5410228142128',
  nutrients: { kcal: 165, protein: 31, carbs: 0, fat: 3.6, salt: 0.2 },
}
const oats = {
  name: 'Oats',
  nutrients: { kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1 },
}

beforeEach(async () => {
  await deleteAllData()
})

describe('newId', () => {
  it('gives a different id every time', () => {
    expect(newId()).not.toBe(newId())
  })
})

describe('cleanBarcode', () => {
  it('trims a barcode', () => {
    expect(cleanBarcode(' 5410228142128 ')).toBe('5410228142128')
  })

  it('treats blank and missing as no barcode', () => {
    expect(cleanBarcode('')).toBeUndefined()
    expect(cleanBarcode('   ')).toBeUndefined()
    expect(cleanBarcode(undefined)).toBeUndefined()
    expect(cleanBarcode(null)).toBeUndefined()
  })
})

describe('createProduct', () => {
  it('saves a product and reads it back', async () => {
    const saved = await createProduct(chicken)
    const found = await getProduct(saved.id)
    expect(found?.name).toBe('Chicken breast')
    expect(found?.per100g.protein).toBe(31)
    expect(found?.favorite).toBe(false)
  })

  it('calculates kcal when the field was left empty', async () => {
    const saved = await createProduct({ name: 'Mystery', nutrients: { protein: 10, carbs: 20, fat: 5 } })
    expect(saved.per100g.kcal).toBe(165)
  })

  it('defaults the optional nutrients to 0', async () => {
    const saved = await createProduct(oats)
    expect(saved.per100g.sugar).toBe(0)
    expect(saved.per100g.salt).toBe(0)
  })

  it('trims the name and leaves out an empty brand', async () => {
    const saved = await createProduct({ name: '  Rice  ', brand: '  ', nutrients: { protein: 7, carbs: 78, fat: 1 } })
    expect(saved.name).toBe('Rice')
    expect(saved.brand).toBeUndefined()
  })

  it('allows any number of products with no barcode', async () => {
    await createProduct(oats)
    await createProduct({ ...oats, name: 'Oats, other brand' })
    expect(await db.products.count()).toBe(2)
  })

  it('refuses a barcode that already belongs to another product', async () => {
    await createProduct(chicken)
    await expect(createProduct({ ...oats, barcode: chicken.barcode }))
      .rejects.toBeInstanceOf(DuplicateBarcodeError)
  })

  it('names the existing product when a barcode clashes', async () => {
    await createProduct(chicken)
    await expect(createProduct({ ...oats, barcode: chicken.barcode }))
      .rejects.toThrow('already saved as "Chicken breast"')
  })
})

describe('findByBarcode', () => {
  it('finds a scanned product', async () => {
    await createProduct(chicken)
    expect((await findByBarcode('5410228142128'))?.name).toBe('Chicken breast')
  })

  it('finds nothing for an unknown barcode', async () => {
    await createProduct(chicken)
    expect(await findByBarcode('0000000000000')).toBeUndefined()
  })

  it('ignores surrounding spaces from a manual entry', async () => {
    await createProduct(chicken)
    expect((await findByBarcode(' 5410228142128 '))?.name).toBe('Chicken breast')
  })

  it('scanning an unknown code, saving it, then scanning again finds it', async () => {
    expect(await findByBarcode('4006381333931')).toBeUndefined()
    await createProduct({ ...oats, barcode: '4006381333931' })
    expect((await findByBarcode('4006381333931'))?.name).toBe('Oats')
  })
})

describe('updateProduct', () => {
  it('saves an edit', async () => {
    const saved = await createProduct(chicken)
    await updateProduct(saved.id, { ...chicken, name: 'Chicken fillet', nutrients: { ...chicken.nutrients, protein: 29 } })
    const found = await getProduct(saved.id)
    expect(found?.name).toBe('Chicken fillet')
    expect(found?.per100g.protein).toBe(29)
  })

  it('keeps the barcode when it was not touched', async () => {
    const saved = await createProduct(chicken)
    await updateProduct(saved.id, { ...chicken, name: 'Chicken fillet' })
    expect((await getProduct(saved.id))?.barcode).toBe('5410228142128')
  })

  it('clears a barcode that was emptied', async () => {
    const saved = await createProduct(chicken)
    await updateProduct(saved.id, { ...chicken, barcode: '' })
    expect((await getProduct(saved.id))?.barcode).toBeUndefined()
    expect(await findByBarcode('5410228142128')).toBeUndefined()
  })

  it('refuses to take a barcode from another product', async () => {
    await createProduct(chicken)
    const other = await createProduct(oats)
    await expect(updateProduct(other.id, { ...oats, barcode: chicken.barcode }))
      .rejects.toBeInstanceOf(DuplicateBarcodeError)
  })

  it('keeps createdAt and moves updatedAt', async () => {
    const saved = await createProduct(chicken)
    await new Promise((resolve) => setTimeout(resolve, 2))
    const updated = await updateProduct(saved.id, { ...chicken, name: 'Chicken fillet' })
    expect(updated.createdAt).toBe(saved.createdAt)
    expect(updated.updatedAt).toBeGreaterThan(saved.updatedAt)
  })
})

describe('favorites and default grams', () => {
  it('toggles a favorite on and off', async () => {
    const saved = await createProduct(chicken)
    await toggleProductFavorite(saved.id)
    expect((await getProduct(saved.id))?.favorite).toBe(true)
    await toggleProductFavorite(saved.id)
    expect((await getProduct(saved.id))?.favorite).toBe(false)
  })

  it('remembers the last amount eaten', async () => {
    const saved = await createProduct(chicken)
    await setDefaultGrams(saved.id, 173)
    expect((await getProduct(saved.id))?.defaultGrams).toBe(173)
  })

  it('ignores a nonsense amount', async () => {
    const saved = await createProduct(chicken)
    await setDefaultGrams(saved.id, 0)
    expect((await getProduct(saved.id))?.defaultGrams).toBeUndefined()
  })
})

describe('deleting a product', () => {
  it('deletes one that nothing uses', async () => {
    const saved = await createProduct(chicken)
    await deleteProduct(saved.id)
    expect(await getProduct(saved.id)).toBeUndefined()
  })

  it('refuses when a meal is built from it', async () => {
    const product = await createProduct(chicken)
    await createMeal({ name: 'Lunch', items: [{ productId: product.id, grams: 150 }] })
    await expect(deleteProduct(product.id)).rejects.toBeInstanceOf(ProductInUseError)
    expect(await getProduct(product.id)).toBeDefined()
  })

  it('lists the meals that block the delete', async () => {
    const product = await createProduct(chicken)
    await createMeal({ name: 'Lunch', items: [{ productId: product.id, grams: 150 }] })
    await createMeal({ name: 'Dinner', items: [{ productId: product.id, grams: 200 }] })
    await expect(deleteProduct(product.id)).rejects.toSatisfy(
      (error: ProductInUseError) => error.meals.map((m) => m.name).sort().join() === 'Dinner,Lunch',
    )
  })

  it('allows the delete once the meal is gone', async () => {
    const product = await createProduct(chicken)
    const meal = await createMeal({ name: 'Lunch', items: [{ productId: product.id, grams: 150 }] })
    await deleteMeal(meal.id)
    await deleteProduct(product.id)
    expect(await getProduct(product.id)).toBeUndefined()
  })

  it('leaves diary entries alone, since they hold their own snapshot', async () => {
    const product = await createProduct(chicken)
    await logProduct(product, 150, '2026-12-09')
    await deleteProduct(product.id)
    const entries = await entriesForDate('2026-12-09')
    expect(entries).toHaveLength(1)
    expect(fmtGrams(entries[0]!.totals.protein)).toBe('46.5')
  })
})

describe('mealsUsingProduct', () => {
  it('finds nothing when no meal uses it', async () => {
    const product = await createProduct(chicken)
    expect(await mealsUsingProduct(product.id)).toEqual([])
  })
})

describe('meals', () => {
  it('totals a meal of three scanned products', async () => {
    const a = await createProduct(oats)
    const b = await createProduct({ name: 'Milk', nutrients: { kcal: 47, protein: 3.5, carbs: 4.8, fat: 1.6 } })
    const c = await createProduct({ name: 'Whey', nutrients: { kcal: 377, protein: 80, carbs: 5, fat: 5.5 } })
    const meal = await createMeal({
      name: 'Breakfast',
      items: [
        { productId: a.id, grams: 80 },
        { productId: b.id, grams: 200 },
        { productId: c.id, grams: 30 },
      ],
    })
    const resolved = await resolveMealById(meal.id)
    expect(fmtKcal(resolved!.resolved.totals.kcal)).toBe('510')
    expect(fmtGrams(resolved!.resolved.totals.protein)).toBe('41.6')
    expect(resolved!.resolved.grams).toBe(310)
  })

  it('follows an edit to one of its products, because totals are live', async () => {
    const product = await createProduct(oats)
    const meal = await createMeal({ name: 'Porridge', items: [{ productId: product.id, grams: 100 }] })
    expect(fmtKcal((await resolveMealById(meal.id))!.resolved.totals.kcal)).toBe('379')

    await updateProduct(product.id, { ...oats, nutrients: { ...oats.nutrients, kcal: 350 } })
    expect(fmtKcal((await resolveMealById(meal.id))!.resolved.totals.kcal)).toBe('350')
  })

  it('saves an edit to its ingredients', async () => {
    const product = await createProduct(oats)
    const meal = await createMeal({ name: 'Porridge', items: [{ productId: product.id, grams: 100 }] })
    await updateMeal(meal.id, { name: 'Big porridge', items: [{ productId: product.id, grams: 150 }] })
    const resolved = await resolveMealById(meal.id)
    expect(resolved!.meal.name).toBe('Big porridge')
    expect(resolved!.resolved.grams).toBe(150)
  })

  it('duplicates a meal under a free name', async () => {
    const product = await createProduct(oats)
    const meal = await createMeal({ name: 'Porridge', items: [{ productId: product.id, grams: 100 }] })
    const copy = await duplicateMeal(meal.id)
    expect(copy.name).toBe('Porridge copy')
    expect(copy.items).toEqual(meal.items)
    expect(copy.id).not.toBe(meal.id)

    const second = await duplicateMeal(meal.id)
    expect(second.name).toBe('Porridge copy 2')
  })

  it('toggles a meal favorite', async () => {
    const meal = await createMeal({ name: 'Porridge', items: [] })
    await toggleMealFavorite(meal.id)
    expect((await db.meals.get(meal.id))?.favorite).toBe(true)
  })

  it('is undefined for a meal that is gone', async () => {
    expect(await resolveMealById('nope')).toBeUndefined()
  })
})

describe('logging to the diary', () => {
  it('logs a product with a snapshot of what was eaten', async () => {
    const product = await createProduct(chicken)
    await logProduct(product, 173, '2026-12-09')
    const [entry] = await entriesForDate('2026-12-09')
    expect(entry!.name).toBe('Chicken breast')
    expect(entry!.grams).toBe(173)
    expect(fmtKcal(entry!.totals.kcal)).toBe('285')
    expect(fmtGrams(entry!.totals.protein)).toBe('53.6')
  })

  it('remembers the amount as the default for next time', async () => {
    const product = await createProduct(chicken)
    await logProduct(product, 173, '2026-12-09')
    expect((await getProduct(product.id))?.defaultGrams).toBe(173)
  })

  it('logs a meal as one entry at its saved grams', async () => {
    const a = await createProduct(oats)
    const b = await createProduct({ name: 'Milk', nutrients: { kcal: 47, protein: 3.5, carbs: 4.8, fat: 1.6 } })
    const meal = await createMeal({
      name: 'Breakfast',
      items: [{ productId: a.id, grams: 80 }, { productId: b.id, grams: 200 }],
    })
    await logMeal(meal, '2026-12-09')

    const entries = await entriesForDate('2026-12-09')
    expect(entries).toHaveLength(1)
    expect(entries[0]!.kind).toBe('meal')
    expect(entries[0]!.name).toBe('Breakfast')
    expect(entries[0]!.grams).toBe(280)
    expect(fmtKcal(entries[0]!.totals.kcal)).toBe('397')
  })

  it('keeps a logged meal unchanged when the meal is edited afterwards', async () => {
    const product = await createProduct(oats)
    const meal = await createMeal({ name: 'Porridge', items: [{ productId: product.id, grams: 100 }] })
    await logMeal(meal, '2026-12-01')

    await updateMeal(meal.id, { name: 'Porridge', items: [{ productId: product.id, grams: 500 }] })
    const [entry] = await entriesForDate('2026-12-01')
    expect(entry!.grams).toBe(100)
    expect(fmtKcal(entry!.totals.kcal)).toBe('379')
  })

  it('logs to a past date and shows up only on that date', async () => {
    const product = await createProduct(chicken)
    await logProduct(product, 100, '2026-12-01')
    expect(await entriesForDate('2026-12-01')).toHaveLength(1)
    expect(await entriesForDate('2026-12-09')).toHaveLength(0)
    expect(await entriesForDate('2026-11-30')).toHaveLength(0)
  })

  it('orders a day by when things were logged', async () => {
    const product = await createProduct(chicken)
    await logProduct(product, 100, '2026-12-09')
    await new Promise((resolve) => setTimeout(resolve, 2))
    await logProduct(product, 50, '2026-12-09')
    const entries = await entriesForDate('2026-12-09')
    expect(entries.map((e) => e.grams)).toEqual([100, 50])
  })
})

describe('editing a logged entry', () => {
  it('rescales the snapshot when the amount is corrected', async () => {
    const product = await createProduct(chicken)
    const entry = await logProduct(product, 150, '2026-12-09')
    await updateEntryGrams(entry.id, 300)
    const [updated] = await entriesForDate('2026-12-09')
    expect(updated!.grams).toBe(300)
    expect(fmtGrams(updated!.totals.protein)).toBe('93.0')
  })

  it('does not pull in a later edit to the product', async () => {
    const product = await createProduct(chicken)
    const entry = await logProduct(product, 150, '2026-12-01')

    // The label was wrong and gets fixed today.
    await updateProduct(product.id, { ...chicken, nutrients: { ...chicken.nutrients, protein: 10 } })
    await updateEntryGrams(entry.id, 300)

    const [updated] = await entriesForDate('2026-12-01')
    // 31 g/100 g as logged, not the 10 g it says now.
    expect(fmtGrams(updated!.totals.protein)).toBe('93.0')
  })

  it('deletes an entry', async () => {
    const product = await createProduct(chicken)
    const entry = await logProduct(product, 150, '2026-12-09')
    await deleteEntry(entry.id)
    expect(await entriesForDate('2026-12-09')).toHaveLength(0)
  })
})

describe('editing a product never changes earlier days', () => {
  it('leaves an entry from a past day exactly as it was', async () => {
    const product = await createProduct(chicken)
    await logProduct(product, 200, '2026-12-01')
    const before = (await entriesForDate('2026-12-01'))[0]!

    await updateProduct(product.id, {
      name: 'Chicken breast, raw',
      nutrients: { kcal: 100, protein: 5, carbs: 50, fat: 1 },
    })

    const after = (await entriesForDate('2026-12-01'))[0]!
    expect(after.name).toBe(before.name)
    expect(after.totals).toEqual(before.totals)
    expect(fmtKcal(after.totals.kcal)).toBe('330')
  })
})

describe('entriesInRange', () => {
  it('returns the days inside the range, inclusive', async () => {
    const product = await createProduct(chicken)
    for (const date of ['2026-11-30', '2026-12-01', '2026-12-05', '2026-12-09']) {
      await logProduct(product, 100, date)
    }
    const entries = await entriesInRange('2026-12-01', '2026-12-05')
    expect(entries.map((e) => e.date).sort()).toEqual(['2026-12-01', '2026-12-05'])
  })
})

describe('recentIds', () => {
  it('lists distinct products and meals, newest first', async () => {
    const a = await createProduct(chicken)
    const b = await createProduct(oats)
    const meal = await createMeal({ name: 'Breakfast', items: [{ productId: b.id, grams: 50 }] })

    await logProduct(a, 100, '2026-12-09')
    await new Promise((resolve) => setTimeout(resolve, 2))
    await logMeal(meal, '2026-12-09')
    await new Promise((resolve) => setTimeout(resolve, 2))
    await logProduct(b, 100, '2026-12-09')
    await new Promise((resolve) => setTimeout(resolve, 2))
    await logProduct(a, 120, '2026-12-09')

    const recent = await recentIds()
    expect(recent.products).toEqual([a.id, b.id])
    expect(recent.meals).toEqual([meal.id])
  })
})

describe('settings', () => {
  it('starts with no settings saved, which is what first launch checks', async () => {
    expect(await hasSettings()).toBe(false)
    expect(await getTargets()).toEqual(DEFAULT_TARGETS)
  })

  it('saves and reads back targets', async () => {
    await saveTargets({ protein: 180, carbs: 200, fat: 70, fiber: 30 })
    expect(await hasSettings()).toBe(true)
    expect(await getTargets()).toEqual({ protein: 180, carbs: 200, fat: 70, fiber: 30 })
  })

  it('drops a fiber target that was cleared', async () => {
    await saveTargets({ protein: 180, carbs: 200, fat: 70, fiber: 30 })
    await saveTargets({ protein: 180, carbs: 200, fat: 70 })
    expect(await getTargets()).toEqual({ protein: 180, carbs: 200, fat: 70 })
  })

  it('overwrites rather than adding a second row', async () => {
    await saveTargets({ protein: 180, carbs: 200, fat: 70 })
    await saveTargets({ protein: 150, carbs: 220, fat: 60 })
    expect(await db.settings.count()).toBe(1)
    expect((await getTargets()).protein).toBe(150)
  })
})

describe('deleteAllData', () => {
  it('empties every table', async () => {
    const product = await createProduct(chicken)
    await createMeal({ name: 'Lunch', items: [{ productId: product.id, grams: 100 }] })
    await logProduct(product, 100, '2026-12-09')
    await saveTargets({ protein: 180, carbs: 200, fat: 70 })

    await deleteAllData()

    expect(await db.products.count()).toBe(0)
    expect(await db.meals.count()).toBe(0)
    expect(await db.diary.count()).toBe(0)
    expect(await db.settings.count()).toBe(0)
  })
})
