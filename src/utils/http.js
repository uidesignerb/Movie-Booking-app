'use strict';

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Wraps an async route handler so rejected promises reach the error middleware (Lecture 3).
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const ok = (res, data, message = 'OK', status = 200) => res.status(status).json({ success: true, message, data });

module.exports = { HttpError, asyncHandler, ok };
