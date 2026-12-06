import { useState } from 'react';
import { api, useFetch, Loading, inr, day } from '../lib.jsx';
import { Status } from './Bookings.jsx';

const empty = { destination: '', title: '', summary: '', nights: 1, price: '', inclusions: '', itinerary: '', active: true };
export default function Provider() {
  const { data, error, reload } = useFetch('/provider/overview');
  const destinations = useFetch('/destinations');
  const [form, setForm] = useState(empty);
  const [departure, setDeparture] = useState({});
  const [editingId, setEditingId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const create = async (e) => {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      const itinerary = form.itinerary.split('\n').filter(Boolean).map((line, i) => { const [title, ...details] = line.split('|'); return { day: i + 1, title: title.trim(), details: details.join('|').trim() }; });
      await api(editingId ? `/provider/packages/${editingId}` : '/provider/packages', { method: editingId ? 'PUT' : 'POST', body: { ...form, price: Number(form.price), nights: Number(form.nights), inclusions: form.inclusions.split(',').map((x) => x.trim()).filter(Boolean), itinerary } });
      setForm(empty); setEditingId(''); reload(); setMessage(editingId ? 'Package updated.' : 'Package created. Add at least one future departure date.');
    } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  };
  const addDeparture = async (id) => {
    try { await api(`/provider/packages/${id}/departures`, { method: 'POST', body: departure[id] || {} }); setDeparture({ ...departure, [id]: { date: '', seats: 20 } }); reload(); setMessage('Departure date added.'); }
    catch (e) { setMessage(e.message); }
  };
  const bookingAction = async (id, action) => {
    if (action === 'reject' && !window.confirm('Reject this booking? Any paid mock payment will be marked refunded; other payments may need a manual refund.')) return;
    try { await api(`/provider/bookings/${id}`, { method: 'PUT', body: { action } }); reload(); setMessage(`Booking ${action === 'confirm' ? 'confirmed' : 'rejected'}.`); }
    catch (e) { setMessage(e.message); }
  };
  if (!data) return <section className="wrap"><Loading error={error} /></section>;
  return <section className="wrap"><h1>Travel Partner Dashboard</h1><p className="muted">Manage your tour packages, departure dates and customer booking requests.</p>{message && <p className="notice">{message}</p>}
    <div className="two align-start"><form className="panel" onSubmit={create}><h2>{editingId ? 'Edit package' : 'Add a package'}</h2>
      <label>Destination<select required value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })}><option value="">Choose destination</option>{destinations.data?.map((d) => <option key={d._id} value={d._id}>{d.name}, {d.state}</option>)}</select></label>
      <label>Package title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
      <label>Description<textarea required value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label>
      <div className="inline"><label>Nights<input type="number" min="1" max="30" required value={form.nights} onChange={(e) => setForm({ ...form, nights: e.target.value })} /></label><label>Price per traveller (₹)<input type="number" min="1" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label></div>
      <label>Inclusions (comma separated)<input value={form.inclusions} onChange={(e) => setForm({ ...form, inclusions: e.target.value })} /></label>
      <label>Package itinerary (one day per line: title | details)<textarea rows="4" value={form.itinerary} onChange={(e) => setForm({ ...form, itinerary: e.target.value })} /></label>
      <div className="inline"><button className="btn" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save package' : 'Create package'}</button>{editingId && <button type="button" className="btn ghost" onClick={() => { setEditingId(''); setForm(empty); }}>Cancel</button>}</div>
    </form><div><h2>Your packages</h2>{data.packages.length ? data.packages.map((p) => <div className="panel" key={p._id}><div className="between"><b>{p.title}</b><button className="link" onClick={() => { setEditingId(p._id); setForm({ destination: p.destination?._id || '', title: p.title, summary: p.summary, nights: p.nights, price: p.price, inclusions: (p.inclusions || []).join(', '), itinerary: (p.itinerary || []).map((d) => `${d.title} | ${d.details}`).join('\n'), active: p.active }); }}>Edit</button></div><p className="muted">{p.destination?.name} · {p.nights} nights · {inr(p.price)} per traveller</p><p>{p.summary}</p><label>Departure date<input type="date" min={new Date().toISOString().slice(0,10)} value={departure[p._id]?.date || ''} onChange={(e) => setDeparture({ ...departure, [p._id]: { ...departure[p._id], date: e.target.value, seats: departure[p._id]?.seats || 20 } })} /></label><label>Seats<input type="number" min="1" max="500" value={departure[p._id]?.seats || 20} onChange={(e) => setDeparture({ ...departure, [p._id]: { ...departure[p._id], seats: Number(e.target.value) } })} /></label><button className="btn ghost" onClick={() => addDeparture(p._id)}>Add departure</button></div>) : <p className="empty">You have not created any packages yet.</p>}</div></div>
    <h2>Customer bookings</h2>{!data.bookings.length ? <p className="empty">No bookings for your packages yet.</p> : data.bookings.map((b) => <div className="panel row" key={b._id}><div><b>{b.code} · {b.package?.title}</b><div className="muted">{b.user?.name} ({b.user?.email}) · {day(b.travelDate)} · {inr(b.price?.total)}</div></div><div><Status s={b.status} />{b.providerStatus === 'confirmed' && <span className="tag confirmed">approved</span>}{b.providerStatus === 'pending' && b.status === 'pending' && <><button className="link" onClick={() => bookingAction(b._id, 'confirm')}>Confirm</button><button className="link danger" onClick={() => bookingAction(b._id, 'reject')}>Reject</button></>}</div></div>)}
  </section>;
}
