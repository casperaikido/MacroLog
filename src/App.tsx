import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { TabBar } from './components/TabBar.tsx'
import { Today } from './screens/Today.tsx'
import { Scan } from './screens/Scan.tsx'
import { Foods } from './screens/Foods.tsx'
import { Meals } from './screens/Meals.tsx'
import { MealBuilder } from './screens/MealBuilder.tsx'
import { History } from './screens/History.tsx'
import { Settings } from './screens/Settings.tsx'
import { SelectedDateProvider } from './state/selectedDate.tsx'
import { useHasSettings } from './state/useData.ts'

export default function App() {
  return (
    <SelectedDateProvider>
      <Shell />
    </SelectedDateProvider>
  )
}

function Shell() {
  const hasSettings = useHasSettings()
  const location = useLocation()
  const navigate = useNavigate()

  // The only thing MacroLog needs before it can do anything is a set of
  // targets, so first launch goes straight there — once, and never again.
  useEffect(() => {
    if (hasSettings === false && location.pathname !== '/settings') {
      navigate('/settings', { replace: true })
    }
  }, [hasSettings, location.pathname, navigate])

  // Nothing is rendered until the database has answered, which avoids showing
  // Today with default targets for a frame before redirecting.
  if (hasSettings === undefined) return <div className="app" />

  const firstRun = hasSettings === false

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Navigate to="/today" replace />} />
        <Route path="/today" element={<Today />} />
        <Route path="/scan" element={<Scan />} />
        <Route path="/foods" element={<Foods />} />
        <Route path="/meals" element={<Meals />} />
        <Route path="/meals/:id" element={<MealBuilder />} />
        <Route path="/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/today" replace />} />
      </Routes>
      {firstRun ? null : <TabBar />}
    </div>
  )
}
