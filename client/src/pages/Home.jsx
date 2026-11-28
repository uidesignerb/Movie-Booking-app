import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { istToday } from '../format.js';
import DateStrip from '../components/DateStrip.jsx';
import MovieCard from '../components/MovieCard.jsx';
import { Empty, ErrorState, SkeletonGrid } from '../components/States.jsx';
import { useAuth } from '../auth.jsx';

export default function Home() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const date = params.get('date') || istToday();
  const q = params.get('q') || '';
  const language = params.get('language') || '';
  const genre = params.get('genre') || '';
  const theatre = params.get('theatre') || '';

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  const meta = useAsync(() => Promise.all([api('/api/movies/meta'), api('/api/theatres')]), []);
  const qs = new URLSearchParams({ date, ...(q && { q }), ...(language && { language }), ...(genre && { genre }), ...(theatre && { theatre }) });
  const showing = useAsync(() => api(`/api/movies?${qs}`), [qs.toString()]);
  const upcoming = useAsync(() => api('/api/movies?status=upcoming'), []);
  const [genres, languages, theatres] = meta.data ? [meta.data[0].genres, meta.data[0].languages, meta.data[1]] : [[], [], []];
  const filtersOn = Boolean(q || language || genre || theatre);
  const theatreName = useMemo(() => (theatres.find((t) => t._id === theatre) || {}).name, [theatres, theatre]);

  return (
    <main className="page" id="main">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">Pick a night. Pick a seat. Done in three taps.</h1>
          <p>Every show below has live seat counts, the full price before you pay, and seats held for you while you check out. Browse freely; sign in only when you book.</p>
          {!user && <p className="hero-demo">Reviewing this project? <Link to="/review">Open the reviewer guide</Link> for one-click demo accounts.</p>}
        </div>
        <form className="finder" role="search" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="q" className="finder-label">Find a movie</label>
          <input id="q" type="search" placeholder="Try “tram” or “kite”" value={q} onChange={(e) => set('q', e.target.value)} autoComplete="off" />
          <DateStrip value={date} onChange={(d) => set('date', d === istToday() ? '' : d)} />
          <div className="filters">
            <label>Language
              <select value={language} onChange={(e) => set('language', e.target.value)}>
                <option value="">Any</option>
                {languages.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label>Genre
              <select value={genre} onChange={(e) => set('genre', e.target.value)}>
                <option value="">Any</option>
                {genres.map((g) => <option key={g}>{g}</option>)}
              </select>
            </label>
            <label>Theatre
              <select value={theatre} onChange={(e) => set('theatre', e.target.value)}>
                <option value="">Any theatre</option>
                {theatres.map((t) => <option key={t._id} value={t._id}>{t.name}, {t.city}</option>)}
              </select>
            </label>
            {filtersOn && <button type="button" className="btn ghost small" onClick={() => setParams(date !== istToday() ? { date } : {}, { replace: true })}>Clear filters</button>}
          </div>
        </form>
      </section>

      <section aria-labelledby="showing-title" className="listing">
        <h2 id="showing-title">Showing {date === istToday() ? 'today' : 'on this date'}{theatreName ? ` at ${theatreName}` : ''}</h2>
        {showing.loading && <SkeletonGrid />}
        {showing.error && <ErrorState error={showing.error} onRetry={showing.reload} title="Movies did not load" />}
        {showing.data && showing.data.length === 0 && (
          <Empty title="Nothing matches yet" action={filtersOn ? <button className="btn" type="button" onClick={() => setParams({}, { replace: true })}>Clear filters</button> : null}>
            {filtersOn ? 'No show fits all of these filters on this date. Try another day or remove a filter.' : 'No shows are scheduled for this date yet. Try another day.'}
          </Empty>
        )}
        {showing.data && showing.data.length > 0 && (
          <div className="movie-grid">{showing.data.map((m) => <MovieCard key={m._id} movie={m} date={date} />)}</div>
        )}
      </section>

      {upcoming.data && upcoming.data.length > 0 && (
        <section aria-labelledby="soon-title" className="listing soon">
          <h2 id="soon-title">Opening soon</h2>
          <div className="movie-grid">{upcoming.data.map((m) => <MovieCard key={m._id} movie={m} />)}</div>
        </section>
      )}
    </main>
  );
}
