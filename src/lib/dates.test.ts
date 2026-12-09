import { describe, it, expect } from 'vitest'
import {
  toISODate,
  todayISO,
  fromISODate,
  isISODate,
  addDays,
  daysBetween,
  lastNDays,
  isToday,
  isFuture,
  formatDateHeader,
  formatDateShort,
  formatDateAxis,
  toDateInputValue,
} from './dates.ts'

/** Wednesday 9 December 2026, just after midnight local time. */
const now = new Date(2026, 11, 9, 0, 30)

describe('toISODate', () => {
  it('formats a date as YYYY-MM-DD', () => {
    expect(toISODate(new Date(2026, 11, 9, 14, 0))).toBe('2026-12-09')
  })

  it('pads single-digit months and days', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('uses the local date, not the UTC one', () => {
    // 00:30 local is still the previous day in UTC anywhere east of Greenwich,
    // and the diary follows the local day.
    expect(toISODate(now)).toBe('2026-12-09')
  })

  it('uses the local date late in the evening too', () => {
    expect(toISODate(new Date(2026, 11, 9, 23, 45))).toBe('2026-12-09')
  })
})

describe('todayISO', () => {
  it('is the local date of the given moment', () => {
    expect(todayISO(now)).toBe('2026-12-09')
  })
})

describe('fromISODate', () => {
  it('returns local midnight', () => {
    const date = fromISODate('2026-12-09')
    expect(date.getFullYear()).toBe(2026)
    expect(date.getMonth()).toBe(11)
    expect(date.getDate()).toBe(9)
    expect(date.getHours()).toBe(0)
  })

  it('round-trips with toISODate', () => {
    expect(toISODate(fromISODate('2026-02-28'))).toBe('2026-02-28')
  })
})

describe('isISODate', () => {
  it('accepts a real date', () => {
    expect(isISODate('2026-12-09')).toBe(true)
  })

  it('accepts a leap day in a leap year', () => {
    expect(isISODate('2028-02-29')).toBe(true)
  })

  it('rejects a day that does not exist', () => {
    expect(isISODate('2026-02-31')).toBe(false)
    expect(isISODate('2027-02-29')).toBe(false)
  })

  it('rejects the wrong shape', () => {
    expect(isISODate('9-12-2026')).toBe(false)
    expect(isISODate('2026-12-9')).toBe(false)
    expect(isISODate('')).toBe(false)
  })
})

describe('addDays', () => {
  it('moves forward a day', () => {
    expect(addDays('2026-12-09', 1)).toBe('2026-12-10')
  })

  it('moves back a day', () => {
    expect(addDays('2026-12-09', -1)).toBe('2026-12-08')
  })

  it('crosses a month boundary', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
  })

  it('crosses a year boundary', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('handles February in a leap year', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })

  it('crosses a spring DST change without losing a day', () => {
    // Clocks go forward in the EU on the last Sunday of March.
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28')
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
  })

  it('crosses an autumn DST change without repeating a day', () => {
    expect(addDays('2027-10-30', 1)).toBe('2027-10-31')
    expect(addDays('2027-10-31', 1)).toBe('2027-11-01')
  })

  it('returns the same date for 0', () => {
    expect(addDays('2026-12-09', 0)).toBe('2026-12-09')
  })
})

describe('daysBetween', () => {
  it('is 0 for the same date', () => {
    expect(daysBetween('2026-12-09', '2026-12-09')).toBe(0)
  })

  it('is positive going forward', () => {
    expect(daysBetween('2026-12-09', '2026-12-16')).toBe(7)
  })

  it('is negative going back', () => {
    expect(daysBetween('2026-12-09', '2026-12-02')).toBe(-7)
  })

  it('counts across a DST change correctly', () => {
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2)
    expect(daysBetween('2027-10-30', '2027-11-01')).toBe(2)
  })
})

describe('lastNDays', () => {
  it('returns 7 days ending today, oldest first', () => {
    expect(lastNDays(7, '2026-12-09')).toEqual([
      '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06',
      '2026-12-07', '2026-12-08', '2026-12-09',
    ])
  })

  it('returns 30 days ending today', () => {
    const days = lastNDays(30, '2026-12-09')
    expect(days).toHaveLength(30)
    expect(days[0]).toBe('2026-11-10')
    expect(days[29]).toBe('2026-12-09')
  })

  it('returns just the day itself for 1', () => {
    expect(lastNDays(1, '2026-12-09')).toEqual(['2026-12-09'])
  })
})

describe('isToday', () => {
  it('is true for today', () => {
    expect(isToday('2026-12-09', now)).toBe(true)
  })

  it('is false for yesterday', () => {
    expect(isToday('2026-12-08', now)).toBe(false)
  })
})

describe('isFuture', () => {
  it('is false for today and the past', () => {
    expect(isFuture('2026-12-09', now)).toBe(false)
    expect(isFuture('2026-12-08', now)).toBe(false)
  })

  it('is true for tomorrow', () => {
    expect(isFuture('2026-12-10', now)).toBe(true)
  })
})

describe('formatDateHeader', () => {
  it('names today, yesterday and tomorrow', () => {
    expect(formatDateHeader('2026-12-09', now)).toBe('Today')
    expect(formatDateHeader('2026-12-08', now)).toBe('Yesterday')
    expect(formatDateHeader('2026-12-10', now)).toBe('Tomorrow')
  })

  it('spells out any other day', () => {
    expect(formatDateHeader('2026-12-05', now)).toBe('Sat 5 Dec')
  })
})

describe('formatDateShort', () => {
  it('leaves the year off within the current year', () => {
    expect(formatDateShort('2026-12-05', now)).toBe('Sat 5 Dec')
  })

  it('adds the year once the date leaves the current one', () => {
    expect(formatDateShort('2025-12-05', now)).toBe('Fri 5 Dec 2025')
  })
})

describe('formatDateAxis', () => {
  it('is short enough for a chart axis', () => {
    expect(formatDateAxis('2026-12-09')).toBe('9 Dec')
  })
})

describe('toDateInputValue', () => {
  it('matches what an input type=date expects', () => {
    expect(toDateInputValue('2026-12-09')).toBe('2026-12-09')
  })
})
