'use strict';

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let api;
before(async () => { api = await h.start(); });
after(h.stop);

async function payFlow(token, bookingId, outcome) {
  const co = await api.post(`/api/bookings/${bookingId}/checkout`).set(h.auth(token));
  assert.equal(co.status, 200, co.body.message);
  assert.equal(co.body.data.provider, 'simulated');
  const { sessionId } = co.body.data;
  if (outcome) {
    const r = await api.post(`/api/payments/simulated/${sessionId}`).set(h.auth(token)).send({ outcome });
    assert.equal(r.status, 200);
  }
  const v = await api.post(`/api/bookings/${bookingId}/verify`).set(h.auth(token)).send({ sessionId });
  return { sessionId, verify: v };
}

describe('Seat holds', () => {
  test('20 people grabbing the same seat at once: exactly one wins', async () => {
    const { show, free } = await h.futureShow(api, 1);
    const users = await Promise.all(Array.from({ length: 20 }, (_, i) => h.registerUser(api, `race${i}`)));
    const results = await Promise.all(users.map((u) => api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: [free[0]] })));
    const won = results.filter((r) => r.status === 201);
    const lost = results.filter((r) => r.status === 409);
    assert.equal(won.length, 1);
    assert.equal(lost.length, 19);
    assert.deepEqual(lost[0].body.details.takenSeats, [free[0]]);
    const seatMap = await api.get(`/api/shows/${show._id}`);
    assert.ok(seatMap.body.data.heldSeats.includes(free[0]));
  });
  test('overlapping multi-seat requests never share a seat', async () => {
    const { show, free } = await h.futureShow(api, 4);
    const a = await h.registerUser(api, 'ovA');
    const b = await h.registerUser(api, 'ovB');
    const [ra, rb] = await Promise.all([
      api.post('/api/bookings/hold').set(h.auth(a.token)).send({ showId: show._id.toString(), seats: [free[0], free[1], free[2]] }),
      api.post('/api/bookings/hold').set(h.auth(b.token)).send({ showId: show._id.toString(), seats: [free[2], free[3]] }),
    ]);
    assert.equal([ra.status, rb.status].filter((s) => s === 201).length, 1);
    const SeatLock = require('../src/models/SeatLock');
    const locks = await SeatLock.find({ show: show._id, seat: { $in: free.slice(0, 4) } });
    assert.equal(new Set(locks.map((l) => l.seat)).size, locks.length);
  });
  test('invalid seats, too many seats, and already-booked seats are refused', async () => {
    const { show } = await h.futureShow(api, 1);
    const u = await h.registerUser(api, 'inv');
    const post = (seats) => api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats });
    assert.equal((await post([0])).status, 400);
    assert.equal((await post([show.totalSeats + 1])).status, 400);
    assert.equal((await post([1, 1])).status, 400);
    assert.equal((await post([1, 2, 3, 4, 5, 6, 7, 8, 9])).status, 400);
    if (show.bookedSeats.length) assert.equal((await post([show.bookedSeats[0]])).status, 409);
    assert.equal((await api.post('/api/bookings/hold').send({ showId: show._id.toString(), seats: [1] })).status, 401);
  });
  test('price is computed by the server', async () => {
    const { show, free } = await h.futureShow(api, 2);
    const u = await h.registerUser(api, 'price');
    const r = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: free.slice(0, 2), total: 1 });
    const p = r.body.data.pricing;
    assert.equal(p.subtotal, show.ticketPrice * 100 * 2);
    assert.equal(p.total, p.subtotal + p.convenienceFee + p.gst);
  });
});

