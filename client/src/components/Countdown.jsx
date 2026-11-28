import { useEffect, useState } from 'react';

export default function Countdown({ until, onExpire }) {
  const [left, setLeft] = useState(() => new Date(until).getTime() - Date.now());
  useEffect(() => {
    const t = setInterval(() => {
      const ms = new Date(until).getTime() - Date.now();
      setLeft(ms);
      if (ms <= 0) { clearInterval(t); if (onExpire) onExpire(); }
    }, 1000);
    return () => clearInterval(t);
  }, [until, onExpire]);
  const s = Math.max(0, Math.floor(left / 1000));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return (
    <p className={`countdown ${s < 120 ? 'low' : ''}`}>
      <span aria-hidden="true">{mm}:{ss}</span>
      <span className="sr-only" aria-live={s % 60 === 0 ? 'polite' : 'off'}>{Math.ceil(s / 60)} minutes left to pay</span>
      <span className="cd-label"> left to pay before these seats are released</span>
    </p>
  );
}
