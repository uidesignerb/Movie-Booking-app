'use strict';

const mongoose = require('mongoose');

// Lecture 9/10 (Class 49/50): a show belongs to a theatre and a movie and has a date,
// time, ticket price, total seats and the list of booked seats.
// The seat map uses Lecture 11's layout: 12 columns, rows = totalSeats / 12.
const showSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // local calendar date (IST)
    time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    startsAt: { type: Date, required: true },
    movie: { type: mongoose.Schema.Types.ObjectId, ref: 'movies', required: true },
    theatre: { type: mongoose.Schema.Types.ObjectId, ref: 'theatres', required: true },
    ticketPrice: { type: Number, required: true, min: 50, max: 5000 }, // rupees
    totalSeats: { type: Number, required: true, min: 12, max: 240 },
    bookedSeats: { type: [Number], default: [] }, // confirmed seats only
    format: { type: String, default: '2D' },
    isSeed: { type: Boolean, default: false },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

showSchema.index({ movie: 1, date: 1 });
showSchema.index({ theatre: 1, startsAt: 1 });

module.exports = mongoose.model('shows', showSchema);
