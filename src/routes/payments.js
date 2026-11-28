'use strict';

const express = require('express');
const PaymentEvent = require('../models/PaymentEvent');
const SimulatedPayment = require('../models/SimulatedPayment');
const Booking = require('../models/Booking');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { env } = require('../config/env');
const svc = require('../services/bookings');
const { stripeProvider, simulatedProvider } = require('../services/payments');
const { seatLabel } = require('../services/seats');

const router = express.Router();

// GET /api/payments/config  tells the UI which mode is active, so it can label simulated payments.
router.get('/config', (req, res) =>
  ok(res, { mode: env.paymentMode, currency: env.currency, holdMinutes: env.holdMinutes, publishableKey: env.stripePublishableKey || null, webhook: Boolean(env.stripeWebhookSecret) })
);

// POST /api/payments/webhook  Stripe -> server. Mounted with express.raw() in app.js
// because the signature is computed over the exact raw bytes.
async function stripeWebhook(req, res) {
  if (env.paymentMode !== 'stripe' || !env.stripeWebhookSecret) return res.status(404).json({ success: false, message: 'Webhook not configured.' });
  let event;
  try {
    event = stripeProvider.verifyWebhook(req.body, req.headers['stripe-signature']);
  } catch (err) {
    return res.status(400).json({ success: false, message: `Signature check failed: ${err.message}` });
  }
  // Duplicate delivery of the same event id: acknowledge and do nothing.
  if (await PaymentEvent.exists({ eventId: event.id })) return res.json({ received: true, duplicate: true });
  const session = event.data && event.data.object;
  const bookingId = session && session.metadata && session.metadata.bookingId;
  try {
    if (bookingId && ['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      await svc.verifyAndConfirm({ bookingId, sessionId: session.id, eventId: event.id, source: 'webhook' });
    } else if (bookingId && ['checkout.session.expired', 'checkout.session.async_payment_failed'].includes(event.type)) {
      await svc.verifyAndConfirm({ bookingId, sessionId: session.id, source: 'webhook' }).catch(() => {});
      await PaymentEvent.create({ eventId: event.id, type: event.type, provider: 'stripe', booking: bookingId, outcome: 'not-paid' });
    } else {
      await PaymentEvent.create({ eventId: event.id, type: event.type, provider: 'stripe', outcome: 'ignored' });
    }
  } catch (err) {
    if (err.code !== 11000) {
      console.error('[webhook]', err.message);
      return res.status(500).json({ success: false, message: 'Webhook processing failed, Stripe will retry.' });
    }
  }
  return res.json({ received: true });
}

// GET /api/payments/simulated/:sessionId  data for the simulated checkout page
router.get(
  '/simulated/:sessionId',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (env.paymentMode !== 'simulated') throw new HttpError(404, 'Simulated payments are off: Stripe test mode is active.');
    const s = await SimulatedPayment.findOne({ sessionId: String(req.params.sessionId), user: req.user._id }).lean();
    if (!s) throw new HttpError(404, 'Payment session not found.');
    const booking = await Booking.findById(s.booking).populate({ path: 'show', select: 'date time movie theatre', populate: [{ path: 'movie', select: 'title' }, { path: 'theatre', select: 'name' }] }).lean();
    ok(res, {
      sessionId: s.sessionId,
      status: s.status === 'open' && s.expiresAt < new Date() ? 'expired' : s.status,
      amount: s.amount,
      currency: s.currency,
      bookingId: s.booking,
      reference: booking.reference,
      seatLabels: booking.seats.map(seatLabel),
      movie: booking.show.movie.title,
      theatre: booking.show.theatre.name,
      date: booking.show.date,
      time: booking.show.time,
    });
  })
);

// POST /api/payments/simulated/:sessionId { outcome: paid | failed | cancelled }
// Plays the part of the provider's hosted page. The booking is still only confirmed by
// the separate server-side verify step, exactly like with Stripe.
router.post(
  '/simulated/:sessionId',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (env.paymentMode !== 'simulated') throw new HttpError(404, 'Simulated payments are off: Stripe test mode is active.');
    const outcome = req.body && req.body.outcome;
    if (!['paid', 'failed', 'cancelled'].includes(outcome)) throw new HttpError(400, 'outcome must be paid, failed or cancelled.');
    const s = await simulatedProvider.complete(String(req.params.sessionId), req.user._id, outcome);
    if (!s) {
      const existing = await SimulatedPayment.findOne({ sessionId: String(req.params.sessionId), user: req.user._id });
      if (!existing) throw new HttpError(404, 'Payment session not found.');
      // Repeated click on an already-finished session: report the original result.
      return ok(res, { status: existing.status, bookingId: existing.booking, duplicate: true }, 'Already processed.');
    }
    return ok(res, { status: s.status, bookingId: s.booking }, outcome === 'paid' ? 'Simulated payment approved.' : 'Simulated payment not completed.');
  })
);

module.exports = { router, stripeWebhook };
