import { db } from './db.ts'
import type { Settings, MacroTargets } from './types.ts'

export const SETTINGS_ID = 'settings' as const

/**
 * What the targets start at before the first launch sets them: a 2000 kcal day
 * at a reasonable split. Nothing is written until the user saves.
 */
export const DEFAULT_TARGETS: MacroTargets = {
  protein: 150,
  carbs: 200,
  fat: 65,
}

export async function getSettings(): Promise<Settings | undefined> {
  return db.settings.get(SETTINGS_ID)
}

/** True once targets have been set, which is what first launch checks. */
export async function hasSettings(): Promise<boolean> {
  return (await getSettings()) !== undefined
}

export async function getTargets(): Promise<MacroTargets> {
  return (await getSettings())?.targets ?? DEFAULT_TARGETS
}

export async function saveTargets(targets: MacroTargets): Promise<void> {
  const clean: MacroTargets = {
    protein: Math.max(0, targets.protein),
    carbs: Math.max(0, targets.carbs),
    fat: Math.max(0, targets.fat),
    // A fiber target is optional; clearing it drops the key entirely.
    ...(targets.fiber !== undefined && targets.fiber !== null && targets.fiber > 0
      ? { fiber: Math.max(0, targets.fiber) }
      : {}),
  }
  await db.settings.put({ id: SETTINGS_ID, targets: clean })
}
