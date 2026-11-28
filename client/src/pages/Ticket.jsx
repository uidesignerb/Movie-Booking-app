import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { longDate, rupees, runtime, time12 } from '../format.js';
import PriceBreakdown from '../components/PriceBreakdown.jsx';
import { ErrorState, Loading } from '../components/States.jsx';

function icsFor(b) {
  const start = new Date(b.show.startsAt);
  const end = new Date(start.getTime() + (b.show.movie.duration || 150) * 60000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Reelbay demo//EN', 'BEGIN:VEVENT',
    `UID:${b._id}@reelbay`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${b.show.movie.title} (${b.seatLabels.join(' ')})`,
    `LOCATION:${b.show.theatre.name}\\, ${b.show.theatre.address.replace(/,/g, '\\,')}`,
    `DESCRIPTION:Booking ${b.reference}. Seats ${b.seatLabels.join(' ')}.`,
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
}

// A small decorative barcode derived from the booking reference (not a scannable code).
function Barcode({ text }) {
  const bars = [];
  let x = 0;
  for (const ch of `${text}${text}`) {
    const c = ch.charCodeAt(0);
    for (let i = 0; i < 3; i += 1) {
      const w = ((c >> i) & 1) + 1;
      bars.push(<rect key={x} x={x} y="0" width={w} height="44" />);
      x += w + 1 + ((c >> (i + 3)) & 1);
    }
  }
  return <svg className="barcode" viewBox={`0 0 ${x} 44`} preserveAspectRatio="none" aria-hidden="true">{bars}</svg>;
}

export default function Ticket() {
  const { bookingId } = useParams();
  const [params] = useSearchParams();
  const booking = useAsync(() => api(`/api/bookings/${bookingId}`), [bookingId]);
  if (booking.loading) return <Loading label="Loading your ticket" />;
  if (booking.error) return <main className="page narrow"><ErrorState error={booking.error} onRetry={booking.reload} /></main>;
  const b = booking.data;
  if (b.status !== 'confirmed') {
    return (
      <main className="page narrow"><div className="state state-error" role="alert"><h1>This booking is not confirmed</h1>
        <p>Status: {b.status}. {b.failureReason}</p>
        {b.status === 'pending' && <Link className="btn primary" to={`/bookings/${b._id}/checkout`}>Finish payment</Link>}
      </div></main>
    );
  }
  const s = b.show;
  return (
    <main className="page narrow" id="main">
      <ol className="steps" aria-label="Booking progress"><li className="done">Seats</li><li className="done">Review and pay</li><li className="current" aria-current="step">Ticket</li></ol>
      {params.get('new') && <p className="confirm-line" role="status">You are going to the movies. Your booking is confirmed.</p>}
      <article className="ticket" aria-labelledby="ticket-title">
        <div className="ticket-main" style={{ '--tint': (s.movie.palette && s.movie.palette[0]) || '#2A1B3D', '--accent': (s.movie.palette && s.movie.palette[1]) || '#F2A900' }}>
          <p className="ticket-cinema">{s.theatre.name}</p>
          <h1 id="ticket-title">{s.movie.title}</h1>
          <dl className="ticket-facts">
            <div><dt>Date</dt><dd>{longDate(s.date)}</dd></div>
            <div><dt>Time</dt><dd>{time12(s.time)}</dd></div>
            <div><dt>Seats</dt><dd className="big">{b.seatLabels.join(', ')}</dd></div>
            <div><dt>Screen</dt><dd>{s.format}, {s.movie.language}, {runtime(s.movie.duration)}</dd></div>
          </dl>
          <p className="ticket-address">{s.theatre.address}</p>
        </div>
        <div className="ticket-stub">
          <p className="ref-label">Booking</p>
          <p className="ref">{b.reference}</p>
          <Barcode text={b.reference} />
          <p className="paid">Paid {rupees(b.pricing.total)}</p>
          <p className="txn">{b.paymentProvider === 'simulated' ? 'Simulated payment' : 'Stripe test payment'}<br /><span>{b.transactionId}</span></p>
        </div>
      </article>
      <div className="actions ticket-actions">
        <a className="btn" href={icsFor(b)} download={`reelbay-${b.reference}.ics`}>Add to calendar</a>
        <button type="button" className="btn ghost" onClick={() => window.print()}>Print ticket</button>
        <Link className="btn ghost" to="/me/tickets">All my tickets</Link>
      </div>
      <section className="ticket-more">
        <h2>Before you go</h2>
        <ul>
          <li>Show the booking code <strong>{b.reference}</strong> at the entrance. Arrive 15 minutes early.</li>
          <li>Seats {b.seatLabels.join(', ')} are reserved only for you; nobody else can book them.</li>
        </ul>
        <details><summary>Price details</summary><PriceBreakdown pricing={b.pricing} seatCount={b.seats.length} /></details>
      </section>
    </main>
  );
}
