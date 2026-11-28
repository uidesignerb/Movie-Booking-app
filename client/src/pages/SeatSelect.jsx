import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { longDate, rupees, seatLabel, time12 } from '../format.js';
import SeatMap from '../components/SeatMap.jsx';
import { estimate } from '../components/PriceBreakdown.jsx';
import { ErrorState, Loading } from '../components/States.jsx';
import { useAuth } from '../auth.jsx';

const MAX = 8;
const keyFor = (id) => `reelbay.pick.${id}`;

export default function SeatSelect() {
  const { showId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const show = useAsync(() => api(`/api/shows/${showId}`), [showId]);
  const [selected, setSelected] = useState(() => { try { return JSON.parse(sessionStorage.getItem(keyFor(showId))) || []; } catch { return []; } });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  // Keep the seat map fresh while the page is open.
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') show.reload(); }, 20000);
    return () => clearInterval(t);
  }, [show.reload]);

  // Drop picks that became unavailable since the last refresh.
  useEffect(() => {
    if (!show.data) return;
    const gone = new Set([...show.data.bookedSeats, ...show.data.heldSeats]);
    setSelected((sel) => {
      const keep = sel.filter((s) => !gone.has(s));
      if (keep.length !== sel.length) setNotice({ kind: 'warn', text: `${sel.filter((s) => gone.has(s)).map((s) => seatLabel(s)).join(', ')} just went to someone else, so we removed them from your pick.` });
      return keep;
    });
  }, [show.data]);

  useEffect(() => { try { sessionStorage.setItem(keyFor(showId), JSON.stringify(selected)); } catch { /* ignore */ } }, [selected, showId]);

  if (show.loading && !show.data) return <Loading label="Loading seats" />;
  if (show.error && !show.data) return <main className="page narrow"><ErrorState error={show.error} onRetry={show.reload} title="This show is not available" /></main>;
  const s = show.data;
  const free = s.totalSeats - s.bookedSeats.length - s.heldSeats.length;
  const soldOut = s.bookedSeats.length >= s.totalSeats;
  const est = estimate(s.ticketPrice, selected.length);

  const toggle = (n) => {
    setNotice(null);
    setSelected((sel) => (sel.includes(n) ? sel.filter((x) => x !== n) : [...sel, n].sort((a, b) => a - b)));
  };

  async function hold() {
    if (!user) { navigate(`/login?next=${encodeURIComponent(`/shows/${showId}`)}&reason=book`); return; }
    setBusy(true);
    setNotice(null);
    try {
      const booking = await api('/api/bookings/hold', { method: 'POST', body: { showId, seats: selected } });
      sessionStorage.removeItem(keyFor(showId));
      navigate(`/bookings/${booking._id}/checkout`);
    } catch (err) {
      if (err.status === 409 && err.details && err.details.takenSeats) {
        const taken = err.details.takenSeats;
        setSelected((sel) => sel.filter((x) => !taken.includes(x)));
        setNotice({ kind: 'error', text: `Seat ${taken.map((t) => seatLabel(t)).join(', ')} was taken a moment ago. Pick another seat and try again.` });
        show.reload();
      } else {
        setNotice({ kind: 'error', text: err.message });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page seat-page" id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Movies</Link><span aria-hidden="true">/</span><Link to={`/movies/${s.movie._id}?date=${s.date}`}>{s.movie.title}</Link><span aria-hidden="true">/</span><span>Seats</span></nav>
      <header className="show-head">
        <h1>{s.movie.title}</h1>
        <p>{s.theatre.name}, {s.theatre.city}. {longDate(s.date)} at {time12(s.time)}. {s.format}, {rupees(s.ticketPrice * 100)} per seat.</p>
      </header>

      {s.started && <div className="banner error" role="alert">This show has already started, so booking is closed.</div>}
      {soldOut && <div className="banner sold" role="status"><strong>Sold out.</strong> Every seat for this show is booked. <Link to={`/movies/${s.movie._id}?date=${s.date}`}>See other showtimes</Link>.</div>}
      {!soldOut && !s.started && <p className="seat-count">{free} of {s.totalSeats} seats free. Pick up to {MAX}.</p>}

      <div className="seat-layout">
        <SeatMap totalSeats={s.totalSeats} columns={s.columns} booked={s.bookedSeats} held={s.heldSeats} selected={selected} onToggle={toggle} max={MAX} />
        <aside className="pick-summary" aria-live="polite">
          <h2>Your seats</h2>
          {selected.length === 0 ? <p className="muted">Tap a seat to add it. Tap again to remove it.</p> : <p className="picked">{selected.map((n) => seatLabel(n)).join(', ')}</p>}
          {selected.length > 0 && (
            <dl className="mini-price">
              <div><dt>{selected.length} × {rupees(est.ticketPrice)}</dt><dd>{rupees(est.subtotal)}</dd></div>
              <div><dt>Fee + GST</dt><dd>{rupees(est.convenienceFee + est.gst)}</dd></div>
              <div className="total"><dt>Total</dt><dd>{rupees(est.total)}</dd></div>
            </dl>
          )}
          {notice && <p className={`notice ${notice.kind}`} role="alert">{notice.text}</p>}
          <button type="button" className="btn primary block" disabled={!selected.length || busy || s.started || soldOut} onClick={hold}>
            {busy ? 'Holding seats…' : user ? `Hold ${selected.length || ''} seat${selected.length === 1 ? '' : 's'} and review` : 'Sign in to book these seats'}
          </button>
          <p className="fineprint">Seats are held for you for a few minutes while you pay. Nobody else can take them in that time.</p>
        </aside>
      </div>
    </main>
  );
}
