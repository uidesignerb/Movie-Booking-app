'use strict';

const mongoose = require('mongoose');

// Lecture 8/9 (Class 48/49): any signed-in user can request to list a theatre.
// It starts inactive; an admin approves (isActive = true) or blocks it.
const theatreSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    address: { type: String, required: true, trim: true, maxlength: 240 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 120 },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'users', required: true },
    isActive: { type: Boolean, default: false },
    status: { type: String, enum: ['pending', 'approved', 'blocked'], default: 'pending' },
    amenities: { type: [String], default: [] },
    isSeed: { type: Boolean, default: false },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('theatres', theatreSchema);
