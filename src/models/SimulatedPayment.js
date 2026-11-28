'use strict';

const mongoose = require('mongoose');

// Used ONLY when no Stripe test key is configured. It mimics a hosted checkout session
// so the same server-side verification path runs. The UI labels it "Simulated payment".
const simulatedPaymentSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'bookings', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    status: { type: String, enum: ['open', 'paid', 'failed', 'cancelled', 'expired'], default: 'open' },
    paymentId: { type: String },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('simulatedpayments', simulatedPaymentSchema);
