export const istToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function dayParts(dateStr) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  return {
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }),
    day: d.getUTCDate(),
    month: d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' }),
  };
}

export const longDate = (dateStr) =>
  new Date(`${dateStr}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

export function time12(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const rupeesWhole = (r) => `₹${Number(r).toLocaleString('en-IN')}`;

export const runtime = (min) => `${Math.floor(min / 60)}h ${min % 60}m`;

export function seatLabel(n, columns = 12) {
  const row = Math.floor((n - 1) / columns);
  let letters = '';
  let r = row;
  do { letters = String.fromCharCode(65 + (r % 26)) + letters; r = Math.floor(r / 26) - 1; } while (r >= 0);
  return `${letters}${((n - 1) % columns) + 1}`;
}

export const rowLetter = (rowIndex) => seatLabel(rowIndex * 12 + 1).replace(/\d+$/, '');
