'use strict';

const express = require('express');
const Theatre = require('../models/Theatre');
const Booking = require('../models/Booking');
const Movie = require('../models/Movie');
const Show = require('../models/Show');
const User = require('../models/User');
const { requireAdmin } = require('../middleware/auth');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { requireId } = require('../utils/validate');
const { assertCanModify } = require('../utils/demoGuard');

// Every route below is admin-only, enforced here on the server (not just hidden in the UI).
const router = express.Router();
router.use(requireAdmin);

// GET /api/admin/theatres  all theatre requests with their owners (Lecture 9)
router.get(
  '/theatres',
  asyncHandler(async (req, res) => {
    const theatres = await Theatre.find().populate('owner', 'name email').sort({ status: 1, createdAt: -1 }).lean();
    ok(res, theatres, 'All theatres');
  })
);

// PATCH /api/admin/theatres/:theatreId/status { status: approved | blocked | pending }
router.patch(
  '/theatres/:theatreId/status',
  asyncHandler(async (req, res) => {
    const theatre = await Theatre.findById(requireId(req.params.theatreId, 'theatre id'));
    if (!theatre) throw new HttpError(404, 'Theatre not found.');
    const { status } = req.body;
    if (!['approved', 'blocked', 'pending'].includes(status)) throw new HttpError(400, 'status must be approved, blocked or pending.');
    // Demo admin may approve/block requests, but not take the seeded cinemas offline.
    if (theatre.isSeed && theatre.status === 'approved') assertCanModify(req.user, theatre);
    theatre.status = status;
    theatre.isActive = status === 'approved';
    await theatre.save();
    ok(res, theatre, `Theatre ${status}.`);
  })
);

// GET /api/admin/stats  small dashboard
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const [movies, theatres, pending, shows, users, confirmed, revenue] = await Promise.all([
      Movie.countDocuments(),
      Theatre.countDocuments({ isActive: true }),
      Theatre.countDocuments({ status: 'pending' }),
      Show.countDocuments({ startsAt: { $gt: new Date() } }),
      User.countDocuments(),
      Booking.countDocuments({ status: 'confirmed', isSeed: { $ne: true } }),
      Booking.aggregate([{ $match: { status: 'confirmed', isSeed: { $ne: true } } }, { $group: { _id: null, t: { $sum: '$pricing.total' } } }]),
    ]);
    ok(res, { movies, theatres, pendingTheatres: pending, upcomingShows: shows, users, confirmedBookings: confirmed, revenuePaise: revenue[0] ? revenue[0].t : 0 });
  })
);

module.exports = router;
