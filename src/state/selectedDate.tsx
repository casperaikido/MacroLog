import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { todayISO, type ISODate } from '../lib/dates.ts'

/**
 * The day everything is logged to.
 *
 * Today, Scan, Foods and Meals all log to this one date, so stepping back a
 * day on Today and then scanning puts the scan on that day.
 */
type SelectedDateValue = {
  date: ISODate
  setDate: (date: ISODate) => void
  goToToday: () => void
  isToday: boolean
}

const SelectedDateContext = createContext<SelectedDateValue | null>(null)

export function SelectedDateProvider({ children }: { children: ReactNode }) {
  const [date, setDate] = useState<ISODate>(() => todayISO())

  // The app usually stays open for days on a phone. If it was sitting on
  // "today" when it was put away, it should still be on today when it comes
  // back, not on yesterday.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      setDate((current) => (current === lastKnownToday.value ? todayISO() : current))
      lastKnownToday.value = todayISO()
    }
    const lastKnownToday = { value: todayISO() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const goToToday = useCallback(() => setDate(todayISO()), [])

  const value = useMemo<SelectedDateValue>(
    () => ({ date, setDate, goToToday, isToday: date === todayISO() }),
    [date, goToToday],
  )

  return <SelectedDateContext value={value}>{children}</SelectedDateContext>
}

export function useSelectedDate(): SelectedDateValue {
  const value = useContext(SelectedDateContext)
  if (!value) throw new Error('useSelectedDate must be used inside SelectedDateProvider')
  return value
}
