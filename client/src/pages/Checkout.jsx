import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { api, useFetch, useAuth, Loading, inr, day } from '../lib.jsx';

export function PriceTable({ price, label = 'Package' }) {
  if (!price) return null;
  return (
    <table className="price-table"><tbody>
      <tr><td>{label}</td><td>{inr(price.base)}</td></tr>
      {price.hotel > 0 && <tr><td>Hotel upgrade</td><td>{inr(price.hotel)}</td></tr>}
      {price.transport > 0 && <tr><td>Travel fare</td><td>{inr(price.transport)}</td></tr>}
      {price.discount > 0 && <tr><td>Discount</td><td>− {inr(price.discount)}</td></tr>}
      <tr><td>GST (5%)</td><td>{inr(price.tax)}</td></tr>
      <tr className="total"><td>Total</td><td>{inr(price.total)}</td></tr>
    </tbody></table>
  );
}

export default function Checkout() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data, error } = useFetch(`/packages/${id}`);
  const [travellers, setTravellers] = useState([{ name: user.name, age: '' }]);
  const [phone, setPhone] = useState(user.phone || '');
  const [hotelId, setHotel] = useState('');
  const [transport, setTransport] = useState('');
  const [typed, setTyped] = useState('');
  const [coupon, setCoupon] = useState('');
  const [price, setPrice] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const departureId = params.get('date');
  const count = travellers.length;

  useEffect(() => {
    api('/bookings/quote', { method: 'POST', body: { departureId, hotelId, transport, coupon, count } })
      .then((p) => { setPrice(p); setMessage(''); })
      .catch((e) => { setMessage(e.message); if (coupon) setCoupon(''); });
  }, [departureId, hotelId, transport, coupon, count]);

  if (!data) return <section className="wrap"><Loading error={error} /></section>;
  const departure = data.departures.find((d) => d._id === departureId);
  if (!departure) return <section className="wrap"><p className="alert">That date is not available. <Link to={`/packages/${id}`}>Choose another</Link></p></section>;

  const edit = (i, key, value) => setTravellers(travellers.map((t, n) => (n === i ? { ...t, [key]: value } : t)));
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      const booking = await api('/bookings', { method: 'POST', body: { departureId, hotelId, transport, coupon, travellers: travellers.map((t) => ({ name: t.name, age: Number(t.age) })), contactPhone: phone } });
      navigate(`/bookings/${booking._id}`);
    } catch (err) { setMessage(err.message); setBusy(false); }
  };

  return (
    <section className="wrap">
      <h1>Traveller details</h1>
      <p className="muted">{data.package.title} · departs {day(departure.date)}</p>
      <form className="split" onSubmit={submit}>
        <div className="panel">
          {travellers.map((t, i) => (
            <div className="inline" key={i}>
              <input required placeholder={`Traveller ${i + 1} full name`} value={t.name} onChange={(e) => edit(i, 'name', e.target.value)} />
              <input required type="number" min="1" max="100" placeholder="Age" className="age" value={t.age} onChange={(e) => edit(i, 'age', e.target.value)} />
              {count > 1 && <button type="button" className="link" onClick={() => setTravellers(travellers.filter((_, n) => n !== i))}>Remove</button>}
            </div>
          ))}
          {count < 8 && <button type="button" className="link" onClick={() => setTravellers([...travellers, { name: '', age: '' }])}>+ Add traveller</button>}
          <label>Contact phone<input required type="tel" pattern="\+?\d{10,13}" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" /></label>
          <label>Hotel
            <select value={hotelId} onChange={(e) => setHotel(e.target.value)}>
              <option value="">Standard stay (included)</option>
              {data.hotels.map((h) => <option key={h._id} value={h._id}>{h.name} (+{inr(h.pricePerNight)}/room/night)</option>)}
            </select>
          </label>
          {hotelId && <Link to={`/hotels/${hotelId}`} target="_blank">View hotel photos and details</Link>}
          <label>Transport
            <select value={transport} onChange={(e) => setTransport(e.target.value)}>
              <option value="">I will arrange my own travel</option>
              {(data.package.destination.transport || []).map((t) => <option key={t.mode} value={t.mode}>{t.mode} (+{inr(t.price)} per person, return)</option>)}
            </select>
          </label>
          <label>Coupon code
            <span className="inline"><input value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase())} placeholder="WELCOME10" /><button type="button" className="btn ghost" onClick={() => setCoupon(typed)}>Apply</button></span>
          </label>
        </div>
        <aside className="panel sticky">
          <b>Price summary</b>
          <PriceTable price={price} />
          {message && <p className="alert">{message}</p>}
          <button className="btn wide" disabled={busy}>{busy ? 'Holding seats…' : 'Continue to payment'}</button>
        </aside>
      </form>
    </section>
  );
}
