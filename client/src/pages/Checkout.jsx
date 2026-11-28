import { useCallback, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { longDate, time12 } from '../format.js';
import PriceBreakdown from '../components/PriceBreakdown.jsx';
import Countdown from '../components/Countdown.jsx';
import ModeBadge from '../components/ModeBadge.jsx';
import { ErrorState, Loading } from '../components/States.jsx';

export function BookingSummary({ b }) {
  const show = b.show;
  return (
    <div className="stub-main">
      <img src={show.movie.poster} alt="" width="120" height="180" className="stub-poster" onError={(e) => { e.currentTarget.src = '/posters/placeholder.svg'; }} />
      <div>
        <h2>{show.movie.title}</h2>
        <p>{show.theatre.name}, {show.theatre.city}</p>
        <p>{longDate(show.date)}, {time12(show.time)}</p>
        <p className="seats-line">Seats <strong>{b.seatLabels.join(', ')}</strong></p>
      </div>
    </div>
  );
}

export default function Checkout() {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const booking = useAsync(() => api(`/api/bookings/${bookingId}`), [bookingId]);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const onExpire = useCallback(() => booking.reload(), [booking.reload]);

  if (booking.loading && !booking.data) return <Loading label="Loading your booking" />;
  if (booking.error && !booking.data) return <main className="page narrow"><ErrorState error={booking.error} onRetry={booking.reload} /></main>;
  const b = booking.data;

  if (b.status === 'confirmed') return <Navigate to={`/bookings/${b._id}`} replace />;

  async function pay() {
    setBusy('pay');
    setError(null);
    try {
      const { url } = await api(`/api/bookings/${bookingId}/checkout`, { method: 'POST' });
      window.location.assign(url); // Stripe-hosted checkout, or the labelled simulated page
    } catch (err) {
      setError(err.message);
      setBusy(null);
      booking.reload();
    }
  }

  async function release() {
    setBusy('cancel');
    try {
      await api(`/api/bookings/${bookingId}/cancel`, { method: 'POST' });
      navigate(`/shows/${b.show._id}`);
    } catch (err) {
      setError(err.message);
      setBusy(null);
    }
  }

  const ended = b.status !== 'pending';
  const failedAttempts = b.attempts.filter((a) => a.status === 'failed' || a.status === 'cancelled').length;

  return (
    <main className="page narrow" id="main">
      <ol className="steps" aria-label="Booking progress">
        <li className="done">Seats</li>
        <li className={ended ? '' : 'current'} aria-current={ended ? undefined : 'step'}>Review and pay</li>
        <li>Ticket</li>
      </ol>
      <h1 className="page-title">Review and pay</h1>
      <section className="stub" aria-label="Booking summary">
        <BookingSummary b={b} />
        <div className="stub-tear" aria-hidden="true" />
        <div className="stub-side">
          <PriceBreakdown pricing={b.pricing} seatCount={b.seats.length} />
        </div>
      </section>

      {ended ? (
        <div className="banner error" role="alert">
          <strong>{b.status === 'expired' ? 'Your seat hold ran out.' : b.status === 'cancelled' ? 'You released these seats.' : 'This booking is closed.'}</strong>{' '}
          {b.failureReason} <Link to={`/shows/${b.show._id}`}>Pick seats again</Link>.
        </div>
      ) : (
        <>
          <Countdown until={b.expiresAt} onExpire={onExpire} />
          {failedAttempts > 0 && <p className="notice warn">Your last payment did not go through. Your seats are still held, so you can try again.</p>}
          <ModeBadge block />
          {error && <p className="notice error" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn primary big" onClick={pay} disabled={Boolean(busy)}>{busy === 'pay' ? 'Opening secure checkout…' : failedAttempts ? 'Try payment again' : 'Pay now'}</button>
            <button type="button" className="btn ghost" onClick={release} disabled={Boolean(busy)}>{busy === 'cancel' ? 'Releasing…' : 'Release seats'}</button>
          </div>
          <p className="fineprint">Your booking is confirmed only after our server checks the payment with the payment provider. Refreshing or going back will not charge you twice.</p>
        </>
      )}
    </main>
  );
}
