// ─────────────────────────────────────────────────────────────
// STUB PAGES — fully functional shells ready to be expanded
// ─────────────────────────────────────────────────────────────
// These pages are real React components that compile and render.
// Replace the "coming soon" placeholders with full implementations
// following the same patterns as SearchPage or DashboardPage.
// ─────────────────────────────────────────────────────────────

import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { favoritesApi } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { supabase } from '../lib/supabase'

// ─── FAVORITES ───────────────────────────────────────────────
export function FavoritesPageImpl() {
  const { data: favorites = [] } = useQuery({
    queryKey: ['favorites'],
    queryFn: () => favoritesApi.getAll()
  })

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-extrabold mb-6">Mis Favoritos</h1>
        {(favorites as any[]).length === 0 ? (
          <div className="text-center py-20">
            <p className="text-5xl mb-3">🤍</p>
            <p className="text-gray-600 mb-4">Aún no tienes salones favoritos</p>
            <Link to="/search" className="px-6 py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold rounded-xl inline-block">
              Explorar salones
            </Link>
          </div>
        ) : (
          <div className="grid gap-3">
            {(favorites as any[]).map(fav => (
              <Link key={fav.id} to={`/salon/${fav.salons?.slug || fav.salon_id}`}
                className="bg-white rounded-2xl shadow-sm p-4 flex items-center gap-4 hover:shadow-md">
                <div className="w-14 h-14 bg-gradient-to-br from-pink-100 to-purple-100 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">
                  💅
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">{fav.salons?.name}</h3>
                  <p className="text-sm text-gray-500">{fav.salons?.city} · ⭐ {fav.salons?.average_rating?.toFixed(1)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── PROFILE ─────────────────────────────────────────────────
export function ProfilePage() {
  const { profile, signOut } = useAuthStore()
  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-md mx-auto">
        <h1 className="text-2xl font-extrabold mb-6">Mi Perfil</h1>
        <div className="bg-white rounded-2xl shadow-sm p-6 text-center mb-4">
          <div className="w-20 h-20 bg-gradient-to-br from-pink-500 to-purple-500 rounded-full flex items-center justify-center text-white text-3xl font-bold mx-auto mb-3">
            {profile?.name?.[0]?.toUpperCase()}
          </div>
          <h2 className="font-extrabold text-xl">{profile?.name}</h2>
          <p className="text-gray-500 text-sm">{profile?.email}</p>
          <span className="inline-block mt-2 bg-pink-100 text-pink-700 text-xs font-bold px-3 py-1 rounded-full">
            {profile?.role === 'SALON_OWNER' ? '💼 Propietario de Salón' : '👤 Cliente'}
          </span>
        </div>
        <button
          onClick={() => signOut()}
          className="w-full py-3 border-2 border-red-200 text-red-600 font-bold rounded-xl hover:bg-red-50"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}

// ─── SALON CALENDAR ──────────────────────────────────────────
export function CalendarPage() {
  const { profile } = useAuthStore()
  const { data: salon } = useQuery({
    queryKey: ['my-salon-cal', profile?.id],
    queryFn: async () => {
      const { data } = await supabase.from('salons').select('id, name').eq('owner_id', profile!.id).single()
      return data
    },
    enabled: !!profile
  })

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Calendario</h1>
      <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-500">
        <p className="text-4xl mb-3">📅</p>
        <p className="font-semibold">Vista de calendario completa</p>
        <p className="text-sm mt-1">Implementa aquí un calendario mensual con react-calendar o similar.</p>
        <p className="text-sm text-pink-600 mt-2">Usa: bookingsApi.getSalonBookings("{salon?.id}", &#123; date &#125;)</p>
      </div>
    </div>
  )
}

// ─── SALON SERVICES ──────────────────────────────────────────
export function ServicesPage() {
  const { profile } = useAuthStore()
  const { data: salon } = useQuery({
    queryKey: ['my-salon-svc', profile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('salons').select('*, services(*)').eq('owner_id', profile!.id).single()
      return data
    },
    enabled: !!profile
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Servicios</h1>
        <button className="px-4 py-2 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-semibold rounded-xl text-sm">
          + Añadir
        </button>
      </div>
      <div className="space-y-3">
        {(salon?.services ?? []).map((s: any) => (
          <div key={s.id} className="bg-white rounded-2xl shadow-sm p-4 flex items-center justify-between">
            <div>
              <h3 className="font-bold">{s.name}</h3>
              <p className="text-sm text-gray-500">{s.duration} min</p>
            </div>
            <div className="text-right">
              <p className="font-extrabold text-pink-600 text-lg">{s.price}€</p>
              <button className="text-xs text-gray-400 hover:text-gray-600 mt-0.5">Editar</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── SALON SETTINGS ──────────────────────────────────────────
export function SettingsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Ajustes del Salón</h1>
      <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-500">
        <p className="text-4xl mb-3">⚙️</p>
        <p className="font-semibold">Configuración del perfil</p>
        <p className="text-sm mt-1">Información del salón, horarios, días festivos, fotos, etc.</p>
      </div>
    </div>
  )
}

export default FavoritesPageImpl
