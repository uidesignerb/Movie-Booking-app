import { Link } from 'react-router-dom';
import { rupeesWhole, runtime } from '../format.js';

export default function MovieCard({ movie, date }) {
  const to = `/movies/${movie._id}${date ? `?date=${date}` : ''}`;
  let status = null;
  if (movie.isUpcoming) status = <span className="tag upcoming">Opens {new Date(movie.releaseDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>;
  else if (movie.soldOut) status = <span className="tag sold">Sold out</span>;
  else if (!movie.showsAvailable) status = <span className="tag muted">No shows yet</span>;
  return (
    <article className="movie-card">
      <Link to={to} className="card-link">
        <div className="poster-frame">
          <img src={movie.poster} alt="" loading="lazy" width="400" height="600" onError={(e) => { e.currentTarget.src = '/posters/placeholder.svg'; }} />
          {status}
        </div>
        <h3>{movie.title}</h3>
        <p className="meta">{movie.language}, {movie.genre.join(' / ')}</p>
        <p className="meta">
          {runtime(movie.duration)} <span className="cert">{movie.certificate}</span>
          {movie.fromPrice ? <span className="from">from {rupeesWhole(movie.fromPrice)}</span> : null}
        </p>
      </Link>
    </article>
  );
}
