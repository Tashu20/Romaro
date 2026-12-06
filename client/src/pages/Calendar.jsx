import { useState } from 'react';
import { day } from '../lib.jsx';

const key = (d) => new Date(d).toDateString();
const monthStart = (d) => new Date(new Date(d).getFullYear(), new Date(d).getMonth(), 1);

// Month view: only days with a departure that still has seats can be picked.
export default function Calendar({ departures, selected, onSelect }) {
  const [month, setMonth] = useState(() => monthStart(departures[0]?.date || Date.now()));
  if (!departures.length) return <p className="muted">No upcoming dates.</p>;
  const first = monthStart(departures[0].date);
  const last = monthStart(departures[departures.length - 1].date);
  const move = (n) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const chosen = departures.find((d) => d._id === selected);
  return (
    <div className="calendar">
      <div className="between">
        <button type="button" onClick={() => move(-1)} disabled={month <= first} aria-label="Previous month">‹</button>
        <b>{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</b>
        <button type="button" onClick={() => move(1)} disabled={month >= last} aria-label="Next month">›</button>
      </div>
      <div className="week">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => <span key={w} className="muted">{w}</span>)}
        {Array.from({ length: month.getDay() }, (_, i) => <span key={`blank${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
          const open = departures.find((d) => key(d.date) === key(date) && d.seats > d.booked);
          return (
            <button type="button" key={i} disabled={!open} onClick={() => onSelect(open._id)}
              className={open ? (open._id === selected ? 'open on' : 'open') : ''}
              aria-label={open ? `${day(date)}, ${open.seats - open.booked} seats left` : `${day(date)}, no departure`}
              aria-pressed={open ? open._id === selected : undefined}>{i + 1}</button>
          );
        })}
      </div>
      <p className="muted">{chosen ? `${day(chosen.date)}: ${chosen.seats - chosen.booked} seats left` : 'Highlighted days are open for booking.'}</p>
    </div>
  );
}
