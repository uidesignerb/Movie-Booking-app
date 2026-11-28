import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { longDate, rupees, time12 } from '../format.js';
import { ErrorState, Loading } from '../components/States.jsx';

// Stand-in for a hosted payment page, used only when Stripe test keys are not configured.
export default function SimulatedPay() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const s = useAsync(() => api(`/api/payments/simulated/${sessionId}`), [sessionId]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (s.loading) return <Loading label="Opening simulated checkout" />;
  if (s.error) return <main className="page narrow"><ErrorState error={s.error} /></main>;
  const d = s.data;

  async function act(outcome) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/payments/simulated/${sessionId}`, { method: 'POST', body: { outcome } });
      navigate(`/bookings/${d.bookingId}/return?session_id=${encodeURIComponent(sessionId)}${outcome === 'cancelled' ? '&cancelled=1' : ''}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="page narrow sim-page" id="main">
      <div className="sim-ribbon" role="note"><strong>Simulated payment</strong>. This is a practice checkout built into the demo. It never asks for card details and no money moves.</div>
      <section className="sim-card" aria-labelledby="sim-title">
        <h1 id="sim-title">Pay {rupees(d.amount)}</h1>
        <p>{d.movie} at {d.theatre}, {longDate(d.date)}, {time12(d.time)}</p>
        <p>Seats {d.seatLabels.join(', ')}. Booking {d.reference}.</p>
        {d.status !== 'open' ? (
          <p className="notice warn">This payment session is {d.status}. <Link to={`/bookings/${d.bookingId}/checkout`}>Go back to your booking</Link>.</p>
        ) : (
          <div className="sim-actions">
            <button type="button" className="btn primary big" disabled={busy} onClick={() => act('paid')}>Approve test payment</button>
            <button type="button" className="btn danger" disabled={busy} onClick={() => act('failed')}>Decline (simulate a failed card)</button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => act('cancelled')}>Cancel and go back</button>
          </div>
        )}
        {error && <p className="notice error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
