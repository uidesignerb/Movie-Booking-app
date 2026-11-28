'use strict';

const { env, assertConfig } = require('./config/env');
const { connectDb } = require('./config/db');
const { createApp } = require('./app');
const { seed } = require('./seed/seed');
const { expireStaleHolds } = require('./services/bookings');

async function main() {
  assertConfig();
  await connectDb(env.mongoUri);
  console.log('MongoDB connection successful');
  if (env.seedOnStart) {
    const summary = await seed();
    console.log('[seed]', JSON.stringify(summary));
  }
  // Abandoned checkouts free their seats; demo shows roll forward every few hours.
  setInterval(() => expireStaleHolds().catch((e) => console.error('[sweep]', e.message)), 60 * 1000).unref();
  if (env.seedOnStart) setInterval(() => seed().catch((e) => console.error('[seed]', e.message)), 6 * 3600 * 1000).unref();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Server running at http://localhost:${env.port} (payments: ${env.paymentMode})`);
  });
}

main().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
