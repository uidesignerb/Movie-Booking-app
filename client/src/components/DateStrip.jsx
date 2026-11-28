import { addDays, dayParts, istToday } from '../format.js';

// Seven bookable days as a single-select radio group (arrow keys move, like native radios).
export default function DateStrip({ value, onChange, days = 7, label = 'Show date' }) {
  const today = istToday();
  const dates = Array.from({ length: days }, (_, i) => addDays(today, i));
  return (
    <fieldset className="date-strip">
      <legend className="sr-only">{label}</legend>
      {dates.map((d, i) => {
        const p = dayParts(d);
        return (
          <label key={d} className={`date-chip ${value === d ? 'on' : ''}`}>
            <input type="radio" name="show-date" value={d} checked={value === d} onChange={() => onChange(d)} />
            <span className="wd">{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : p.weekday}</span>
            <span className="dn">{p.day}</span>
            <span className="mo">{p.month}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
