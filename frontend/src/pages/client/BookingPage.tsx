import { useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { salonsApi, bookingsApi } from '../../services/api'
import { ChevronLeft, Clock, Calendar, CheckCircle } from 'lucide-react'
import { format, addDays, isBefore, startOfDay } from 'date-fns'
import { es } from 'date-fns/locale'
import toast from 'react-hot-toast'

type Step = 'date' | 'time' | 'confirm' | 'done'

export default function BookingPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const serviceId = searchParams.get('service')!

  const [step, setStep] = useState<Step>('date')
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)

  const { data: salon } = useQuery({
    queryKey: ['salon', id],
    queryFn: () => salonsApi.getById(id!)
  })

  const service = salon?.services?.find((s: any) => s.id === serviceId)

  const { data: availabilityData, isLoading: loadingSlots } = useQuery({
    queryKey: ['availability', id, selectedDate, serviceId],
    queryFn: () => salonsApi.getAvailability(id!, format(selectedDate!, 'yyyy-MM-dd'), serviceId),
    enabled: !!selectedDate && step === 'time'
  })

  const availableSlots: string[] = availabilityData?.available_slots ?? []

  // Generate next 14 days
  const dates = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i + 1))

  const handleConfirm = async () => {
    if (!selectedDate || !selectedTime) return
    setLoading(true)
    try {
      const [h, m] = selectedTime.split(':')
      const bookingDate = new Date(selectedDate)
      bookingDate.setHours(parseInt(h), parseInt(m), 0, 0)

      await bookingsApi.create({
        salon_id: id!,
        service_id: serviceId,
        date: bookingDate.toISOString(),
        notes: notes || undefined
      })

      setStep('done')
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Error al crear la reserva')
    } finally {
      setLoading(false)
    }
  }

  if (!salon || !service) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  // DONE state
  if (step === 'done') return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 to-purple-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-sm w-full text-center">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle size={32} className="text-green-600" />
        </div>
        <h2 className="text-2xl font-extrabold mb-2">¡Reserva confirmada!</h2>
        <p className="text-gray-600 mb-1"><strong>{salon.name}</strong></p>
        <p className="text-gray-600 mb-1">{service.name}</p>
        <p className="text-pink-600 font-semibold mb-6">
          {selectedDate && format(selectedDate, "EEEE d 'de' MMMM", { locale: es })} · {selectedTime}
        </p>
        <p className="text-sm text-gray-500 mb-6">Te hemos enviado una confirmación por email 📧</p>
        <div className="space-y-2">
          <button
            onClick={() => navigate('/bookings')}
            className="w-full py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold rounded-xl"
          >
            Ver mis reservas
          </button>
          <button
            onClick={() => navigate('/')}
            className="w-full py-3 text-gray-600 font-medium"
          >
            Volver al inicio
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header with progress */}
      <div className="bg-gradient-to-r from-pink-600 to-purple-600 text-white px-4 pt-4 pb-8 sticky top-0 z-10">
        <div className="max-w-lg mx-auto">
          <div className="flex items-center gap-3 mb-4">
            <button onClick={() => step === 'date' ? navigate(-1) : setStep(s => s === 'time' ? 'date' : 'time')}>
              <ChevronLeft size={24} />
            </button>
            <h1 className="font-bold text-lg">{salon.name}</h1>
          </div>
          {/* Steps */}
          <div className="flex gap-1.5">
            {(['date', 'time', 'confirm'] as Step[]).map((s, i) => (
              <div key={s} className={`h-1.5 flex-1 rounded-full transition-all ${
                step === 'done' || ['date', 'time', 'confirm'].indexOf(step) >= i
                  ? 'bg-white' : 'bg-white/30'
              }`} />
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 -mt-4">
        {/* Summary card */}
        <div className="bg-white rounded-2xl shadow-sm p-4 mb-5 flex justify-between items-center">
          <div>
            <p className="font-bold text-gray-900">{service.name}</p>
            <p className="text-sm text-gray-500 flex items-center gap-1 mt-0.5">
              <Clock size={13} /> {service.duration} minutos
            </p>
          </div>
          <p className="text-2xl font-extrabold text-pink-600">{service.price}€</p>
        </div>

        {/* STEP 1: Select date */}
        {step === 'date' && (
          <div>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Calendar size={22} className="text-pink-600" /> Elige una fecha
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {dates.map(d => (
                <button
                  key={d.toISOString()}
                  onClick={() => { setSelectedDate(d); setStep('time') }}
                  className={`p-4 rounded-2xl border-2 text-left transition-all
                    ${selectedDate?.toDateString() === d.toDateString()
                      ? 'border-pink-500 bg-pink-50'
                      : 'border-gray-200 bg-white hover:border-pink-300'
                    }`}
                >
                  <p className="text-xs text-gray-500 capitalize">{format(d, 'EEEE', { locale: es })}</p>
                  <p className="font-bold text-lg">{format(d, 'd')}</p>
                  <p className="text-xs text-gray-500 capitalize">{format(d, 'MMMM', { locale: es })}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2: Select time */}
        {step === 'time' && selectedDate && (
          <div>
            <h2 className="text-xl font-bold mb-1 flex items-center gap-2">
              <Clock size={22} className="text-pink-600" /> Elige una hora
            </h2>
            <p className="text-gray-500 text-sm mb-4 capitalize">
              {format(selectedDate, "EEEE d 'de' MMMM", { locale: es })}
            </p>

            {loadingSlots ? (
              <div className="flex justify-center py-10">
                <div className="w-8 h-8 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : availableSlots.length === 0 ? (
              <div className="text-center py-10">
                <p className="text-gray-500">No hay horas disponibles para este día</p>
                <button onClick={() => setStep('date')} className="mt-3 text-pink-600 font-semibold">
                  Elegir otra fecha
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {availableSlots.map(slot => (
                  <button
                    key={slot}
                    onClick={() => { setSelectedTime(slot); setStep('confirm') }}
                    className={`py-3 rounded-xl font-semibold text-sm border-2 transition-all
                      ${selectedTime === slot
                        ? 'border-pink-500 bg-pink-50 text-pink-600'
                        : 'border-gray-200 bg-white hover:border-pink-300'
                      }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Confirm */}
        {step === 'confirm' && selectedDate && selectedTime && (
          <div>
            <h2 className="text-xl font-bold mb-4">Confirmar reserva</h2>
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4 mb-4">
              <div className="flex justify-between">
                <span className="text-gray-600">Salón</span>
                <span className="font-semibold">{salon.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Servicio</span>
                <span className="font-semibold">{service.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Duración</span>
                <span className="font-semibold">{service.duration} min</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Fecha</span>
                <span className="font-semibold capitalize">
                  {format(selectedDate, "d 'de' MMMM", { locale: es })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Hora</span>
                <span className="font-semibold">{selectedTime}</span>
              </div>
              <div className="border-t pt-3 flex justify-between text-lg">
                <span className="font-bold">Total</span>
                <span className="font-extrabold text-pink-600">{service.price}€</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm p-4 mb-5">
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Notas para el salón (opcional)
              </label>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Ej: Prefiero un diseño sencillo, tengo uñas cortas..."
                className="w-full border-2 border-gray-200 rounded-xl p-3 text-sm outline-none focus:border-pink-400 resize-none"
                rows={3}
              />
            </div>

            <button
              onClick={handleConfirm}
              disabled={loading}
              className="w-full py-4 bg-gradient-to-r from-pink-600 to-purple-600 text-white font-bold text-lg rounded-2xl hover:shadow-xl disabled:opacity-50 transition-all"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Confirmando...
                </div>
              ) : '✅ Confirmar reserva'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
