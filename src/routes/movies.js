'use strict';

const express = require('express');
const moviesRouterLogger = require('../middleware/moviesRouterLogger');
const methodNotAllowed = require('../middleware/methodNotAllowed');
const Movie = require('../models/Movie');
const Show = require('../models/Show');
const Theatre = require('../models/Theatre');
const { requireAdmin } = require('../middleware/auth');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { str, num, isDate, requireId } = require('../utils/validate');
const { assertCanModify } = require('../utils/demoGuard');
const { istDateString } = require('../utils/time');

// Router for /api/movies. Lecture 2 introduced it with placeholder handlers;
// it now reads and writes MongoDB (Lectures 3, 4, 7 and 8).
const router = express.Router();

// Router-level middleware from Lecture 2 (kept): logs and records the middleware order.
router.use(moviesRouterLogger);
router.use((req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => {
    req.middlewareTrace.push('handler');
    res.set('X-Middleware-Trace', req.middlewareTrace.join(' > '));
    return json(body);
  };
  next();
});

const GENRES = ['Action', 'Adventure', 'Animation', 'Comedy', 'Drama', 'Family', 'Fantasy', 'Horror', 'Musical', 'Mystery', 'Romance', 'Sci-Fi', 'Sports', 'Thriller', 'Documentary'];
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 60);

function movieInput(body, partial = false) {
  const o = {};
  const req = !partial;
  const title = str(body, 'title', { required: req, max: 120 });
  if (title !== undefined) o.title = title;
  const description = str(body, 'description', { required: req, max: 2000, min: 10 });
  if (description !== undefined) o.description = description;
  const duration = num(body, 'duration', { required: req, min: 1, max: 600 });
  if (duration !== undefined) o.duration = duration;
  const language = str(body, 'language', { required: req, max: 40 });
  if (language !== undefined) o.language = language;
  if (body.genre !== undefined || req) {
    const g = Array.isArray(body.genre) ? body.genre : String(body.genre || '').split(',');
    const genre = g.map((x) => String(x).trim()).filter(Boolean);
    if (!genre.length || genre.some((x) => !GENRES.includes(x))) throw new HttpError(400, `genre must be one or more of: ${GENRES.join(', ')}.`);
    o.genre = genre;
  }
  if (body.releaseDate !== undefined || req) {
    if (!isDate(body.releaseDate)) throw new HttpError(400, 'releaseDate must be YYYY-MM-DD.');
    o.releaseDate = new Date(`${body.releaseDate}T00:00:00+05:30`);
  }
  if (body.poster !== undefined || req) {
    const poster = str(body, 'poster', { required: req, max: 500 });
    if (poster && !/^(https:\/\/|\/posters\/)/.test(poster)) throw new HttpError(400, 'poster must be an https:// URL or a /posters/ path.');
    o.poster = poster;
  }
  if (body.certificate !== undefined) {
    if (!['U', 'UA', 'UA13+', 'A'].includes(body.certificate)) throw new HttpError(400, 'certificate must be U, UA, UA13+ or A.');
    o.certificate = body.certificate;
  }
  return o;
}

