import { describe, it, expect } from 'vitest'
import {
  ok,
  hasErrors,
  isValidBarcode,
  validateProduct,
  validateGrams,
  validateTargets,
  validateMeal,
} from './validation.ts'

const validProduct = {
  name: 'Chicken breast',
  nutrients: { protein: 31, carbs: 0, fat: 3.6, kcal: 165 },
}

describe('ok and hasErrors', () => {
  it('ok is empty', () => {
    expect(ok).toEqual({ errors: [], warnings: [] })
  })

  it('hasErrors ignores warnings', () => {
    expect(hasErrors({ errors: [], warnings: ['careful'] })).toBe(false)
    expect(hasErrors({ errors: ['no'], warnings: [] })).toBe(true)
  })
})

describe('isValidBarcode', () => {
  it('accepts EAN-8 and EAN-13', () => {
    expect(isValidBarcode('96385074')).toBe(true)
    expect(isValidBarcode('5410228142128')).toBe(true)
  })

  it('accepts UPC-A', () => {
    expect(isValidBarcode('036000291452')).toBe(true)
  })

  it('rejects letters, punctuation and the wrong length', () => {
    expect(isValidBarcode('ABC12345')).toBe(false)
    expect(isValidBarcode('123')).toBe(false)
    expect(isValidBarcode('123456789012345')).toBe(false)
    expect(isValidBarcode('')).toBe(false)
  })

  it('ignores surrounding spaces', () => {
    expect(isValidBarcode(' 5410228142128 ')).toBe(true)
  })
})

describe('validateProduct', () => {
  it('accepts a complete product', () => {
    expect(validateProduct(validProduct)).toEqual({ errors: [], warnings: [] })
  })

  it('requires a name', () => {
    const result = validateProduct({ ...validProduct, name: '   ' })
    expect(result.errors).toContain('Name is required.')
  })

  it('requires protein, carbs and fat', () => {
    const result = validateProduct({
      name: 'Mystery', nutrients: { protein: null as unknown as number, carbs: 0, fat: 0 },
    })
    expect(result.errors).toContain('Protein is required.')
  })

  it('accepts a product with no kcal, which is calculated', () => {
    expect(validateProduct({
      name: 'Oats', nutrients: { protein: 13.2, carbs: 67.7, fat: 6.5 },
    }).errors).toEqual([])
  })

  it('rejects negative values', () => {
    const result = validateProduct({
      ...validProduct, nutrients: { protein: -1, carbs: 0, fat: 0, salt: -2 },
    })
    expect(result.errors.some((e) => e.includes('cannot be negative'))).toBe(true)
  })

  it('rejects a malformed barcode', () => {
    const result = validateProduct({ ...validProduct, barcode: '12ab' })
    expect(result.errors).toContain('A barcode is 8 to 14 digits.')
  })

  it('accepts an empty barcode, which is optional', () => {
    expect(validateProduct({ ...validProduct, barcode: '' }).errors).toEqual([])
  })

  it('warns, but does not block, when the macros weigh more than 100 g', () => {
    const result = validateProduct({
      name: 'Impossible', nutrients: { protein: 50, carbs: 50, fat: 10 },
    })
    expect(result.errors).toEqual([])
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toContain('110.0 g')
  })

  it('does not warn at exactly 100 g', () => {
    expect(validateProduct({
      name: 'Sugar', nutrients: { protein: 0, carbs: 100, fat: 0 },
    }).warnings).toEqual([])
  })
})

describe('validateGrams', () => {
  it('accepts a normal amount', () => {
    expect(validateGrams(173)).toEqual({ errors: [], warnings: [] })
  })

  it('requires a value', () => {
    expect(validateGrams(null).errors).toEqual(['Enter an amount in grams.'])
  })

  it('rejects zero and negatives', () => {
    expect(hasErrors(validateGrams(0))).toBe(true)
    expect(hasErrors(validateGrams(-5))).toBe(true)
  })

  it('warns about an implausibly large amount without blocking it', () => {
    const result = validateGrams(20000)
    expect(result.errors).toEqual([])
    expect(result.warnings).toHaveLength(1)
  })
})

describe('validateTargets', () => {
  it('accepts normal targets', () => {
    expect(validateTargets({ protein: 180, carbs: 200, fat: 70 }).errors).toEqual([])
  })

  it('accepts an optional fiber target', () => {
    expect(validateTargets({ protein: 180, carbs: 200, fat: 70, fiber: 30 }).errors).toEqual([])
  })

  it('accepts no fiber target at all', () => {
    expect(validateTargets({ protein: 180, carbs: 200, fat: 70, fiber: null }).errors).toEqual([])
  })

  it('requires each macro target', () => {
    expect(validateTargets({ protein: null, carbs: 200, fat: 70 }).errors)
      .toContain('A protein target is required.')
  })

  it('rejects negative targets', () => {
    expect(validateTargets({ protein: -1, carbs: 200, fat: 70 }).errors)
      .toContain('Protein cannot be negative.')
  })

  it('rejects an all-zero day', () => {
    expect(validateTargets({ protein: 0, carbs: 0, fat: 0 }).errors)
      .toContain('Set at least one target above 0.')
  })
})

describe('validateMeal', () => {
  const items = [{ productId: 'a', grams: 100 }]

  it('accepts a named meal with ingredients', () => {
    expect(validateMeal({ name: 'Breakfast', items }).errors).toEqual([])
  })

  it('requires a name', () => {
    expect(validateMeal({ name: '', items }).errors).toContain('Name is required.')
  })

  it('requires at least one ingredient', () => {
    expect(validateMeal({ name: 'Breakfast', items: [] }).errors)
      .toContain('Add at least one ingredient.')
  })

  it('requires every ingredient to have an amount', () => {
    expect(validateMeal({ name: 'Breakfast', items: [{ productId: 'a', grams: 0 }] }).errors)
      .toContain('Every ingredient needs an amount above 0 g.')
  })
})
