'use strict';

const crypto = require('node:crypto');
const Booking = require('../models/Booking');
const Show = require('../models/Show');
const PaymentEvent = require('../models/PaymentEvent');
const { env } = require('../config/env');
const { HttpError } = require('../utils/http');
const { priceFor } = require('./pricing');
const seatsSvc = require('./seats');
const { provider, providerByName } = require('./payments');

const newReference = () => `RB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

function validateSeats(seats, show) {
  if (!Array.isArray(seats) || seats.length === 0) throw new HttpError(400, 'Pick at least one seat.');
  if (seats.length > env.maxSeatsPerBooking) {
    throw new HttpError(400, `You can book up to ${env.maxSeatsPerBooking} seats at a time.`);
  }
  const clean = [...new Set(seats.map(Number))];
  if (clean.length !== seats.length || clean.some((s) => !Number.isInteger(s) || s < 1 || s > show.totalSeats)) {
    throw new HttpError(400, 'One or more seat numbers are not valid for this show.');
  }
  return clean.sort((a, b) => a - b);
}

// Step 1: hold the seats for a few minutes while the user pays.
async function createHold({ user, showId, seats }) {
  const show = await Show.findById(showId).populate('theatre', 'isActive');
  if (!show || !show.theatre || !show.theatre.isActive) throw new HttpError(404, 'Show not found.');
  if (show.startsAt.getTime() < Date.now() - 15 * 60000) throw new HttpError(410, 'This show has already started.');
  const chosen = validateSeats(seats, show);

  // One live hold per user per show: starting over releases the previous selection.
  const previous = await Booking.find({ user: user._id, show: show._id, status: 'pending' });
  for (const b of previous) await cancelBooking(b, 'replaced by a new seat selection');

  const booking = new Booking({
    show: show._id,
    user: user._id,
    seats: chosen,
    pricing: priceFor(show.ticketPrice, chosen.length, env.currency),
    expiresAt: new Date(Date.now() + env.holdMinutes * 60000),
    reference: newReference(),
  });
  await seatsSvc.holdSeats({ showId: show._id, seats: chosen, bookingId: booking._id, expiresAt: booking.expiresAt });
  try {
    await booking.save();
  } catch (err) {
    await seatsSvc.releaseSeats(booking._id);
    throw err;
  }
  return booking;
}

async function markExpiredIfNeeded(booking) {
  if (booking.status === 'pending' && booking.expiresAt <= new Date()) {
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'pending' },
      { $set: { status: 'expired', failureReason: 'Seat hold timed out before payment.' } },
      { new: true }
    );
    await seatsSvc.releaseSeats(booking._id);
    return updated || (await Booking.findById(booking._id));
  }
  return booking;
}

// Step 2: open a payment session. Calling it again (retry after a failed or cancelled
// payment) opens a fresh attempt while the hold is still valid.
async function startCheckout({ booking, user, baseUrl }) {
  booking = await markExpiredIfNeeded(booking);
  if (booking.status === 'confirmed') throw new HttpError(409, 'This booking is already paid.');
  if (booking.status !== 'pending') throw new HttpError(410, 'This seat hold has ended. Please pick seats again.');
  const show = await Show.findById(booking.show).populate('movie', 'title');
  const p = provider();

  // Close any earlier attempt that is still open so it cannot be paid twice.
  for (const a of booking.attempts) {
    if (a.status === 'open') {
      await providerByName(a.provider).expireSession(a.sessionId);
      a.status = 'cancelled';
    }
  }
  const attempt = booking.attempts.length + 1;
  const { sessionId, url } = await p.createSession(booking, {
    baseUrl,
    attempt,
    title: show.movie.title,
    seatLabels: booking.seats.map(seatsSvc.seatLabel),
    customerEmail: user.isDemo ? undefined : user.email,
  });
  booking.attempts.push({ provider: p.name, sessionId, status: 'open' });
  await booking.save();
  return { url, sessionId, provider: p.name };
}

// Step 3: confirm ONLY after the server itself has checked the payment with the provider.
// Safe to call any number of times (return page, webhook, retries, duplicate events).
async function verifyAndConfirm({ bookingId, sessionId, eventId, source }) {
  let booking = await Booking.findById(bookingId);
  if (!booking) throw new HttpError(404, 'Booking not found.');
  const attempt = booking.attempts.find((a) => a.sessionId === sessionId);
  if (!attempt) throw new HttpError(400, 'That payment does not belong to this booking.');
  if (booking.status === 'confirmed') return { booking, changed: false };

  const session = await providerByName(attempt.provider).getSession(sessionId);
  if (!session) throw new HttpError(400, 'Payment session not found.');
  // Authenticity checks: right booking, right amount, right currency, test mode only.
  if (session.bookingId !== booking._id.toString()) throw new HttpError(400, 'Payment does not match this booking.');
  if (session.amount !== booking.pricing.total || session.currency !== booking.pricing.currency) {
    throw new HttpError(400, 'Paid amount does not match the booking total.');
  }
  if (session.livemode) throw new HttpError(400, 'Live payments are not accepted in this demo.');

  if (!session.paid) {
    if (session.status === 'expired' || session.status === 'failed' || session.status === 'cancelled') {
      await Booking.updateOne(
        { _id: booking._id, 'attempts.sessionId': sessionId },
        { $set: { 'attempts.$.status': session.status === 'failed' ? 'failed' : session.status } }
      );
    }
    booking = await markExpiredIfNeeded(await Booking.findById(booking._id));
    return { booking, changed: false, paymentStatus: session.status };
  }

  // Record the payment event once. A duplicate (same id) is ignored.
  const evtId = eventId || `${attempt.provider}:paid:${sessionId}`;
  try {
    await PaymentEvent.create({ eventId: evtId, type: 'payment.paid', provider: attempt.provider, booking: booking._id, outcome: source });
  } catch (err) {
    if (err.code !== 11000) throw err;
  }

  // Claim the booking for confirmation exactly once (pending OR a hold that just expired).
  const claimed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: { $in: ['pending', 'expired', 'cancelled'] }, transactionId: { $exists: false } },
    { $set: { transactionId: session.paymentId || sessionId, paymentProvider: attempt.provider } },
    { new: true }
  );
  if (!claimed) return { booking: await Booking.findById(booking._id), changed: false };

  const gotSeats = await seatsSvc.convertToBooked({ showId: claimed.show, seats: claimed.seats, bookingId: claimed._id });
  if (!gotSeats) {
    // Paid too late and someone else has the seats now: refund automatically.
    await providerByName(attempt.provider).refund(session.paymentId);
    const refunded = await Booking.findByIdAndUpdate(
      claimed._id,
      { $set: { status: 'refunded', failureReason: 'Seats were released before payment arrived. The payment was refunded.' } },
      { new: true }
    );
    return { booking: refunded, changed: true };
  }
  const confirmed = await Booking.findOneAndUpdate(
    { _id: claimed._id, 'attempts.sessionId': sessionId },
    { $set: { status: 'confirmed', confirmedAt: new Date(), 'attempts.$.status': 'paid' }, $unset: { failureReason: '' } },
    { new: true }
  );
  return { booking: confirmed, changed: true };
}

async function cancelBooking(booking, reason = 'Cancelled by you before payment.') {
  if (booking.status !== 'pending') return booking;
  for (const a of booking.attempts) {
    if (a.status === 'open') await providerByName(a.provider).expireSession(a.sessionId);
  }
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending' },
    { $set: { status: 'cancelled', failureReason: reason, 'attempts.$[o].status': 'cancelled' } },
    { new: true, arrayFilters: [{ 'o.status': 'open' }] }
  );
  await seatsSvc.releaseSeats(booking._id);
  return updated || Booking.findById(booking._id);
}

// Periodic sweep: expire abandoned holds.
async function expireStaleHolds() {
  const stale = await Booking.find({ status: 'pending', expiresAt: { $lte: new Date() } }).limit(200);
  for (const b of stale) await markExpiredIfNeeded(b);
  await seatsSvc.purgeExpiredHolds();
  return stale.length;
}

module.exports = { createHold, startCheckout, verifyAndConfirm, cancelBooking, markExpiredIfNeeded, expireStaleHolds };
