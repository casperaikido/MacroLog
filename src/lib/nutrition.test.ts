import { describe, it, expect } from 'vitest'
import {
  MACRO_KEYS,
  KCAL_PER_GRAM,
  SALT_PER_SODIUM,
  emptyNutrients,
  scale,
  add,
  sum,
  totalOf,
  kcalFromMacros,
  energyFromMacros,
  energyPercent,
  roundPercentages,
  targetKcal,
  remaining,
  overBy,
  isOver,
  progressRatio,
  sodiumFromSalt,
  exceedsHundredGrams,
  macroWeight,
  roundGrams,
  roundKcal,
  fmtGrams,
  fmtKcal,
  roundNutrients,
  resolveNutrients,
  rescale,
  per100gFromSnapshot,
  type Nutrients,
} from './nutrition.ts'

/** Chicken breast, roughly. Used as the per-100 g fixture throughout. */
const chicken: Nutrients = {
  kcal: 165,
  protein: 31,
  carbs: 0,
  fat: 3.6,
  fiber: 0,
  sugar: 0,
  salt: 0.2,
}

/** Oats, a carb-heavy counterpart. */
const oats: Nutrients = {
  kcal: 379,
  protein: 13.2,
  carbs: 67.7,
  fat: 6.5,
  fiber: 10.1,
  sugar: 1,
  salt: 0.02,
}

describe('constants', () => {
  it('uses the Atwater factors 4/4/9', () => {
    expect(KCAL_PER_GRAM).toEqual({ protein: 4, carbs: 4, fat: 9 })
  })

  it('lists the three macros in a fixed order', () => {
    expect(MACRO_KEYS).toEqual(['protein', 'carbs', 'fat'])
  })

  it('converts salt to sodium with a factor of 2.5', () => {
    expect(SALT_PER_SODIUM).toBe(2.5)
  })
})

describe('emptyNutrients', () => {
  it('is all zeroes', () => {
    expect(emptyNutrients()).toEqual({
      kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, salt: 0,
    })
  })

  it('returns a fresh object each time, so totals cannot alias', () => {
    const a = emptyNutrients()
    const b = emptyNutrients()
    a.kcal = 100
    expect(b.kcal).toBe(0)
  })
})

describe('scale', () => {
  it('returns the per-100 g values unchanged for exactly 100 g', () => {
    expect(scale(chicken, 100)).toEqual(chicken)
  })

  it('halves everything for 50 g', () => {
    const half = scale(chicken, 50)
    expect(half.kcal).toBeCloseTo(82.5, 10)
    expect(half.protein).toBeCloseTo(15.5, 10)
    expect(half.fat).toBeCloseTo(1.8, 10)
    expect(half.salt).toBeCloseTo(0.1, 10)
  })

  it('scales above 100 g', () => {
    expect(scale(chicken, 250).protein).toBeCloseTo(77.5, 10)
  })

  it('is zero for 0 g', () => {
    expect(scale(chicken, 0)).toEqual(emptyNutrients())
  })

  it('treats a negative amount as 0 g', () => {
    expect(scale(chicken, -50)).toEqual(emptyNutrients())
  })

  it('treats NaN as 0 g', () => {
    expect(scale(chicken, Number.NaN)).toEqual(emptyNutrients())
  })

  it('handles a fractional amount', () => {
    expect(scale(oats, 37.5).carbs).toBeCloseTo(25.3875, 10)
  })

  it('does not change the source product', () => {
    const copy = { ...chicken }
    scale(chicken, 200)
    expect(chicken).toEqual(copy)
  })
})

describe('add', () => {
  it('adds every field', () => {
    const total = add(scale(chicken, 100), scale(oats, 100))
    expect(total.kcal).toBeCloseTo(544, 10)
    expect(total.protein).toBeCloseTo(44.2, 10)
    expect(total.fiber).toBeCloseTo(10.1, 10)
  })

  it('leaves a value unchanged when adding zero', () => {
    expect(add(chicken, emptyNutrients())).toEqual(chicken)
  })
})

