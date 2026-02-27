import { Outlet, NavLink, Link } from 'react-router-dom'
import { LayoutDashboard, Calendar, Scissors, Settings, CreditCard, ArrowLeft } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'

const navItems = [
  { to: '/salon/dashboard',    label: 'Dashboard',     Icon: LayoutDashboard },
  { to: '/salon/calendar',     label: 'Calendario',    Icon: Calendar },
  { to: '/salon/services',     label: 'Servicios',     Icon: Scissors },
  { to: '/salon/subscription', label: 'Suscripción',   Icon: CreditCard },
  { to: '/salon/settings',     label: 'Ajustes',       Icon: Settings },
]

export default function SalonLayout() {
  const { profile } = useAuthStore()

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-gradient-to-b from-purple-700 to-pink-600 text-white shadow-xl">
        <div className="p-6 border-b border-white/10">
          <Link to="/" className="flex items-center gap-2 mb-4 opacity-75 hover:opacity-100 text-sm">
            <ArrowLeft size={16} /> Ver plataforma
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center font-bold text-lg">
              💅
            </div>
            <div>
              <p className="font-bold text-sm leading-tight">Panel Salón</p>
              <p className="text-xs text-white/70 truncate max-w-[130px]">{profile?.name}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                ${isActive ? 'bg-white/20 shadow-sm' : 'hover:bg-white/10'}`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <p className="text-xs text-white/50 text-center">NailBook v1.0</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-gradient-to-r from-purple-700 to-pink-600 text-white z-50 px-4 py-3 flex items-center justify-between shadow-lg">
        <span className="font-bold">💅 Panel Salón</span>
        <Link to="/" className="text-xs opacity-75"><ArrowLeft size={18} /></Link>
      </div>

      {/* Main content */}
      <main className="flex-1 min-h-screen pt-0 md:pt-0 overflow-auto">
        <div className="mt-14 md:mt-0 p-4 md:p-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t z-50">
        <div className="flex justify-around py-2">
          {navItems.slice(0, 5).map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 text-xs transition-colors
                ${isActive ? 'text-purple-600' : 'text-gray-400'}`
              }
            >
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
