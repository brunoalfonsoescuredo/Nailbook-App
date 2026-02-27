import { Router } from 'express'
import { authenticate, authorize } from '../middleware/auth'
import * as salon from '../controllers/salon.controller'
import * as booking from '../controllers/booking.controller'
import * as subscription from '../controllers/subscription.controller'

const router = Router()

// ─── SALONS ─────────────────────────────────────────────────
router.get('/salons', salon.getSalons)
router.get('/salons/:id', salon.getSalon)
router.post('/salons', authenticate, authorize('SALON_OWNER', 'ADMIN'), salon.createSalon)
router.put('/salons/:id', authenticate, salon.updateSalon)
router.delete('/salons/:id', authenticate, salon.deleteSalon)
router.get('/salons/:id/availability', salon.getSalonAvailability)

// ─── BOOKINGS ────────────────────────────────────────────────
router.post('/bookings', authenticate, booking.createBooking)
router.get('/bookings/my', authenticate, booking.getMyBookings)
router.get('/bookings/salon/:salonId', authenticate, booking.getSalonBookings)
router.put('/bookings/:id/cancel', authenticate, booking.cancelBooking)
router.put('/bookings/:id/complete', authenticate, booking.completeBooking)

// ─── SUBSCRIPTIONS ───────────────────────────────────────────
router.post('/subscriptions/checkout', authenticate, subscription.createCheckout)
router.get('/subscriptions/portal', authenticate, subscription.getPortalUrl)
// Stripe webhook — raw body needed
router.post('/webhooks/stripe', subscription.stripeWebhook)

export default router
