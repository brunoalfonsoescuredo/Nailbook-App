import { Request, Response } from 'express'
import { supabaseAdmin } from '../services/supabase'
import { AppError } from '../middleware/errors'
import { AuthRequest } from '../middleware/auth'

export const getSalons = async (req: Request, res: Response) => {
  const { city, lat, lng, radius = 10, min_rating = 0, page = 1, limit = 20 } = req.query
  const skip = (Number(page) - 1) * Number(limit)

  // Geosearch via RPC if coordinates provided
  if (lat && lng) {
    const { data, error } = await supabaseAdmin.rpc('search_salons_near', {
      p_lat: Number(lat),
      p_lng: Number(lng),
      p_radius_km: Number(radius),
      p_city: city as string || null,
      p_min_rating: Number(min_rating)
    })
    if (error) throw new AppError(error.message, 400)
    return res.json({ salons: data, pagination: { page: Number(page) } })
  }

  // City-only search
  let query = supabaseAdmin
    .from('salons')
    .select('*, services(*)', { count: 'exact' })
    .eq('is_active', true)
    .eq('subscription_status', 'ACTIVE')
    .gte('average_rating', Number(min_rating))
    .order('subscription_plan', { ascending: false }) // PREMIUM first
    .order('average_rating', { ascending: false })
    .range(skip, skip + Number(limit) - 1)

  if (city) query = query.ilike('city', `%${city}%`)

  const { data, error, count } = await query
  if (error) throw new AppError(error.message, 400)

  res.json({
    salons: data,
    pagination: {
      total: count || 0,
      page: Number(page),
      limit: Number(limit),
      pages: Math.ceil((count || 0) / Number(limit))
    }
  })
}

export const getSalon = async (req: Request, res: Response) => {
  const { id } = req.params
  const { data, error } = await supabaseAdmin
    .from('salons')
    .select(`
      *,
      services(*),
      reviews(*, profiles(id, name, avatar_url)),
      profiles!owner_id(id, name, email, phone)
    `)
    .or(`id.eq.${id},slug.eq.${id}`)
    .single()

  if (error || !data) throw new AppError('Salon not found', 404)
  res.json(data)
}

export const createSalon = async (req: AuthRequest, res: Response) => {
  const { name, description, phone, email, address, city, postal_code, latitude, longitude, working_hours } = req.body

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

  // Check unique slug
  const { data: existing } = await supabaseAdmin.from('salons').select('id').eq('slug', slug).single()
  if (existing) throw new AppError('Salon name already exists', 409)

  const trialEnds = new Date()
  trialEnds.setDate(trialEnds.getDate() + 14)

  const { data, error } = await supabaseAdmin
    .from('salons')
    .insert({
      name, slug, description, phone, email, address, city,
      postal_code, latitude, longitude, working_hours,
      owner_id: req.user!.id,
      subscription_status: 'TRIAL',
      subscription_started_at: new Date().toISOString(),
      subscription_ends_at: trialEnds.toISOString()
    })
    .select('*, services(*)')
    .single()

  if (error) throw new AppError(error.message, 400)
  res.status(201).json(data)
}

export const updateSalon = async (req: AuthRequest, res: Response) => {
  const { id } = req.params
  const { data: salon } = await supabaseAdmin.from('salons').select('owner_id').eq('id', id).single()
  if (!salon) throw new AppError('Salon not found', 404)
  if (salon.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') throw new AppError('Unauthorized', 403)

  const { data, error } = await supabaseAdmin
    .from('salons').update(req.body).eq('id', id).select('*, services(*)').single()
  if (error) throw new AppError(error.message, 400)
  res.json(data)
}

export const deleteSalon = async (req: AuthRequest, res: Response) => {
  const { id } = req.params
  const { data: salon } = await supabaseAdmin.from('salons').select('owner_id').eq('id', id).single()
  if (!salon) throw new AppError('Salon not found', 404)
  if (salon.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') throw new AppError('Unauthorized', 403)

  const { error } = await supabaseAdmin.from('salons').delete().eq('id', id)
  if (error) throw new AppError(error.message, 400)
  res.json({ message: 'Salon deleted' })
}

export const getSalonAvailability = async (req: Request, res: Response) => {
  const { id } = req.params
  const { date, service_id } = req.query
  if (!date || !service_id) throw new AppError('date and service_id required', 400)

  const { data: service } = await supabaseAdmin
    .from('services').select('duration').eq('id', service_id as string).single()
  if (!service) throw new AppError('Service not found', 404)

  const { data, error } = await supabaseAdmin.rpc('get_salon_availability', {
    p_salon_id: id,
    p_date: date as string,
    p_duration: service.duration
  })
  if (error) throw new AppError(error.message, 400)
  res.json({ date, available_slots: data?.map((r: any) => r.slot_time) ?? [] })
}
