import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { plan, api, useFetch, useAuth, Loading, inr, day } from '../lib.jsx';
import { PriceTable } from './Checkout.jsx';

const words = (s) => s.replace('_', ' ');
const payLabel = (p) => p.method === 'mock' ? `${p.channel || 'Demo payment'} (demo)` : p.method === 'cod' ? 'Cash on delivery' : p.method === 'pay_later' ? 'Pay at tour desk' : words(p.method);
export const titleOf = (b) => b.kind === 'hotel' ? `${b.hotel?.name} (${b.stay?.nights} night stay)`
  : b.kind === 'transport' ? `${b.transport} to ${b.destination?.name}` : b.package?.title;
export const Status = ({ s }) => <span className={`tag ${s}`}>{words(s)}</span>;

export function MyBookings() {
  const { data, error } = useFetch('/bookings');
  const notes = useFetch('/auth/notifications');
  const unread = notes.data?.filter((n) => !n.read).length;
  return (
    <section className="wrap">
      <h1>My trips</h1>
      {notes.data?.length > 0 && (
        <details className="panel">
          <summary>Notifications {unread ? <span className="tag pending">{unread} new</span> : null}</summary>
          {notes.data.slice(0, 10).map((n) => <div key={n._id} className={n.read ? 'muted' : ''}>{day(n.createdAt)} · {n.message}</div>)}
          {unread > 0 && <button className="link" onClick={() => api('/auth/notifications/read', { method: 'PUT' }).then(notes.reload)}>Mark all read</button>}
        </details>
      )}
      {!data ? <Loading error={error} /> : !data.length
        ? <p className="empty">No bookings yet. <Link to="/explore">Browse packages</Link></p>
        : data.map((b) => (
          <Link className="row panel" to={`/bookings/${b._id}`} key={b._id}>
            <div><b>{titleOf(b)}</b><div className="muted">{b.code} · {day(b.travelDate)} · {b.travellers.length} traveller(s)</div></div>
            <div><Status s={b.status} /> <b>{inr(b.price.total)}</b></div>
          </Link>
        ))}
    </section>
  );
}

const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = resolve;
  script.onerror = () => reject(new Error('Could not load Razorpay. Check your internet connection.'));
  document.body.appendChild(script);
});

const banks = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank'];
const wallets = ['Paytm', 'PhonePe', 'Amazon Pay', 'Mobikwik'];
const COD_LIMIT = 50000;

