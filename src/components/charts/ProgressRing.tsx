import { OVER_COLOR, TRACK_COLOR } from './colors.ts'
import { fmtGrams, isOver, overBy, progressRatio, remaining } from '../../lib/nutrition.ts'
import { t } from '../../strings.ts'
import './charts.css'

/**
 * One ring: how much of a target has been eaten.
 *
 * Under target it fills clockwise. Over target the ring is complete and the
 * overshoot is drawn on top in the warning colour, so going over looks
 * different rather than just looking finished.
 */
export function ProgressRing({
  label,
  eaten,
  target,
  color,
  unit = 'g',
  decimals = true,
  size = 76,
}: {
  label: string
  eaten: number
  target: number
  color: string
  unit?: string
  decimals?: boolean
  size?: number
}) {
  const stroke = 7
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const ratio = progressRatio(eaten, target)
  const over = isOver(target, eaten)

  const filled = Math.min(1, ratio)
  // Only the first full turn of the overshoot is drawn; past 200% the ring
  // would just be a second full circle and say nothing more.
  const overshoot = Math.min(1, Math.max(0, ratio - 1))

  const format = (amount: number) =>
    decimals ? fmtGrams(amount) : String(Math.round(amount))
  /** Amounts in the ring's own unit: the kcal ring must not say grams. */
  const withUnit = (amount: number) => `${format(amount)} ${unit}`

  const value = format(eaten)
  const hasTarget = target > 0

  const note = !hasTarget
    ? t.today.noTarget
    : over
      ? t.today.over(withUnit(overBy(target, eaten)))
      : t.today.left(withUnit(remaining(target, eaten)))

  return (
    <div className="ring">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="ring__svg"
        style={{ width: size, height: size }}
        role="img"
        aria-label={`${label}: ${value} ${unit} of ${hasTarget ? withUnit(target) : t.today.noTarget}, ${note}`}
      >
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={TRACK_COLOR}
            strokeWidth={stroke}
          />
          {hasTarget ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - filled)}
            />
          ) : null}
          {overshoot > 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={OVER_COLOR}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - overshoot)}
            />
          ) : null}
        </g>
        <text
          x={size / 2}
          y={size / 2}
          className="ring__value"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {value}
        </text>
      </svg>
      <div className="ring__label" style={{ color }}>{label}</div>
      <div className={`ring__note ${over ? 'danger' : ''}`}>{note}</div>
    </div>
  )
}
