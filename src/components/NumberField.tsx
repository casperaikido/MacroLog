import { useId } from 'react'

/**
 * A number input for a phone.
 *
 * `inputmode="decimal"` brings up the numeric keypad, the value stays a string
 * while typing so "12," is not thrown away mid-entry, and the 16 px font size
 * (from theme.css) stops iOS zooming the page on focus.
 */
export function NumberField({
  label,
  value,
  onChange,
  suffix,
  placeholder,
  hint,
  error,
  autoFocus,
  required,
  id: givenId,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  suffix?: string | undefined
  placeholder?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  autoFocus?: boolean | undefined
  required?: boolean | undefined
  id?: string | undefined
}) {
  const generatedId = useId()
  const id = givenId ?? generatedId

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <div className={suffix ? 'input-suffix' : undefined}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          // Both separators are accepted; a Belgian keyboard offers a comma.
          pattern="[0-9]*[.,]?[0-9]*"
          enterKeyHint="done"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          placeholder={placeholder}
          autoFocus={autoFocus}
          onChange={(event) => onChange(event.target.value)}
          onFocus={(event) => event.target.select()}
        />
        {suffix ? <span>{suffix}</span> : null}
      </div>
      {error ? <div className="field-hint field-error">{error}</div> : null}
      {!error && hint ? <div className="field-hint">{hint}</div> : null}
    </div>
  )
}

/** A plain text field, with the same label and hint treatment. */
export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  autoFocus,
  required,
  inputMode,
  id: givenId,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  autoFocus?: boolean | undefined
  required?: boolean | undefined
  inputMode?: 'text' | 'numeric' | undefined
  id?: string | undefined
}) {
  const generatedId = useId()
  const id = givenId ?? generatedId

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <input
        id={id}
        type="text"
        inputMode={inputMode ?? 'text'}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <div className="field-hint field-error">{error}</div> : null}
      {!error && hint ? <div className="field-hint">{hint}</div> : null}
    </div>
  )
}

/** The errors and warnings a form produced, shown above its save button. */
export function Messages({ errors, warnings }: { errors: string[]; warnings: string[] }) {
  if (errors.length === 0 && warnings.length === 0) return null
  return (
    <div className="stack" style={{ gap: 'var(--gap-xs)' }}>
      {errors.map((message) => (
        <div key={message} className="field-hint field-error">{message}</div>
      ))}
      {warnings.map((message) => (
        <div key={message} className="field-hint field-warning">{message}</div>
      ))}
    </div>
  )
}