// GET /api/movies?q=&genre=&language=&date=&theatre=&status=now|upcoming  (public: browse without an account)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { q, genre, language, date, theatre, status } = req.query;
    const filter = {};
    if (typeof q === 'string' && q.trim()) {
      const safe = q.trim().slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.title = { $regex: safe, $options: 'i' };
    }
    if (typeof genre === 'string' && genre) filter.genre = genre;
    if (typeof language === 'string' && language) filter.language = language;
    const today = istDateString();
    const todayStart = new Date(`${today}T00:00:00+05:30`);
    if (status === 'upcoming') filter.releaseDate = { $gt: todayStart };

    let showFilter = null;
    if ((typeof date === 'string' && isDate(date)) || (typeof theatre === 'string' && theatre)) {
      const active = await Theatre.find({ isActive: true }).distinct('_id');
      showFilter = { theatre: { $in: active }, startsAt: { $gt: new Date(Date.now() - 15 * 60000) } };
      if (isDate(date)) showFilter.date = date;
      if (theatre) showFilter.theatre = requireId(theatre, 'theatre');
    }
    if (showFilter) filter._id = { $in: await Show.distinct('movie', showFilter) };

    const movies = await Movie.find(filter).sort({ releaseDate: -1, title: 1 }).limit(100).lean();
    // Show counts for the next 7 days so the UI can show "sold out"/"no shows" badges.
    const activeTheatres = await Theatre.find({ isActive: true }).distinct('_id');
    const upcoming = await Show.aggregate([
      { $match: { movie: { $in: movies.map((m) => m._id) }, theatre: { $in: activeTheatres }, startsAt: { $gt: new Date() } } },
      { $group: { _id: '$movie', shows: { $sum: 1 }, seats: { $sum: '$totalSeats' }, booked: { $sum: { $size: '$bookedSeats' } }, minPrice: { $min: '$ticketPrice' } } },
    ]);
    const stats = new Map(upcoming.map((u) => [u._id.toString(), u]));
    const data = movies.map((m) => {
      const s = stats.get(m._id.toString());
      return {
        ...m,
        isUpcoming: m.releaseDate > todayStart && !s,
        showsAvailable: s ? s.shows : 0,
        soldOut: s ? s.booked >= s.seats : false,
        fromPrice: s ? s.minPrice : null,
      };
    });
    ok(res, data, 'Movies');
  })
);

// GET /api/movies/meta: genres, languages (for filters)
router.get(
  '/meta',
  asyncHandler(async (req, res) => {
    const languages = await Movie.distinct('language');
    ok(res, { genres: GENRES, languages: languages.sort() });
  })
);

// POST /api/movies (admin)  Lecture 7, Class 47 "add-movie"
router.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const input = movieInput(req.body);
    input.slug = `${slugify(input.title)}-${Date.now().toString(36)}`;
    const movie = await Movie.create(input);
    ok(res, movie, 'Movie added.', 201);
  })
);

router.all('/', methodNotAllowed(['GET', 'HEAD', 'POST']));

// GET /api/movies/:movieId  (public)
router.get(
  '/:movieId',
  asyncHandler(async (req, res) => {
    const movie = await Movie.findById(requireId(req.params.movieId, 'movie id')).lean();
    if (!movie) throw new HttpError(404, 'Movie not found.');
    ok(res, movie, 'Movie');
  })
);

async function update(req, res, partial) {
  const movie = await Movie.findById(requireId(req.params.movieId, 'movie id'));
  if (!movie) throw new HttpError(404, 'Movie not found.');
  assertCanModify(req.user, movie);
  Object.assign(movie, movieInput(req.body, partial));
  await movie.save();
  ok(res, movie, partial ? 'Movie updated.' : 'Movie replaced.');
}

// PUT replaces every field, PATCH changes only the fields sent (Lecture 2 semantics).
router.put('/:movieId', requireAdmin, asyncHandler((req, res) => update(req, res, false)));
router.patch('/:movieId', requireAdmin, asyncHandler((req, res) => update(req, res, true)));

// DELETE /api/movies/:movieId (admin). Refused while the movie still has future shows.
router.delete(
  '/:movieId',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const movie = await Movie.findById(requireId(req.params.movieId, 'movie id'));
    if (!movie) throw new HttpError(404, 'Movie not found.');
    assertCanModify(req.user, movie);
    if (await Show.exists({ movie: movie._id, startsAt: { $gt: new Date() } })) {
      throw new HttpError(409, 'This movie still has upcoming shows. Remove the shows first.');
    }
    await movie.deleteOne();
    ok(res, { _id: movie._id }, 'Movie deleted.');
  })
);

router.all('/:movieId', methodNotAllowed(['GET', 'HEAD', 'PUT', 'PATCH', 'DELETE']));

module.exports = router;
module.exports.GENRES = GENRES;
