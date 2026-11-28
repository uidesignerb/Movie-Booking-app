'use strict';

const mongoose = require('mongoose');

// Lecture 11 (Class 51) booking model: show, user, seats, transactionId.
// Extended with a status machine so that payment retries, cancellations, failures
// and duplicate payment events are handled safely:
//   pending -> confirmed | cancelled | expired | failed
//   (late payment for seats that were released) -> refunded
const attemptSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ['stripe', 'simulated'], required: true },
    sessionId: { type: String, required: true },
    status: { type: String, enum: ['open', 'paid', 'failed', 'cancelled', 'expired'], default: 'open' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    show: { type: mongoose.Schema.Types.ObjectId, ref: 'shows', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
    seats: { type: [Number], required: true },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'expired', 'failed', 'refunded'],
      default: 'pending',
    },
    // Prices in paise (integer) so no floating point rounding reaches the payment provider.
    pricing: {
      ticketPrice: { type: Number, required: true },
      subtotal: { type: Number, required: true },
      convenienceFee: { type: Number, required: true },
      gst: { type: Number, required: true },
      total: { type: Number, required: true },
      currency: { type: String, required: true },
    },
    expiresAt: { type: Date, required: true },
    attempts: { type: [attemptSchema], default: [] },
    transactionId: { type: String }, // Stripe PaymentIntent id or simulated payment id
    paymentProvider: { type: String, enum: ['stripe', 'simulated', null], default: null },
    confirmedAt: { type: Date },
    reference: { type: String, required: true, unique: true }, // short human code shown on the ticket
    failureReason: { type: String },
    isSeed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model('bookings', bookingSchema);
