'use strict';

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const h = require('./helpers');

let api;
before(async () => { api = await h.start(); });
after(h.stop);

describe('Lecture 1-2 routes kept', () => {
  test('health, hello, demo page', async () => {
    const health = await api.get('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');
    const hello = await api.get('/hello');
    assert.match(hello.headers['content-type'], /text\/plain/);
    const demo = await api.get('/demo');
    assert.match(demo.text, /<h1>Demo page<\/h1>/);
  });
  test('404 JSON under /api and 405 with Allow header', async () => {
    const r404 = await api.get('/api/nope');
    assert.equal(r404.status, 404);
    assert.deepEqual(r404.body, { error: 'Not Found' });
    const r405 = await api.delete('/api/movies');
    assert.equal(r405.status, 405);
    assert.equal(r405.headers.allow, 'GET, HEAD, POST');
  });
  test('movies router keeps the Lecture 2 middleware trace', async () => {
    const res = await api.get('/api/movies');
    assert.equal(res.headers['x-middleware-trace'], 'app:requestLogger > router:moviesRouterLogger > handler');
  });
});

describe('Browsing without an account', () => {
  test('lists movies, filters, shows by theatre, seat map', async () => {
    const all = await api.get('/api/movies');
    assert.equal(all.status, 200);
    assert.ok(all.body.data.length >= 10);
    const upcoming = await api.get('/api/movies?status=upcoming');
    assert.ok(upcoming.body.data.every((m) => new Date(m.releaseDate) > new Date()));
    const hindi = await api.get('/api/movies?language=Hindi');
    assert.ok(hindi.body.data.every((m) => m.language === 'Hindi'));
    const search = await api.get('/api/movies?q=tram');
    assert.equal(search.body.data[0].title, 'Last Tram to Howrah');
    const { show } = await h.futureShow(api);
    const grouped = await api.get(`/api/shows?movie=${show.movie}&date=${show.date}`);
    assert.equal(grouped.status, 200);
    assert.ok(grouped.body.data.length >= 1 && grouped.body.data[0].shows.length >= 1);
    const one = await api.get(`/api/shows/${show._id}`);
    assert.equal(one.body.data.columns, 12);
    assert.equal(one.body.data.totalSeats, show.totalSeats);
  });
  test('a sold-out show is reported as sold out', async () => {
    const Show = require('../src/models/Show');
    const s = await Show.findOne({ seedKey: /harbourline-screens:.*:20:45/ });
    const grouped = await api.get(`/api/shows?movie=${s.movie}&date=${s.date}`);
    const entry = grouped.body.data.find((g) => g.theatre.name === 'Harbourline Screens');
    assert.equal(entry.shows.find((x) => x.time === '20:45').soldOut, true);
  });
  test('rejects NoSQL operator injection in query and body', async () => {
    const res = await api.post('/api/users/login').send({ email: { $ne: null }, password: { $ne: null } });
    assert.equal(res.status, 400);
  });
});

describe('Authentication', () => {
  test('register, login, current user; password is hashed and never returned', async () => {
    const email = `ana-${Date.now()}@test.example`;
    const reg = await api.post('/api/users/register').send({ name: 'Ana Test', email, password: 'correct-horse-9' });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.user.password, undefined);
    const User = require('../src/models/User');
    const stored = await User.findOne({ email }).select('+password');
    assert.match(stored.password, /^\$2[aby]\$10\$/);
    const dup = await api.post('/api/users/register').send({ name: 'Ana Test', email, password: 'correct-horse-9' });
    assert.equal(dup.status, 409);
    const bad = await api.post('/api/users/login').send({ email, password: 'wrong-password' });
    assert.equal(bad.status, 401);
    const good = await api.post('/api/users/login').send({ email, password: 'correct-horse-9' });
    assert.equal(good.status, 200);
    const me = await api.get('/api/users/get-current-user').set(h.auth(good.body.data.token));
    assert.equal(me.body.data.email, email);
  });
  test('short password and bad email are rejected', async () => {
    assert.equal((await api.post('/api/users/register').send({ name: 'Bo', email: 'bo@test.example', password: 'short' })).status, 400);
    assert.equal((await api.post('/api/users/register').send({ name: 'Bo', email: 'not-an-email', password: 'long-enough-1' })).status, 400);
  });
});

