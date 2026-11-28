'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const Booking = require('../models/Booking');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { requireId } = require('../utils/validate');
const svc = require('../services/bookings');
const { seatLabel } = require('../services/seats');
const { env } = require('../config/env');

const router = express.Router();
router.use(requireAuth);

const holdLimiter = rateLimit({ windowMs: 60 * 1000, limit: env.isTest ? 10000 : 30, standardHeaders: 'draft-7', legacyHeaders: false, keyGenerator: (req) => req.user._id.toString() });

const baseUrl = (req) => env.publicUrl || `${req.protocol}://${req.get('host')}`;

function present(b) {
  const o = b.toObject ? b.toObject() : b;
  return { ...o, seatLabels: (o.seats || []).map(seatLabel), paymentMode: env.paymentMode };
}

async function loadOwn(req) {
  const booking = await Booking.findById(requireId(req.params.bookingId, 'booking id'));
  if (!booking) throw new HttpError(404, 'Booking not found.');
  if (!booking.user.equals(req.user._id) && !req.user.isAdmin) throw new HttpError(404, 'Booking not found.');
  return booking;
}

const populateShow = {
  path: 'show',
  select: 'name date time startsAt ticketPrice totalSeats movie theatre format',
  populate: [
    { path: 'movie', select: 'title poster language duration certificate palette' },
    { path: 'theatre', select: 'name address city' },
  ],
};

// POST /api/bookings/hold { showId, seats }  -> pending booking with server-computed price
router.post(
  '/hold',
  holdLimiter,
  asyncHandler(async (req, res) => {
    const showId = requireId(req.body.showId, 'show id');
    const booking = await svc.createHold({ user: req.user, showId, seats: req.body.seats });
    ok(res, present(booking), `Seats held for ${env.holdMinutes} minutes.`, 201);
  })
);

// GET /api/bookings  the signed-in user's bookings (Lecture 11 "get-bookings")
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const list = await Booking.find({ user: req.user._id, status: { $in: ['confirmed', 'pending', 'refunded'] } })
      .populate(populateShow)
      .sort({ createdAt: -1 })
      .limit(50);
    const fixed = [];
    for (const b of list) fixed.push(await svc.markExpiredIfNeeded(b));
    const refreshed = await Booking.find({ _id: { $in: fixed.map((b) => b._id) } }).populate(populateShow).sort({ createdAt: -1 });
    ok(res, refreshed.map(present), 'Your bookings');
  })
);

// GET /api/bookings/:bookingId
router.get(
  '/:bookingId',
  asyncHandler(async (req, res) => {
    let booking = await loadOwn(req);
    booking = await svc.markExpiredIfNeeded(booking);
    await booking.populate(populateShow);
    ok(res, present(booking), 'Booking');
  })
);

// POST /api/bookings/:bookingId/checkout  -> { url } of the payment page (Stripe or simulated)
router.post(
  '/:bookingId/checkout',
  asyncHandler(async (req, res) => {
    const booking = await loadOwn(req);
    if (!booking.user.equals(req.user._id)) throw new HttpError(403, 'Only the person who booked can pay.');
    const out = await svc.startCheckout({ booking, user: req.user, baseUrl: baseUrl(req) });
    ok(res, out, 'Checkout ready.');
  })
);

// POST /api/bookings/:bookingId/verify { sessionId }  server asks the provider, then confirms
router.post(
  '/:bookingId/verify',
  asyncHandler(async (req, res) => {
    const booking = await loadOwn(req);
    const sessionId = typeof req.body.sessionId === 'string' ? req.body.sessionId.slice(0, 200) : '';
    if (!sessionId) throw new HttpError(400, 'sessionId is required.');
    const out = await svc.verifyAndConfirm({ bookingId: booking._id, sessionId, source: 'return-page' });
    await out.booking.populate(populateShow);
    ok(res, { booking: present(out.booking), paymentStatus: out.paymentStatus || (out.booking.status === 'confirmed' ? 'paid' : out.booking.status) }, 'Verified');
  })
);

// POST /api/bookings/:bookingId/cancel  releases held seats before payment
router.post(
  '/:bookingId/cancel',
  asyncHandler(async (req, res) => {
    const booking = await loadOwn(req);
    if (booking.status === 'confirmed') throw new HttpError(409, 'Paid bookings cannot be cancelled in this demo.');
    const out = await svc.cancelBooking(booking);
    ok(res, present(out), 'Seats released.');
  })
);

module.exports = router;
