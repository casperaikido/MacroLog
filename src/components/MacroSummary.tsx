import { MACRO_COLOR, MACRO_LABEL } from './charts/colors.ts'
import { MACRO_KEYS, fmtGrams, fmtKcal, type Nutrients } from '../lib/nutrition.ts'
import { t } from '../strings.ts'
import './MacroSummary.css'

/**
 * kcal with the three macros under it. Used wherever an amount of food has to
 * show what it comes to: the grams sheet, meal totals, a product's label.
 */
export function MacroSummary({
  totals,
  size = 'normal',
}: {
  totals: Nutrients
  size?: 'normal' | 'large'
}) {
  return (
    <div className={`macro-summary macro-summary--${size}`}>
      <div className="macro-summary__kcal">
        <span className="num">{fmtKcal(totals.kcal)}</span>
        <span className="faint"> {t.common.kcal}</span>
      </div>
      <div className="macro-summary__macros">
        {MACRO_KEYS.map((key) => (
          <div key={key} className="macro-summary__macro">
            <span className="macro-summary__label" style={{ color: MACRO_COLOR[key] }}>
              {MACRO_LABEL[key]}
            </span>
            <span className="num">{fmtGrams(totals[key])} g</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Fiber, sugar and salt: the second rank of numbers, shown as plain text. */
export function MinorNutrients({ totals }: { totals: Nutrients }) {
  return (
    <div className="minor-nutrients small">
      <span>
        {t.common.fiber} <span className="num">{fmtGrams(totals.fiber)} g</span>
      </span>
      <span>
        {t.common.sugar} <span className="num">{fmtGrams(totals.sugar)} g</span>
      </span>
      <span>
        {t.common.salt} <span className="num">{fmtGrams(totals.salt)} g</span>
      </span>
    </div>
  )
}
