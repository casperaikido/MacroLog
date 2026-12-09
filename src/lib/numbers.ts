/**
 * Reading numbers typed on a phone keyboard.
 *
 * A Belgian keyboard puts a comma on the decimal key, and iOS offers whichever
 * separator the keyboard layout has, so every number field has to accept both
 * "12.5" and "12,5". Values are always kept as JS numbers once parsed.
 */

/** Everything a number field can produce. `null` means "nothing usable typed". */
export function parseDecimal(input: string): number | null {
  const trimmed = input.trim().replace(/\s/g, '')
  if (trimmed === '') return null

  // Both separators mean the same thing here; nobody types thousands
  // separators into a grams field.
  const normalised = trimmed.replace(',', '.')

  // One optional sign, digits, one optional decimal point. Nothing else:
  // "1.2.3", "12a" and "--4" are rejected rather than silently truncated.
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(normalised)) return null

  const value = Number(normalised)
  return Number.isFinite(value) ? value : null
}

/** Parses, falling back to a default for anything unusable. */
export function parseDecimalOr(input: string, fallback: number): number {
  const parsed = parseDecimal(input)
  return parsed === null ? fallback : parsed
}

/** True when the field holds something that is not a number at all. */
export function isInvalidNumber(input: string): boolean {
  return input.trim() !== '' && parseDecimal(input) === null
}

/**
 * A number put back into an input field. Trailing zeroes are dropped, because
 * "100" reads better than "100.0" in a grams field.
 */
export function toInputValue(value: number | undefined | null): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return ''
  return String(Math.round(value * 100) / 100)
}
