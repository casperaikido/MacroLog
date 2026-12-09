/**
 * Local calendar dates, as "YYYY-MM-DD" strings.
 *
 * The diary is keyed by the date *you* were living in when you ate, so every
 * conversion here uses local time. Going through UTC would move a late dinner
 * into the next day for anyone east of Greenwich.
 */

/** A local calendar date, "YYYY-MM-DD". */
export type ISODate = string

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** The local calendar date of a Date object. */
export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Today, locally. */
export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now)
}

/** Local midnight of an ISO date. Invalid input falls back to today. */
export function fromISODate(iso: ISODate): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return new Date()
  const [, year, month, day] = match
  return new Date(Number(year), Number(month) - 1, Number(day))
}

/** True for a well-formed, real calendar date. Rejects 2026-02-31. */
export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return toISODate(fromISODate(value)) === value
}

/** Moves a date by whole days, crossing months and DST without drifting. */
export function addDays(iso: ISODate, days: number): ISODate {
  const date = fromISODate(iso)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: ISODate, to: ISODate): number {
  const a = fromISODate(from)
  const b = fromISODate(to)
  // Comparing at noon absorbs the hour a DST change adds or removes.
  a.setHours(12, 0, 0, 0)
  b.setHours(12, 0, 0, 0)
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/** The last `count` dates ending at `end`, oldest first. For the history charts. */
export function lastNDays(count: number, end: ISODate = todayISO()): ISODate[] {
  const days: ISODate[] = []
  for (let i = count - 1; i >= 0; i--) days.push(addDays(end, -i))
  return days
}

/** Is this date today? */
export function isToday(iso: ISODate, now: Date = new Date()): boolean {
  return iso === todayISO(now)
}

/** Is this date in the future? Logging ahead is allowed, but it is worth saying. */
export function isFuture(iso: ISODate, now: Date = new Date()): boolean {
  return daysBetween(todayISO(now), iso) > 0
}

/** The date for the header: "Today", "Yesterday", or "Mon 9 Dec". */
export function formatDateHeader(iso: ISODate, now: Date = new Date()): string {
  const offset = daysBetween(todayISO(now), iso)
  if (offset === 0) return 'Today'
  if (offset === -1) return 'Yesterday'
  if (offset === 1) return 'Tomorrow'
  return formatDateShort(iso)
}

/** "Mon 9 Dec", with the year added once the date leaves the current one. */
export function formatDateShort(iso: ISODate, now: Date = new Date()): string {
  const date = fromISODate(iso)
  const sameYear = date.getFullYear() === now.getFullYear()
  const formatted = date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
  // en-GB adds a comma after the weekday only when the year is present.
  // Dropping it keeps the date header looking the same either way.
  return formatted.replace(',', '')
}

/** "9 Dec", for a crowded chart axis. */
export function formatDateAxis(iso: ISODate): string {
  const date = fromISODate(iso)
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** The value an <input type="date"> expects, which is also our storage format. */
export function toDateInputValue(iso: ISODate): string {
  return iso
}
