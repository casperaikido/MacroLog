import type { MacroKey } from '../../lib/nutrition.ts'
import { t } from '../../strings.ts'

/**
 * One colour per macro, read from the CSS tokens so the charts and the rest of
 * the interface can never drift apart.
 */
export const MACRO_COLOR: Record<MacroKey, string> = {
  protein: 'var(--protein)',
  carbs: 'var(--carbs)',
  fat: 'var(--fat)',
}

export const MACRO_LABEL: Record<MacroKey, string> = {
  protein: t.common.protein,
  carbs: t.common.carbs,
  fat: t.common.fat,
}

export const KCAL_COLOR = 'var(--kcal)'
export const FIBER_COLOR = 'var(--fiber)'
export const OVER_COLOR = 'var(--danger)'
export const TRACK_COLOR = 'rgba(255,255,255,0.10)'
export const GRID_COLOR = 'rgba(255,255,255,0.08)'
