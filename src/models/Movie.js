'use strict';

const mongoose = require('mongoose');

// Lecture 7/8 (Class 47/48): admin manages movies with title, description, duration,
// genre, language, release date and poster. "Upcoming" movies (Lecture 11) are movies
// whose release date is in the future, instead of a second collection.
const movieSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, maxlength: 2000 },
    duration: { type: Number, required: true, min: 1, max: 600 }, // minutes
    genre: { type: [String], required: true, validate: (v) => v.length > 0 },
    language: { type: String, required: true, trim: true },
    certificate: { type: String, enum: ['U', 'UA', 'UA13+', 'A'], default: 'UA' },
    releaseDate: { type: Date, required: true },
    poster: { type: String, required: true },
    palette: { type: [String], default: [] },
    isSeed: { type: Boolean, default: false },
  },
  { timestamps: true }
);


module.exports = mongoose.model('movies', movieSchema);
