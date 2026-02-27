import axios from 'axios'
import { supabase } from '../lib/supabase'

// ─── Axios instance ──────────────────────────────────────────
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
})

// Attach Supabase JWT to every request
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

// ─── Salon API ───────────────────────────────────────────────
export interface SearchParams {
  city?: string
  lat?: number
  lng?: number
  radius?: number
  min_rating?: number
  page?: number
  limit?: number
}

export const salonsApi = {
  search: (params: SearchParams) =>
    api.get('/salons', { params }).then(r => r.data),

  getById: (id: string) =>
    api.get(`/salons/${id}`).then(r => r.data),

  create: (data: any) =>
    api.post('/salons', data).then(r => r.data),

  update: (id: string, data: any) =>
    api.put(`/salons/${id}`, data).then(r => r.data),

  delete: (id: string) =>
    api.delete(`/salons/${id}`).then(r => r.data),

  getAvailability: (id: string, date: string, serviceId: string) =>
    api.get(`/salons/${id}/availability`, {
      params: { date, service_id: serviceId }
    }).then(r => r.data)
}

// ─── Bookings API ────────────────────────────────────────────
export interface BookingPayload {
  salon_id: string
  service_id: string
  date: string
  notes?: string
}

export const bookingsApi = {
  create: (data: BookingPayload) =>
    api.post('/bookings', data).then(r => r.data),

  getMyBookings: (params?: { status?: string; upcoming?: boolean }) =>
    api.get('/bookings/my', { params }).then(r => r.data),

  getSalonBookings: (salonId: string, params?: { date?: string; status?: string }) =>
    api.get(`/bookings/salon/${salonId}`, { params }).then(r => r.data),

  cancel: (id: string) =>
    api.put(`/bookings/${id}/cancel`).then(r => r.data),

  complete: (id: string) =>
    api.put(`/bookings/${id}/complete`).then(r => r.data)
}

// ─── Subscriptions API ───────────────────────────────────────
export const subscriptionsApi = {
  createCheckout: (salonId: string, plan: 'BASIC' | 'PREMIUM') =>
    api.post('/subscriptions/checkout', { salon_id: salonId, plan }).then(r => r.data),

  getPortal: (salonId: string) =>
    api.get('/subscriptions/portal', { params: { salon_id: salonId } }).then(r => r.data)
}

// ─── Reviews API (direct Supabase — covered by RLS) ──────────
export const reviewsApi = {
  getBySalon: async (salonId: string) => {
    const { data, error } = await supabase
      .from('reviews')
      .select('*, profiles(id, name, avatar_url)')
      .eq('salon_id', salonId)
      .order('created_at', { ascending: false })
    if (error) throw new Error(error.message)
    return data
  },

  create: async (salonId: string, rating: number, comment?: string) => {
    const { data, error } = await supabase
      .from('reviews')
      .insert({ salon_id: salonId, rating, comment })
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data
  },

  update: async (id: string, data: { rating?: number; comment?: string }) => {
    const { data: updated, error } = await supabase
      .from('reviews').update(data).eq('id', id).select().single()
    if (error) throw new Error(error.message)
    return updated
  }
}

// ─── Favorites API (direct Supabase) ─────────────────────────
export const favoritesApi = {
  getAll: async () => {
    const { data, error } = await supabase
      .from('favorites')
      .select('*, salons(id, name, slug, cover_image, average_rating, city)')
    if (error) throw new Error(error.message)
    return data
  },

  toggle: async (salonId: string) => {
    const { data: existing } = await supabase
      .from('favorites').select('id').eq('salon_id', salonId).single()
    if (existing) {
      await supabase.from('favorites').delete().eq('id', existing.id)
      return false
    } else {
      await supabase.from('favorites').insert({ salon_id: salonId })
      return true
    }
  }
}

// ─── Notifications API (direct Supabase) ─────────────────────
export const notificationsApi = {
  getAll: async () => {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(30)
    if (error) throw new Error(error.message)
    return data
  },

  markRead: async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
  },

  markAllRead: async () => {
    await supabase.from('notifications').update({ is_read: true }).eq('is_read', false)
  }
}

// ─── Services API (direct Supabase) ──────────────────────────
export const servicesApi = {
  create: async (data: {
    salon_id: string; name: string; description?: string;
    duration: number; price: number; sort_order?: number
  }) => {
    const { data: service, error } = await supabase
      .from('services').insert(data).select().single()
    if (error) throw new Error(error.message)
    return service
  },

  update: async (id: string, data: Partial<{ name: string; description: string; duration: number; price: number; is_active: boolean }>) => {
    const { data: service, error } = await supabase
      .from('services').update(data).eq('id', id).select().single()
    if (error) throw new Error(error.message)
    return service
  },

  delete: async (id: string) => {
    const { error } = await supabase.from('services').delete().eq('id', id)
    if (error) throw new Error(error.message)
  }
}

// ─── Image Upload (Supabase Storage) ─────────────────────────
export const storageApi = {
  uploadSalonImage: async (file: File, salonId: string): Promise<string> => {
    const ext = file.name.split('.').pop()
    const path = `${salonId}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('salon-images').upload(path, file)
    if (error) throw new Error(error.message)
    const { data } = supabase.storage.from('salon-images').getPublicUrl(path)
    return data.publicUrl
  },

  uploadAvatar: async (file: File, userId: string): Promise<string> => {
    const ext = file.name.split('.').pop()
    const path = `${userId}/avatar.${ext}`
    const { error } = await supabase.storage
      .from('avatars').upload(path, file, { upsert: true })
    if (error) throw new Error(error.message)
    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    return data.publicUrl
  }
}
