import { describe, it, expect } from 'vitest'
import { dailyTotals, periodAverage, daysOnTarget, loggedDayCount } from './history.ts'
import { emptyNutrients, type Nutrients } from './nutrition.ts'
import { lastNDays } from './dates.ts'

const totals = (over: Partial<Nutrients>): Nutrients => ({ ...emptyNutrients(), ...over })

const week = lastNDays(7, '2026-12-09')

const entries = [
  { date: '2026-12-09', totals: totals({ kcal: 500, protein: 40, carbs: 50, fat: 15 }) },
  { date: '2026-12-09', totals: totals({ kcal: 1500, protein: 110, carbs: 150, fat: 45 }) },
  { date: '2026-12-07', totals: totals({ kcal: 2000, protein: 150, carbs: 200, fat: 70 }) },
  { date: '2026-12-03', totals: totals({ kcal: 2600, protein: 170, carbs: 260, fat: 90 }) },
]

describe('dailyTotals', () => {
  it('returns one row per day, in the order given', () => {
    const days = dailyTotals(entries, week)
    expect(days).toHaveLength(7)
    expect(days.map((day) => day.date)).toEqual(week)
  })

  it('adds up everything logged on a day', () => {
    const today = dailyTotals(entries, week).at(-1)!
    expect(today.kcal).toBe(2000)
    expect(today.protein).toBe(150)
  })

  it('zero-fills a day with nothing on it and marks it unlogged', () => {
    const empty = dailyTotals(entries, week).find((day) => day.date === '2026-12-08')!
    expect(empty.kcal).toBe(0)
    expect(empty.logged).toBe(false)
  })

  it('marks a day that has entries as logged', () => {
    expect(dailyTotals(entries, week).find((day) => day.date === '2026-12-07')!.logged).toBe(true)
  })

  it('ignores entries outside the period', () => {
    const days = dailyTotals(
      [...entries, { date: '2026-01-01', totals: totals({ kcal: 9999 }) }],
      week,
    )
    expect(days.reduce((acc, day) => acc + day.kcal, 0)).toBe(2000 + 2000 + 2600)
  })

  it('returns nothing for no days', () => {
    expect(dailyTotals(entries, [])).toEqual([])
  })
})

describe('periodAverage', () => {
  it('averages over the days that were logged, not the empty ones', () => {
    const average = periodAverage(dailyTotals(entries, week))
    expect(average.loggedDays).toBe(3)
    expect(average.kcal).toBeCloseTo((2000 + 2000 + 2600) / 3, 10)
    expect(average.protein).toBeCloseTo((150 + 150 + 170) / 3, 10)
  })

  it('is all zero when nothing was logged', () => {
    expect(periodAverage(dailyTotals([], week))).toEqual({
      kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, loggedDays: 0,
    })
  })

  it('is the day itself when only one day was logged', () => {
    const average = periodAverage(dailyTotals([entries[2]!], week))
    expect(average.kcal).toBe(2000)
    expect(average.loggedDays).toBe(1)
  })
})

describe('daysOnTarget', () => {
  const days = dailyTotals(entries, week)

  it('counts days within a tenth of the target', () => {
    // 2000, 2000 and 2600 against a 2000 target: the two 2000s land.
    expect(daysOnTarget(days, 2000)).toBe(2)
  })

  it('counts a day exactly on the edge of the band', () => {
    expect(daysOnTarget(dailyTotals([
      { date: '2026-12-09', totals: totals({ kcal: 2200 }) },
    ], ['2026-12-09']), 2000)).toBe(1)
  })

  it('does not count a day just outside the band', () => {
    expect(daysOnTarget(dailyTotals([
      { date: '2026-12-09', totals: totals({ kcal: 2201 }) },
    ], ['2026-12-09']), 2000)).toBe(0)
  })

  it('does not count days with nothing logged', () => {
    expect(daysOnTarget(dailyTotals([], week), 2000)).toBe(0)
  })

  it('counts nothing when there is no target', () => {
    expect(daysOnTarget(days, 0)).toBe(0)
  })

  it('takes a wider tolerance when asked', () => {
    expect(daysOnTarget(days, 2000, 0.35)).toBe(3)
  })
})

describe('loggedDayCount', () => {
  it('counts the days with anything on them', () => {
    expect(loggedDayCount(dailyTotals(entries, week))).toBe(3)
  })

  it('is 0 for an untouched period', () => {
    expect(loggedDayCount(dailyTotals([], week))).toBe(0)
  })
})
