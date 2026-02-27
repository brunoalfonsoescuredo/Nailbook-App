import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { bookingsApi } from '../../services/api'
import { Star, Calendar, Users, TrendingUp, CheckCircle, XCircle, Clock } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'

export default function SalonDashboardPage() {
  const { profile } = useAuthStore()
  const qc = useQueryClient()

  // Fetch salon owned by this user
  const { data: salon } = useQuery({
    queryKey: ['my-salon', profile?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('salons')
        .select('*')
        .eq('owner_id', profile!.id)
        .single()
      return data
    },
    enabled: !!profile?.id
  })

  // Today's bookings
  const today = format(new Date(), 'yyyy-MM-dd')
  const { data: todayBookings = [] } = useQuery({
    queryKey: ['salon-bookings-today', salon?.id],
    queryFn: () => bookingsApi.getSalonBookings(salon!.id, { date: today }),
    enabled: !!salon?.id
  })

  const handleComplete = async (bookingId: string) => {
    try {
      await bookingsApi.complete(bookingId)
      qc.invalidateQueries({ queryKey: ['salon-bookings-today'] })
      toast.success('Cita marcada como completada')
    } catch { toast.error('Error') }
  }

  const handleCancel = async (bookingId: string) => {
    if (!confirm('¿Cancelar esta cita?')) return
    try {
      await bookingsApi.cancel(bookingId)
      qc.invalidateQueries({ queryKey: ['salon-bookings-today'] })
      toast.success('Cita cancelada')
    } catch { toast.error('Error') }
  }

  const stats = {
    today: todayBookings.length,
    confirmed: (todayBookings as any[]).filter(b => b.status === 'CONFIRMED').length,
    rating: salon?.average_rating ?? 0,
    totalBookings: salon?.total_bookings ?? 0
  }

  if (!salon) return (
    <div className="flex items-center justify-center py-20">
      <div className="text-center">
        <p className="text-5xl mb-3">💼</p>
        <p className="font-bold text-xl mb-2">Aún no tienes un salón</p>
        <p className="text-gray-500 mb-4">Crea tu perfil de salón para empezar a recibir reservas</p>
        <button
          onClick={() => window.location.href = '/salon/settings'}
          className="px-6 py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold rounded-xl"
        >
          Crear salón
        </button>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm capitalize">{format(new Date(), "EEEE d 'de' MMMM", { locale: es })}</p>
      </div>

      {/* Subscription banner */}
      {salon.subscription_status !== 'ACTIVE' && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="font-bold text-amber-800">
              {salon.subscription_status === 'TRIAL' ? '🎁 Periodo de prueba activo' : '⚠️ Suscripción inactiva'}
            </p>
            <p className="text-sm text-amber-700">
              {salon.subscription_status === 'TRIAL'
                ? `Prueba gratuita hasta ${salon.subscription_ends_at ? format(new Date(salon.subscription_ends_at), "d 'de' MMMM", { locale: es }) : '—'}`
                : 'Activa tu suscripción para aparecer en búsquedas'
              }
            </p>
          </div>
          <button
            onClick={() => window.location.href = '/salon/subscription'}
            className="bg-amber-500 text-white px-4 py-2 rounded-xl text-sm font-bold"
          >
            Ver planes
          </button>
        </div>
      )}

      {/* Plan badge */}
      {salon.subscription_status === 'ACTIVE' && (
        <div className={`rounded-2xl p-4 flex items-center justify-between
          ${salon.subscription_plan === 'PREMIUM'
            ? 'bg-gradient-to-r from-yellow-400 to-orange-400 text-white'
            : 'bg-purple-50 border-2 border-purple-200'
          }`}>
          <div>
            <p className={`font-extrabold ${salon.subscription_plan === 'PREMIUM' ? 'text-white' : 'text-purple-700'}`}>
              ✨ Plan {salon.subscription_plan}
            </p>
            <p className={`text-sm ${salon.subscription_plan === 'PREMIUM' ? 'text-white/80' : 'text-purple-500'}`}>
              {salon.subscription_plan === 'PREMIUM'
                ? 'Máxima visibilidad en búsquedas'
                : 'Actualiza a Premium para mayor visibilidad'}
            </p>
          </div>
          {salon.subscription_plan !== 'PREMIUM' && (
            <button
              onClick={() => window.location.href = '/salon/subscription'}
              className="bg-purple-600 text-white px-4 py-2 rounded-xl text-sm font-bold"
            >
              Mejorar
            </button>
          )}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Citas hoy', value: stats.today, icon: Calendar, color: 'pink' },
          { label: 'Por atender', value: stats.confirmed, icon: Clock, color: 'purple' },
          { label: 'Valoración', value: stats.rating.toFixed(1), icon: Star, color: 'yellow' },
          { label: 'Reservas total', value: stats.totalBookings, icon: TrendingUp, color: 'green' }
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-2xl shadow-sm p-4">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2
              bg-${color}-100`}>
              <Icon size={18} className={`text-${color}-600`} />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{value}</p>
            <p className="text-xs text-gray-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Today's agenda */}
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <h2 className="font-extrabold text-gray-900">Agenda de hoy</h2>
          <span className="text-sm text-gray-500">{todayBookings.length} citas</span>
        </div>

        {(todayBookings as any[]).length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <p className="text-3xl mb-2">📅</p>
            <p>No hay citas programadas para hoy</p>
          </div>
        ) : (
          <div className="divide-y">
            {(todayBookings as any[]).map(booking => (
              <div key={booking.id} className={`p-4 flex items-center justify-between gap-4
                ${booking.status === 'COMPLETED' ? 'opacity-50' : ''}`}>
                <div className="flex items-center gap-4">
                  <div className="text-center w-14">
                    <p className="text-lg font-extrabold text-gray-900">
                      {format(new Date(booking.date), 'HH:mm')}
                    </p>
                  </div>
                  <div className="w-8 h-8 bg-gradient-to-br from-pink-400 to-purple-400 rounded-full flex items-center justify-center text-white font-bold text-xs">
                    {booking.profiles?.name?.[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-gray-900">{booking.profiles?.name}</p>
                    <p className="text-xs text-gray-500">{booking.services?.name}</p>
                  </div>
                </div>
                {booking.status === 'CONFIRMED' && (
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleComplete(booking.id)}
                      className="w-8 h-8 bg-green-100 text-green-600 rounded-lg flex items-center justify-center hover:bg-green-200"
                      title="Marcar como completada"
                    >
                      <CheckCircle size={16} />
                    </button>
                    <button
                      onClick={() => handleCancel(booking.id)}
                      className="w-8 h-8 bg-red-100 text-red-500 rounded-lg flex items-center justify-center hover:bg-red-200"
                      title="Cancelar"
                    >
                      <XCircle size={16} />
                    </button>
                  </div>
                )}
                {booking.status === 'COMPLETED' && (
                  <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">Completada</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
