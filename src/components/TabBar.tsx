import { NavLink } from 'react-router-dom'
import { Icon, type IconName } from './Icon.tsx'
import { t } from '../strings.ts'
import './TabBar.css'

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: '/today', label: t.tabs.today, icon: 'today' },
  { to: '/scan', label: t.tabs.scan, icon: 'scan' },
  { to: '/foods', label: t.tabs.foods, icon: 'foods' },
  { to: '/meals', label: t.tabs.meals, icon: 'meals' },
  { to: '/history', label: t.tabs.history, icon: 'history' },
]

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Main">
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} className="tabbar__tab">
          <Icon name={tab.icon} size={23} />
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