describe('sum', () => {
  it('totals an empty list to zero', () => {
    expect(sum([])).toEqual(emptyNutrients())
  })

  it('totals a single item to itself', () => {
    expect(sum([chicken])).toEqual(chicken)
  })

  it('totals three items', () => {
    const total = sum([scale(chicken, 150), scale(oats, 80), scale(chicken, 50)])
    expect(total.protein).toBeCloseTo(31 * 2 + 13.2 * 0.8, 10)
    expect(total.carbs).toBeCloseTo(67.7 * 0.8, 10)
  })
})

describe('totalOf', () => {
  it('totals a meal from per-100 g values and grams', () => {
    const total = totalOf([
      { per100g: chicken, grams: 200 },
      { per100g: oats, grams: 50 },
    ])
    expect(total.protein).toBeCloseTo(62 + 6.6, 10)
    expect(total.kcal).toBeCloseTo(330 + 189.5, 10)
  })

  it('totals an empty meal to zero', () => {
    expect(totalOf([])).toEqual(emptyNutrients())
  })
})

describe('kcalFromMacros', () => {
  it('uses 4/4/9', () => {
    expect(kcalFromMacros(30, 40, 10)).toBe(30 * 4 + 40 * 4 + 10 * 9)
  })

  it('is 0 when every macro is 0', () => {
    expect(kcalFromMacros(0, 0, 0)).toBe(0)
  })

  it('counts fat at 9 kcal per gram', () => {
    expect(kcalFromMacros(0, 0, 10)).toBe(90)
  })

  it('ignores negative macros rather than subtracting energy', () => {
    expect(kcalFromMacros(-10, 20, 0)).toBe(80)
  })

  it('reproduces the kcal of a real product within rounding', () => {
    expect(kcalFromMacros(31, 0, 3.6)).toBeCloseTo(156.4, 10)
  })
})

describe('energyFromMacros', () => {
  it('splits energy per macro and totals it', () => {
    expect(energyFromMacros({ protein: 30, carbs: 40, fat: 10 })).toEqual({
      protein: 120, carbs: 160, fat: 90, total: 370,
    })
  })

  it('totals to kcalFromMacros', () => {
    const macros = { protein: 12.5, carbs: 61, fat: 7.25 }
    expect(energyFromMacros(macros).total).toBeCloseTo(
      kcalFromMacros(macros.protein, macros.carbs, macros.fat), 10,
    )
  })

  it('is all zero for empty macros', () => {
    expect(energyFromMacros({ protein: 0, carbs: 0, fat: 0 })).toEqual({
      protein: 0, carbs: 0, fat: 0, total: 0,
    })
  })
})

describe('energyPercent', () => {
  it('gives each macro its share of total energy', () => {
    const pct = energyPercent({ protein: 30, carbs: 40, fat: 10 })
    expect(pct.protein).toBeCloseTo((120 / 370) * 100, 10)
    expect(pct.carbs).toBeCloseTo((160 / 370) * 100, 10)
    expect(pct.fat).toBeCloseTo((90 / 370) * 100, 10)
  })

  it('always adds up to 100', () => {
    const pct = energyPercent({ protein: 180, carbs: 220, fat: 70 })
    expect(pct.protein + pct.carbs + pct.fat).toBeCloseTo(100, 10)
  })

  it('gives 100% to the only macro present', () => {
    expect(energyPercent({ protein: 50, carbs: 0, fat: 0 })).toEqual({
      protein: 100, carbs: 0, fat: 0,
    })
  })

  it('is all zero when there is no energy at all', () => {
    expect(energyPercent({ protein: 0, carbs: 0, fat: 0 })).toEqual({
      protein: 0, carbs: 0, fat: 0,
    })
  })
})

