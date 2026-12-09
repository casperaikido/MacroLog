import { useEffect, useState } from 'react'
import { Sheet } from './Sheet.tsx'
import { NumberField } from './NumberField.tsx'
import { MacroSummary } from './MacroSummary.tsx'
import { parseDecimal, toInputValue } from '../lib/numbers.ts'
import { validateGrams, hasErrors } from '../lib/validation.ts'
import { scale, type Nutrients } from '../lib/nutrition.ts'
import { t } from '../strings.ts'

/**
 * "How much?" — the amount of a food, with what it comes to updating as you
 * type. Used for logging a scan, logging from the food list, and correcting
 * an amount already logged.
 */
export function GramsSheet({
  open,
  name,
  per100g,
  initialGrams,
  confirmLabel,
  note,
  onConfirm,
  onClose,
}: {
  open: boolean
  name: string
  per100g: Nutrients
  initialGrams: number
  confirmLabel: string
  note?: string | undefined
  onConfirm: (grams: number) => void
  onClose: () => void
}) {
  const [value, setValue] = useState(() => toInputValue(initialGrams))
  const [touched, setTouched] = useState(false)

  // Reopening for a different food starts from that food's own amount.
  useEffect(() => {
    if (open) {
      setValue(toInputValue(initialGrams))
      setTouched(false)
    }
  }, [open, initialGrams, name])

  const grams = parseDecimal(value)
  const check = validateGrams(grams)
  const totals = scale(per100g, grams ?? 0)
  const blocked = hasErrors(check)

  const submit = () => {
    setTouched(true)
    if (blocked || grams === null) return
    onConfirm(grams)
  }

  return (
    <Sheet
      open={open}
      title={name}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn--primary btn--block" onClick={submit} disabled={blocked}>
          {confirmLabel}
        </button>
      }
    >
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <NumberField
          label={t.grams.amount}
          value={value}
          onChange={(next) => {
            setValue(next)
            setTouched(true)
          }}
          suffix="g"
          autoFocus
          {...(touched && check.errors[0] ? { error: check.errors[0] } : {})}
          {...(check.warnings[0] ? { hint: check.warnings[0] } : {})}
        />

        <div className="card card--tight">
          <MacroSummary totals={totals} />
        </div>

        {note ? <p className="small faint" style={{ margin: 0 }}>{note}</p> : null}

        {/* Lets the keyboard's "done" submit the form on iOS. */}
        <button type="submit" className="visually-hidden">{confirmLabel}</button>
      </form>
    </Sheet>
  )
}
