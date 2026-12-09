import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { NumberField, Messages } from '../components/NumberField.tsx'
import { ConfirmSheet } from '../components/Sheet.tsx'
import { MACRO_COLOR, MACRO_LABEL } from '../components/charts/colors.ts'
import { useTargets, useHasSettings } from '../state/useData.ts'
import { parseDecimal, toInputValue } from '../lib/numbers.ts'
import { hasErrors, validateTargets } from '../lib/validation.ts'
import {
  MACRO_KEYS,
  energyPercent,
  roundPercentages,
  targetKcal,
  fmtKcal,
} from '../lib/nutrition.ts'
import { saveTargets } from '../db/settings.ts'
import { deleteAllData } from '../db/db.ts'
import { t, APP_NAME } from '../strings.ts'

/**
 * Targets, what happens to the data, and the way out.
 *
 * On first launch this is the first screen, because without targets there is
 * nothing for Today to measure against.
 */
export function Settings() {
  const navigate = useNavigate()
  const saved = useTargets()
  const hasSettings = useHasSettings()
  const firstRun = hasSettings === false

  const [fields, setFields] = useState({ protein: '', carbs: '', fat: '', fiber: '' })
  const [loaded, setLoaded] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [savedNote, setSavedNote] = useState(false)

  // Fill the form once, from whatever was saved before.
  useEffect(() => {
    if (loaded || !saved) return
    setFields({
      protein: toInputValue(saved.protein),
      carbs: toInputValue(saved.carbs),
      fat: toInputValue(saved.fat),
      fiber: saved.fiber === undefined ? '' : toInputValue(saved.fiber),
    })
    setLoaded(true)
  }, [saved, loaded])

  const values = {
    protein: parseDecimal(fields.protein),
    carbs: parseDecimal(fields.carbs),
    fat: parseDecimal(fields.fat),
    fiber: parseDecimal(fields.fiber),
  }
  const check = validateTargets(values)

  const preview = {
    protein: values.protein ?? 0,
    carbs: values.carbs ?? 0,
    fat: values.fat ?? 0,
  }
  const kcal = targetKcal(preview)
  const percents = roundPercentages(energyPercent(preview))

  const save = async () => {
    setSubmitted(true)
    if (hasErrors(check)) return
    await saveTargets({
      protein: values.protein ?? 0,
      carbs: values.carbs ?? 0,
      fat: values.fat ?? 0,
      ...(values.fiber !== null ? { fiber: values.fiber } : {}),
    })
    if (firstRun) {
      navigate('/today', { replace: true })
    } else {
      setSavedNote(true)
      setTimeout(() => setSavedNote(false), 1800)
    }
  }

  const wipe = async () => {
    await deleteAllData()
    setLoaded(false)
    navigate('/settings', { replace: true })
  }

  const set = (key: keyof typeof fields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }))

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>{firstRun ? t.settings.firstRunTitle : t.settings.title}</h1>
      </header>

      <div className="stack">
        {firstRun ? <p className="dim" style={{ margin: 0 }}>{t.settings.firstRunHint}</p> : null}

        <section className="card">
          <div className="card-title">{t.settings.targetsTitle}</div>
          <p className="small faint" style={{ marginTop: 0 }}>{t.settings.targetsHint}</p>

          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault()
              void save()
            }}
          >
            <div className="field-row">
              <NumberField label={t.settings.proteinLabel} value={fields.protein} onChange={set('protein')} suffix="g" required />
              <NumberField label={t.settings.carbsLabel} value={fields.carbs} onChange={set('carbs')} suffix="g" required />
            </div>
            <div className="field-row">
              <NumberField label={t.settings.fatLabel} value={fields.fat} onChange={set('fat')} suffix="g" required />
              <NumberField label={t.settings.fiberLabel} value={fields.fiber} onChange={set('fiber')} suffix="g" />
            </div>

            <div className="target-preview">
              <div className="target-preview__kcal">
                <span className="num">{fmtKcal(kcal)}</span> <span className="faint">{t.common.kcal}</span>
                <div className="small faint">{t.settings.calculated}</div>
              </div>
              <ul className="target-preview__split">
                {MACRO_KEYS.map((key) => (
                  <li key={key}>
                    <span className="swatch" style={{ background: MACRO_COLOR[key] }} aria-hidden="true" />
                    <span style={{ flex: 1 }}>{MACRO_LABEL[key]}</span>
                    <span className="num">{percents[key]}%</span>
                  </li>
                ))}
              </ul>
            </div>

            <Messages errors={submitted ? check.errors : []} warnings={check.warnings} />

            <button type="submit" className="btn btn--primary btn--block">
              {firstRun ? t.settings.firstRunSave : t.common.save}
            </button>
            {savedNote ? <div className="small center dim">{t.common.done}</div> : null}
          </form>
        </section>

        {!firstRun ? (
          <>
            <section className="card">
              <div className="card-title">{t.settings.storageTitle}</div>
              <p className="small dim" style={{ margin: 0 }}>{t.settings.storageExplain}</p>
            </section>

            <button
              type="button"
              className="btn btn--danger btn--block"
              onClick={() => setConfirmingDelete(true)}
            >
              {t.settings.deleteAll}
            </button>

            <p className="small faint center" style={{ margin: 0 }}>{t.settings.about}</p>
          </>
        ) : null}
      </div>

      <ConfirmSheet
        open={confirmingDelete}
        title={t.settings.deleteAllConfirm}
        message={t.settings.deleteAllExplain}
        confirmLabel={t.settings.deleteAllAction}
        onConfirm={() => void wipe()}
        onClose={() => setConfirmingDelete(false)}
      />

      <span className="visually-hidden">{APP_NAME}</span>
    </div>
  )
}
