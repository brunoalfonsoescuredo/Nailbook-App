import { Outlet, NavLink, Link } from 'react-router-dom'
import { Home, Search, BookOpen, Heart, User, LogOut } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

export default function ClientLayout() {
  const { user, profile, signOut } = useAuthStore()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
    toast.success('Sesión cerrada')
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20 md:pb-0">
      {/* Desktop top nav */}
      <header className="hidden md:block bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <span className="text-3xl">💅</span>
            <span className="text-xl font-extrabold bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">
              NailBook
            </span>
          </Link>

          <nav className="flex items-center gap-1">
            {[
              { to: '/search', label: 'Buscar', Icon: Search },
              { to: '/bookings', label: 'Reservas', Icon: BookOpen },
              { to: '/favorites', label: 'Favoritos', Icon: Heart },
            ].map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all
                  ${isActive ? 'bg-pink-50 text-pink-600' : 'text-gray-600 hover:text-pink-600 hover:bg-pink-50'}`
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                {profile?.role === 'SALON_OWNER' && (
                  <Link
                    to="/salon/dashboard"
                    className="px-4 py-2 text-sm font-semibold text-purple-600 border-2 border-purple-600 rounded-xl hover:bg-purple-50"
                  >
                    Mi Salón
                  </Link>
                )}
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                    {profile?.name?.[0]?.toUpperCase() ?? 'U'}
                  </div>
                  <span className="text-sm font-medium">{profile?.name?.split(' ')[0]}</span>
                </div>
                <button onClick={handleSignOut} className="p-2 text-gray-400 hover:text-red-500">
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="px-4 py-2 text-sm font-semibold text-gray-700 hover:text-pink-600">
                  Iniciar sesión
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-pink-600 to-purple-600 rounded-xl hover:shadow-lg"
                >
                  Registrarse
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Page content */}
      <main>
        <Outlet />
      </main>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 safe-area-inset-bottom">
        <div className="flex justify-around py-2">
          {[
            { to: '/', label: 'Inicio', Icon: Home },
            { to: '/search', label: 'Buscar', Icon: Search },
            { to: '/bookings', label: 'Reservas', Icon: BookOpen },
            { to: '/favorites', label: 'Favoritos', Icon: Heart },
            { to: user ? '/profile' : '/login', label: user ? 'Perfil' : 'Entrar', Icon: User },
          ].map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-3 py-1 rounded-lg transition-colors
                ${isActive ? 'text-pink-600' : 'text-gray-500'}`
              }
            >
              <Icon size={22} />
              <span className="text-xs font-medium">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