describe('roundPercentages', () => {
  it('rounds to whole numbers that still add up to 100', () => {
    const rounded = roundPercentages(energyPercent({ protein: 30, carbs: 40, fat: 10 }))
    expect(rounded.protein + rounded.carbs + rounded.fat).toBe(100)
  })

  it('gives the leftover percent to the largest remainder', () => {
    // 32.43 / 43.24 / 24.32 floors to 99; protein has the largest remainder.
    expect(roundPercentages(energyPercent({ protein: 30, carbs: 40, fat: 10 }))).toEqual({
      protein: 33, carbs: 43, fat: 24,
    })
  })

  it('leaves exact percentages alone', () => {
    expect(roundPercentages({ protein: 25, carbs: 50, fat: 25 })).toEqual({
      protein: 25, carbs: 50, fat: 25,
    })
  })

  it('is all zero when there is nothing to split', () => {
    expect(roundPercentages({ protein: 0, carbs: 0, fat: 0 })).toEqual({
      protein: 0, carbs: 0, fat: 0,
    })
  })

  it('adds up to 100 for a three-way split that cannot divide evenly', () => {
    const rounded = roundPercentages({ protein: 100 / 3, carbs: 100 / 3, fat: 100 / 3 })
    expect(rounded.protein + rounded.carbs + rounded.fat).toBe(100)
  })
})

describe('targetKcal', () => {
  it('derives the daily kcal target from the gram targets', () => {
    expect(targetKcal({ protein: 180, carbs: 200, fat: 70 })).toBe(720 + 800 + 630)
  })

  it('ignores the fiber target, which carries no target energy', () => {
    expect(targetKcal({ protein: 150, carbs: 200, fat: 60, fiber: 30 })).toBe(
      targetKcal({ protein: 150, carbs: 200, fat: 60 }),
    )
  })

  it('is 0 when no targets are set', () => {
    expect(targetKcal({ protein: 0, carbs: 0, fat: 0 })).toBe(0)
  })
})

describe('remaining', () => {
  it('is the gap to the target', () => {
    expect(remaining(180, 120)).toBe(60)
  })

  it('is 0 exactly on target', () => {
    expect(remaining(180, 180)).toBe(0)
  })

  it('is 0, never negative, once over target', () => {
    expect(remaining(180, 200)).toBe(0)
  })

  it('is the whole target when nothing was eaten', () => {
    expect(remaining(180, 0)).toBe(180)
  })
})

describe('overBy', () => {
  it('is 0 below target', () => {
    expect(overBy(180, 120)).toBe(0)
  })

  it('is 0 exactly on target', () => {
    expect(overBy(180, 180)).toBe(0)
  })

  it('is the excess once over target', () => {
    expect(overBy(180, 205.5)).toBeCloseTo(25.5, 10)
  })
})

describe('isOver', () => {
  it('is false below and on target', () => {
    expect(isOver(180, 179.9)).toBe(false)
    expect(isOver(180, 180)).toBe(false)
  })

  it('is true above target', () => {
    expect(isOver(180, 180.1)).toBe(true)
  })

  it('is false when no target is set, so an unset macro never reads as over', () => {
    expect(isOver(0, 50)).toBe(false)
  })
})

describe('progressRatio', () => {
  it('is the fraction of the target eaten', () => {
    expect(progressRatio(90, 180)).toBe(0.5)
  })

  it('is 1 exactly on target', () => {
    expect(progressRatio(180, 180)).toBe(1)
  })

  it('goes past 1 when over target, so the ring can show it', () => {
    expect(progressRatio(270, 180)).toBe(1.5)
  })

  it('is 0 when the target is 0, instead of dividing by zero', () => {
    expect(progressRatio(50, 0)).toBe(0)
  })

  it('is 0 for a negative amount eaten', () => {
    expect(progressRatio(-10, 180)).toBe(0)
  })
})

describe('sodiumFromSalt', () => {
  it('divides salt by 2.5', () => {
    expect(sodiumFromSalt(2.5)).toBe(1)
  })

  it('converts a small amount', () => {
    expect(sodiumFromSalt(1.2)).toBeCloseTo(0.48, 10)
  })

  it('is 0 for no salt', () => {
    expect(sodiumFromSalt(0)).toBe(0)
  })
})

