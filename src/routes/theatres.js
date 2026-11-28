'use strict';

const express = require('express');
const Theatre = require('../models/Theatre');
const Show = require('../models/Show');
const Movie = require('../models/Movie');
const Booking = require('../models/Booking');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { str, num, isDate, isTime, isEmail, requireId } = require('../utils/validate');
const { assertCanModify } = require('../utils/demoGuard');
const { istToUtc } = require('../utils/time');

const router = express.Router();

function theatreInput(body, partial = false) {
  const r = !partial;
  const o = {};
  for (const [k, max] of [['name', 100], ['address', 240], ['city', 60], ['phone', 20], ['email', 120]]) {
    const v = str(body, k, { required: r, max, min: k === 'phone' ? 6 : 2 });
    if (v !== undefined) o[k] = v;
  }
  if (o.email && !isEmail(o.email)) throw new HttpError(400, 'Please enter a valid email address.');
  if (o.phone && !/^[0-9+\-\s()]{6,20}$/.test(o.phone)) throw new HttpError(400, 'Please enter a valid phone number.');
  if (Array.isArray(body.amenities)) o.amenities = body.amenities.map(String).slice(0, 8);
  return o;
}

// Owner of the theatre, or an admin, may manage it. Checked on the server for every request.
async function loadManagedTheatre(req) {
  const theatre = await Theatre.findById(requireId(req.params.theatreId, 'theatre id'));
  if (!theatre) throw new HttpError(404, 'Theatre not found.');
  if (!req.user.isAdmin && !theatre.owner.equals(req.user._id)) throw new HttpError(403, 'You can only manage your own theatres.');
  return theatre;
}

// GET /api/theatres  (public) approved theatres for the filter bar
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const theatres = await Theatre.find({ isActive: true }).select('name address city amenities').sort({ city: 1, name: 1 }).lean();
    ok(res, theatres, 'Theatres');
  })
);

// POST /api/theatres  any signed-in user can apply to list a theatre (Lecture 8). Starts pending.
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const count = await Theatre.countDocuments({ owner: req.user._id });
    if (req.user.isDemo && count >= 6) throw new HttpError(429, 'The demo partner can own at most 6 theatres.');
    const theatre = await Theatre.create({ ...theatreInput(req.body), owner: req.user._id, isActive: false, status: 'pending' });
    ok(res, theatre, 'Theatre request sent. An admin will review it.', 201);
  })
);

// GET /api/theatres/mine  (Lecture 8 "get-all-theatres-by-owner")
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const theatres = await Theatre.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean();
    ok(res, theatres, 'Your theatres');
  })
);

// PUT /api/theatres/:theatreId  owner or admin. Editing never changes approval status.
router.put(
  '/:theatreId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const theatre = await loadManagedTheatre(req);
    assertCanModify(req.user, theatre);
    Object.assign(theatre, theatreInput(req.body, true));
    await theatre.save();
    ok(res, theatre, 'Theatre updated.');
  })
);

// DELETE /api/theatres/:theatreId  refused while it has upcoming shows
router.delete(
  '/:theatreId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const theatre = await loadManagedTheatre(req);
    assertCanModify(req.user, theatre);
    if (await Show.exists({ theatre: theatre._id, startsAt: { $gt: new Date() } })) {
      throw new HttpError(409, 'This theatre has upcoming shows. Remove them first.');
    }
    await theatre.deleteOne();
    ok(res, { _id: theatre._id }, 'Theatre removed.');
  })
);

// GET /api/theatres/:theatreId/shows  (Lecture 9 "get-all-shows-by-theatre")
router.get(
  '/:theatreId/shows',
  requireAuth,
  asyncHandler(async (req, res) => {
    const theatre = await loadManagedTheatre(req);
    const shows = await Show.find({ theatre: theatre._id, startsAt: { $gt: new Date(Date.now() - 24 * 3600e3) } })
      .populate('movie', 'title poster language')
      .sort({ startsAt: 1 })
      .lean();
    ok(res, shows, 'Shows');
  })
);

// POST /api/theatres/:theatreId/shows  (Lecture 9 "add-shows") only for an APPROVED theatre
router.post(
  '/:theatreId/shows',
  requireAuth,
  asyncHandler(async (req, res) => {
    const theatre = await loadManagedTheatre(req);
    if (!theatre.isActive) throw new HttpError(403, 'Shows can be added once an admin approves this theatre.');
    const name = str(req.body, 'name', { max: 60 });
    const { date, time } = req.body;
    if (!isDate(date)) throw new HttpError(400, 'date must be YYYY-MM-DD.');
    if (!isTime(time)) throw new HttpError(400, 'time must be HH:MM (24-hour).');
    const startsAt = istToUtc(date, time);
    if (startsAt.getTime() < Date.now()) throw new HttpError(400, 'Pick a date and time in the future.');
    const ticketPrice = num(req.body, 'ticketPrice', { min: 50, max: 5000 });
    const totalSeats = num(req.body, 'totalSeats', { min: 12, max: 240 });
    if (totalSeats % 12 !== 0) throw new HttpError(400, 'totalSeats must be a multiple of 12 (12 seats per row).');
    const movie = await Movie.findById(requireId(req.body.movie, 'movie id'));
    if (!movie) throw new HttpError(404, 'Movie not found.');
    if (req.user.isDemo && (await Show.countDocuments({ theatre: theatre._id, isSeed: false, startsAt: { $gt: new Date() } })) >= 20) {
      throw new HttpError(429, 'The demo partner can add at most 20 extra shows per theatre.');
    }
    const clash = await Show.exists({ theatre: theatre._id, startsAt });
    if (clash) throw new HttpError(409, 'Another show already starts at that time in this theatre.');
    const show = await Show.create({ name, date, time, startsAt, movie: movie._id, theatre: theatre._id, ticketPrice, totalSeats });
    ok(res, show, 'Show added.', 201);
  })
);

// DELETE /api/theatres/:theatreId/shows/:showId  refused if anyone has paid for it
router.delete(
  '/:theatreId/shows/:showId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const theatre = await loadManagedTheatre(req);
    const show = await Show.findOne({ _id: requireId(req.params.showId, 'show id'), theatre: theatre._id });
    if (!show) throw new HttpError(404, 'Show not found.');
    assertCanModify(req.user, show);
    if (await Booking.exists({ show: show._id, status: { $in: ['confirmed', 'pending'] } })) {
      throw new HttpError(409, 'People have booked or are booking this show, so it cannot be removed.');
    }
    await show.deleteOne();
    ok(res, { _id: show._id }, 'Show removed.');
  })
);

module.exports = router;
