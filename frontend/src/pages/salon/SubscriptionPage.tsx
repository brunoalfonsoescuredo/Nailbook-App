import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { subscriptionsApi } from '../../services/api'
import { Check, ExternalLink, Crown, Zap } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

export default function SubscriptionPage() {
  const { profile } = useAuthStore()
  const [loading, setLoading] = useState<string | null>(null)

  const { data: salon } = useQuery({
    queryKey: ['my-salon-sub', profile?.id],
    queryFn: async () => {
      const { data } = await supabase.from('salons').select('*').eq('owner_id', profile!.id).single()
      return data
    },
    enabled: !!profile?.id
  })

  const handleSelectPlan = async (plan: 'BASIC' | 'PREMIUM') => {
    if (!salon) return
    setLoading(plan)
    try {
      const { checkout_url } = await subscriptionsApi.createCheckout(salon.id, plan)
      window.location.href = checkout_url
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Error al procesar el pago')
    } finally { setLoading(null) }
  }

  const handleManageSubscription = async () => {
    if (!salon) return
    setLoading('portal')
    try {
      const { portal_url } = await subscriptionsApi.getPortal(salon.id)
      window.open(portal_url, '_blank')
    } catch { toast.error('Error al abrir el portal') }
    finally { setLoading(null) }
  }

  const plans = [
    {
      id: 'BASIC' as const,
      name: 'Plan Básico',
      price: 30,
      icon: Zap,
      color: 'purple',
      features: [
        'Perfil público en la plataforma',
        'Reservas en tiempo real',
        'Gestión de agenda',
        'Notificaciones por email',
        'Estadísticas básicas',
        'Soporte por email',
      ]
    },
    {
      id: 'PREMIUM' as const,
      name: 'Plan Premium',
      price: 40,
      icon: Crown,
      color: 'orange',
      popular: true,
      features: [
        'Todo lo del Plan Básico',
        '✨ Apareces primero en las búsquedas',
        '🏷️ Etiqueta "PREMIUM" visible',
        'Mayor visibilidad en categorías',
        'Prioridad en listados cercanos',
        'Soporte prioritario',
      ]
    }
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">Suscripción</h1>
        <p className="text-gray-500 text-sm">Sin comisiones por reserva. Solo una cuota mensual fija.</p>
      </div>

      {/* Current status */}
      {salon && (
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <p className="text-sm text-gray-500 mb-1">Estado actual</p>
          <div className="flex items-center justify-between">
            <div>
              <span className={`text-lg font-extrabold
                ${salon.subscription_status === 'ACTIVE' ? 'text-green-600' : 'text-amber-600'}`}>
                {salon.subscription_status === 'ACTIVE'
                  ? `✅ Plan ${salon.subscription_plan} activo`
                  : salon.subscription_status === 'TRIAL'
                    ? '🎁 Prueba gratuita'
                    : '⚠️ Sin plan activo'
                }
              </span>
              {salon.subscription_ends_at && (
                <p className="text-xs text-gray-400 mt-0.5">
                  {salon.subscription_status === 'ACTIVE' ? 'Próxima facturación: ' : 'Prueba hasta: '}
                  {format(new Date(salon.subscription_ends_at), "d 'de' MMMM yyyy", { locale: es })}
                </p>
              )}
            </div>
            {salon.subscription_status === 'ACTIVE' && salon.stripe_subscription_id && (
              <button
                onClick={handleManageSubscription}
                disabled={loading === 'portal'}
                className="flex items-center gap-1.5 text-sm text-purple-600 font-semibold border-2 border-purple-200 px-4 py-2 rounded-xl hover:bg-purple-50"
              >
                <ExternalLink size={14} />
                {loading === 'portal' ? 'Abriendo...' : 'Gestionar'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Plan cards */}
      <div className="grid md:grid-cols-2 gap-4">
        {plans.map(plan => {
          const Icon = plan.icon
          const isCurrentPlan = salon?.subscription_plan === plan.id && salon?.subscription_status === 'ACTIVE'

          return (
            <div
              key={plan.id}
              className={`bg-white rounded-2xl shadow-sm overflow-hidden
                ${plan.popular ? 'ring-2 ring-orange-400' : ''}`}
            >
              {plan.popular && (
                <div className="bg-gradient-to-r from-yellow-400 to-orange-400 text-white text-center py-1.5 text-xs font-bold">
                  ⭐ MÁS POPULAR
                </div>
              )}

              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center
                    ${plan.color === 'orange' ? 'bg-orange-100' : 'bg-purple-100'}`}>
                    <Icon size={22} className={plan.color === 'orange' ? 'text-orange-600' : 'text-purple-600'} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-gray-900">{plan.name}</h3>
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold text-gray-900">{plan.price}€</span>
                      <span className="text-sm text-gray-500">/mes</span>
                    </div>
                  </div>
                </div>

                <ul className="space-y-2.5 mb-6">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-start gap-2 text-sm text-gray-700">
                      <Check size={16} className="text-green-500 flex-shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>

                {isCurrentPlan ? (
                  <div className="w-full py-3 bg-green-50 text-green-700 font-bold text-center rounded-xl border-2 border-green-200">
                    ✅ Plan actual
                  </div>
                ) : (
                  <button
                    onClick={() => handleSelectPlan(plan.id)}
                    disabled={!!loading}
                    className={`w-full py-3 font-bold rounded-xl transition-all disabled:opacity-50
                      ${plan.popular
                        ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white hover:shadow-lg'
                        : 'bg-gradient-to-r from-purple-600 to-pink-600 text-white hover:shadow-lg'
                      }`}
                  >
                    {loading === plan.id ? (
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Procesando...
                      </div>
                    ) : `Contratar ${plan.name}`}
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* FAQ */}
      <div className="bg-white rounded-2xl shadow-sm p-6">
        <h3 className="font-extrabold mb-4">Preguntas frecuentes</h3>
        <div className="space-y-4 text-sm text-gray-700">
          <div>
            <p className="font-semibold">¿Hay comisiones por reserva?</p>
            <p className="text-gray-500 mt-0.5">No. Solo pagas la cuota mensual. Todas las reservas son gratuitas.</p>
          </div>
          <div>
            <p className="font-semibold">¿Puedo cancelar en cualquier momento?</p>
            <p className="text-gray-500 mt-0.5">Sí. Puedes cancelar desde el portal de Stripe y tu acceso continuará hasta el fin del período.</p>
          </div>
          <div>
            <p className="font-semibold">¿Qué ventaja tiene el plan Premium?</p>
            <p className="text-gray-500 mt-0.5">Los salones Premium aparecen siempre antes en los resultados de búsqueda, independientemente de su valoración.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
