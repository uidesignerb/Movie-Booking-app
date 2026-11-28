'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { signToken } = require('../middleware/auth');
const { asyncHandler, ok, HttpError } = require('../utils/http');
const { env } = require('../config/env');

const router = express.Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: env.isTest ? 1000 : 20, standardHeaders: 'draft-7', legacyHeaders: false });

// One-click sign-in for reviewers, so nobody has to type personal details.
// The demo accounts are fictional and created by the seed script.
router.post(
  '/login',
  limiter,
  asyncHandler(async (req, res) => {
    if (!env.demoMode) throw new HttpError(404, 'Demo sign-in is turned off.');
    const role = req.body && req.body.role;
    if (!['viewer', 'partner', 'admin'].includes(role)) throw new HttpError(400, 'Unknown demo role.');
    const user = await User.findOne({ isDemo: true, demoRole: role });
    if (!user) throw new HttpError(503, 'Demo data is still being prepared. Try again in a moment.');
    ok(res, { token: signToken(user), user: user.toPublic() }, `Signed in as the demo ${role}.`);
  })
);

module.exports = router;
