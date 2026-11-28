'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { requireAuth, signToken } = require('../middleware/auth');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { str, isEmail } = require('../utils/validate');
const { env } = require('../config/env');

const router = express.Router();

// Lecture 5 (Class 45): limit password guessing.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.isTest ? 1000 : 30, standardHeaders: 'draft-7', legacyHeaders: false });

// POST /api/users/register  (Lecture 6, Class 46)
router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const name = str(req.body, 'name', { max: 80, min: 2 });
    const email = str(req.body, 'email', { max: 120 }).toLowerCase();
    const password = str(req.body, 'password', { max: 72, min: 8 });
    if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.');
    if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists.');
    // bcrypt adds a random salt and runs 10 rounds (work factor), Lecture 5/6.
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed });
    ok(res, { token: signToken(user), user: user.toPublic() }, 'Account created.', 201);
  })
);

// POST /api/users/login  (Lecture 6, Class 46)
router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const email = str(req.body, 'email', { max: 120 }).toLowerCase();
    const password = str(req.body, 'password', { max: 200 });
    const user = await User.findOne({ email }).select('+password');
    // Same message for "no account" and "wrong password" so emails can't be probed.
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }
    ok(res, { token: signToken(user), user: user.toPublic() }, 'Signed in.');
  })
);

// GET /api/users/get-current-user  (Lecture 7, Class 47) and the shorter alias /me
const current = (req, res) => ok(res, req.user.toPublic());
router.get('/get-current-user', requireAuth, current);
router.get('/me', requireAuth, current);

module.exports = router;
