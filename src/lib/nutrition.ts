/**
 * All nutrition maths for MacroLog.
 *
 * Every function here is pure: no dates, no database, no React. Nutrient
 * values that come from a product are always *per 100 g*; values that come
 * from a diary entry are always *absolute amounts eaten*. `scale` is the only
 * bridge between the two.
 */

export type Nutrients = {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  sugar: number
  salt: number // grams; sodium is derived with sodiumFromSalt
}

/** The three macros, in grams. Shared by products, entries and daily targets. */
export type MacroGrams = {
  protein: number
  carbs: number
  fat: number
}

export type MacroTargets = MacroGrams & { fiber?: number }

export type MacroKey = 'protein' | 'carbs' | 'fat'

export const MACRO_KEYS: readonly MacroKey[] = ['protein', 'carbs', 'fat'] as const

/** Atwater factors: kcal per gram of each macro. */
export const KCAL_PER_GRAM: Record<MacroKey, number> = {
  protein: 4,
  carbs: 4,
  fat: 9,
}

/** Grams of salt per gram of sodium (sodium = salt / 2.5). */
export const SALT_PER_SODIUM = 2.5

/** A nutrient set with everything at zero. Returns a fresh object every call. */
export function emptyNutrients(): Nutrients {
  return { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, salt: 0 }
}

/** Replaces NaN, Infinity and missing values with 0. */
function clean(value: number): number {
  return Number.isFinite(value) ? value : 0
}

/**
 * Scales per-100 g nutrients to the amount actually eaten.
 * Negative or non-finite gram amounts are treated as 0.
 */
export function scale(per100g: Nutrients, grams: number): Nutrients {
  const g = Math.max(0, clean(grams))
  const factor = g / 100
  return {
    kcal: clean(per100g.kcal) * factor,
    protein: clean(per100g.protein) * factor,
    carbs: clean(per100g.carbs) * factor,
    fat: clean(per100g.fat) * factor,
    fiber: clean(per100g.fiber) * factor,
    sugar: clean(per100g.sugar) * factor,
    salt: clean(per100g.salt) * factor,
  }
}

/** Adds two nutrient sets. */
export function add(a: Nutrients, b: Nutrients): Nutrients {
  return {
    kcal: clean(a.kcal) + clean(b.kcal),
    protein: clean(a.protein) + clean(b.protein),
    carbs: clean(a.carbs) + clean(b.carbs),
    fat: clean(a.fat) + clean(b.fat),
    fiber: clean(a.fiber) + clean(b.fiber),
    sugar: clean(a.sugar) + clean(b.sugar),
    salt: clean(a.salt) + clean(b.salt),
  }
}

/** Totals a list of nutrient sets. An empty list totals to zero. */
export function sum(list: readonly Nutrients[]): Nutrients {
  let total = emptyNutrients()
  for (const item of list) total = add(total, item)
  return total
}

/**
 * Totals a list of ingredients given as per-100 g nutrients plus grams.
 * This is how a meal's live totals are built.
 */
export function totalOf(
  items: readonly { per100g: Nutrients; grams: number }[],
): Nutrients {
  return sum(items.map((item) => scale(item.per100g, item.grams)))
}

/** kcal from macro grams using 4/4/9. Used when a product has no kcal. */
export function kcalFromMacros(protein: number, carbs: number, fat: number): number {
  return (
    Math.max(0, clean(protein)) * KCAL_PER_GRAM.protein +
    Math.max(0, clean(carbs)) * KCAL_PER_GRAM.carbs +
    Math.max(0, clean(fat)) * KCAL_PER_GRAM.fat
  )
}

/** The kcal each macro contributes, plus their total. */
export function energyFromMacros(macros: MacroGrams): Record<MacroKey, number> & { total: number } {
  const protein = Math.max(0, clean(macros.protein)) * KCAL_PER_GRAM.protein
  const carbs = Math.max(0, clean(macros.carbs)) * KCAL_PER_GRAM.carbs
  const fat = Math.max(0, clean(macros.fat)) * KCAL_PER_GRAM.fat
  return { protein, carbs, fat, total: protein + carbs + fat }
}

/**
 * Share of total energy per macro, as percentages that add up to 100.
 * When nothing has any energy every share is 0.
 */
export function energyPercent(macros: MacroGrams): Record<MacroKey, number> {
  const energy = energyFromMacros(macros)
  if (energy.total <= 0) return { protein: 0, carbs: 0, fat: 0 }
  return {
    protein: (energy.protein / energy.total) * 100,
    carbs: (energy.carbs / energy.total) * 100,
    fat: (energy.fat / energy.total) * 100,
  }
}

/**
 * Rounds percentages to whole numbers that still add up to 100, by giving the
 * leftover to the largest remainders. Keeps pie chart labels honest.
 */
export function roundPercentages(percents: Record<MacroKey, number>): Record<MacroKey, number> {
  const total = MACRO_KEYS.reduce((acc, key) => acc + Math.max(0, clean(percents[key])), 0)
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 }

  const floored = MACRO_KEYS.map((key) => {
    const exact = Math.max(0, clean(percents[key]))
    return { key, floor: Math.floor(exact), remainder: exact - Math.floor(exact) }
  })
  let left = 100 - floored.reduce((acc, item) => acc + item.floor, 0)
  const byRemainder = [...floored].sort((a, b) => b.remainder - a.remainder)
  for (const item of byRemainder) {
    if (left <= 0) break
    item.floor += 1
    left -= 1
  }
  const result = { protein: 0, carbs: 0, fat: 0 }
  for (const item of floored) result[item.key] = item.floor
  return result
}

