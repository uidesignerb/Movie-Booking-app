'use strict';

const mongoose = require('mongoose');

// One document per (show, seat). The unique index is what makes double booking impossible:
// when two people try to hold the same seat at the same moment, MongoDB accepts exactly one insert.
// A "held" lock expires (checkout abandoned); a "booked" lock is permanent.
const seatLockSchema = new mongoose.Schema(
  {
    show: { type: mongoose.Schema.Types.ObjectId, ref: 'shows', required: true },
    seat: { type: Number, required: true, min: 1 },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'bookings', required: true },
    status: { type: String, enum: ['held', 'booked'], required: true },
    expiresAt: { type: Date }, // only for held locks
  },
  { timestamps: true }
);

seatLockSchema.index({ show: 1, seat: 1 }, { unique: true });
seatLockSchema.index({ booking: 1 });
// TTL clean-up for abandoned holds (MongoDB runs it about once a minute; code also checks expiry itself).
seatLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('seatlocks', seatLockSchema);
