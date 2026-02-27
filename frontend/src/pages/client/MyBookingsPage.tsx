import { useQuery } from '@tanstack/react-query'
import { bookingsApi, reviewsApi } from '../../services/api'
import { useNavigate } from 'react-router-dom'
import { Calendar, Clock, MapPin, Star, X } from 'lucide-react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useState } from 'react'
import toast from 'react-hot-toast'

export default function MyBookingsPage() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<'upcoming' | 'past'>('upcoming')
  const [reviewModal, setReviewModal] = useState<{ bookingId: string; salonId: string; salonName: string } | null>(null)

  const { data: bookings = [], refetch } = useQuery({
    queryKey: ['my-bookings', filter],
    queryFn: () => bookingsApi.getMyBookings({ upcoming: filter === 'upcoming' })
  })

  const upcoming = bookings.filter((b: any) => ['PENDING', 'CONFIRMED'].includes(b.status))
  const past = bookings.filter((b: any) => ['COMPLETED', 'CANCELED', 'NO_SHOW'].includes(b.status))
  const displayed = filter === 'upcoming' ? upcoming : past

  const handleCancel = async (id: string) => {
    if (!confirm('¿Cancelar esta reserva?')) return
    try {
      await bookingsApi.cancel(id)
      toast.success('Reserva cancelada')
      refetch()
    } catch { toast.error('Error al cancelar') }
  }

  const statusStyle: Record<string, string> = {
    CONFIRMED: 'bg-green-100 text-green-700',
    PENDING:   'bg-yellow-100 text-yellow-700',
    COMPLETED: 'bg-gray-100 text-gray-600',
    CANCELED:  'bg-red-100 text-red-600',
    NO_SHOW:   'bg-orange-100 text-orange-600'
  }
  const statusLabel: Record<string, string> = {
    CONFIRMED: 'Confirmada',
    PENDING:   'Pendiente',
    COMPLETED: 'Completada',
    CANCELED:  'Cancelada',
    NO_SHOW:   'No asistió'
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-r from-pink-600 to-purple-600 text-white px-4 pt-6 pb-10">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-extrabold mb-4">Mis Reservas</h1>
          <div className="flex bg-white/20 rounded-xl p-1 gap-1">
            {(['upcoming', 'past'] as const).map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all
                  ${filter === f ? 'bg-white text-pink-600' : 'text-white hover:bg-white/10'}`}
              >
                {f === 'upcoming' ? '📅 Próximas' : '🕐 Pasadas'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 -mt-4">
        {displayed.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-10 text-center">
            <p className="text-5xl mb-3">📅</p>
            <p className="font-semibold text-gray-800 mb-2">
              {filter === 'upcoming' ? 'No tienes reservas próximas' : 'No tienes reservas pasadas'}
            </p>
            <button
              onClick={() => navigate('/search')}
              className="mt-3 px-6 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-semibold rounded-xl text-sm"
            >
              Buscar salones
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {displayed.map((booking: any) => (
              <div key={booking.id} className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="font-bold text-gray-900">{booking.salons?.name}</h3>
                      <p className="text-sm text-gray-600">{booking.services?.name}</p>
                    </div>
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full ${statusStyle[booking.status]}`}>
                      {statusLabel[booking.status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-3 text-sm text-gray-500">
                    <span className="flex items-center gap-1">
                      <Calendar size={14} />
                      {format(new Date(booking.date), "d MMM yyyy", { locale: es })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock size={14} />
                      {format(new Date(booking.date), 'HH:mm')}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin size={14} />
                      {booking.salons?.address}
                    </span>
                  </div>

                  <div className="mt-3 flex justify-between items-center">
                    <span className="font-extrabold text-lg text-pink-600">{booking.total_price}€</span>
                    <div className="flex gap-2">
                      {booking.status === 'CONFIRMED' && (
                        <button
                          onClick={() => handleCancel(booking.id)}
                          className="flex items-center gap-1 text-xs text-red-500 font-semibold border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50"
                        >
                          <X size={13} /> Cancelar
                        </button>
                      )}
                      {booking.status === 'COMPLETED' && (
                        <button
                          onClick={() => setReviewModal({
                            bookingId: booking.id,
                            salonId: booking.salon_id,
                            salonName: booking.salons?.name
                          })}
                          className="flex items-center gap-1 text-xs text-pink-600 font-semibold border border-pink-200 px-3 py-1.5 rounded-lg hover:bg-pink-50"
                        >
                          <Star size={13} /> Valorar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review modal */}
      {reviewModal && (
        <ReviewModal
          salonId={reviewModal.salonId}
          salonName={reviewModal.salonName}
          onClose={() => setReviewModal(null)}
          onDone={() => { setReviewModal(null); toast.success('¡Gracias por tu valoración!') }}
        />
      )}
    </div>
  )
}

function ReviewModal({ salonId, salonName, onClose, onDone }: {
  salonId: string; salonName: string;
  onClose: () => void; onDone: () => void
}) {
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    setLoading(true)
    try {
      await reviewsApi.create(salonId, rating, comment || undefined)
      onDone()
    } catch (err: any) {
      toast.error(err.message || 'Error al enviar valoración')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-6">
        <h3 className="font-extrabold text-lg mb-1">Valora tu visita</h3>
        <p className="text-sm text-gray-500 mb-4">{salonName}</p>
        <div className="flex justify-center gap-2 mb-4">
          {[1, 2, 3, 4, 5].map(n => (
            <button key={n} onClick={() => setRating(n)}>
              <Star size={32} className={n <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300 fill-gray-100'} />
            </button>
          ))}
        </div>
        <textarea
          value={comment}
          onChange={e => setComment(e.target.value)}
          placeholder="Cuéntanos tu experiencia (opcional)"
          className="w-full border-2 border-gray-200 rounded-xl p-3 text-sm outline-none focus:border-pink-400 resize-none mb-4"
          rows={3}
        />
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 py-3 border-2 border-gray-200 rounded-xl font-semibold text-gray-600">
            Cancelar
          </button>
          <button
            onClick={submit}
            disabled={loading}
            className="flex-1 py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold rounded-xl disabled:opacity-50"
          >
            {loading ? '...' : 'Enviar'}
          </button>
        </div>
      </div>
    </div>
  )
}