function Payment({ booking, reload }) {
  const { user } = useAuth();
  const config = useFetch('/config');
  const [method, setMethod] = useState('upi');
  const [bank, setBank] = useState(banks[0]);
  const [wallet, setWallet] = useState(wallets[0]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/bookings/${booking._id}/pay`;
  const total = booking.price.total;
  const codBlocked = total > COD_LIMIT;

  const run = async (task) => {
    setBusy(true); setMessage('');
    try { await task(); reload(); } catch (e) { setMessage(e.message); }
    setBusy(false);
  };
  const channel = { upi: 'UPI', card: 'Card', netbanking: `Net banking, ${bank}`, wallet: `Wallet, ${wallet}` }[method];
  const demo = (outcome) => run(() => api(`${base}/mock`, { method: 'POST', body: { channel, outcome } }));
  const razorpay = () => run(async () => {
    await loadRazorpay();
    const order = await api(`${base}/razorpay/order`, { method: 'POST' });
    await new Promise((resolve, reject) => {
      new window.Razorpay({
        key: order.keyId, order_id: order.orderId, amount: order.amount, currency: 'INR',
        name: 'Roamora (test mode)', description: booking.code,
        prefill: { name: user.name, email: user.email, contact: booking.contactPhone },
        handler: (response) => api(`${base}/razorpay/verify`, { method: 'POST', body: response }).then(resolve, reject),
        modal: { ondismiss: () => reject(new Error('Payment window closed')) },
      }).open();
    });
  });

  const options = [
    ['upi', 'UPI (demo)', 'Simulated UPI payment. No UPI ID is collected.'],
    ['card', 'Credit or debit card (demo)', 'Simulated. No card details are collected or stored.'],
    ['netbanking', 'Net banking (demo)', 'Simulated payment through the bank you pick.'],
    ['wallet', 'Wallet (demo)', 'Simulated wallet payment.'],
    ...(config.data?.razorpay ? [['razorpay', 'Razorpay (test mode)', 'Real checkout screen with test credentials.']] : []),
    ['cod', 'Cash on delivery', codBlocked ? `Not available above ${inr(COD_LIMIT)}.` : 'Booking is confirmed now. Pay cash when your voucher is delivered.', codBlocked],
    ['later', 'Pay at tour desk', 'Confirm now and pay at our desk before you travel.'],
  ];
  return (
    <div className="panel">
      <b>Choose how to pay</b>
      <p className="muted">Seats are held until {new Date(booking.expiresAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}.</p>
      {options.map(([key, title, text, disabled]) => (
        <label className={`date ${disabled ? 'off' : ''}`} key={key}><input type="radio" disabled={disabled} checked={method === key} onChange={() => setMethod(key)} /><span><b>{title}</b><div className="muted">{text}</div></span></label>
      ))}
      {method === 'netbanking' && <select value={bank} onChange={(e) => setBank(e.target.value)} aria-label="Bank">{banks.map((x) => <option key={x}>{x}</option>)}</select>}
      {method === 'wallet' && <select value={wallet} onChange={(e) => setWallet(e.target.value)} aria-label="Wallet">{wallets.map((x) => <option key={x}>{x}</option>)}</select>}
      {channel && <>
        <button className="btn wide" disabled={busy} onClick={() => demo()}>Simulate successful payment of {inr(total)}</button>
        <button className="link" disabled={busy} onClick={() => demo('failure')}>Simulate a declined payment</button>
      </>}
      {method === 'razorpay' && <button className="btn wide" disabled={busy} onClick={razorpay}>Pay {inr(total)} with Razorpay</button>}
      {method === 'cod' && <button className="btn wide" disabled={busy} onClick={() => run(() => api(`${base}/cod`, { method: 'POST' }))}>Confirm with cash on delivery</button>}
      {method === 'later' && <button className="btn wide" disabled={busy} onClick={() => run(() => api(`${base}/later`, { method: 'POST' }))}>Confirm booking</button>}
      {message && <p className="alert">{message}</p>}
    </div>
  );
}

export function BookingPage() {
  const { id } = useParams();
  const { data: b, error, reload } = useFetch(`/bookings/${id}`);
  const [message, setMessage] = useState('');
  if (!b) return <section className="wrap"><Loading error={error} /></section>;
  const cancel = async () => {
    if (!window.confirm('Cancel this booking? Refunds follow the cancellation policy.')) return;
    try { await api(`/bookings/${id}/cancel`, { method: 'POST' }); reload(); } catch (e) { setMessage(e.message); }
  };
  const upcoming = new Date(b.travelDate) > new Date();
  return (
    <section className="wrap">
      <h1>{b.status === 'confirmed' ? 'Booking confirmed' : 'Booking'} <Status s={b.status} /></h1>
      <div className="split">
        <div>
          <div className="panel">
            <h3>{titleOf(b)}</h3>
            {b.kind === 'hotel' && <p>Booking code <b>{b.code}</b><br />{b.hotel?.name}, {b.destination?.name}<br />Check-in: {day(b.stay.checkIn)} from {b.hotel?.checkIn}<br />Check-out: {day(b.stay.checkOut)} by {b.hotel?.checkOut}<br />{b.stay.nights} night(s) · {b.stay.rooms} room(s)<br />Contact: {b.contactPhone}</p>}
            {b.kind === 'transport' && <p>Booking code <b>{b.code}</b><br />{b.transport} to {b.destination?.name}{b.origin ? ` from ${b.origin}` : ''}<br />Travel date: {day(b.travelDate)} (return fare)<br />Contact: {b.contactPhone}</p>}
            {(b.kind || 'package') === 'package' && <p>Booking code <b>{b.code}</b><br />Travel date: {day(b.travelDate)} · {b.package?.nights} nights<br />Hotel: {b.hotel?.name || 'Standard stay'}<br />Transport: {b.transport || 'Own arrangement'}<br />Contact: {b.contactPhone}</p>}
            <b>{b.kind === 'hotel' ? 'Guests' : 'Travellers'}</b>
            <ul>{b.travellers.map((t, i) => <li key={i}>{t.name} ({t.age})</li>)}</ul>
            <PriceTable price={b.price} label={b.kind === 'hotel' ? 'Room charges' : b.kind === 'transport' ? 'Fare' : 'Package'} />
            {b.payment.method && <p>Payment: {payLabel(b.payment)} · <Status s={b.payment.status} /> {b.payment.txnId && <span className="muted">Ref {b.payment.txnId}</span>}</p>}
            {b.payment.method === 'cod' && b.payment.status === 'due' && b.status === 'confirmed' && <p className="notice">Keep {inr(b.price.total)} in cash ready. Our executive collects it when your voucher is delivered.</p>}
            {b.status === 'cancelled' && <p>Refund amount: {inr(b.payment.refund)}</p>}
          </div>
          {b.status === 'confirmed' && b.package && <>
            <h2>Your itinerary</h2>
            <ol className="timeline">{plan(b.package?.destination, b.package?.itinerary).map((d, i) => <li key={i}><b>{d.places.length ? d.places.join(' · ') : d.title}</b><p>{day(new Date(b.travelDate).getTime() + i * 86400000)}{d.places.length ? ` · ${d.title}` : ''}</p></li>)}</ol>
          </>}
        </div>
        <aside className="no-print">
          {b.status === 'pending' && b.providerStatus === 'pending' && <p className="notice">Your booking request is waiting for travel partner approval. Payment will be available after approval.</p>}
          {b.status === 'pending' && b.providerStatus !== 'pending' && <Payment booking={b} reload={reload} />}
          {b.status === 'confirmed' && <button className="btn wide" onClick={() => window.print()}>Print voucher</button>}
          {['pending', 'confirmed'].includes(b.status) && upcoming && <button className="btn ghost wide" onClick={cancel}>Cancel booking</button>}
          {message && <p className="alert">{message}</p>}
          <p><Link to="/bookings">Back to My trips</Link></p>
        </aside>
      </div>
    </section>
  );
}
