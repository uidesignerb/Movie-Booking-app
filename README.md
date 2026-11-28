# Reelbay: a MERN movie ticket booking app

Scaler Module 14 capstone. One coherent codebase built lecture by lecture: a plain Node.js
server (Lecture 1), Express routes and middleware (Lecture 2), MongoDB with Mongoose and MVC
(Lectures 3-4), authentication and roles (Lectures 5-7), theatres and shows (Lectures 8-9),
listings (Lecture 10), seat booking, Stripe payments and deployment (Lecture 11).

All movies, theatres and people in the sample data are fictional. Payments run in Stripe
**test mode**; if no Stripe test key is configured, the app uses a clearly labelled
**simulated** checkout. No real money moves in either mode.

## What it does

| Who | Can do |
|---|---|
| Anyone (no account) | Browse movies, search, filter by date, language, genre and theatre, open showtimes and seat maps |
| Moviegoer (signed in) | Hold seats, pay, retry a failed payment, release seats, see tickets, add a ticket to a calendar |
| Theatre partner (any signed-in user) | Request a theatre listing, then add and remove shows once an admin approves it |
| Admin | Add, edit and delete movies; approve or block theatre requests; see totals |

Admin and owner rules are enforced by the server on every request, not just hidden in the UI.

## How booking stays correct

- **No double booking.** Each held or booked seat is a document with a unique `(show, seat)`
  index, so when several people grab the same seat at once MongoDB accepts exactly one.
- **Server-side prices.** The client never sends an amount. The server computes tickets,
  a 4% convenience fee and 18% GST on the fee, in paise.
- **Payment is verified by the server.** After Stripe Checkout (or the simulated page)
  returns, the server retrieves the session from the provider and checks the booking id,
  amount, currency and test mode before confirming. A signed Stripe webhook does the same.
- **Idempotent confirmation.** Repeated verifications, double clicks and duplicate webhook
  deliveries confirm a booking only once (unique payment-event ids, conditional updates,
  Stripe idempotency keys).
- **Retries, cancellations, expiry.** A failed or cancelled checkout keeps the seat hold so
  the user can try again; earlier open sessions are closed first. Holds expire after 12
  minutes. A payment that arrives after the seats went to someone else is refunded.

## Project layout

```
src/            Express app (MVC): config, models, middleware, routes, services, seed
client/         React (Vite) app, built into client/dist and served by Express
test/           node:test + supertest suites against an in-memory MongoDB
scripts/        verify.js smoke check (kept from Lectures 1-2, extended)
render.yaml     Render Blueprint (one free web service)
docs/           Evidence, AI-assistance record, Postman collection
```

## API summary

| Method | Path | Access |
|---|---|---|
| POST | `/api/users/register`, `/api/users/login` | public |
| GET | `/api/users/get-current-user` | signed in |
| POST | `/api/demo/login` `{ role: viewer \| partner \| admin }` | public, demo mode only |
| GET | `/api/movies`, `/api/movies/:id`, `/api/movies/meta` | public |
| POST, PUT, PATCH, DELETE | `/api/movies[/:id]` | admin |
| GET | `/api/theatres` (approved only) | public |
| POST | `/api/theatres` (request, starts pending) | signed in |
| GET | `/api/theatres/mine` | signed in |
| PUT, DELETE | `/api/theatres/:id` | owner or admin |
| GET, POST | `/api/theatres/:id/shows` | owner or admin; adding needs approval |
| DELETE | `/api/theatres/:id/shows/:showId` | owner or admin |
| GET | `/api/shows?movie=&date=&theatre=`, `/api/shows/:id` | public |
| POST | `/api/bookings/hold`, `/api/bookings/:id/checkout`, `/verify`, `/cancel` | booking owner |
| GET | `/api/bookings`, `/api/bookings/:id` | booking owner |
| POST | `/api/payments/webhook` | Stripe (signature checked) |
| GET | `/api/payments/config` | public |
| GET, PATCH | `/api/admin/theatres[/:id/status]`, `/api/admin/stats` | admin |
| GET | `/hello`, `/demo`, `/api/health` | public (Lectures 1-2) |

## Running the checks

Node.js 20 or newer.

```bash
npm ci
npm test          # 23 API and booking tests on an in-memory MongoDB
npm run verify    # 21 smoke checks against the real server process
npm run build     # builds the React client into client/dist
```

To run locally, copy `.env.example` to `.env`, fill in `MONGODB_URI` and `JWT_SECRET`, then
`npm run build && npm start` and open http://localhost:8080.

## Deployment

Render Free web service + MongoDB Atlas Free cluster, from `render.yaml`. Build command
`npm ci && npm run build`, start command `npm start`, health check `/api/health`.
Secrets (`MONGODB_URI`, `JWT_SECRET`, Stripe test keys) are set as Render environment
variables and are never committed. The free plan sleeps after 15 idle minutes; the first
request after that takes up to about a minute.

## Credits

Built with AI assistance (Claude, Anthropic); see [docs/AI-ASSISTANCE.md](docs/AI-ASSISTANCE.md).
The course's teaching repository was used as a reference for entity names and the class
flow; this code is a separate implementation.
