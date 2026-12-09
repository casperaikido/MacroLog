import { describe, it, expect } from 'vitest'
import { parseDecimal, parseDecimalOr, isInvalidNumber, toInputValue } from './numbers.ts'

describe('parseDecimal', () => {
  it('reads a plain integer', () => {
    expect(parseDecimal('150')).toBe(150)
  })

  it('reads a point as the decimal separator', () => {
    expect(parseDecimal('12.5')).toBe(12.5)
  })

  it('reads a comma as the decimal separator, for a Belgian keyboard', () => {
    expect(parseDecimal('12,5')).toBe(12.5)
  })

  it('reads a value with no leading digit', () => {
    expect(parseDecimal('.5')).toBe(0.5)
    expect(parseDecimal(',5')).toBe(0.5)
  })

  it('reads a value with a trailing separator, as typed mid-entry', () => {
    expect(parseDecimal('12.')).toBe(12)
    expect(parseDecimal('12,')).toBe(12)
  })

  it('ignores surrounding and internal spaces', () => {
    expect(parseDecimal('  12,5 ')).toBe(12.5)
    expect(parseDecimal('1 2')).toBe(12)
  })

  it('reads a negative value, so validation can reject it with a message', () => {
    expect(parseDecimal('-5')).toBe(-5)
  })

  it('is null for an empty field', () => {
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal('   ')).toBeNull()
  })

  it('is null for text', () => {
    expect(parseDecimal('abc')).toBeNull()
    expect(parseDecimal('12g')).toBeNull()
  })

  it('is null for two separators, rather than guessing', () => {
    expect(parseDecimal('1.2.3')).toBeNull()
    expect(parseDecimal('1,234.5')).toBeNull()
  })

  it('is null for a lone separator or sign', () => {
    expect(parseDecimal('.')).toBeNull()
    expect(parseDecimal(',')).toBeNull()
    expect(parseDecimal('-')).toBeNull()
  })
})

describe('parseDecimalOr', () => {
  it('returns the parsed value when there is one', () => {
    expect(parseDecimalOr('12,5', 100)).toBe(12.5)
  })

  it('falls back for an empty field', () => {
    expect(parseDecimalOr('', 100)).toBe(100)
  })

  it('falls back for junk', () => {
    expect(parseDecimalOr('abc', 0)).toBe(0)
  })
})

describe('isInvalidNumber', () => {
  it('does not complain about an empty field', () => {
    expect(isInvalidNumber('')).toBe(false)
  })

  it('does not complain about a valid number in either notation', () => {
    expect(isInvalidNumber('12.5')).toBe(false)
    expect(isInvalidNumber('12,5')).toBe(false)
  })

  it('complains about text', () => {
    expect(isInvalidNumber('12g')).toBe(true)
  })
})

describe('toInputValue', () => {
  it('drops trailing zeroes so a grams field reads cleanly', () => {
    expect(toInputValue(100)).toBe('100')
    expect(toInputValue(12.5)).toBe('12.5')
  })

  it('is empty for nothing', () => {
    expect(toInputValue(undefined)).toBe('')
    expect(toInputValue(null)).toBe('')
    expect(toInputValue(Number.NaN)).toBe('')
  })

  it('round-trips through parseDecimal', () => {
    expect(parseDecimal(toInputValue(37.5))).toBe(37.5)
  })
})
