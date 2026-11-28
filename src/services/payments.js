'use strict';

const crypto = require('node:crypto');
const { env } = require('../config/env');
const SimulatedPayment = require('../models/SimulatedPayment');

// A tiny provider interface so the booking flow is identical for Stripe and the simulator:
//   createSession(booking, ctx) -> { sessionId, url }
//   getSession(sessionId)       -> { sessionId, paid, status, amount, currency, bookingId, paymentId }
//   expireSession(sessionId), refund(paymentId)

let stripeClient = null;
function stripe() {
  if (!stripeClient) {
    // eslint-disable-next-line global-require
    const Stripe = require('stripe');
    stripeClient = new Stripe(env.stripeSecretKey, { maxNetworkRetries: 2, timeout: 20000 });
  }
  return stripeClient;
}

const stripeProvider = {
  name: 'stripe',
  async createSession(booking, { baseUrl, title, seatLabels, attempt, customerEmail }) {
    const session = await stripe().checkout.sessions.create(
      {
        mode: 'payment',
        client_reference_id: booking._id.toString(),
        customer_email: customerEmail,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: booking.pricing.currency,
              unit_amount: booking.pricing.total,
              product_data: {
                name: `${title} · ${booking.seats.length} ticket(s)`,
                description: `Seats ${seatLabels.join(', ')} · incl. convenience fee and GST`,
              },
            },
          },
        ],
        metadata: { bookingId: booking._id.toString(), reference: booking.reference },
        payment_intent_data: { metadata: { bookingId: booking._id.toString() } },
        success_url: `${baseUrl}/bookings/${booking._id}/return?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/bookings/${booking._id}/return?session_id={CHECKOUT_SESSION_ID}&cancelled=1`,
        // Stripe's minimum is 30 minutes; a late payment is handled by convertToBooked/refund.
        expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      },
      // Retrying the same attempt (double click, network retry) never creates two sessions.
      { idempotencyKey: `checkout:${booking._id}:${attempt}` }
    );
    return { sessionId: session.id, url: session.url };
  },
  async getSession(sessionId) {
    const s = await stripe().checkout.sessions.retrieve(sessionId);
    return {
      sessionId: s.id,
      paid: s.payment_status === 'paid',
      status: s.status === 'expired' ? 'expired' : s.payment_status === 'paid' ? 'paid' : 'open',
      amount: s.amount_total,
      currency: s.currency,
      bookingId: s.metadata && s.metadata.bookingId,
      paymentId: typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent && s.payment_intent.id,
      livemode: s.livemode,
    };
  },
  async expireSession(sessionId) {
    try {
      await stripe().checkout.sessions.expire(sessionId);
    } catch {
      /* already completed or expired */
    }
  },
  async refund(paymentId) {
    await stripe().refunds.create({ payment_intent: paymentId }, { idempotencyKey: `refund:${paymentId}` });
  },
  verifyWebhook(rawBody, signature) {
    return stripe().webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
  },
};

const simulatedProvider = {
  name: 'simulated',
  async createSession(booking, { baseUrl, attempt }) {
    const sessionId = `sim_cs_${booking._id}_${attempt}`;
    await SimulatedPayment.updateOne(
      { sessionId },
      {
        $setOnInsert: {
          sessionId,
          booking: booking._id,
          user: booking.user,
          amount: booking.pricing.total,
          currency: booking.pricing.currency,
          status: 'open',
          expiresAt: new Date(Date.now() + 31 * 60000),
        },
      },
      { upsert: true }
    );
    return { sessionId, url: `${baseUrl}/pay/simulated/${sessionId}` };
  },
  async getSession(sessionId) {
    const s = await SimulatedPayment.findOne({ sessionId });
    if (!s) return null;
    const expired = s.status === 'open' && s.expiresAt < new Date();
    return {
      sessionId: s.sessionId,
      paid: s.status === 'paid',
      status: expired ? 'expired' : s.status,
      amount: s.amount,
      currency: s.currency,
      bookingId: s.booking.toString(),
      paymentId: s.paymentId,
      livemode: false,
    };
  },
  async expireSession(sessionId) {
    await SimulatedPayment.updateOne({ sessionId, status: 'open' }, { $set: { status: 'expired' } });
  },
  async refund() {
    /* nothing to refund: no money moves in simulated mode */
  },
  // Called by the simulated checkout page. Only the booking's owner can act on it.
  async complete(sessionId, userId, outcome) {
    const paymentId = outcome === 'paid' ? `sim_pi_${crypto.randomBytes(8).toString('hex')}` : undefined;
    const s = await SimulatedPayment.findOneAndUpdate(
      { sessionId, user: userId, status: 'open', expiresAt: { $gt: new Date() } },
      { $set: { status: outcome, ...(paymentId ? { paymentId } : {}) } },
      { new: true }
    );
    return s;
  },
};

function provider() {
  return env.paymentMode === 'stripe' ? stripeProvider : simulatedProvider;
}

function providerByName(name) {
  return name === 'stripe' ? stripeProvider : simulatedProvider;
}

module.exports = { provider, providerByName, stripeProvider, simulatedProvider };
