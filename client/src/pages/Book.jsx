import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { api, useFetch, useAuth, Loading, inr, day } from '../lib.jsx';
import { PriceTable } from './Checkout.jsx';

const dateStr = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const addDays = (value, n) => new Date(new Date(`${value}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

function People({ list, setList, noun }) {
  const edit = (i, key, value) => setList(list.map((t, n) => (n === i ? { ...t, [key]: value } : t)));
  return (
    <>
      <b>{noun}s</b>
      {list.map((t, i) => (
        <div className="inline" key={i}>
          <input required placeholder={`${noun} ${i + 1} full name`} value={t.name} onChange={(e) => edit(i, 'name', e.target.value)} />
          <input required type="number" min="1" max="100" placeholder="Age" className="age" value={t.age} onChange={(e) => edit(i, 'age', e.target.value)} />
          {list.length > 1 && <button type="button" className="link" onClick={() => setList(list.filter((_, n) => n !== i))}>Remove</button>}
        </div>
      ))}
      {list.length < 8 && <button type="button" className="link" onClick={() => setList([...list, { name: '', age: '' }])}>+ Add {noun.toLowerCase()}</button>}
    </>
  );
}

function CouponBox({ typed, setTyped, apply }) {
  return (
    <label>Coupon code
      <span className="inline"><input value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} placeholder="WELCOME10" /><button type="button" className="btn ghost" onClick={apply}>Apply</button></span>
    </label>
  );
}

// Shared page logic: live price, submit, error message.
function useQuote(url, body, ready) {
  const [price, setPrice] = useState(null);
  const [message, setMessage] = useState('');
  const key = JSON.stringify(body);
  useEffect(() => {
    if (!ready) return;
    api(url, { method: 'POST', body: JSON.parse(key) }).then((p) => { setPrice(p); setMessage(''); }).catch((e) => { setPrice(null); setMessage(e.message); });
  }, [url, key, ready]);
  return { price, message, setMessage };
}

export function Stay() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error } = useFetch(`/hotels/${id}`);
  const [guests, setGuests] = useState([{ name: user.name, age: '' }]);
  const [roomsChoice, setRooms] = useState(1);
  const [checkIn, setIn] = useState(dateStr(1));
  const [checkOut, setOut] = useState(dateStr(3));
  const [phone, setPhone] = useState(user.phone || '');
  const [typed, setTyped] = useState('');
  const [coupon, setCoupon] = useState('');
  const [busy, setBusy] = useState(false);
  const count = guests.length, least = Math.ceil(count / 3);
  const rooms = Math.min(Math.max(roomsChoice, least), count);
  const { price, message, setMessage } = useQuote('/bookings/stay/quote', { hotelId: id, checkIn, checkOut, count, rooms, coupon }, Boolean(checkIn && checkOut));
  if (!data) return <section className="wrap"><Loading error={error} /></section>;
  const h = data.hotel;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const b = await api('/bookings/stay', { method: 'POST', body: { hotelId: id, checkIn, checkOut, rooms, coupon, contactPhone: phone, travellers: guests.map((g) => ({ name: g.name, age: Number(g.age) })) } });
      navigate(`/bookings/${b._id}`);
    } catch (err) { setMessage(err.message); setBusy(false); }
  };
  return (
    <section className="wrap">
      <h1>Book a room</h1>
      <p className="muted"><Link to={`/hotels/${id}`}>{h.name}</Link> · {h.destination.name} · {inr(h.rate)} per room per night · check-in {h.checkIn}, check-out {h.checkOut}</p>
      <form className="split" onSubmit={submit}>
        <div className="panel">
          <div className="two">
            <label>Check-in<input type="date" required min={dateStr(1)} value={checkIn} onChange={(e) => { setIn(e.target.value); if (e.target.value && checkOut <= e.target.value) setOut(addDays(e.target.value, 1)); }} /></label>
            <label>Check-out<input type="date" required min={checkIn ? addDays(checkIn, 1) : dateStr(2)} value={checkOut} onChange={(e) => setOut(e.target.value)} /></label>
          </div>
          <People list={guests} setList={setGuests} noun="Guest" />
          <label>Rooms (up to 3 guests per room)
            <select value={rooms} onChange={(e) => setRooms(Number(e.target.value))}>
              {Array.from({ length: count - least + 1 }, (_, i) => least + i).map((n) => <option key={n} value={n}>{n} room{n > 1 ? 's' : ''}</option>)}
            </select>
          </label>
          <label>Contact phone<input required type="tel" pattern="\+?\d{10,13}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" /></label>
          <CouponBox typed={typed} setTyped={setTyped} apply={() => setCoupon(typed)} />
        </div>
        <aside className="panel sticky">
          <b>Price summary</b>
          {price && <p className="muted">{count} guest(s) · {rooms} room(s) · {day(checkIn)} to {day(checkOut)}</p>}
          <PriceTable price={price} label="Room charges" />
          {message && <p className="alert">{message}</p>}
          <button className="btn wide" disabled={busy || !price}>{busy ? 'Reserving…' : 'Continue to payment'}</button>
        </aside>
      </form>
    </section>
  );
}

export function Ride() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error } = useFetch('/destinations');
  const [mode, setMode] = useState(params.get('mode') || '');
  const [date, setDate] = useState(dateStr(7));
  const [origin, setOrigin] = useState('');
  const [people, setPeople] = useState([{ name: user.name, age: '' }]);
  const [phone, setPhone] = useState(user.phone || '');
  const [busy, setBusy] = useState(false);
  const dest = data?.find((d) => d._id === id);
  const chosen = mode || dest?.transport?.[0]?.mode || '';
  const { price, message, setMessage } = useQuote('/bookings/ride/quote', { destinationId: id, mode: chosen, date, count: people.length }, Boolean(chosen && date));
  if (!data) return <section className="wrap"><Loading error={error} /></section>;
  if (!dest) return <section className="wrap"><p className="alert">Destination not found. <Link to="/transport">Back to transport</Link></p></section>;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const b = await api('/bookings/ride', { method: 'POST', body: { destinationId: id, mode: chosen, date, origin, contactPhone: phone, travellers: people.map((g) => ({ name: g.name, age: Number(g.age) })) } });
      navigate(`/bookings/${b._id}`);
    } catch (err) { setMessage(err.message); setBusy(false); }
  };
  return (
    <section className="wrap">
      <h1>Book transport to {dest.name}</h1>
      <p className="muted">Return fare per person. Demo prices; no real tickets are issued.</p>
      <form className="split" onSubmit={submit}>
        <div className="panel">
          <label>Transport
            <select value={chosen} onChange={(e) => setMode(e.target.value)}>
              {dest.transport.map((t) => <option key={t.mode} value={t.mode}>{t.mode} ({inr(t.price)} per person)</option>)}
            </select>
          </label>
          <label>Travelling from<input required value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Your city" /></label>
          <label>Travel date<input type="date" required min={dateStr(1)} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <People list={people} setList={setPeople} noun="Passenger" />
          <label>Contact phone<input required type="tel" pattern="\+?\d{10,13}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" /></label>
        </div>
        <aside className="panel sticky">
          <b>Price summary</b>
          <PriceTable price={price} label="Fare" />
          {message && <p className="alert">{message}</p>}
          <button className="btn wide" disabled={busy || !price}>{busy ? 'Reserving…' : 'Continue to payment'}</button>
        </aside>
      </form>
    </section>
  );
}
