import { useRef, useState } from 'react';
import { rowLetter, seatLabel } from '../format.js';

// Touch-friendly, keyboard-accessible seat map.
// Layout follows Lecture 11: 12 columns, rows = totalSeats / 12, seat n = row * 12 + col + 1.
// One tab stop for the whole map; arrow keys move between seats, Space/Enter toggles.
export default function SeatMap({ totalSeats, columns = 12, booked, held, selected, onToggle, max }) {
  const rows = Math.ceil(totalSeats / columns);
  const [focusSeat, setFocusSeat] = useState(1);
  const refs = useRef({});
  const bookedSet = new Set(booked);
  const heldSet = new Set(held);
  const selSet = new Set(selected);

  function move(n) {
    const next = Math.min(totalSeats, Math.max(1, n));
    setFocusSeat(next);
    const el = refs.current[next];
    if (el) el.focus();
  }

  function onKeyDown(e, n) {
    const map = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
    if (map[e.key] !== undefined) { e.preventDefault(); move(n + map[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); move(n - ((n - 1) % columns)); }
    else if (e.key === 'End') { e.preventDefault(); move(n - ((n - 1) % columns) + columns - 1); }
  }

  return (
    <div className="seatmap-wrap">
      <div className="screen" aria-hidden="true"><span>Screen this way</span></div>
      <div className="seatmap" role="group" aria-label={`Seat map, ${rows} rows of ${columns}. Use arrow keys to move and Space to select.`}>
        {Array.from({ length: rows }, (_, r) => (
          <div className="seat-row" key={r}>
            <span className="row-label" aria-hidden="true">{rowLetter(r)}</span>
            {Array.from({ length: columns }, (_, c) => {
              const n = r * columns + c + 1;
              if (n > totalSeats) return null;
              const isBooked = bookedSet.has(n);
              const isHeld = heldSet.has(n) && !selSet.has(n);
              const isSel = selSet.has(n);
              const unavailable = isBooked || isHeld;
              const atMax = !isSel && selected.length >= max;
              const state = isBooked ? 'booked' : isHeld ? 'held' : isSel ? 'selected' : 'free';
              return (
                <button
                  key={n}
                  ref={(el) => { refs.current[n] = el; }}
                  type="button"
                  className={`seat ${state} ${c === columns / 2 - 1 ? 'aisle' : ''}`}
                  tabIndex={n === focusSeat ? 0 : -1}
                  aria-pressed={isSel}
                  aria-disabled={unavailable || atMax}
                  aria-label={`Seat ${seatLabel(n, columns)}, ${isBooked ? 'booked' : isHeld ? 'being booked by someone else' : isSel ? 'selected' : 'available'}`}
                  onFocus={() => setFocusSeat(n)}
                  onKeyDown={(e) => onKeyDown(e, n)}
                  onClick={() => { if (!unavailable && !atMax) onToggle(n); }}
                >
                  <span aria-hidden="true">{c + 1}</span>
                </button>
              );
            })}
            <span className="row-label" aria-hidden="true">{rowLetter(r)}</span>
          </div>
        ))}
      </div>
      <ul className="legend" aria-label="Seat colours">
        <li><span className="seat free sample" /> Available</li>
        <li><span className="seat selected sample" /> Your pick</li>
        <li><span className="seat held sample" /> Someone is paying</li>
        <li><span className="seat booked sample" /> Booked</li>
      </ul>
    </div>
  );
}
