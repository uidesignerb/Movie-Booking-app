import { useState } from 'react';
import { api } from '../api.js';
import { useAsync } from '../useAsync.js';
import { addDays, istToday, longDate, rupeesWhole, time12 } from '../format.js';
import { Empty, ErrorState, Loading } from '../components/States.jsx';

const STATUS = { pending: 'Waiting for admin approval', approved: 'Approved, you can add shows', blocked: 'Blocked by an admin' };

function TheatreForm({ onDone }) {
  const [f, setF] = useState({ name: '', address: '', city: '', phone: '', email: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try { await api('/api/theatres', { method: 'POST', body: f }); setF({ name: '', address: '', city: '', phone: '', email: '' }); setMsg({ k: 'ok', t: 'Request sent. An admin will review it.' }); onDone(); }
    catch (err) { setMsg({ k: 'error', t: err.message }); }
    finally { setBusy(false); }
  }
  const input = (k, label, type = 'text') => <label className="field">{label}<input type={type} value={f[k]} required onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <form className="card-form" onSubmit={submit} aria-labelledby="apply-h">
      <h2 id="apply-h">List a theatre</h2>
      <p className="muted">Use fictional details. New theatres stay hidden until an admin approves them.</p>
      <div className="grid-2">{input('name', 'Theatre name')}{input('city', 'City')}</div>
      {input('address', 'Address')}
      <div className="grid-2">{input('phone', 'Phone', 'tel')}{input('email', 'Contact email', 'email')}</div>
      {msg && <p className={`notice ${msg.k}`} role="status">{msg.t}</p>}
      <button className="btn primary" disabled={busy}>{busy ? 'Sending…' : 'Send for approval'}</button>
    </form>
  );
}

function Shows({ theatre }) {
  const shows = useAsync(() => api(`/api/theatres/${theatre._id}/shows`), [theatre._id]);
  const movies = useAsync(() => api('/api/movies'), []);
  const [f, setF] = useState({ name: 'Evening', date: addDays(istToday(), 1), time: '18:30', movie: '', ticketPrice: 250, totalSeats: 96 });
  const [msg, setMsg] = useState(null);
  async function add(e) {
    e.preventDefault();
    setMsg(null);
    try { await api(`/api/theatres/${theatre._id}/shows`, { method: 'POST', body: { ...f, ticketPrice: Number(f.ticketPrice), totalSeats: Number(f.totalSeats) } }); setMsg({ k: 'ok', t: 'Show added. It is now bookable.' }); shows.reload(); }
    catch (err) { setMsg({ k: 'error', t: err.message }); }
  }
  async function remove(id) {
    setMsg(null);
    try { await api(`/api/theatres/${theatre._id}/shows/${id}`, { method: 'DELETE' }); shows.reload(); }
    catch (err) { setMsg({ k: 'error', t: err.message }); }
  }
  const nowShowing = (movies.data || []).filter((m) => !m.isUpcoming || new Date(m.releaseDate) <= new Date(`${f.date}T23:59:00+05:30`));
  return (
    <div className="shows-admin">
      <form className="inline-form" onSubmit={add} aria-label={`Add a show at ${theatre.name}`}>
        <label className="field">Movie<select required value={f.movie} onChange={(e) => setF({ ...f, movie: e.target.value })}><option value="">Choose</option>{nowShowing.map((m) => <option key={m._id} value={m._id}>{m.title}</option>)}</select></label>
        <label className="field">Name<input value={f.name} required onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field">Date<input type="date" min={istToday()} value={f.date} required onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
        <label className="field">Time<input type="time" value={f.time} required onChange={(e) => setF({ ...f, time: e.target.value })} /></label>
        <label className="field">Ticket price (₹)<input type="number" min="50" max="5000" value={f.ticketPrice} required onChange={(e) => setF({ ...f, ticketPrice: e.target.value })} /></label>
        <label className="field">Seats<select value={f.totalSeats} onChange={(e) => setF({ ...f, totalSeats: e.target.value })}>{[48, 72, 96, 120, 144].map((n) => <option key={n} value={n}>{n} ({n / 12} rows)</option>)}</select></label>
        <button className="btn primary">Add show</button>
      </form>
      {msg && <p className={`notice ${msg.k}`} role="status">{msg.t}</p>}
      {shows.loading && <Loading label="Loading shows" />}
      {shows.error && <ErrorState error={shows.error} onRetry={shows.reload} />}
      {shows.data && shows.data.length === 0 && <p className="muted">No shows yet. Add the first one above.</p>}
      {shows.data && shows.data.length > 0 && (
        <div className="table-wrap"><table className="data-table">
          <caption className="sr-only">Shows at {theatre.name}</caption>
          <thead><tr><th scope="col">When</th><th scope="col">Movie</th><th scope="col">Price</th><th scope="col">Booked</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{shows.data.slice(0, 40).map((s) => (
            <tr key={s._id}><td>{longDate(s.date)}, {time12(s.time)}</td><td>{s.movie ? s.movie.title : 'Removed movie'}</td><td>{rupeesWhole(s.ticketPrice)}</td><td>{s.bookedSeats.length}/{s.totalSeats}</td>
              <td>{!s.isSeed && <button type="button" className="btn ghost small" onClick={() => remove(s._id)}>Remove</button>}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

export default function Partner() {
  const mine = useAsync(() => api('/api/theatres/mine'), []);
  const [open, setOpen] = useState(null);
  return (
    <main className="page" id="main">
      <h1 className="page-title">Your theatres</h1>
      <p className="lede">Any account can list a theatre. Once an admin approves it you can schedule shows, and they appear for moviegoers straight away.</p>
      <div className="partner-layout">
        <section aria-labelledby="mine-h">
          <h2 id="mine-h" className="sr-only">Theatres you manage</h2>
          {mine.loading && <Loading label="Loading your theatres" />}
          {mine.error && <ErrorState error={mine.error} onRetry={mine.reload} />}
          {mine.data && mine.data.length === 0 && <Empty title="No theatres yet">Send a request with the form and an admin will review it.</Empty>}
          {mine.data && mine.data.map((t) => (
            <article key={t._id} className={`theatre-card ${t.status}`}>
              <header>
                <h3>{t.name}</h3>
                <span className={`status-pill ${t.status}`}>{STATUS[t.status]}</span>
              </header>
              <p>{t.address}, {t.city}</p>
              {t.status === 'approved' && (
                <button type="button" className="btn small" aria-expanded={open === t._id} onClick={() => setOpen(open === t._id ? null : t._id)}>{open === t._id ? 'Hide shows' : 'Manage shows'}</button>
              )}
              {open === t._id && <Shows theatre={t} />}
            </article>
          ))}
        </section>
        <TheatreForm onDone={mine.reload} />
      </div>
    </main>
  );
}
