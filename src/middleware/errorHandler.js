'use strict';

const { HttpError } = require('../utils/http');

// Error-handling middleware (Lecture 3, Class 43): four arguments, registered last.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong.';
  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(' ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id.';
  } else if (err.code === 11000 && !(err instanceof HttpError)) {
    status = 409;
    message = 'That record already exists.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON.';
  }
  if (status >= 500) {
    console.error('[error]', err);
    if (process.env.NODE_ENV === 'production') message = 'Something went wrong on our side. Please try again.';
  }
  res.status(status).json({ success: false, message, ...(err.details ? { details: err.details } : {}) });
}

module.exports = errorHandler;
