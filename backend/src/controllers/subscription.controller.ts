import { Request, Response } from 'express'
import Stripe from 'stripe'
import { supabaseAdmin } from '../services/supabase'
import { AppError } from '../middleware/errors'
import { AuthRequest } from '../middleware/auth'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2023-10-16' })

const PLAN_PRICES: Record<string, string> = {
  BASIC: process.env.STRIPE_BASIC_PRICE_ID!,
  PREMIUM: process.env.STRIPE_PREMIUM_PRICE_ID!
}

export const createCheckout = async (req: AuthRequest, res: Response) => {
  const { salon_id, plan } = req.body
  if (!salon_id || !['BASIC', 'PREMIUM'].includes(plan)) throw new AppError('Invalid plan', 400)

  const { data: salon } = await supabaseAdmin.from('salons').select('*').eq('id', salon_id).single()
  if (!salon || salon.owner_id !== req.user!.id) throw new AppError('Salon not found', 404)
  const { data: profile } = await supabaseAdmin.from('profiles').select('email, name').eq('id', req.user!.id).single()

  // Create or reuse Stripe customer
  let customerId = salon.stripe_customer_id
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: profile!.email,
      name: profile!.name,
      metadata: { salon_id, user_id: req.user!.id }
    })
    customerId = customer.id
    await supabaseAdmin.from('salons').update({ stripe_customer_id: customerId }).eq('id', salon_id)
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: PLAN_PRICES[plan], quantity: 1 }],
    success_url: `${process.env.FRONTEND_URL}/salon/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.FRONTEND_URL}/salon/subscription`,
    metadata: { salon_id, plan },
    locale: 'es'
  })

  res.json({ checkout_url: session.url })
}

export const stripeWebhook = async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string
  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch {
    return res.status(400).json({ error: 'Webhook signature invalid' })
  }

  const subscription = event.data.object as Stripe.Subscription
  const salonId = subscription.metadata?.salon_id
  const plan = subscription.metadata?.plan as 'BASIC' | 'PREMIUM' | undefined

  switch (event.type) {
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      if (salonId) {
        await supabaseAdmin.from('salons').update({
          subscription_plan: plan || 'BASIC',
          subscription_status: subscription.status === 'active' ? 'ACTIVE' : 'PAST_DUE',
          stripe_subscription_id: subscription.id,
          subscription_ends_at: new Date(subscription.current_period_end * 1000).toISOString()
        }).eq('id', salonId)
      }
      break

    case 'customer.subscription.deleted':
      if (salonId) {
        await supabaseAdmin.from('salons').update({
          subscription_status: 'CANCELED',
          stripe_subscription_id: null
        }).eq('id', salonId)
      }
      break
  }

  res.json({ received: true })
}

export const getPortalUrl = async (req: AuthRequest, res: Response) => {
  const { salon_id } = req.query
  const { data: salon } = await supabaseAdmin
    .from('salons').select('stripe_customer_id, owner_id').eq('id', salon_id as string).single()
  if (!salon || salon.owner_id !== req.user!.id) throw new AppError('Salon not found', 404)
  if (!salon.stripe_customer_id) throw new AppError('No active subscription', 400)

  const session = await stripe.billingPortal.sessions.create({
    customer: salon.stripe_customer_id,
    return_url: `${process.env.FRONTEND_URL}/salon/subscription`
  })
  res.json({ portal_url: session.url })
}
