import { Link } from 'react-router-dom';

export function Loading({ label = 'Loading' }) {
  return (
    <div className="state state-loading" role="status" aria-live="polite">
      <span className="reel" aria-hidden="true" />
      <p>{label}…</p>
    </div>
  );
}

export function SkeletonGrid({ count = 8 }) {
  return (
    <div className="movie-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="movie-card skeleton"><div className="poster-frame" /><div className="sk-line" /><div className="sk-line short" /></div>
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'That did not load' }) {
  return (
    <div className="state state-error" role="alert">
      <h2>{title}</h2>
      <p>{error && error.message ? error.message : 'Check your connection and try again.'}</p>
      {onRetry && <button className="btn" type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="state state-empty">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function NotFound() {
  return (
    <main className="page narrow">
      <Empty title="This page is not showing" action={<Link className="btn" to="/">Browse movies</Link>}>
        The link may be old, or the show has finished.
      </Empty>
    </main>
  );
}
