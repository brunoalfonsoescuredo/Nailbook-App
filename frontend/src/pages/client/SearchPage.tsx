import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { salonsApi } from '../../services/api'
import { Search, MapPin, Star, Filter, X, Loader2 } from 'lucide-react'

const CITIES = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Bilbao', 'Málaga', 'Zaragoza']

export default function SearchPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [showFilters, setShowFilters] = useState(false)
  const [locating, setLocating] = useState(false)

  const city = searchParams.get('city') || ''
  const minRating = searchParams.get('min_rating') || '0'
  const lat = searchParams.get('lat')
  const lng = searchParams.get('lng')

  const { data, isLoading } = useQuery({
    queryKey: ['salons', city, minRating, lat, lng],
    queryFn: () => salonsApi.search({
      city: city || undefined,
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
      min_rating: Number(minRating)
    })
  })

  const salons = data?.salons ?? []

  const useMyLocation = () => {
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = new URLSearchParams(searchParams)
        p.set('lat', pos.coords.latitude.toString())
        p.set('lng', pos.coords.longitude.toString())
        p.delete('city')
        setSearchParams(p)
        setLocating(false)
      },
      () => setLocating(false)
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero search bar */}
      <div className="bg-gradient-to-r from-pink-600 to-purple-600 px-4 pt-8 pb-12">
        <div className="max-w-2xl mx-auto text-center mb-6">
          <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-2">
            Encuentra tu salón de uñas perfecto
          </h1>
          <p className="text-pink-100">Los mejores salones de España, reserva en segundos</p>
        </div>

        <div className="max-w-2xl mx-auto">
          <div className="flex gap-2">
            <div className="flex-1 bg-white rounded-2xl flex items-center px-4 py-3 shadow-lg gap-2">
              <Search size={20} className="text-gray-400 flex-shrink-0" />
              <input
                className="flex-1 outline-none text-gray-800 placeholder-gray-400"
                placeholder="Ciudad: Madrid, Barcelona..."
                value={city}
                onChange={e => {
                  const p = new URLSearchParams(searchParams)
                  p.set('city', e.target.value)
                  p.delete('lat')
                  p.delete('lng')
                  setSearchParams(p)
                }}
              />
              {city && (
                <button onClick={() => {
                  const p = new URLSearchParams(searchParams)
                  p.delete('city')
                  setSearchParams(p)
                }}>
                  <X size={16} className="text-gray-400" />
                </button>
              )}
            </div>
            <button
              onClick={useMyLocation}
              disabled={locating}
              className="bg-white/20 hover:bg-white/30 text-white p-3 rounded-2xl transition-all"
              title="Usar mi ubicación"
            >
              {locating ? <Loader2 size={22} className="animate-spin" /> : <MapPin size={22} />}
            </button>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`p-3 rounded-2xl transition-all ${showFilters ? 'bg-white text-pink-600' : 'bg-white/20 text-white hover:bg-white/30'}`}
            >
              <Filter size={22} />
            </button>
          </div>

          {/* Quick city pills */}
          <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
            {CITIES.map(c => (
              <button
                key={c}
                onClick={() => {
                  const p = new URLSearchParams(searchParams)
                  p.set('city', c)
                  p.delete('lat')
                  p.delete('lng')
                  setSearchParams(p)
                }}
                className={`flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-all
                  ${city === c ? 'bg-white text-pink-600' : 'bg-white/20 text-white hover:bg-white/30'}`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="bg-white border-b shadow-sm px-4 py-4">
          <div className="max-w-2xl mx-auto">
            <p className="text-sm font-semibold text-gray-700 mb-2">Valoración mínima</p>
            <div className="flex gap-2">
              {['0', '3', '4', '4.5'].map(v => (
                <button
                  key={v}
                  onClick={() => {
                    const p = new URLSearchParams(searchParams)
                    p.set('min_rating', v)
                    setSearchParams(p)
                  }}
                  className={`px-4 py-2 rounded-xl text-sm font-medium border-2 transition-all
                    ${minRating === v ? 'border-pink-500 bg-pink-50 text-pink-600' : 'border-gray-200'}`}
                >
                  {v === '0' ? 'Todos' : `⭐ ${v}+`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      <div className="max-w-2xl mx-auto px-4 py-6">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-10 h-10 border-4 border-pink-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-500">Buscando salones...</p>
          </div>
        ) : salons.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-6xl mb-4">🔍</p>
            <p className="text-xl font-semibold text-gray-800 mb-2">No se encontraron salones</p>
            <p className="text-gray-500">Prueba con otra ciudad o amplía los filtros</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-4">
              <p className="text-gray-600 text-sm">
                <span className="font-semibold text-gray-900">{salons.length}</span> salones encontrados
                {city && ` en ${city}`}
              </p>
              <p className="text-xs text-purple-600 font-medium">Premium primero ✨</p>
            </div>

            <div className="space-y-4">
              {salons.map((salon: any) => (
                <SalonCard
                  key={salon.id}
                  salon={salon}
                  onClick={() => navigate(`/salon/${salon.slug || salon.id}`)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function SalonCard({ salon, onClick }: { salon: any; onClick: () => void }) {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden cursor-pointer hover:shadow-md hover:border-pink-200 transition-all group"
    >
      <div className="flex">
        {salon.cover_image ? (
          <img
            src={salon.cover_image}
            alt={salon.name}
            className="w-32 h-36 object-cover flex-shrink-0"
          />
        ) : (
          <div className="w-32 h-36 bg-gradient-to-br from-pink-100 to-purple-100 flex items-center justify-center flex-shrink-0">
            <span className="text-4xl">💅</span>
          </div>
        )}

        <div className="flex-1 p-4 min-w-0">
          <div className="flex items-start gap-2 mb-1">
            <h3 className="font-bold text-gray-900 group-hover:text-pink-600 transition-colors truncate">
              {salon.name}
            </h3>
            {salon.subscription_plan === 'PREMIUM' && (
              <span className="flex-shrink-0 bg-gradient-to-r from-yellow-400 to-orange-400 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                PREMIUM
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-sm text-gray-500 mb-2">
            <span className="flex items-center gap-1">
              <Star size={14} className="text-yellow-500 fill-yellow-500" />
              <span className="font-semibold text-gray-700">{salon.average_rating?.toFixed(1) || '—'}</span>
              <span className="text-xs">({salon.total_reviews})</span>
            </span>
            <span className="flex items-center gap-1">
              <MapPin size={14} />
              {salon.distance_km ? `${salon.distance_km.toFixed(1)} km` : salon.city}
            </span>
          </div>

          <p className="text-xs text-gray-500 mb-3 truncate">{salon.address}</p>

          {salon.services?.length > 0 && (
            <div className="flex gap-1.5 flex-wrap">
              {salon.services.slice(0, 2).map((s: any) => (
                <span key={s.id} className="text-xs bg-pink-50 text-pink-700 px-2.5 py-1 rounded-full font-medium">
                  {s.name} · {s.price}€
                </span>
              ))}
              {salon.services.length > 2 && (
                <span className="text-xs bg-gray-100 text-gray-500 px-2.5 py-1 rounded-full">
                  +{salon.services.length - 2}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
