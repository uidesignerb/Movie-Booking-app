'use strict';

const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Movie = require('../models/Movie');
const Theatre = require('../models/Theatre');
const Show = require('../models/Show');
const Booking = require('../models/Booking');
const SeatLock = require('../models/SeatLock');
const data = require('./data');
const { istDateString, addDays, istToUtc } = require('../utils/time');
const { priceFor } = require('../services/pricing');
const { env } = require('../config/env');

// Deterministic pseudo-random numbers so the same show always gets the same sample bookings.
function rng(seedStr) {
  let h = crypto.createHash('sha256').update(seedStr).digest().readUInt32LE(0);
  return () => {
    h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
}

async function ensureUsers() {
  const out = {};
  for (const u of data.demoUsers) {
    // Demo accounts sign in with the one-click demo button; the password is random and unused.
    const password = await bcrypt.hash(crypto.randomBytes(18).toString('base64url'), 10);
    const doc = await User.findOneAndUpdate(
      { email: u.email },
      { $setOnInsert: { password, email: u.email }, $set: { name: u.name, isAdmin: u.isAdmin, isDemo: true, demoRole: u.demoRole } },
      { upsert: true, new: true }
    );
    out[u.demoRole || 'audience'] = doc;
  }
  return out;
}

async function ensureMovies() {
  const today = istDateString();
  const list = [];
  for (const m of data.movies) {
    const releaseDate = new Date(`${addDays(today, m.releaseOffset)}T00:00:00+05:30`);
    const doc = await Movie.findOneAndUpdate(
      { slug: m.slug },
      {
        $setOnInsert: { slug: m.slug },
        $set: {
          title: m.title, description: m.description, duration: m.duration, genre: m.genre, language: m.language,
          certificate: m.certificate, poster: `/posters/${m.slug}.svg`, palette: m.palette, isSeed: true, releaseDate,
        },
      },
      { upsert: true, new: true }
    );
    list.push({ doc, offset: m.releaseOffset });
  }
  return list;
}

async function ensureTheatres(owner) {
  const list = [];
  for (const t of data.theatres) {
    const doc = await Theatre.findOneAndUpdate(
      { seedKey: t.seedKey },
      {
        $setOnInsert: { seedKey: t.seedKey, status: 'approved', isActive: true },
        $set: { name: t.name, city: t.city, address: t.address, phone: t.phone, email: t.email, amenities: t.amenities, owner: owner._id, isSeed: true },
      },
      { upsert: true, new: true }
    );
    // Seeded cinemas are always available to reviewers.
    if (!doc.isActive) await Theatre.updateOne({ _id: doc._id }, { $set: { isActive: true, status: 'approved' } });
    list.push({ doc, seats: t.seats });
  }
  // Keep one theatre request waiting, so the admin approve/block flow can always be tried.
  if (!(await Theatre.exists({ isSeed: true, status: 'pending' }))) {
    await Theatre.create({ ...data.pendingTheatre, owner: owner._id, isSeed: true, isActive: false, status: 'pending', seedKey: `pending-${Date.now()}` });
  }
  return list;
}

async function ensureShows(theatres, movies, audience) {
  const today = istDateString();
  const nowShowing = movies.filter((m) => m.offset <= 0).map((m) => m.doc);
  let created = 0;
  for (let day = 0; day < 7; day += 1) {
    const date = addDays(today, day);
    for (let ti = 0; ti < theatres.length; ti += 1) {
      const { doc: theatre, seats } = theatres[ti];
      for (let si = 0; si < data.slots.length; si += 1) {
        const slot = data.slots[si];
        const seedKey = `${theatre.seedKey}:${date}:${slot.time}`;
        const movie = nowShowing[(day + ti * 3 + si * 2) % nowShowing.length];
        const startsAt = istToUtc(date, slot.time);
        const ticketPrice = [180, 220, 260, 320][si] + ti * 20;
        const res = await Show.updateOne(
          { seedKey },
          { $setOnInsert: { seedKey, name: slot.name, date, time: slot.time, startsAt, movie: movie._id, theatre: theatre._id, ticketPrice, totalSeats: seats, isSeed: true, format: ti === 2 ? 'IMAX-style' : '2D' } },
          { upsert: true }
        );
        if (!res.upsertedId) continue;
        created += 1;
        // Sample audience bookings: Harbourline's night show is sold out every day;
        // other shows are 15-55% full so the seat map looks realistic.
        const r = rng(seedKey);
        const soldOut = theatre.seedKey === 'harbourline-screens' && slot.time === '20:45';
        const fill = soldOut ? 1 : 0.15 + r() * 0.4;
        const taken = [];
        for (let s = 1; s <= seats; s += 1) if (soldOut || r() < fill) taken.push(s);
        if (!taken.length) continue;
        const bookingId = new Booking()._id;
        await Booking.create({
          _id: bookingId, show: res.upsertedId, user: audience._id, seats: taken, status: 'confirmed', isSeed: true,
          pricing: priceFor(ticketPrice, taken.length, env.currency), expiresAt: new Date(), confirmedAt: new Date(),
          transactionId: 'seed', paymentProvider: null, reference: `SEED-${crypto.createHash('md5').update(seedKey).digest('hex').slice(0, 8).toUpperCase()}`,
        });
        await SeatLock.insertMany(taken.map((seat) => ({ show: res.upsertedId, seat, booking: bookingId, status: 'booked' })), { ordered: false }).catch(() => {});
        await Show.updateOne({ _id: res.upsertedId }, { $set: { bookedSeats: taken } });
      }
    }
  }
  return created;
}

async function seed() {
  const users = await ensureUsers();
  const movies = await ensureMovies();
  const theatres = await ensureTheatres(users.partner);
  const createdShows = await ensureShows(theatres, movies, users.audience);
  return { users: Object.keys(users).length, movies: movies.length, theatres: theatres.length, createdShows };
}

module.exports = { seed };
