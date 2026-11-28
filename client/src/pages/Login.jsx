import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export function DemoButtons({ next, compact = false }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  async function go(role, dest) {
    setBusy(role);
    setError(null);
    try {
      signIn(await api('/api/demo/login', { method: 'POST', body: { role } }));
      navigate(next || dest);
    } catch (err) { setError(err.message); setBusy(null); }
  }
  return (
    <div className={`demo-buttons ${compact ? 'compact' : ''}`}>
      <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => go('viewer', '/')}>{busy === 'viewer' ? 'Signing in…' : 'Continue as demo moviegoer'}</button>
      <button type="button" className="btn ghost" disabled={Boolean(busy)} onClick={() => go('partner', '/partner')}>{busy === 'partner' ? 'Signing in…' : 'Demo theatre partner'}</button>
      <button type="button" className="btn ghost" disabled={Boolean(busy)} onClick={() => go('admin', '/admin')}>{busy === 'admin' ? 'Signing in…' : 'Demo admin'}</button>
      {error && <p className="notice error" role="alert">{error}</p>}
    </div>
  );
}

export default function Login({ mode = 'login' }) {
  const [params] = useSearchParams();
  const next = params.get('next') || '';
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = register ? form : { email: form.email, password: form.password };
      signIn(await api(`/api/users/${register ? 'register' : 'login'}`, { method: 'POST', body }));
      navigate(next || '/');
    } catch (err) { setError(err.message); setBusy(false); }
  }

  const field = (k, label, type, auto) => (
    <label className="field">{label}
      <input type={type} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} required autoComplete={auto} minLength={k === 'password' && register ? 8 : undefined} />
    </label>
  );

  return (
    <main className="page narrow auth-page" id="main">
      <h1 className="page-title">{register ? 'Create an account' : 'Sign in'}</h1>
      {params.get('reason') === 'book' && <p className="notice info">Sign in to hold your seats. Your seat pick is saved.</p>}
      <section className="auth-demo" aria-labelledby="demo-h">
        <h2 id="demo-h">Try it without an account</h2>
        <p>These fictional demo accounts need no email or password.</p>
        <DemoButtons next={next} />
      </section>
      <form className="card-form" onSubmit={submit}>
        {register && field('name', 'Your name', 'text', 'name')}
        {field('email', 'Email', 'email', 'email')}
        {field('password', register ? 'Password (8 or more characters)' : 'Password', 'password', register ? 'new-password' : 'current-password')}
        {error && <p className="notice error" role="alert">{error}</p>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
        <p className="switch">{register ? <>Already have an account? <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></> : <>New here? <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></>}</p>
      </form>
    </main>
  );
}
