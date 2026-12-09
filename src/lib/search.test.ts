import { describe, it, expect } from 'vitest'
import { normalise, matchesQuery, byName, filterList, distinctRecentIds } from './search.ts'

const chicken = { id: 'p1', name: 'Chicken breast', brand: 'Delhaize', favorite: true }
const oats = { id: 'p2', name: 'Oats', brand: 'Quaker', favorite: false }
const creme = { id: 'p3', name: 'Crème fraîche', brand: undefined, favorite: false }
const chocolate = { id: 'p4', name: 'Dark chocolate', brand: 'Côte d\'Or', favorite: true }
const all = [chicken, oats, creme, chocolate]

describe('normalise', () => {
  it('lowercases', () => {
    expect(normalise('Chicken')).toBe('chicken')
  })

  it('strips accents', () => {
    expect(normalise('Crème fraîche')).toBe('creme fraiche')
  })

  it('trims', () => {
    expect(normalise('  oats  ')).toBe('oats')
  })
})

describe('matchesQuery', () => {
  it('matches everything on an empty query', () => {
    expect(matchesQuery(oats, '')).toBe(true)
    expect(matchesQuery(oats, '   ')).toBe(true)
  })

  it('matches part of a name', () => {
    expect(matchesQuery(chicken, 'chick')).toBe(true)
  })

  it('ignores case', () => {
    expect(matchesQuery(chicken, 'CHICKEN')).toBe(true)
  })

  it('matches the brand', () => {
    expect(matchesQuery(oats, 'quaker')).toBe(true)
  })

  it('matches without typing the accents', () => {
    expect(matchesQuery(creme, 'creme')).toBe(true)
    expect(matchesQuery(chocolate, 'cote')).toBe(true)
  })

  it('matches words in any order, across name and brand', () => {
    expect(matchesQuery(chicken, 'breast chicken')).toBe(true)
    expect(matchesQuery(chicken, 'delhaize chicken')).toBe(true)
  })

  it('does not match when one word is missing', () => {
    expect(matchesQuery(chicken, 'chicken thigh')).toBe(false)
  })

  it('does not match an unrelated food', () => {
    expect(matchesQuery(oats, 'chicken')).toBe(false)
  })
})

describe('byName', () => {
  it('sorts alphabetically, ignoring case and accents', () => {
    expect([...all].sort(byName).map((p) => p.id)).toEqual(['p1', 'p3', 'p4', 'p2'])
  })

  it('falls back to the brand for the same name', () => {
    const a = { id: 'a', name: 'Milk', brand: 'Zott', favorite: false }
    const b = { id: 'b', name: 'Milk', brand: 'Alpro', favorite: false }
    expect([a, b].sort(byName).map((p) => p.id)).toEqual(['b', 'a'])
  })
})

describe('filterList', () => {
  it('returns everything with no options, favorites first', () => {
    expect(filterList(all).map((p) => p.id)).toEqual(['p1', 'p4', 'p3', 'p2'])
  })

  it('applies the search', () => {
    expect(filterList(all, { query: 'oat' }).map((p) => p.id)).toEqual(['p2'])
  })

  it('keeps only favorites on the favorites chip', () => {
    expect(filterList(all, { filter: 'favorites' }).map((p) => p.id)).toEqual(['p1', 'p4'])
  })

  it('keeps recents in the order they were logged, newest first', () => {
    const recent = filterList(all, { filter: 'recent', recentIds: ['p2', 'p4'] })
    expect(recent.map((p) => p.id)).toEqual(['p2', 'p4'])
  })

  it('shows nothing under recent when nothing was logged yet', () => {
    expect(filterList(all, { filter: 'recent', recentIds: [] })).toEqual([])
  })

  it('combines the search with a chip', () => {
    expect(filterList(all, { query: 'chocolate', filter: 'favorites' }).map((p) => p.id))
      .toEqual(['p4'])
  })

  it('returns nothing when the search matches nothing', () => {
    expect(filterList(all, { query: 'pizza' })).toEqual([])
  })

  it('does not modify the list it was given', () => {
    const order = all.map((p) => p.id)
    filterList(all)
    expect(all.map((p) => p.id)).toEqual(order)
  })
})

describe('distinctRecentIds', () => {
  const entries = [
    { refId: 'p1', kind: 'product' },
    { refId: 'm1', kind: 'meal' },
    { refId: 'p1', kind: 'product' },
    { refId: 'p2', kind: 'product' },
  ]

  it('keeps only the chosen kind', () => {
    expect(distinctRecentIds(entries, 'product')).toEqual(['p1', 'p2'])
    expect(distinctRecentIds(entries, 'meal')).toEqual(['m1'])
  })

  it('counts a repeated food once, keeping its newest position', () => {
    expect(distinctRecentIds(entries, 'product')).toEqual(['p1', 'p2'])
  })

  it('stops at the limit', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ refId: `p${i}`, kind: 'product' }))
    expect(distinctRecentIds(many, 'product')).toHaveLength(20)
    expect(distinctRecentIds(many, 'product', 5)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4'])
  })

  it('is empty for an empty diary', () => {
    expect(distinctRecentIds([], 'product')).toEqual([])
  })
})