describe('Admin actions are protected on the server', () => {
  const movie = { title: 'Test Film', description: 'A film created by the test suite.', duration: 100, genre: ['Drama'], language: 'English', releaseDate: '2026-01-01', poster: '/posters/test.svg' };
  test('no token -> 401, normal user -> 403, forged isAdmin claim -> 401', async () => {
    assert.equal((await api.post('/api/movies').send(movie)).status, 401);
    const viewer = await h.demoToken(api, 'viewer');
    assert.equal((await api.post('/api/movies').set(h.auth(viewer)).send(movie)).status, 403);
    assert.equal((await api.get('/api/admin/theatres').set(h.auth(viewer))).status, 403);
    const forged = jwt.sign({ userId: '000000000000000000000000', isAdmin: true }, 'not-the-server-secret');
    assert.equal((await api.post('/api/movies').set(h.auth(forged)).send(movie)).status, 401);
  });
  test('admin can create, patch and delete a movie; demo admin cannot delete sample data', async () => {
    const admin = await h.demoToken(api, 'admin');
    const created = await api.post('/api/movies').set(h.auth(admin)).send(movie);
    assert.equal(created.status, 201);
    const patched = await api.patch(`/api/movies/${created.body.data._id}`).set(h.auth(admin)).send({ duration: 101 });
    assert.equal(patched.body.data.duration, 101);
    assert.equal((await api.delete(`/api/movies/${created.body.data._id}`).set(h.auth(admin))).status, 200);
    const seeded = (await api.get('/api/movies')).body.data.find((m) => m.isSeed);
    assert.equal((await api.delete(`/api/movies/${seeded._id}`).set(h.auth(admin))).status, 403);
  });
});

describe('Theatre partner flow', () => {
  test('apply -> pending -> cannot add shows -> admin approves -> add show; others cannot manage it', async () => {
    const owner = await h.registerUser(api, 'owner');
    const other = await h.registerUser(api, 'other');
    const t = await api.post('/api/theatres').set(h.auth(owner.token)).send({ name: 'Test Screens', address: '1 Test Road', city: 'Pune', phone: '+91 99999 00000', email: 'ts@test.example' });
    assert.equal(t.status, 201);
    assert.equal(t.body.data.isActive, false);
    const theatreId = t.body.data._id;
    const movies = (await api.get('/api/movies')).body.data;
    const date = new Date(Date.now() + 3 * 86400e3).toISOString().slice(0, 10);
    const showBody = { name: 'Evening', date, time: '19:00', movie: movies[0]._id, ticketPrice: 250, totalSeats: 48 };
    assert.equal((await api.post(`/api/theatres/${theatreId}/shows`).set(h.auth(owner.token)).send(showBody)).status, 403);
    assert.equal((await api.patch(`/api/admin/theatres/${theatreId}/status`).set(h.auth(owner.token)).send({ status: 'approved' })).status, 403);
    const admin = await h.demoToken(api, 'admin');
    assert.equal((await api.patch(`/api/admin/theatres/${theatreId}/status`).set(h.auth(admin)).send({ status: 'approved' })).status, 200);
    const added = await api.post(`/api/theatres/${theatreId}/shows`).set(h.auth(owner.token)).send(showBody);
    assert.equal(added.status, 201);
    assert.equal((await api.post(`/api/theatres/${theatreId}/shows`).set(h.auth(owner.token)).send(showBody)).status, 409);
    assert.equal((await api.post(`/api/theatres/${theatreId}/shows`).set(h.auth(owner.token)).send({ ...showBody, time: '21:00', totalSeats: 50 })).status, 400);
    assert.equal((await api.post(`/api/theatres/${theatreId}/shows`).set(h.auth(other.token)).send({ ...showBody, time: '22:00' })).status, 403);
    assert.equal((await api.delete(`/api/theatres/${theatreId}`).set(h.auth(other.token))).status, 403);
    // Blocking takes the theatre's shows out of public listings.
    await api.patch(`/api/admin/theatres/${theatreId}/status`).set(h.auth(admin)).send({ status: 'blocked' });
    assert.equal((await api.get(`/api/shows/${added.body.data._id}`)).status, 404);
  });
  test('demo admin cannot take a seeded cinema offline', async () => {
    const admin = await h.demoToken(api, 'admin');
    const list = (await api.get('/api/admin/theatres').set(h.auth(admin))).body.data;
    const seeded = list.find((t) => t.isSeed && t.status === 'approved');
    assert.equal((await api.patch(`/api/admin/theatres/${seeded._id}/status`).set(h.auth(admin)).send({ status: 'blocked' })).status, 403);
    const pending = list.find((t) => t.isSeed && t.status === 'pending');
    assert.ok(pending, 'a pending sample request exists for the reviewer');
  });
});