describe('macroWeight', () => {
  it('adds protein, carbs, fat and fiber', () => {
    expect(macroWeight({ protein: 10, carbs: 20, fat: 5, fiber: 3 })).toBe(38)
  })

  it('ignores negative values', () => {
    expect(macroWeight({ protein: -10, carbs: 20, fat: 5, fiber: 0 })).toBe(25)
  })
})

describe('exceedsHundredGrams', () => {
  it('accepts a plausible product', () => {
    expect(exceedsHundredGrams(oats)).toBe(false)
  })

  it('accepts exactly 100 g of macros', () => {
    expect(exceedsHundredGrams({ protein: 50, carbs: 30, fat: 10, fiber: 10 })).toBe(false)
  })

  it('warns when the macros weigh more than the 100 g they describe', () => {
    expect(exceedsHundredGrams({ protein: 50, carbs: 50, fat: 10, fiber: 0 })).toBe(true)
  })

  it('counts fiber towards the weight', () => {
    expect(exceedsHundredGrams({ protein: 30, carbs: 40, fat: 10, fiber: 25 })).toBe(true)
  })
})

describe('roundGrams', () => {
  it('rounds to one decimal', () => {
    expect(roundGrams(12.34)).toBe(12.3)
    expect(roundGrams(12.35)).toBe(12.4)
    expect(roundGrams(12.96)).toBe(13)
  })

  it('leaves a whole number alone', () => {
    expect(roundGrams(12)).toBe(12)
  })

  it('turns NaN into 0', () => {
    expect(roundGrams(Number.NaN)).toBe(0)
  })
})

describe('roundKcal', () => {
  it('rounds to a whole number', () => {
    expect(roundKcal(164.4)).toBe(164)
    expect(roundKcal(164.5)).toBe(165)
  })

  it('turns NaN into 0', () => {
    expect(roundKcal(Number.NaN)).toBe(0)
  })
})

describe('fmtGrams', () => {
  it('always shows one decimal', () => {
    expect(fmtGrams(12)).toBe('12.0')
    expect(fmtGrams(12.34)).toBe('12.3')
    expect(fmtGrams(0)).toBe('0.0')
  })

  it('rounds up at the halfway point', () => {
    expect(fmtGrams(7.45)).toBe('7.5')
  })
})

describe('fmtKcal', () => {
  it('shows whole kcal with no decimal point', () => {
    expect(fmtKcal(164.4)).toBe('164')
    expect(fmtKcal(0)).toBe('0')
  })

  it('rounds a scaled value', () => {
    expect(fmtKcal(scale(chicken, 173).kcal)).toBe('285')
  })
})

describe('roundNutrients', () => {
  it('rounds kcal whole and the rest to one decimal', () => {
    expect(roundNutrients(scale(oats, 37))).toEqual({
      kcal: 140,
      protein: 4.9,
      carbs: 25,
      fat: 2.4,
      fiber: 3.7,
      sugar: 0.4,
      salt: 0,
    })
  })
})

describe('the whole chain, as the app uses it', () => {
  it('logs 173 g of chicken and reports what is left of the target', () => {
    const targets = { protein: 180, carbs: 200, fat: 70 }
    const eaten = scale(chicken, 173)

    expect(fmtKcal(eaten.kcal)).toBe('285')
    expect(fmtGrams(eaten.protein)).toBe('53.6')
    expect(fmtGrams(remaining(targets.protein, eaten.protein))).toBe('126.4')
    expect(isOver(targets.protein, eaten.protein)).toBe(false)
    expect(fmtKcal(targetKcal(targets))).toBe('2150')
  })

  it('reports going over a target', () => {
    const eaten = sum([scale(oats, 400), scale(chicken, 100)])
    expect(isOver(200, eaten.carbs)).toBe(true)
    expect(fmtGrams(overBy(200, eaten.carbs))).toBe('70.8')
  })
})

