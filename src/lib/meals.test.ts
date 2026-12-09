import { describe, it, expect } from 'vitest'
import { indexById, resolveMeal, describeIngredients, copyName } from './meals.ts'
import { emptyNutrients, fmtGrams, fmtKcal, type Nutrients } from './nutrition.ts'

const per100g = (over: Partial<Nutrients>): Nutrients => ({ ...emptyNutrients(), ...over })

const oats = { id: 'p1', name: 'Oats', brand: 'Quaker', per100g: per100g({ kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1 }) }
const milk = { id: 'p2', name: 'Semi-skimmed milk', brand: undefined, per100g: per100g({ kcal: 47, protein: 3.5, carbs: 4.8, fat: 1.6 }) }
const whey = { id: 'p3', name: 'Whey protein', brand: 'Bulk', per100g: per100g({ kcal: 377, protein: 80, carbs: 5, fat: 5.5 }) }
const products = indexById([oats, milk, whey])

const breakfast = [
  { productId: 'p1', grams: 80 },
  { productId: 'p2', grams: 200 },
  { productId: 'p3', grams: 30 },
]

describe('indexById', () => {
  it('finds a product by its id', () => {
    expect(indexById([oats, milk]).get('p2')).toBe(milk)
  })

  it('is empty for no products', () => {
    expect(indexById([]).size).toBe(0)
  })
})

describe('resolveMeal', () => {
  it('totals three scanned products correctly', () => {
    const meal = resolveMeal(breakfast, products)
    // 80 g oats + 200 g milk + 30 g whey
    expect(fmtKcal(meal.totals.kcal)).toBe('510')
    expect(fmtGrams(meal.totals.protein)).toBe('41.6')
    expect(fmtGrams(meal.totals.carbs)).toBe('65.3')
    expect(fmtGrams(meal.totals.fat)).toBe('10.1')
    expect(fmtGrams(meal.totals.fiber)).toBe('8.1')
  })

  it('totals the weight of the whole meal', () => {
    expect(resolveMeal(breakfast, products).grams).toBe(310)
  })

  it('keeps the ingredients in order with their own totals', () => {
    const meal = resolveMeal(breakfast, products)
    expect(meal.ingredients.map((i) => i.product?.name)).toEqual([
      'Oats', 'Semi-skimmed milk', 'Whey protein',
    ])
    expect(fmtGrams(meal.ingredients[0]!.totals.protein)).toBe('10.6')
  })

  it('is zero for a meal with no ingredients', () => {
    const meal = resolveMeal([], products)
    expect(meal.totals).toEqual(emptyNutrients())
    expect(meal.grams).toBe(0)
    expect(meal.missing).toEqual([])
  })

  it('reports an ingredient whose product is gone instead of counting it', () => {
    const meal = resolveMeal([{ productId: 'ghost', grams: 50 }], products)
    expect(meal.missing).toEqual(['ghost'])
    expect(meal.totals).toEqual(emptyNutrients())
    expect(meal.ingredients[0]!.product).toBeUndefined()
  })

  it('still totals the ingredients it can resolve', () => {
    const meal = resolveMeal([{ productId: 'p2', grams: 100 }, { productId: 'ghost', grams: 50 }], products)
    expect(fmtKcal(meal.totals.kcal)).toBe('47')
    expect(meal.missing).toEqual(['ghost'])
  })

  it('counts the same product twice when it is listed twice', () => {
    const meal = resolveMeal([{ productId: 'p2', grams: 100 }, { productId: 'p2', grams: 100 }], products)
    expect(fmtKcal(meal.totals.kcal)).toBe('94')
    expect(meal.grams).toBe(200)
  })
})

describe('describeIngredients', () => {
  it('lists a short meal in full', () => {
    expect(describeIngredients(resolveMeal(breakfast, products)))
      .toBe('Oats, Semi-skimmed milk, Whey protein')
  })

  it('counts the rest once the list gets long', () => {
    const many = resolveMeal(
      [...breakfast, { productId: 'p2', grams: 10 }, { productId: 'p1', grams: 10 }],
      products,
    )
    expect(describeIngredients(many)).toBe('Oats, Semi-skimmed milk, Whey protein +2')
  })

  it('says so when there is nothing in it', () => {
    expect(describeIngredients(resolveMeal([], products))).toBe('No ingredients')
  })
})

describe('copyName', () => {
  it('adds "copy"', () => {
    expect(copyName('Breakfast', ['Breakfast'])).toBe('Breakfast copy')
  })

  it('numbers further copies', () => {
    expect(copyName('Breakfast', ['Breakfast', 'Breakfast copy'])).toBe('Breakfast copy 2')
    expect(copyName('Breakfast', ['Breakfast', 'Breakfast copy', 'Breakfast copy 2']))
      .toBe('Breakfast copy 3')
  })

  it('ignores case when checking what is taken', () => {
    expect(copyName('Breakfast', ['breakfast copy'])).toBe('Breakfast copy 2')
  })
})
