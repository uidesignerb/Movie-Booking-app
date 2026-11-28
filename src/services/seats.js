'use strict';

const SeatLock = require('../models/SeatLock');
const Show = require('../models/Show');
const { HttpError } = require('../utils/http');

const COLUMNS = 12; // Lecture 11: fixed 12 columns, rows = totalSeats / 12

function seatLabel(n) {
  const row = Math.floor((n - 1) / COLUMNS);
  const col = ((n - 1) % COLUMNS) + 1;
  let letters = '';
  let r = row;
  do {
    letters = String.fromCharCode(65 + (r % 26)) + letters;
    r = Math.floor(r / 26) - 1;
  } while (r >= 0);
  return `${letters}${col}`;
}

// Removes held locks whose time ran out, so the seats become free again right away
// (MongoDB's TTL monitor would also remove them, but only about once a minute).
async function purgeExpiredHolds(showId, seats) {
  const filter = { status: 'held', expiresAt: { $lte: new Date() } };
  if (showId) filter.show = showId;
  if (seats) filter.seat = { $in: seats };
  await SeatLock.deleteMany(filter);
}

// Atomically holds every requested seat for one booking, or none of them.
async function holdSeats({ showId, seats, bookingId, expiresAt }) {
  await purgeExpiredHolds(showId, seats);
  const docs = seats.map((seat) => ({ show: showId, seat, booking: bookingId, status: 'held', expiresAt }));
  try {
    await SeatLock.insertMany(docs, { ordered: true });
  } catch (err) {
    // Roll back whatever this booking managed to insert before the conflict.
    await SeatLock.deleteMany({ booking: bookingId });
    if (err.code === 11000 || (err.writeErrors || []).some((e) => e.code === 11000)) {
      const taken = await SeatLock.find({ show: showId, seat: { $in: seats } }).distinct('seat');
      throw new HttpError(409, 'Some of those seats were just taken by someone else.', {
        takenSeats: taken.sort((a, b) => a - b),
      });
    }
    throw err;
  }
}

// Turns a booking's held locks into permanent ones. Returns false if the hold was lost
// and the seats could not be re-acquired (someone else holds or booked them).
async function convertToBooked({ showId, seats, bookingId }) {
  await SeatLock.updateMany(
    { booking: bookingId, status: 'held' },
    { $set: { status: 'booked' }, $unset: { expiresAt: '' } }
  );
  const have = await SeatLock.countDocuments({ booking: bookingId, status: 'booked' });
  if (have < seats.length) {
    // The hold expired before the payment came back. Try to take the seats again.
    const owned = await SeatLock.find({ booking: bookingId }).distinct('seat');
    const missing = seats.filter((s) => !owned.includes(s));
    await purgeExpiredHolds(showId, missing);
    try {
      await SeatLock.insertMany(
        missing.map((seat) => ({ show: showId, seat, booking: bookingId, status: 'booked' })),
        { ordered: true }
      );
    } catch (err) {
      if (err.code === 11000 || (err.writeErrors || []).some((e) => e.code === 11000)) {
        await SeatLock.deleteMany({ booking: bookingId });
        return false;
      }
      throw err;
    }
  }
  await Show.updateOne({ _id: showId }, { $addToSet: { bookedSeats: { $each: seats } } });
  return true;
}

async function releaseSeats(bookingId) {
  await SeatLock.deleteMany({ booking: bookingId, status: 'held' });
}

async function seatState(showId) {
  const now = new Date();
  const locks = await SeatLock.find({ show: showId }).select('seat status expiresAt').lean();
  const booked = [];
  const held = [];
  for (const l of locks) {
    if (l.status === 'booked') booked.push(l.seat);
    else if (l.expiresAt && l.expiresAt > now) held.push(l.seat);
  }
  return { booked: booked.sort((a, b) => a - b), held: held.sort((a, b) => a - b) };
}

module.exports = { COLUMNS, seatLabel, holdSeats, convertToBooked, releaseSeats, seatState, purgeExpiredHolds };
