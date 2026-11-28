'use strict';

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { env } = require('../config/env');
const { HttpError } = require('../utils/http');

// Lecture 6/7 (Class 46/47): the client sends "Authorization: Bearer <JWT>".
// The token only carries the user id; the role is always re-read from the database,
// so a demoted admin loses access immediately and a forged "isAdmin" claim does nothing.
async function loadUser(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please sign in again.');
  }
  const user = await User.findById(payload.userId);
  if (!user) throw new HttpError(401, 'Account not found. Please sign in again.');
  return user;
}

function requireAuth(req, res, next) {
  loadUser(req)
    .then((user) => {
      if (!user) throw new HttpError(401, 'Please sign in to continue.');
      req.user = user;
      next();
    })
    .catch(next);
}

function optionalAuth(req, res, next) {
  loadUser(req)
    .then((user) => {
      req.user = user;
      next();
    })
    .catch(() => next());
}

// Server-side admin protection: hiding admin buttons in React is not enough.
function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (!req.user.isAdmin) return next(new HttpError(403, 'Admins only.'));
    return next();
  });
}

function signToken(user) {
  return jwt.sign({ userId: user._id.toString() }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

module.exports = { requireAuth, optionalAuth, requireAdmin, signToken };
