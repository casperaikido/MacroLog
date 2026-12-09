/**
 * Turning a stretch of diary entries into days, averages and a count of days
 * that landed on target. Pure, and tested alongside the rest of the maths.
 */

import { sum, emptyNutrients, type Nutrients } from './nutrition.ts'
import type { ISODate } from './dates.ts'

export type DayTotals = {
  date: ISODate
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  /** False for a day with nothing logged, which is not the same as a 0 kcal day. */
  logged: boolean
}

type EntryLike = { date: ISODate; totals: Nutrients }

/** One row per day in `days`, in that order, with empty days zero-filled. */
export function dailyTotals(entries: readonly EntryLike[], days: readonly ISODate[]): DayTotals[] {
  const byDate = new Map<ISODate, Nutrients[]>()
  for (const entry of entries) {
    const list = byDate.get(entry.date)
    if (list) list.push(entry.totals)
    else byDate.set(entry.date, [entry.totals])
  }

  return days.map((date) => {
    const list = byDate.get(date)
    const totals = list ? sum(list) : emptyNutrients()
    return {
      date,
      kcal: totals.kcal,
      protein: totals.protein,
      carbs: totals.carbs,
      fat: totals.fat,
      fiber: totals.fiber,
      logged: list !== undefined && list.length > 0,
    }
  })
}

export type PeriodAverage = {
  kcal: number
  protein: number
  carbs: number
  fat: number
  fiber: number
  /** How many days had anything logged. The average is over these days only. */
  loggedDays: number
}

/**
 * The average of the days that were actually logged.
 *
 * Averaging over empty days too would make a week with two days tracked look
 * like a week of starvation, which says more about the tracking than the food.
 */
export function periodAverage(days: readonly DayTotals[]): PeriodAverage {
  const logged = days.filter((day) => day.logged)
  if (logged.length === 0) {
    return { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, loggedDays: 0 }
  }
  const total = logged.reduce(
    (acc, day) => ({
      kcal: acc.kcal + day.kcal,
      protein: acc.protein + day.protein,
      carbs: acc.carbs + day.carbs,
      fat: acc.fat + day.fat,
      fiber: acc.fiber + day.fiber,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  )
  return {
    kcal: total.kcal / logged.length,
    protein: total.protein / logged.length,
    carbs: total.carbs / logged.length,
    fat: total.fat / logged.length,
    fiber: total.fiber / logged.length,
    loggedDays: logged.length,
  }
}

/** Default band for "on target": within a tenth of the kcal target either way. */
export const ON_TARGET_TOLERANCE = 0.1

/**
 * Days whose kcal landed within the tolerance band of the target.
 * Days with nothing logged do not count, in either direction.
 */
export function daysOnTarget(
  days: readonly DayTotals[],
  targetKcal: number,
  tolerance: number = ON_TARGET_TOLERANCE,
): number {
  if (targetKcal <= 0) return 0
  const margin = targetKcal * tolerance
  return days.filter(
    (day) => day.logged && Math.abs(day.kcal - targetKcal) <= margin,
  ).length
}

/** How many days in the period had anything logged at all. */
export function loggedDayCount(days: readonly DayTotals[]): number {
  return days.filter((day) => day.logged).length
}
