import { useState } from 'react';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { rupees } from '../format.js';
import { ErrorState, Loading } from '../components/States.jsx';
import { useAuth } from '../auth.jsx';

const blank = { title: '', description: '', duration: 120, genre: 'Drama', language: 'Hindi', releaseDate: new Date().toISOString().slice(0, 10), poster: '/posters/placeholder.svg', certificate: 'UA' };

function MovieForm({ initial, onSaved, onCancel, genres }) {
  const [f, setF] = useState(initial ? { ...initial, genre: initial.genre.join(', '), releaseDate: initial.releaseDate.slice(0, 10) } : blank);
  const [msg, setMsg] = useState(null);
  async function submit(e) {
    e.preventDefault();
    setMsg(null);
    const body = { title: f.title, description: f.description, duration: Number(f.duration), genre: f.genre.split(',').map((x) => x.trim()).filter(Boolean), language: f.language, releaseDate: f.releaseDate, poster: f.poster, certificate: f.certificate };
    try {
      if (initial) await api(`/api/movies/${initial._id}`, { method: 'PUT', body });
      else await api('/api/movies', { method: 'POST', body });
      onSaved(initial ? 'Movie updated.' : 'Movie added.');
    } catch (err) { setMsg(err.message); }
  }
  const inp = (k, label, type = 'text', extra = {}) => <label className="field">{label}<input type={type} value={f[k]} required onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /></label>;
  return (
    <form className="card-form" onSubmit={submit} aria-label={initial ? 'Edit movie' : 'Add movie'}>
      <h3>{initial ? `Edit ${initial.title}` : 'Add a movie'}</h3>
      <div className="grid-2">{inp('title', 'Title')}{inp('language', 'Language')}</div>
      <label className="field">Description<textarea rows="3" required minLength="10" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <div className="grid-3">
        {inp('duration', 'Minutes', 'number', { min: 1, max: 600 })}
        {inp('releaseDate', 'Release date', 'date')}
        <label className="field">Certificate<select value={f.certificate} onChange={(e) => setF({ ...f, certificate: e.target.value })}>{['U', 'UA', 'UA13+', 'A'].map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <label className="field">Genres (comma separated, from: {genres.join(', ')})<input value={f.genre} required onChange={(e) => setF({ ...f, genre: e.target.value })} /></label>
      {inp('poster', 'Poster URL (https:// or /posters/...)')}
      {msg && <p className="notice error" role="alert">{msg}</p>}
      <div className="actions"><button className="btn primary">{initial ? 'Save changes' : 'Add movie'}</button>{onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}</div>
    </form>
  );
}

export default function Admin() {
  const { user } = useAuth();
  const stats = useAsync(() => api('/api/admin/stats'), []);
  const theatres = useAsync(() => api('/api/admin/theatres'), []);
  const movies = useAsync(() => Promise.all([api('/api/movies'), api('/api/movies/meta')]), []);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState(null);

  async function setStatus(t, status) {
    setMsg(null);
    try { await api(`/api/admin/theatres/${t._id}/status`, { method: 'PATCH', body: { status } }); setMsg({ k: 'ok', t: `${t.name} is now ${status}.` }); theatres.reload(); stats.reload(); }
    catch (err) { setMsg({ k: 'error', t: err.message }); }
  }
  async function del(m) {
    setMsg(null);
    try { await api(`/api/movies/${m._id}`, { method: 'DELETE' }); setMsg({ k: 'ok', t: `${m.title} deleted.` }); movies.reload(); }
    catch (err) { setMsg({ k: 'error', t: err.message }); }
  }
  const saved = (t) => { setEditing(null); setMsg({ k: 'ok', t }); movies.reload(); stats.reload(); };

  return (
    <main className="page" id="main">
      <h1 className="page-title">Admin</h1>
      {user.isDemo && <p className="notice info">You are the demo admin. You can approve or block theatre requests and add your own movies. Sample movies and cinemas are protected so the next reviewer sees the same data.</p>}
      {stats.data && (
        <dl className="stat-row">
          <div><dt>Movies</dt><dd>{stats.data.movies}</dd></div>
          <div><dt>Live theatres</dt><dd>{stats.data.theatres}</dd></div>
          <div><dt>Requests waiting</dt><dd>{stats.data.pendingTheatres}</dd></div>
          <div><dt>Upcoming shows</dt><dd>{stats.data.upcomingShows}</dd></div>
          <div><dt>Paid bookings</dt><dd>{stats.data.confirmedBookings}</dd></div>
          <div><dt>Test revenue</dt><dd>{rupees(stats.data.revenuePaise)}</dd></div>
        </dl>
      )}
      {msg && <p className={`notice ${msg.k}`} role="status">{msg.t}</p>}

      <section aria-labelledby="req-h" className="admin-section">
        <h2 id="req-h">Theatre requests</h2>
        {theatres.loading && <Loading />}
        {theatres.error && <ErrorState error={theatres.error} onRetry={theatres.reload} />}
        {theatres.data && (
          <div className="table-wrap"><table className="data-table">
            <caption className="sr-only">All theatres and their status</caption>
            <thead><tr><th scope="col">Theatre</th><th scope="col">Owner</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{theatres.data.map((t) => (
              <tr key={t._id}>
                <td><strong>{t.name}</strong><br /><span className="muted">{t.city}</span></td>
                <td>{t.owner ? t.owner.name : 'Unknown'}</td>
                <td><span className={`status-pill ${t.status}`}>{t.status}</span></td>
                <td className="row-actions">
                  {t.status !== 'approved' && <button type="button" className="btn small" onClick={() => setStatus(t, 'approved')}>Approve</button>}
                  {t.status !== 'blocked' && <button type="button" className="btn ghost small" onClick={() => setStatus(t, 'blocked')}>Block</button>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>

      <section aria-labelledby="mov-h" className="admin-section">
        <h2 id="mov-h">Movies</h2>
        {movies.data && !editing && <MovieForm genres={movies.data[1].genres} onSaved={saved} />}
        {movies.data && editing && <MovieForm key={editing._id} initial={editing} genres={movies.data[1].genres} onSaved={saved} onCancel={() => setEditing(null)} />}
        {movies.loading && <Loading />}
        {movies.error && <ErrorState error={movies.error} onRetry={movies.reload} />}
        {movies.data && (
          <div className="table-wrap"><table className="data-table">
            <caption className="sr-only">Movies</caption>
            <thead><tr><th scope="col">Title</th><th scope="col">Language</th><th scope="col">Release</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{movies.data[0].map((m) => (
              <tr key={m._id}>
                <td><strong>{m.title}</strong>{m.isSeed && <span className="muted"> (sample)</span>}</td>
                <td>{m.language}</td>
                <td>{new Date(m.releaseDate).toLocaleDateString('en-IN')}</td>
                <td className="row-actions"><button type="button" className="btn ghost small" onClick={() => setEditing(m)}>Edit</button><button type="button" className="btn ghost small" onClick={() => del(m)}>Delete</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </main>
  );
}
