'use strict';

const mongoose = require('mongoose');

// Every payment event (Stripe webhook or verification) is recorded once by its id.
// The unique index turns a replayed/duplicate event into a no-op.
const paymentEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    provider: { type: String, required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'bookings' },
    outcome: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('paymentevents', paymentEventSchema);