describe('Payment outcomes (simulated provider, same server-side verification path as Stripe)', () => {
  test('success -> confirmed; repeated verify and double click are idempotent', async () => {
    const { show, free } = await h.futureShow(api, 2);
    const u = await h.registerUser(api, 'pay');
    const hold = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: free.slice(0, 2) });
    const { sessionId, verify } = await payFlow(u.token, hold.body.data._id, 'paid');
    assert.equal(verify.body.data.booking.status, 'confirmed');
    assert.match(verify.body.data.booking.transactionId, /^sim_pi_/);
    const again = await Promise.all([1, 2, 3].map(() => api.post(`/api/bookings/${hold.body.data._id}/verify`).set(h.auth(u.token)).send({ sessionId })));
    assert.ok(again.every((r) => r.body.data.booking.status === 'confirmed'));
    const dbl = await api.post(`/api/payments/simulated/${sessionId}`).set(h.auth(u.token)).send({ outcome: 'paid' });
    assert.equal(dbl.body.data.duplicate, true);
    const Show = require('../src/models/Show');
    const after = await Show.findById(show._id);
    assert.equal(after.bookedSeats.filter((s) => s === free[0]).length, 1);
    const mine = await api.get('/api/bookings').set(h.auth(u.token));
    assert.equal(mine.body.data[0].status, 'confirmed');
    // Paying again for a confirmed booking is refused.
    assert.equal((await api.post(`/api/bookings/${hold.body.data._id}/checkout`).set(h.auth(u.token))).status, 409);
  });
  test('confirmation requires a paid session: unpaid verify does not confirm', async () => {
    const { show, free } = await h.futureShow(api, 1);
    const u = await h.registerUser(api, 'unpaid');
    const hold = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    const { verify } = await payFlow(u.token, hold.body.data._id, null);
    assert.equal(verify.body.data.booking.status, 'pending');
    const fake = await api.post(`/api/bookings/${hold.body.data._id}/verify`).set(h.auth(u.token)).send({ sessionId: 'sim_cs_forged' });
    assert.equal(fake.status, 400);
  });
  test('failed payment keeps the hold; retry opens a new attempt and succeeds', async () => {
    const { show, free } = await h.futureShow(api, 1);
    const u = await h.registerUser(api, 'retry');
    const hold = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    const first = await payFlow(u.token, hold.body.data._id, 'failed');
    assert.equal(first.verify.body.data.booking.status, 'pending');
    assert.equal(first.verify.body.data.paymentStatus, 'failed');
    const second = await payFlow(u.token, hold.body.data._id, 'paid');
    assert.notEqual(second.sessionId, first.sessionId);
    assert.equal(second.verify.body.data.booking.status, 'confirmed');
    // The old failed session cannot be replayed into a second payment.
    const replay = await api.post(`/api/payments/simulated/${first.sessionId}`).set(h.auth(u.token)).send({ outcome: 'paid' });
    assert.equal(replay.body.data.duplicate, true);
  });
  test('cancelled checkout releases the seats for others', async () => {
    const { show, free } = await h.futureShow(api, 1);
    const u = await h.registerUser(api, 'cancel');
    const other = await h.registerUser(api, 'cancel2');
    const hold = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    await payFlow(u.token, hold.body.data._id, 'cancelled');
    const c = await api.post(`/api/bookings/${hold.body.data._id}/cancel`).set(h.auth(u.token));
    assert.equal(c.body.data.status, 'cancelled');
    const r = await api.post('/api/bookings/hold').set(h.auth(other.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    assert.equal(r.status, 201);
  });
  test('expired hold: checkout refused, seats free again; late payment for taken seats is refunded', async () => {
    const { show, free } = await h.futureShow(api, 1);
    const u = await h.registerUser(api, 'late');
    const other = await h.registerUser(api, 'late2');
    const hold = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    const co = await api.post(`/api/bookings/${hold.body.data._id}/checkout`).set(h.auth(u.token));
    const Booking = require('../src/models/Booking');
    const SeatLock = require('../src/models/SeatLock');
    const past = new Date(Date.now() - 1000);
    await Booking.updateOne({ _id: hold.body.data._id }, { $set: { expiresAt: past } });
    await SeatLock.updateMany({ booking: hold.body.data._id }, { $set: { expiresAt: past } });
    assert.equal((await api.post(`/api/bookings/${hold.body.data._id}/checkout`).set(h.auth(u.token))).status, 410);
    const stolen = await api.post('/api/bookings/hold').set(h.auth(other.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    assert.equal(stolen.status, 201);
    // The first user's payment page was still open and they pay late.
    await api.post(`/api/payments/simulated/${co.body.data.sessionId}`).set(h.auth(u.token)).send({ outcome: 'paid' });
    const v = await api.post(`/api/bookings/${hold.body.data._id}/verify`).set(h.auth(u.token)).send({ sessionId: co.body.data.sessionId });
    assert.equal(v.body.data.booking.status, 'refunded');
  });
  test("someone else's booking is invisible and cannot be paid or verified", async () => {
    const { show, free } = await h.futureShow(api, 1);
    const u = await h.registerUser(api, 'own');
    const thief = await h.registerUser(api, 'thief');
    const hold = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    assert.equal((await api.get(`/api/bookings/${hold.body.data._id}`).set(h.auth(thief.token))).status, 404);
    assert.equal((await api.post(`/api/bookings/${hold.body.data._id}/checkout`).set(h.auth(thief.token))).status, 404);
    const co = await api.post(`/api/bookings/${hold.body.data._id}/checkout`).set(h.auth(u.token));
    assert.equal((await api.post(`/api/payments/simulated/${co.body.data.sessionId}`).set(h.auth(thief.token)).send({ outcome: 'paid' })).status, 404);
  });
});

describe('Stripe mode: webhook signature and duplicate events', () => {
  test('rejects bad signatures, confirms once, ignores the duplicate delivery', async () => {
    const { env } = require('../src/config/env');
    const payments = require('../src/services/payments');
    const Stripe = require('stripe');
    const saved = { ...env };
    Object.assign(env, { paymentMode: 'stripe', stripeSecretKey: 'sk_test_dummy', stripeWebhookSecret: 'whsec_test_secret' });
    const { show, free } = await h.futureShow(api, 1);
    const u = await h.registerUser(api, 'stripe');
    const hold = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: show._id.toString(), seats: [free[0]] });
    const bookingId = hold.body.data._id;
    const Booking = require('../src/models/Booking');
    const sessionId = 'cs_test_fake123';
    await Booking.updateOne({ _id: bookingId }, { $push: { attempts: { provider: 'stripe', sessionId, status: 'open' } } });
    const realGet = payments.stripeProvider.getSession;
    payments.stripeProvider.getSession = async (id) => ({ sessionId: id, paid: true, status: 'paid', amount: hold.body.data.pricing.total, currency: hold.body.data.pricing.currency, bookingId, paymentId: 'pi_test_fake', livemode: false });
    try {
      const event = { id: 'evt_test_1', type: 'checkout.session.completed', data: { object: { id: sessionId, metadata: { bookingId } } } };
      const payload = JSON.stringify(event);
      const bad = await api.post('/api/payments/webhook').set('Stripe-Signature', 't=1,v1=deadbeef').set('Content-Type', 'application/json').send(payload);
      assert.equal(bad.status, 400);
      const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_test_secret' });
      const ok1 = await api.post('/api/payments/webhook').set('Stripe-Signature', header).set('Content-Type', 'application/json').send(payload);
      assert.equal(ok1.status, 200);
      const b = await Booking.findById(bookingId);
      assert.equal(b.status, 'confirmed');
      assert.equal(b.transactionId, 'pi_test_fake');
      const dup = await api.post('/api/payments/webhook').set('Stripe-Signature', header).set('Content-Type', 'application/json').send(payload);
      assert.equal(dup.body.duplicate, true);
      // Amount tampering: a session whose amount differs is rejected.
      payments.stripeProvider.getSession = async (id) => ({ sessionId: id, paid: true, status: 'paid', amount: 100, currency: 'inr', bookingId, paymentId: 'pi_x', livemode: false });
      const next = await h.futureShow(api, 1);
      const hold2 = await api.post('/api/bookings/hold').set(h.auth(u.token)).send({ showId: next.show._id.toString(), seats: [next.free[0]] });
      assert.equal(hold2.status, 201);
      await Booking.updateOne({ _id: hold2.body.data._id }, { $push: { attempts: { provider: 'stripe', sessionId: 'cs_test_tamper', status: 'open' } } });
      const t = await api.post(`/api/bookings/${hold2.body.data._id}/verify`).set(h.auth(u.token)).send({ sessionId: 'cs_test_tamper' });
      assert.equal(t.status, 400);
      assert.match(t.body.message, /amount|match/i);
      assert.equal((await Booking.findById(hold2.body.data._id)).status, 'pending');
    } finally {
      payments.stripeProvider.getSession = realGet;
      Object.assign(env, saved);
    }
  });
});
