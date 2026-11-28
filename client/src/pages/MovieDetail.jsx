import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { istToday, longDate, rupeesWhole, runtime, time12 } from '../format.js';
import DateStrip from '../components/DateStrip.jsx';
import { Empty, ErrorState, Loading } from '../components/States.jsx';

export default function MovieDetail() {
  const { movieId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const date = params.get('date') || istToday();
  const theatre = params.get('theatre') || '';
  const movie = useAsync(() => api(`/api/movies/${movieId}`), [movieId]);
  // Changing the date only reloads the showtimes, not the whole page (Lecture 10 homework).
  const shows = useAsync(() => api(`/api/shows?movie=${movieId}&date=${date}${theatre ? `&theatre=${theatre}` : ''}`), [movieId, date, theatre]);
  const theatres = useAsync(() => api('/api/theatres'), []);

  if (movie.loading) return <Loading label="Loading movie" />;
  if (movie.error) return <main className="page narrow"><ErrorState error={movie.error} onRetry={movie.reload} title="Movie not found" /></main>;
  const m = movie.data;
  const upcoming = new Date(m.releaseDate) > new Date();

  return (
    <main className="page" id="main">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Movies</Link><span aria-hidden="true">/</span><span>{m.title}</span></nav>
      <section className="movie-hero" style={{ '--tint': (m.palette && m.palette[0]) || '#2A1B3D' }}>
        <img className="movie-hero-poster" src={m.poster} alt={`${m.title} poster`} width="400" height="600" onError={(e) => { e.currentTarget.src = '/posters/placeholder.svg'; }} />
        <div className="movie-hero-info">
          <h1>{m.title}</h1>
          <p className="facts">
            <span>{m.language}</span><span>{m.genre.join(' / ')}</span><span>{runtime(m.duration)}</span><span className="cert">{m.certificate}</span>
          </p>
          <p className="synopsis">{m.description}</p>
          <p className="release">{upcoming ? 'Opens' : 'Released'} {new Date(m.releaseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        </div>
      </section>

      {upcoming ? (
        <Empty title="Tickets open closer to release">Shows for this film have not been scheduled yet. Check back after theatres add them.</Empty>
      ) : (
        <section className="showtimes" aria-labelledby="st-title">
          <div className="showtimes-head">
            <h2 id="st-title">Showtimes</h2>
            <label className="inline-select">Theatre
              <select value={theatre} onChange={(e) => { const n = new URLSearchParams(params); if (e.target.value) n.set('theatre', e.target.value); else n.delete('theatre'); setParams(n, { replace: true }); }}>
                <option value="">All theatres</option>
                {(theatres.data || []).map((t) => <option key={t._id} value={t._id}>{t.name}, {t.city}</option>)}
              </select>
            </label>
          </div>
          <DateStrip value={date} onChange={(d) => { const n = new URLSearchParams(params); n.set('date', d); setParams(n, { replace: true }); }} />
          <p className="date-line">{longDate(date)}</p>
          {shows.loading && <Loading label="Finding shows" />}
          {shows.error && <ErrorState error={shows.error} onRetry={shows.reload} title="Showtimes did not load" />}
          {shows.data && shows.data.length === 0 && <Empty title="No shows on this date">Pick another day above{theatre ? ' or choose All theatres' : ''}.</Empty>}
          {shows.data && shows.data.length > 0 && (
            <ul className="theatre-list">
              {shows.data.map(({ theatre: t, shows: list }) => (
                <li key={t._id} className="theatre-row">
                  <div className="theatre-info">
                    <h3>{t.name}</h3>
                    <p>{t.address}</p>
                    {t.amenities && t.amenities.length > 0 && <p className="amenities">{t.amenities.join(', ')}</p>}
                  </div>
                  <ul className="times" aria-label={`Showtimes at ${t.name}`}>
                    {list.map((s) => {
                      const few = !s.soldOut && s.seatsLeft <= Math.max(10, s.totalSeats * 0.15);
                      const disabled = s.soldOut || s.started;
                      return (
                        <li key={s._id}>
                          <button
                            type="button"
                            className={`time-pill ${s.soldOut ? 'sold' : few ? 'few' : 'open'}`}
                            disabled={disabled}
                            onClick={() => navigate(`/shows/${s._id}`)}
                            aria-label={`${time12(s.time)}, ${s.format}, ${rupeesWhole(s.ticketPrice)}, ${s.soldOut ? 'sold out' : s.started ? 'already started' : `${s.seatsLeft} seats left`}`}
                          >
                            <span className="t">{time12(s.time)}</span>
                            <span className="sub">{s.soldOut ? 'Sold out' : s.started ? 'Started' : few ? `${s.seatsLeft} left` : rupeesWhole(s.ticketPrice)}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