describe('resolveNutrients', () => {
  const macros = { protein: 31, carbs: 0, fat: 3.6 }

  it('keeps the kcal that was entered', () => {
    const { per100g, kcalCalculated } = resolveNutrients({ ...macros, kcal: 165 })
    expect(per100g.kcal).toBe(165)
    expect(kcalCalculated).toBe(false)
  })

  it('calculates kcal from the macros when the field is left empty', () => {
    const { per100g, kcalCalculated } = resolveNutrients({ ...macros, kcal: null })
    expect(per100g.kcal).toBeCloseTo(156.4, 10)
    expect(kcalCalculated).toBe(true)
  })

  it('calculates kcal when the field is absent altogether', () => {
    expect(resolveNutrients(macros).kcalCalculated).toBe(true)
  })

  it('keeps an entered kcal of 0, rather than calculating over it', () => {
    const { per100g, kcalCalculated } = resolveNutrients({
      protein: 0, carbs: 0, fat: 0, kcal: 0,
    })
    expect(per100g.kcal).toBe(0)
    expect(kcalCalculated).toBe(false)
  })

  it('defaults fiber, sugar and salt to 0', () => {
    const { per100g } = resolveNutrients({ ...macros, kcal: 165 })
    expect(per100g.fiber).toBe(0)
    expect(per100g.sugar).toBe(0)
    expect(per100g.salt).toBe(0)
  })

  it('keeps the optional nutrients that were entered', () => {
    const { per100g } = resolveNutrients({
      protein: 13.2, carbs: 67.7, fat: 6.5, kcal: 379, fiber: 10.1, sugar: 1, salt: 0.02,
    })
    expect(per100g).toEqual({
      kcal: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1, sugar: 1, salt: 0.02,
    })
  })

  it('floors negative values at 0', () => {
    const { per100g } = resolveNutrients({ protein: -5, carbs: 10, fat: 2, kcal: -100 })
    expect(per100g.protein).toBe(0)
    expect(per100g.kcal).toBeCloseTo(58, 10)
  })
})

describe('rescale', () => {
  const logged = scale(chicken, 150)

  it('scales a logged amount up', () => {
    const bigger = rescale(logged, 150, 300)
    expect(bigger.protein).toBeCloseTo(93, 10)
    expect(bigger.kcal).toBeCloseTo(495, 10)
  })

  it('scales a logged amount down', () => {
    expect(rescale(logged, 150, 50).protein).toBeCloseTo(15.5, 10)
  })

  it('leaves an unchanged amount alone', () => {
    expect(rescale(logged, 150, 150).protein).toBeCloseTo(logged.protein, 10)
  })

  it('uses the entry\'s own snapshot, not the product as it is now', () => {
    // The product is edited after logging; the entry must not follow.
    const editedProduct: Nutrients = { ...chicken, protein: 10 }
    const rescaled = rescale(logged, 150, 300)
    expect(rescaled.protein).toBeCloseTo(93, 10)
    expect(rescaled.protein).not.toBeCloseTo(scale(editedProduct, 300).protein, 1)
  })

  it('is zero for an amount of 0 g', () => {
    expect(rescale(logged, 150, 0)).toEqual(emptyNutrients())
  })

  it('is zero when there was nothing to scale from', () => {
    expect(rescale(logged, 0, 100)).toEqual(emptyNutrients())
  })
})

describe('per100gFromSnapshot', () => {
  it('recovers the per-100 g values an entry was logged with', () => {
    const logged = scale(oats, 173)
    const recovered = per100gFromSnapshot(logged, 173)
    expect(recovered.protein).toBeCloseTo(oats.protein, 10)
    expect(recovered.carbs).toBeCloseTo(oats.carbs, 10)
    expect(recovered.kcal).toBeCloseTo(oats.kcal, 10)
  })
})
