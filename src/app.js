'use strict';

const path = require('node:path');
const fs = require('node:fs');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const mongoSanitize = require('express-mongo-sanitize');
const requestLogger = require('./middleware/requestLogger');
const methodNotAllowed = require('./middleware/methodNotAllowed');
const errorHandler = require('./middleware/errorHandler');
const moviesRouter = require('./routes/movies');
const usersRouter = require('./routes/users');
const theatresRouter = require('./routes/theatres');
const showsRouter = require('./routes/shows');
const bookingsRouter = require('./routes/bookings');
const adminRouter = require('./routes/admin');
const demoRouter = require('./routes/demo');
const { router: paymentsRouter, stripeWebhook } = require('./routes/payments');
const { env } = require('./config/env');

const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');

function createApp() {
  const app = express();
  app.set('trust proxy', 1); // Render terminates HTTPS in front of the app
  app.disable('x-powered-by');

  // Security headers (helmet hides server details, sets a Content-Security-Policy).
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          formAction: ["'self'", 'https://checkout.stripe.com'],
          frameAncestors: ["'none'"],
          upgradeInsecureRequests: env.isProduction ? [] : null,
        },
      },
    })
  );
  app.use(compression());

  // 1. Application-level middleware (Lecture 2): runs first, for every request.
  app.use(requestLogger);

  // Stripe webhooks need the raw body for signature verification, so this route
  // is registered before express.json().
  app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), (req, res, next) =>
    stripeWebhook(req, res).catch(next)
  );

  // Built-in middleware (Lecture 3): parse JSON bodies. Then strip "$" and "." keys (NoSQL injection).
  app.use(express.json({ limit: '50kb' }));
  app.use(mongoSanitize());

  // 2. Routes from Lectures 1-2, kept. The plain-text greeting moved from "/" to "/hello"
  //    because "/" now serves the React app.
  const demoPage = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Demo</title>
  </head>
  <body>
    <h1>Demo page</h1>
    <p>This HTML was sent by an Express server with res.send().</p>
  </body>
</html>
`;
  app.route('/hello')
    .get((req, res) => res.type('text').send('Hello from the movie booking server!\n'))
    .all(methodNotAllowed(['GET', 'HEAD']));
  app.route('/demo')
    .get((req, res) => res.send(demoPage))
    .all(methodNotAllowed(['GET', 'HEAD']));
  app.route('/api/health')
    .get((req, res) => res.send({ status: 'ok', paymentMode: env.paymentMode, commit: process.env.RENDER_GIT_COMMIT || null }))
    .all(methodNotAllowed(['GET', 'HEAD']));

  // 3. API routers (MVC: routes -> handlers/services -> Mongoose models).
  app.use('/api/movies', moviesRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/theatres', theatresRouter);
  app.use('/api/shows', showsRouter);
  app.use('/api/bookings', bookingsRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/demo', demoRouter);

  // 4. Unknown API path: JSON 404 (Lecture 1 behaviour).
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not Found' }));

  // 5. The built React app, served from the same origin (Lecture 11 deployment, no CORS needed).
  const hasClient = fs.existsSync(path.join(CLIENT_DIST, 'index.html'));
  if (hasClient) {
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (p.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable'); } }));
    // Client-side routes (/movies/..., /bookings/...) all return index.html.
    app.get('*', (req, res, next) => {
      if (path.extname(req.path)) return next(); // a missing file, not a page
      res.set('Cache-Control', 'no-cache');
      return res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }

  // 6. Nothing matched: 404 as plain text (Lecture 1).
  app.use((req, res) => {
    res.status(404);
    if (req.originalUrl.startsWith('/api/')) return res.json({ error: 'Not Found' });
    return res.type('text').send('Not Found\n');
  });

  // 7. Error-handling middleware (Lecture 3), last.
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
