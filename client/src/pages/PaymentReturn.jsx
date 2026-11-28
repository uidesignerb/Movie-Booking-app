import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { Loading } from '../components/States.jsx';

// Lands here from Stripe Checkout (or the simulated page). The server re-checks the
// payment with the provider before anything is confirmed.
export default function PaymentReturn() {
  const { bookingId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sessionId = params.get('session_id');
  const cancelled = params.get('cancelled') === '1';
  const [state, setState] = useState({ phase: 'checking' });
  const tries = useRef(0);

  useEffect(() => {
    let stop = false;
    async function check() {
      try {
        const { booking, paymentStatus } = await api(`/api/bookings/${bookingId}/verify`, { method: 'POST', body: { sessionId } });
        if (stop) return;
        if (booking.status === 'confirmed') { navigate(`/bookings/${bookingId}?new=1`, { replace: true }); return; }
        if (booking.status === 'refunded') { setState({ phase: 'refunded', booking }); return; }
        if (booking.status !== 'pending') { setState({ phase: 'ended', booking }); return; }
        if (!cancelled && paymentStatus === 'open' && tries.current < 4) {
          tries.current += 1; // Stripe can take a moment to mark a session paid
          setTimeout(check, 1500);
          return;
        }
        setState({ phase: cancelled || paymentStatus === 'cancelled' ? 'cancelled' : 'failed', booking });
      } catch (err) {
        if (!stop) setState({ phase: 'error', message: err.message });
      }
    }
    if (sessionId) check(); else setState({ phase: 'error', message: 'The payment link is missing its session. Open the booking from My tickets.' });
    return () => { stop = true; };
  }, [bookingId, sessionId, cancelled, navigate]);

  if (state.phase === 'checking') return <Loading label="Checking your payment with the provider" />;
  return (
    <main className="page narrow" id="main">
      <div className={`state ${state.phase === 'refunded' ? 'state-empty' : 'state-error'}`} role="alert">
        {state.phase === 'cancelled' && (<><h1>Checkout cancelled</h1><p>No money was taken. Your seats are still held for a few minutes if you want to pay.</p></>)}
        {state.phase === 'failed' && (<><h1>Payment did not go through</h1><p>Nothing was charged. Your seats are still held, so you can try again.</p></>)}
        {state.phase === 'ended' && (<><h1>Seat hold ended</h1><p>{state.booking.failureReason || 'This booking is no longer active.'}</p></>)}
        {state.phase === 'refunded' && (<><h1>Payment refunded</h1><p>{state.booking.failureReason}</p></>)}
        {state.phase === 'error' && (<><h1>We could not check this payment</h1><p>{state.message}</p></>)}
        <div className="actions">
          {(state.phase === 'cancelled' || state.phase === 'failed') && <Link className="btn primary" to={`/bookings/${bookingId}/checkout`}>Back to payment</Link>}
          {state.booking && state.booking.show && <Link className="btn ghost" to={`/shows/${state.booking.show._id}`}>Pick different seats</Link>}
          <Link className="btn ghost" to="/me/tickets">My tickets</Link>
        </div>
      </div>
    </main>
  );
}
