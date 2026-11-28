'use strict';

const express = require('express');
const Show = require('../models/Show');
const Theatre = require('../models/Theatre');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { isDate, requireId } = require('../utils/validate');
const { seatState, COLUMNS } = require('../services/seats');

const router = express.Router();

// GET /api/shows?movie=&date=&theatre=  public. Groups shows by theatre (Lecture 10,
// "get-all-theatres-by-movie": unique theatres, each with its shows sorted by time).
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const movie = requireId(req.query.movie, 'movie id');
    const { date, theatre } = req.query;
    if (!isDate(date)) throw new HttpError(400, 'date must be YYYY-MM-DD.');
    const active = await Theatre.find({ isActive: true }).distinct('_id');
    const filter = { movie, date, theatre: { $in: active } };
    if (theatre) filter.theatre = requireId(theatre, 'theatre id');
    const shows = await Show.find(filter).populate('theatre', 'name address city amenities isActive').sort({ time: 1 }).lean();
    const now = Date.now();
    const byTheatre = new Map();
    for (const s of shows) {
      if (!s.theatre || !s.theatre.isActive) continue;
      const key = s.theatre._id.toString();
      if (!byTheatre.has(key)) byTheatre.set(key, { theatre: s.theatre, shows: [] });
      const seatsLeft = s.totalSeats - s.bookedSeats.length;
      byTheatre.get(key).shows.push({
        _id: s._id,
        name: s.name,
        time: s.time,
        date: s.date,
        format: s.format,
        ticketPrice: s.ticketPrice,
        totalSeats: s.totalSeats,
        seatsLeft,
        soldOut: seatsLeft <= 0,
        started: new Date(s.startsAt).getTime() < now - 15 * 60000,
      });
    }
    ok(res, [...byTheatre.values()].sort((a, b) => a.theatre.name.localeCompare(b.theatre.name)), 'Shows by theatre');
  })
);

// GET /api/shows/:showId  public. Lecture 11 "get-show-by-id" plus live seat state.
router.get(
  '/:showId',
  asyncHandler(async (req, res) => {
    const show = await Show.findById(requireId(req.params.showId, 'show id'))
      .populate('movie', 'title poster language duration certificate genre palette')
      .populate('theatre', 'name address city isActive')
      .lean();
    if (!show || !show.theatre || !show.theatre.isActive) throw new HttpError(404, 'Show not found.');
    const { booked, held } = await seatState(show._id);
    ok(res, {
      _id: show._id,
      name: show.name,
      date: show.date,
      time: show.time,
      startsAt: show.startsAt,
      format: show.format,
      ticketPrice: show.ticketPrice,
      totalSeats: show.totalSeats,
      columns: COLUMNS,
      movie: show.movie,
      theatre: show.theatre,
      bookedSeats: booked,
      heldSeats: held,
      started: new Date(show.startsAt).getTime() < Date.now() - 15 * 60000,
    });
  })
);

module.exports = router;
