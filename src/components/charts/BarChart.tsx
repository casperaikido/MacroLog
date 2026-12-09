import { GRID_COLOR, KCAL_COLOR, MACRO_COLOR, MACRO_LABEL } from './colors.ts'
import { MACRO_KEYS, fmtKcal, type MacroKey } from '../../lib/nutrition.ts'
import { formatDateAxis, type ISODate } from '../../lib/dates.ts'
import type { DayTotals } from '../../lib/history.ts'
import { t } from '../../strings.ts'
import './charts.css'


const CHART_HEIGHT = 150
const TOP_PAD = 10

/** A gap this wide between bars reads as a gap at any bar width. */
function barGeometry(count: number, width: number) {
  const slot = width / Math.max(1, count)
  const barWidth = Math.max(3, Math.min(26, slot - (count > 14 ? 2 : 6)))
  return { slot, barWidth }
}

/**
 * Daily kcal, with the target drawn across it.
 *
 * Tapping a day opens it, which is why there is no tooltip: on a phone the tap
 * is already spoken for, and the values are on the axis and in the averages.
 */
export function KcalBars({
  days,
  target,
  onSelectDay,
}: {
  days: DayTotals[]
  target: number
  onSelectDay: (date: ISODate) => void
}) {
  const width = 320
  const max = Math.max(target * 1.1, ...days.map((day) => day.kcal), 1)
  const scale = (value: number) => (value / max) * (CHART_HEIGHT - TOP_PAD)
  const { slot, barWidth } = barGeometry(days.length, width)
  const targetY = CHART_HEIGHT - scale(target)

  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${width} ${CHART_HEIGHT + 2}`}
        className="chart__svg"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Daily kcal against a target of ${fmtKcal(target)} kcal.`}
      >
        <line x1={0} y1={CHART_HEIGHT} x2={width} y2={CHART_HEIGHT} stroke={GRID_COLOR} strokeWidth={1} />

        {days.map((day, index) => {
          const height = scale(day.kcal)
          const x = index * slot + (slot - barWidth) / 2
          return (
            <rect
              key={day.date}
              x={x}
              y={CHART_HEIGHT - height}
              width={barWidth}
              height={Math.max(height, day.kcal > 0 ? 2 : 0)}
              rx={Math.min(4, barWidth / 2)}
              fill={KCAL_COLOR}
              opacity={day.kcal > 0 ? 0.92 : 0}
              onClick={() => onSelectDay(day.date)}
            />
          )
        })}

        {target > 0 ? (
          <line
            x1={0}
            y1={targetY}
            x2={width}
            y2={targetY}
            stroke="var(--text)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            opacity={0.65}
          />
        ) : null}
      </svg>

      {target > 0 ? (
        <div className="chart__target-note small faint">
          {t.history.target}: <span className="num">{fmtKcal(target)}</span> {t.common.kcal}
        </div>
      ) : null}

      <DayAxis days={days} onSelectDay={onSelectDay} />
    </div>
  )
}

/** The same days as stacked macro grams, so the shape of a day is visible. */
export function MacroBars({
  days,
  onSelectDay,
}: {
  days: DayTotals[]
  onSelectDay: (date: ISODate) => void
}) {
  const width = 320
  const totals = days.map((day) => day.protein + day.carbs + day.fat)
  const max = Math.max(1, ...totals)
  const scale = (value: number) => (value / max) * (CHART_HEIGHT - TOP_PAD)
  const { slot, barWidth } = barGeometry(days.length, width)

  return (
    <div className="chart">
      <svg
        viewBox={`0 0 ${width} ${CHART_HEIGHT + 2}`}
        className="chart__svg"
        preserveAspectRatio="none"
        role="img"
        aria-label="Daily protein, carbs and fat in grams, stacked."
      >
        <line x1={0} y1={CHART_HEIGHT} x2={width} y2={CHART_HEIGHT} stroke={GRID_COLOR} strokeWidth={1} />

        {days.map((day, index) => {
          const x = index * slot + (slot - barWidth) / 2
          let bottom = CHART_HEIGHT
          return (
            <g key={day.date} onClick={() => onSelectDay(day.date)}>
              {MACRO_KEYS.map((key: MacroKey) => {
                const height = scale(day[key])
                if (height <= 0) return null
                // A 2 px bite out of each segment leaves a surface-coloured
                // line between them, so the boundary is never a colour seam.
                const drawn = Math.max(1, height - 2)
                const y = bottom - height
                bottom -= height
                return (
                  <rect
                    key={key}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={drawn}
                    rx={Math.min(3, barWidth / 2)}
                    fill={MACRO_COLOR[key]}
                  />
                )
              })}
            </g>
          )
        })}
      </svg>

      <ul className="chart__legend">
        {MACRO_KEYS.map((key) => (
          <li key={key}>
            <span className="swatch" style={{ background: MACRO_COLOR[key] }} aria-hidden="true" />
            {MACRO_LABEL[key]}
          </li>
        ))}
      </ul>

      <DayAxis days={days} onSelectDay={onSelectDay} />
    </div>
  )
}

/**
 * The dates under a chart, plus the tap targets for them: the bars themselves
 * are too thin to hit reliably over 30 days, so the whole column is tappable.
 */
function DayAxis({
  days,
  onSelectDay,
}: {
  days: DayTotals[]
  onSelectDay: (date: ISODate) => void
}) {
  // Only every nth label is drawn, or they collide.
  const step = days.length > 20 ? 7 : days.length > 10 ? 3 : 1

  return (
    <div className="chart__axis" style={{ gridTemplateColumns: `repeat(${days.length}, 1fr)` }}>
      {days.map((day, index) => (
        <button
          key={day.date}
          type="button"
          className="chart__day"
          onClick={() => onSelectDay(day.date)}
          aria-label={`${formatDateAxis(day.date)}, ${fmtKcal(day.kcal)} kcal`}
        >
          <span className={index % step === 0 || index === days.length - 1 ? '' : 'visually-hidden'}>
            {formatDateAxis(day.date).replace(' ', '\u00a0')}
          </span>
        </button>
      ))}
    </div>
  )
}
