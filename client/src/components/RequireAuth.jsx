import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Loading } from './States.jsx';

export default function RequireAuth({ children, admin = false }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Loading label="Checking your session" />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (admin && !user.isAdmin) {
    return (
      <main className="page narrow">
        <div className="state state-error" role="alert"><h2>Admins only</h2><p>Your account can browse, book and list theatres, but not open the admin area. The server refuses admin actions from this account too.</p></div>
      </main>
    );
  }
  return children;
}
