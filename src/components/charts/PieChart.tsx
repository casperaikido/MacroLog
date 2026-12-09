import { MACRO_COLOR, MACRO_LABEL } from './colors.ts'
import {
  MACRO_KEYS,
  energyPercent,
  roundPercentages,
  targetKcal,
  fmtKcal,
  type MacroTargets,
} from '../../lib/nutrition.ts'
import { t } from '../../strings.ts'
import './charts.css'

/** A point on a circle, with 0% at twelve o'clock. */
function pointOnCircle(cx: number, cy: number, radius: number, fraction: number) {
  const angle = fraction * 2 * Math.PI - Math.PI / 2
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) }
}

function arcPath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  from: number,
  to: number,
): string {
  const largeArc = to - from > 0.5 ? 1 : 0
  const o1 = pointOnCircle(cx, cy, outer, from)
  const o2 = pointOnCircle(cx, cy, outer, to)
  const i2 = pointOnCircle(cx, cy, inner, to)
  const i1 = pointOnCircle(cx, cy, inner, from)
  return [
    `M ${o1.x} ${o1.y}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${o2.x} ${o2.y}`,
    `L ${i2.x} ${i2.y}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${i1.x} ${i1.y}`,
    'Z',
  ].join(' ')
}

/**
 * The daily target split: how the target's energy divides between the macros.
 *
 * It is a donut so the target kcal can sit in the middle, where it belongs:
 * the number the split adds up to.
 */
export function TargetPie({ targets }: { targets: MacroTargets }) {
  const size = 200
  const centre = size / 2
  const outer = 86
  const inner = 58

  const percents = energyPercent(targets)
  const labelled = roundPercentages(percents)
  const kcal = targetKcal(targets)

  const slices: { key: (typeof MACRO_KEYS)[number]; from: number; to: number }[] = []
  let cursor = 0
  for (const key of MACRO_KEYS) {
    const fraction = percents[key] / 100
    if (fraction > 0) slices.push({ key, from: cursor, to: cursor + fraction })
    cursor += fraction
  }

  const summary = MACRO_KEYS.map(
    (key) => `${MACRO_LABEL[key]} ${targets[key]} g, ${labelled[key]} percent`,
  ).join('; ')

  return (
    <div className="pie">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="pie__svg"
        role="img"
        aria-label={`${t.today.targetSplit}: ${summary}. ${fmtKcal(kcal)} kcal.`}
      >
        {slices.length === 0 ? (
          <circle cx={centre} cy={centre} r={(outer + inner) / 2} fill="none"
            stroke="var(--border-strong)" strokeWidth={outer - inner} />
        ) : (
          slices.map((slice) => (
            <path
              key={slice.key}
              d={arcPath(centre, centre, outer, inner, slice.from, slice.to)}
              fill={MACRO_COLOR[slice.key]}
              /* A hairline of the surface between slices keeps neighbouring
                 colours from bleeding into each other. */
              stroke="var(--card)"
              strokeWidth={2}
            />
          ))
        )}

        {slices
          // Below about 9% there is no room for a legible label inside a slice.
          .filter((slice) => slice.to - slice.from >= 0.09)
          .map((slice) => {
            const mid = (slice.from + slice.to) / 2
            const at = pointOnCircle(centre, centre, (outer + inner) / 2, mid)
            return (
              <text
                key={slice.key}
                x={at.x}
                y={at.y}
                className="pie__slice-label"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {labelled[slice.key]}%
              </text>
            )
          })}

        <text x={centre} y={centre - 7} className="pie__total" textAnchor="middle">
          {fmtKcal(kcal)}
        </text>
        <text x={centre} y={centre + 13} className="pie__total-label" textAnchor="middle">
          {t.common.kcal}
        </text>
      </svg>

      <ul className="pie__legend">
        {MACRO_KEYS.map((key) => (
          <li key={key}>
            <span className="swatch" style={{ background: MACRO_COLOR[key] }} aria-hidden="true" />
            <span className="pie__legend-name">{MACRO_LABEL[key]}</span>
            <span className="num dim">{targets[key]} g</span>
            <span className="num faint">{labelled[key]}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
