import { Request, Response } from 'express'
import { supabaseAdmin } from '../services/supabase'
import { AppError } from '../middleware/errors'
import { AuthRequest } from '../middleware/auth'
import { sendEmail } from '../services/email.service'

const generateBookingNumber = () =>
  `BK${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substring(2, 5).toUpperCase()}`

export const createBooking = async (req: AuthRequest, res: Response) => {
  const { salon_id, service_id, date, notes } = req.body
  if (!salon_id || !service_id || !date) throw new AppError('salon_id, service_id and date required', 400)

  // Fetch salon + service in parallel
  const [{ data: salon }, { data: service }] = await Promise.all([
    supabaseAdmin.from('salons').select('*, profiles!owner_id(id, name, email)').eq('id', salon_id).single(),
    supabaseAdmin.from('services').select('*').eq('id', service_id).single()
  ])

  if (!salon || !service) throw new AppError('Salon or service not found', 404)
  if (!salon.is_active || salon.subscription_status !== 'ACTIVE')
    throw new AppError('Salon not accepting bookings', 400)

  // Check availability
  const { data: conflict } = await supabaseAdmin
    .from('bookings')
    .select('id')
    .eq('salon_id', salon_id)
    .eq('date', date)
    .not('status', 'in', '("CANCELED","NO_SHOW")')
    .single()
  if (conflict) throw new AppError('Time slot not available', 409)

  const { data: booking, error } = await supabaseAdmin
    .from('bookings')
    .insert({
      booking_number: generateBookingNumber(),
      client_id: req.user!.id,
      salon_id,
      service_id,
      date,
      notes,
      total_price: service.price,
      status: 'CONFIRMED'
    })
    .select(`
      *,
      profiles!client_id(id, name, email, phone),
      salons(id, name, address, phone, email),
      services(id, name, duration, price)
    `)
    .single()

  if (error) throw new AppError(error.message, 400)

  // Increment booking counter
  await supabaseAdmin.from('salons').update({ total_bookings: (salon.total_bookings || 0) + 1 }).eq('id', salon_id)

  // Notifications (non-blocking)
  Promise.all([
    sendEmail({
      to: (booking as any).profiles.email,
      subject: 'Reserva confirmada - NailBook',
      template: 'booking-confirmation',
      data: { booking }
    }),
    sendEmail({
      to: salon.email,
      subject: 'Nueva reserva recibida - NailBook',
      template: 'new-booking-salon',
      data: { booking }
    }),
    supabaseAdmin.from('notifications').insert([
      {
        user_id: req.user!.id,
        type: 'BOOKING_CONFIRMED',
        title: 'Reserva confirmada',
        message: `Tu cita en ${salon.name} está confirmada`,
        data: { booking_id: booking.id }
      },
      {
        user_id: salon.owner_id,
        type: 'BOOKING_CONFIRMED',
        title: 'Nueva reserva',
        message: `Nueva cita para el ${new Date(date).toLocaleDateString('es-ES')}`,
        data: { booking_id: booking.id }
      }
    ])
  ]).catch(err => console.error('Notification error (non-critical):', err))

  res.status(201).json(booking)
}

export const getMyBookings = async (req: AuthRequest, res: Response) => {
  const { status, upcoming } = req.query
  let query = supabaseAdmin
    .from('bookings')
    .select('*, salons(id, name, address, cover_image), services(*)')
    .eq('client_id', req.user!.id)
    .order('date', { ascending: false })

  if (status) query = query.eq('status', status as string)
  if (upcoming === 'true') query = query.gte('date', new Date().toISOString())

  const { data, error } = await query
  if (error) throw new AppError(error.message, 400)
  res.json(data)
}

export const getSalonBookings = async (req: AuthRequest, res: Response) => {
  const { salonId } = req.params
  const { date, status } = req.query

  const { data: salon } = await supabaseAdmin.from('salons').select('owner_id').eq('id', salonId).single()
  if (!salon) throw new AppError('Salon not found', 404)
  if (salon.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') throw new AppError('Unauthorized', 403)

  let query = supabaseAdmin
    .from('bookings')
    .select('*, profiles!client_id(id, name, email, phone, avatar_url), services(*)')
    .eq('salon_id', salonId)
    .order('date', { ascending: true })

  if (date) {
    const d = new Date(date as string)
    const start = new Date(d.setHours(0, 0, 0, 0)).toISOString()
    const end = new Date(d.setHours(23, 59, 59, 999)).toISOString()
    query = query.gte('date', start).lte('date', end)
  }
  if (status) query = query.eq('status', status as string)

  const { data, error } = await query
  if (error) throw new AppError(error.message, 400)
  res.json(data)
}

export const cancelBooking = async (req: AuthRequest, res: Response) => {
  const { id } = req.params
  const { data: booking } = await supabaseAdmin
    .from('bookings')
    .select('*, salons(owner_id, name, email), profiles!client_id(name, email)')
    .eq('id', id).single()

  if (!booking) throw new AppError('Booking not found', 404)
  const canCancel =
    booking.client_id === req.user!.id ||
    (booking.salons as any).owner_id === req.user!.id ||
    req.user!.role === 'ADMIN'
  if (!canCancel) throw new AppError('Unauthorized', 403)

  const { data, error } = await supabaseAdmin
    .from('bookings').update({ status: 'CANCELED' }).eq('id', id).select('*').single()
  if (error) throw new AppError(error.message, 400)

  // Notify (non-blocking)
  supabaseAdmin.from('notifications').insert([
    {
      user_id: booking.client_id,
      type: 'BOOKING_CANCELED',
      title: 'Reserva cancelada',
      message: `Tu reserva en ${(booking.salons as any).name} fue cancelada`,
      data: { booking_id: id }
    }
  ]).catch(console.error)

  res.json(data)
}

export const completeBooking = async (req: AuthRequest, res: Response) => {
  const { id } = req.params
  const { data: booking } = await supabaseAdmin
    .from('bookings').select('*, salons(owner_id, name)').eq('id', id).single()
  if (!booking) throw new AppError('Booking not found', 404)
  if ((booking.salons as any).owner_id !== req.user!.id && req.user!.role !== 'ADMIN')
    throw new AppError('Unauthorized', 403)

  const { data, error } = await supabaseAdmin
    .from('bookings').update({ status: 'COMPLETED' }).eq('id', id).select('*').single()
  if (error) throw new AppError(error.message, 400)

  // Ask client for review
  supabaseAdmin.from('notifications').insert({
    user_id: booking.client_id,
    type: 'REVIEW_REQUEST',
    title: '¿Qué tal tu visita?',
    message: `Deja una valoración sobre ${(booking.salons as any).name}`,
    data: { booking_id: id, salon_id: booking.salon_id }
  }).catch(console.error)

  res.json(data)
}
