import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KcalBars, MacroBars } from '../components/charts/BarChart.tsx'
import { MACRO_COLOR, MACRO_LABEL } from '../components/charts/colors.ts'
import { useEntriesInRange, useTargets } from '../state/useData.ts'
import { useSelectedDate } from '../state/selectedDate.tsx'
import { dailyTotals, periodAverage, daysOnTarget, loggedDayCount } from '../lib/history.ts'
import { MACRO_KEYS, targetKcal, fmtGrams, fmtKcal } from '../lib/nutrition.ts'
import { lastNDays, todayISO, type ISODate } from '../lib/dates.ts'
import { t } from '../strings.ts'
import './History.css'

type Period = 7 | 30
type View = 'kcal' | 'macros'

/** The last week or month: what the days looked like, and what they averaged. */
export function History() {
  const navigate = useNavigate()
  const { setDate } = useSelectedDate()
  const targets = useTargets()

  const [period, setPeriod] = useState<Period>(7)
  const [view, setView] = useState<View>('kcal')

  const days = useMemo(() => lastNDays(period, todayISO()), [period])
  const from = days[0] ?? todayISO()
  const to = days.at(-1) ?? todayISO()
  const entries = useEntriesInRange(from, to)

  const totals = useMemo(() => dailyTotals(entries ?? [], days), [entries, days])
  const average = useMemo(() => periodAverage(totals), [totals])

  if (!targets) return null

  const kcalTarget = targetKcal(targets)
  const onTarget = daysOnTarget(totals, kcalTarget)
  const logged = loggedDayCount(totals)

  const openDay = (date: ISODate) => {
    setDate(date)
    navigate('/today')
  }

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>{t.history.title}</h1>
      </header>

      <div className="stack">
        <div className="chips" role="group" aria-label={t.history.title}>
          <button type="button" className="chip" aria-pressed={period === 7} onClick={() => setPeriod(7)}>
            {t.history.days7}
          </button>
          <button type="button" className="chip" aria-pressed={period === 30} onClick={() => setPeriod(30)}>
            {t.history.days30}
          </button>
          <span className="spacer" />
          <button type="button" className="chip" aria-pressed={view === 'kcal'} onClick={() => setView('kcal')}>
            {t.history.kcalView}
          </button>
          <button type="button" className="chip" aria-pressed={view === 'macros'} onClick={() => setView('macros')}>
            {t.history.macroView}
          </button>
        </div>

        {logged === 0 ? (
          <div className="empty"><p>{t.history.noData}</p></div>
        ) : (
          <>
            <section className="card">
              {view === 'kcal' ? (
                <KcalBars days={totals} target={kcalTarget} onSelectDay={openDay} />
              ) : (
                <MacroBars days={totals} onSelectDay={openDay} />
              )}
              <p className="small faint center" style={{ margin: 'var(--gap-sm) 0 0' }}>
                {t.history.tapDay}
              </p>
            </section>

            <section className="card">
              <div className="card-title">{t.history.averages}</div>
              <div className="history__averages">
                <div className="history__average">
                  <div className="history__average-value num">{fmtKcal(average.kcal)}</div>
                  <div className="history__average-label">{t.common.kcal}</div>
                </div>
                {MACRO_KEYS.map((key) => (
                  <div key={key} className="history__average">
                    <div className="history__average-value num">{fmtGrams(average[key])}</div>
                    <div className="history__average-label" style={{ color: MACRO_COLOR[key] }}>
                      {MACRO_LABEL[key]}
                    </div>
                  </div>
                ))}
              </div>
              <p className="small faint" style={{ margin: 'var(--gap) 0 0' }}>
                Over {logged} logged day{logged === 1 ? '' : 's'} of {period}.
              </p>
            </section>

            <section className="card">
              <div className="row row--between">
                <div>
                  <div className="card-title" style={{ margin: 0 }}>{t.history.daysOnTarget}</div>
                  <p className="small faint" style={{ margin: '2px 0 0' }}>{t.history.onTargetExplain}</p>
                </div>
                <div className="history__on-target num">
                  {t.history.daysOnTargetValue(onTarget, logged)}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}
