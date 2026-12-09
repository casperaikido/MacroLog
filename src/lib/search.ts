/**
 * Filtering and ordering the food and meal lists.
 *
 * Products are held in memory and filtered here rather than queried per
 * keystroke: an IndexedDB index cannot do "contains", and a thousand products
 * filter in well under a frame.
 */

export type ListFilter = 'all' | 'favorites' | 'recent'

export type Searchable = {
  id: string
  name: string
  brand?: string | undefined
  favorite: boolean
}

/** Lowercased and stripped of accents, so "creme" finds "Crème". */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** Matches on name or brand. Every word must appear, in any order. */
export function matchesQuery(item: Searchable, query: string): boolean {
  const words = normalise(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = `${normalise(item.name)} ${normalise(item.brand ?? '')}`
  return words.every((word) => haystack.includes(word))
}

/** Case-insensitive, accent-insensitive sort by name, then brand. */
export function byName(a: Searchable, b: Searchable): number {
  const byLabel = normalise(a.name).localeCompare(normalise(b.name))
  if (byLabel !== 0) return byLabel
  return normalise(a.brand ?? '').localeCompare(normalise(b.brand ?? ''))
}

export type FilterOptions = {
  query?: string
  filter?: ListFilter
  /** Ids of the most recently logged items, newest first. */
  recentIds?: readonly string[]
}

/**
 * The visible list: the chosen chip first, then the search, then the order.
 * "Recent" keeps the order it was logged in; the rest sort by name.
 */
export function filterList<T extends Searchable>(
  items: readonly T[],
  { query = '', filter = 'all', recentIds = [] }: FilterOptions = {},
): T[] {
  const matching = items.filter((item) => matchesQuery(item, query))

  if (filter === 'favorites') {
    return matching.filter((item) => item.favorite).sort(byName)
  }

  if (filter === 'recent') {
    const rank = new Map(recentIds.map((id, index) => [id, index]))
    return matching
      .filter((item) => rank.has(item.id))
      .sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0))
  }

  // "All" puts favorites on top; they are the ones reached for most.
  return matching.sort((a, b) => {
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1
    return byName(a, b)
  })
}

/**
 * The ids of the last `limit` distinct things logged, newest first.
 * Entries are expected newest-first; a repeat of something already seen is
 * skipped, so "recent" lists twenty different foods, not twenty eggs.
 */
export function distinctRecentIds(
  entries: readonly { refId: string; kind: string }[],
  kind: string,
  limit = 20,
): string[] {
  const seen = new Set<string>()
  const ids: string[] = []
  for (const entry of entries) {
    if (entry.kind !== kind) continue
    if (seen.has(entry.refId)) continue
    seen.add(entry.refId)
    ids.push(entry.refId)
    if (ids.length >= limit) break
  }
  return ids
}
