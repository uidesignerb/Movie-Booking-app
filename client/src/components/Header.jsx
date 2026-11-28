import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function Header() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="site-header">
      <div className="bar">
        <Link to="/" className="brand" aria-label="Reelbay home">
          <svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><path d="M8 16h48v10a6 6 0 0 0 0 12v10H8V38a6 6 0 0 0 0-12z" fill="#F2A900" /><path d="M24 20v24M40 20v24" stroke="#2A1B3D" strokeWidth="3" strokeDasharray="3 4" /></svg>
          <span>Reelbay</span>
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>Movies</NavLink>
          {user && <NavLink to="/me/tickets">My tickets</NavLink>}
          {user && <NavLink to="/partner">Theatres</NavLink>}
          {user && user.isAdmin && <NavLink to="/admin">Admin</NavLink>}
          <NavLink to="/review">Reviewer guide</NavLink>
        </nav>
        <div className="account">
          {user ? (
            <>
              <span className="who" title={user.email}>{user.name}{user.isDemo ? ' (demo)' : ''}</span>
              <button type="button" className="btn ghost small" onClick={() => { signOut(); navigate('/'); }}>Sign out</button>
            </>
          ) : (
            <Link className="btn small" to="/login">Sign in</Link>
          )}
        </div>
      </div>
    </header>
  );
}
