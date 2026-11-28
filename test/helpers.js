'use strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-that-is-long-enough';
process.env.STRIPE_SECRET_KEY = '';

const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');

let mongo;
async function start() {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri(), { dbName: 'reelbay-test' });
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  const { seed } = require('../src/seed/seed');
  await seed();
  const { createApp } = require('../src/app');
  return request(createApp());
}

async function stop() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
}

async function demoToken(api, role) {
  const res = await api.post('/api/demo/login').send({ role });
  return res.body.data.token;
}

async function registerUser(api, tag) {
  const res = await api.post('/api/users/register').send({ name: `Test ${tag}`, email: `${tag}-${Date.now()}@test.example`, password: 'correct-horse-9' });
  return { token: res.body.data.token, user: res.body.data.user };
}

// A future show with seats, from the seeded data.
async function futureShow(api, minFree = 4) {
  // A future show with at least minFree seats that nobody has booked or held yet.
  const Show = require('../src/models/Show');
  const SeatLock = require('../src/models/SeatLock');
  const shows = await Show.find({ startsAt: { $gt: new Date(Date.now() + 3600e3) } }).sort({ startsAt: 1 }).limit(60);
  for (const s of shows) {
    const locked = new Set(await SeatLock.find({ show: s._id }).distinct('seat'));
    const free = [];
    for (let i = 1; i <= s.totalSeats && free.length < minFree; i += 1) if (!locked.has(i)) free.push(i);
    if (free.length >= minFree) return { show: s, free };
  }
  throw new Error('no free show');
}

const auth = (t) => ({ Authorization: `Bearer ${t}` });

module.exports = { start, stop, demoToken, registerUser, futureShow, auth };
