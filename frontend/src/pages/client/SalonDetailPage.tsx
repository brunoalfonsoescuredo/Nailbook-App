import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { salonsApi, reviewsApi, favoritesApi } from '../../services/api'
import { MapPin, Phone, Clock, Star, Heart, ChevronLeft, Share2 } from 'lucide-react'
import { useState } from 'react'
import { useAuthStore } from '../../store/authStore'
import toast from 'react-hot-toast'

export default function SalonDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const [isFavorite, setIsFavorite] = useState(false)
  const [activeTab, setActiveTab] = useState<'services' | 'reviews'>('services')

  const { data: salon, isLoading } = useQuery({
    queryKey: ['salon', id],
    queryFn: () => salonsApi.getById(id!)
  })

  const handleBook = (serviceId: string) => {
    if (!user) {
      toast.error('Inicia sesión para reservar')
      navigate('/login')
      return
    }
    navigate(`/salon/${id}/book?service=${serviceId}`)
  }

  const handleFavorite = async () => {
    if (!user) { navigate('/login'); return }
    const added = await favoritesApi.toggle(id!)
    setIsFavorite(added)
    toast.success(added ? 'Añadido a favoritos' : 'Eliminado de favoritos')
  }

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  if (!salon) return <div className="p-8 text-center text-gray-500">Salón no encontrado</div>

  const workingHoursStr = (() => {
    try {
      const wh = salon.working_hours as any
      const days = Object.entries(wh)
        .filter(([, v]: any) => !v.closed)
        .map(([k, v]: any) => `${k}: ${v.open}–${v.close}`)
      return days.join(', ')
    } catch { return 'Ver horarios en el salón' }
  })()

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      {/* Cover image */}
      <div className="relative h-64 md:h-80 bg-gradient-to-br from-pink-200 to-purple-200">
        {salon.cover_image
          ? <img src={salon.cover_image} alt={salon.name} className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center text-8xl">💅</div>
        }

        {/* Top actions */}
        <div className="absolute top-4 left-4 right-4 flex justify-between">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 bg-white/90 rounded-full flex items-center justify-center shadow-md"
          >
            <ChevronLeft size={22} />
          </button>
          <div className="flex gap-2">
            <button
              onClick={handleFavorite}
              className="w-10 h-10 bg-white/90 rounded-full flex items-center justify-center shadow-md"
            >
              <Heart size={20} className={isFavorite ? 'fill-red-500 text-red-500' : 'text-gray-600'} />
            </button>
            <button className="w-10 h-10 bg-white/90 rounded-full flex items-center justify-center shadow-md">
              <Share2 size={18} className="text-gray-600" />
            </button>
          </div>
        </div>

        {salon.subscription_plan === 'PREMIUM' && (
          <div className="absolute bottom-4 right-4 bg-gradient-to-r from-yellow-400 to-orange-400 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
            ✨ PREMIUM
          </div>
        )}
      </div>

      {/* Salon info */}
      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white rounded-2xl shadow-sm -mt-6 relative z-10 p-6 mb-4">
          <h1 className="text-2xl font-extrabold text-gray-900 mb-2">{salon.name}</h1>

          <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 mb-3">
            <span className="flex items-center gap-1">
              <Star size={16} className="text-yellow-500 fill-yellow-500" />
              <strong className="text-gray-900">{salon.average_rating?.toFixed(1) || '—'}</strong>
              <span>({salon.total_reviews} valoraciones)</span>
            </span>
            <span className="flex items-center gap-1">
              <MapPin size={16} className="text-pink-500" />
              {salon.address}
            </span>
          </div>

          <div className="space-y-2 text-sm text-gray-600">
            <div className="flex items-center gap-2">
              <Phone size={15} className="text-pink-500" />
              <a href={`tel:${salon.phone}`} className="hover:text-pink-600">{salon.phone}</a>
            </div>
            <div className="flex items-start gap-2">
              <Clock size={15} className="text-pink-500 mt-0.5" />
              <span className="leading-relaxed">{workingHoursStr}</span>
            </div>
          </div>

          {salon.description && (
            <p className="mt-3 text-sm text-gray-600 leading-relaxed">{salon.description}</p>
          )}
        </div>

        {/* Gallery */}
        {salon.gallery_images?.length > 0 && (
          <div className="mb-4">
            <div className="flex gap-2 overflow-x-auto pb-2">
              {salon.gallery_images.map((img: string, i: number) => (
                <img key={i} src={img} alt="" className="h-24 w-24 rounded-xl object-cover flex-shrink-0" />
              ))}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex bg-white rounded-2xl shadow-sm overflow-hidden mb-4">
          {(['services', 'reviews'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-3 text-sm font-semibold transition-all
                ${activeTab === tab
                  ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white'
                  : 'text-gray-600 hover:bg-gray-50'
                }`}
            >
              {tab === 'services' ? '✨ Servicios' : `⭐ Valoraciones (${salon.total_reviews})`}
            </button>
          ))}
        </div>

        {/* Services */}
        {activeTab === 'services' && (
          <div className="space-y-3">
            {(salon.services ?? []).map((service: any) => (
              <div key={service.id} className="bg-white rounded-2xl shadow-sm p-5 flex items-center justify-between gap-4">
                <div className="flex-1">
                  <h3 className="font-bold text-gray-900">{service.name}</h3>
                  {service.description && (
                    <p className="text-xs text-gray-500 mt-0.5">{service.description}</p>
                  )}
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-xs text-gray-500 flex items-center gap-1">
                      <Clock size={12} /> {service.duration} min
                    </span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-2xl font-extrabold text-pink-600">{service.price}€</p>
                  <button
                    onClick={() => handleBook(service.id)}
                    className="mt-2 px-4 py-2 bg-gradient-to-r from-pink-600 to-purple-600 text-white text-sm font-semibold rounded-xl hover:shadow-md transition-all"
                  >
                    Reservar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Reviews */}
        {activeTab === 'reviews' && (
          <div className="space-y-3">
            {(salon.reviews ?? []).length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center text-gray-500">
                <p className="text-3xl mb-2">⭐</p>
                <p>Sé el primero en dejar una valoración</p>
              </div>
            ) : (
              (salon.reviews ?? []).map((review: any) => (
                <div key={review.id} className="bg-white rounded-2xl shadow-sm p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-gradient-to-br from-pink-400 to-purple-400 rounded-full flex items-center justify-center text-white font-bold text-sm">
                      {review.profiles?.name?.[0]}
                    </div>
                    <div>
                      <p className="font-semibold text-sm">{review.profiles?.name}</p>
                      <div className="flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={12} className={i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-200 fill-gray-200'} />
                        ))}
                      </div>
                    </div>
                    <span className="ml-auto text-xs text-gray-400">
                      {new Date(review.created_at).toLocaleDateString('es-ES')}
                    </span>
                  </div>
                  {review.comment && <p className="text-sm text-gray-600">{review.comment}</p>}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  )
}