/** The daily kcal target, always derived from the gram targets with 4/4/9. */
export function targetKcal(targets: MacroTargets): number {
  return kcalFromMacros(targets.protein, targets.carbs, targets.fat)
}

/** How much of a target is left. Never negative; use overBy for the excess. */
export function remaining(target: number, eaten: number): number {
  return Math.max(0, clean(target) - clean(eaten))
}

/** How far a target was exceeded. 0 when still within target. */
export function overBy(target: number, eaten: number): number {
  return Math.max(0, clean(eaten) - clean(target))
}

/** True once eaten passes the target. A target of 0 is never exceeded. */
export function isOver(target: number, eaten: number): boolean {
  return clean(target) > 0 && clean(eaten) > clean(target)
}

/**
 * Progress as a fraction of the target, for the rings. Not clamped at 1, so a
 * ring can show it went over; a target of 0 or less gives 0.
 */
export function progressRatio(eaten: number, target: number): number {
  const t = clean(target)
  if (t <= 0) return 0
  return Math.max(0, clean(eaten)) / t
}

/** Sodium in grams, from salt in grams. */
export function sodiumFromSalt(salt: number): number {
  return Math.max(0, clean(salt)) / SALT_PER_SODIUM
}

/**
 * Warns when the per-100 g values are impossible: protein, carbs, fat and
 * fiber cannot weigh more than the 100 g they describe. A warning, not a block.
 */
export function exceedsHundredGrams(per100g: Pick<Nutrients, MacroKey | 'fiber'>): boolean {
  return macroWeight(per100g) > 100
}

/** Combined weight of protein, carbs, fat and fiber. */
export function macroWeight(per100g: Pick<Nutrients, MacroKey | 'fiber'>): number {
  return (
    Math.max(0, clean(per100g.protein)) +
    Math.max(0, clean(per100g.carbs)) +
    Math.max(0, clean(per100g.fat)) +
    Math.max(0, clean(per100g.fiber))
  )
}

/** Grams, rounded to one decimal. */
export function roundGrams(value: number): number {
  return Math.round(clean(value) * 10) / 10
}

/** kcal, rounded to a whole number. */
export function roundKcal(value: number): number {
  return Math.round(clean(value))
}

/** Grams for display: one decimal, always. "12.0", not "12". */
export function fmtGrams(value: number): string {
  return roundGrams(value).toFixed(1)
}

/** kcal for display: whole numbers, no decimal point. */
export function fmtKcal(value: number): string {
  return String(roundKcal(value))
}

/** Rounds a whole nutrient set for display: kcal whole, the rest to 1 decimal. */
export function roundNutrients(n: Nutrients): Nutrients {
  return {
    kcal: roundKcal(n.kcal),
    protein: roundGrams(n.protein),
    carbs: roundGrams(n.carbs),
    fat: roundGrams(n.fat),
    fiber: roundGrams(n.fiber),
    sugar: roundGrams(n.sugar),
    salt: roundGrams(n.salt),
  }
}

/**
 * What a product form produces: the macros are required, everything else may
 * be left empty and defaults to 0, except kcal, which is calculated.
 */
export type NutrientInput = {
  kcal?: number | null
  protein: number
  carbs: number
  fat: number
  fiber?: number | null
  sugar?: number | null
  salt?: number | null
}

function orZero(value: number | null | undefined): number {
  return value === null || value === undefined ? 0 : Math.max(0, clean(value))
}

/**
 * Turns form input into a complete nutrient set.
 *
 * Leaving kcal empty calculates it from the macros with 4/4/9; the flag says
 * so, which the form shows to the user.
 */
export function resolveNutrients(input: NutrientInput): {
  per100g: Nutrients
  kcalCalculated: boolean
} {
  const protein = orZero(input.protein)
  const carbs = orZero(input.carbs)
  const fat = orZero(input.fat)

  const given = input.kcal
  const hasKcal =
    given !== null && given !== undefined && Number.isFinite(given) && given >= 0

  return {
    per100g: {
      kcal: hasKcal ? given : kcalFromMacros(protein, carbs, fat),
      protein,
      carbs,
      fat,
      fiber: orZero(input.fiber),
      sugar: orZero(input.sugar),
      salt: orZero(input.salt),
    },
    kcalCalculated: !hasKcal,
  }
}

/**
 * Changes the amount of an already-logged entry.
 *
 * It rescales the entry's own snapshot instead of reading the product again,
 * so correcting yesterday's 150 g to 170 g uses yesterday's values even if the
 * product has been edited since. `fromGrams` of 0 leaves nothing to scale.
 */
export function rescale(totals: Nutrients, fromGrams: number, toGrams: number): Nutrients {
  const from = clean(fromGrams)
  const to = Math.max(0, clean(toGrams))
  if (from <= 0) return emptyNutrients()
  const factor = to / from
  return {
    kcal: clean(totals.kcal) * factor,
    protein: clean(totals.protein) * factor,
    carbs: clean(totals.carbs) * factor,
    fat: clean(totals.fat) * factor,
    fiber: clean(totals.fiber) * factor,
    sugar: clean(totals.sugar) * factor,
    salt: clean(totals.salt) * factor,
  }
}

/** The per-100 g values an entry was logged with, recovered from its snapshot. */
export function per100gFromSnapshot(totals: Nutrients, grams: number): Nutrients {
  return rescale(totals, grams, 100)
}
