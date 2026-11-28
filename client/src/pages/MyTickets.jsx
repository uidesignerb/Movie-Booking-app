import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { longDate, rupees, time12 } from '../format.js';
import { Empty, ErrorState, Loading } from '../components/States.jsx';

export default function MyTickets() {
  const list = useAsync(() => api('/api/bookings'), []);
  return (
    <main className="page narrow" id="main">
      <h1 className="page-title">My tickets</h1>
      {list.loading && <Loading label="Loading tickets" />}
      {list.error && <ErrorState error={list.error} onRetry={list.reload} />}
      {list.data && list.data.length === 0 && <Empty title="No tickets yet" action={<Link className="btn primary" to="/">Find a movie</Link>}>Book a show and your tickets will appear here.</Empty>}
      {list.data && list.data.length > 0 && (
        <ul className="ticket-list">
          {list.data.map((b) => (
            <li key={b._id} className={`ticket-item ${b.status}`}>
              <img src={b.show.movie.poster} alt="" width="60" height="90" onError={(e) => { e.currentTarget.src = '/posters/placeholder.svg'; }} />
              <div>
                <h2>{b.show.movie.title}</h2>
                <p>{b.show.theatre.name}, {longDate(b.show.date)}, {time12(b.show.time)}</p>
                <p>Seats {b.seatLabels.join(', ')}. {rupees(b.pricing.total)}.</p>
              </div>
              <div className="ticket-item-action">
                {b.status === 'confirmed' && <Link className="btn small" to={`/bookings/${b._id}`}>Open ticket</Link>}
                {b.status === 'pending' && <Link className="btn small primary" to={`/bookings/${b._id}/checkout`}>Finish payment</Link>}
                {b.status === 'refunded' && <span className="tag muted">Refunded</span>}
                {b.status !== 'confirmed' && b.status !== 'refunded' && b.status !== 'pending' && <span className="tag muted">{b.status}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
