'use strict';

// All configuration comes from environment variables. Secrets are never committed:
// on Render they are set in the service's Environment tab, locally in an untracked .env.
const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 8080,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  // Stripe test-mode keys (Lecture 11 payment provider). Empty = clearly labelled simulated payments.
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || '',
  stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  currency: (process.env.CURRENCY || 'inr').toLowerCase(),
  // Public base URL used for Stripe success/cancel redirects (e.g. https://reelbay.onrender.com).
  publicUrl: (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''),
  holdMinutes: Number(process.env.SEAT_HOLD_MINUTES) || 12,
  maxSeatsPerBooking: Number(process.env.MAX_SEATS_PER_BOOKING) || 8,
  demoMode: process.env.DEMO_MODE !== 'false',
  seedOnStart: process.env.SEED_ON_START !== 'false',
};

env.isProduction = env.nodeEnv === 'production';
env.isTest = env.nodeEnv === 'test';
env.paymentMode = env.stripeSecretKey.startsWith('sk_test_') ? 'stripe' : 'simulated';

function assertConfig() {
  if (!env.mongoUri) throw new Error('MONGODB_URI is not set');
  if (!env.jwtSecret || env.jwtSecret.length < 16) throw new Error('JWT_SECRET must be set (16+ characters)');
  if (env.stripeSecretKey && !env.stripeSecretKey.startsWith('sk_test_')) {
    // Guard rail: this capstone must never take real money.
    throw new Error('STRIPE_SECRET_KEY must be a test-mode key (sk_test_...)');
  }
}

module.exports = { env, assertConfig };
