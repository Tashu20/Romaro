import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useFetch, useAuth, Loading, day } from '../lib.jsx';

const blank = { title: '', destination: '', startDate: '', endDate: '', travellers: 1, notes: '' };
const blankItem = { dayNumber: 1, title: '', location: '', time: '', notes: '' };

export default function TripPlanner() {
  const { user } = useAuth();
  const trips = useFetch('/trips');
  const destinations = useFetch('/destinations');
  const saved = useFetch('/auth/saved-destinations');
  const [form, setForm] = useState(blank);
  const [item, setItem] = useState(blankItem);
  const [active, setActive] = useState('');
  const [editingTrip, setEditingTrip] = useState('');
  const [editing, setEditing] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const selected = trips.data?.find((t) => t._id === active);
  const days = useMemo(() => selected ? Math.floor((new Date(selected.endDate) - new Date(selected.startDate)) / 86400000) + 1 : 1, [selected]);

  const createTrip = async (e) => {
    e.preventDefault(); setBusy(true); setMessage('');
    try { const trip = editingTrip ? await api(`/trips/${editingTrip}`, { method: 'PUT', body: form }) : await api('/trips', { method: 'POST', body: form }); setForm(blank); setEditingTrip(''); await trips.reload(); setActive(trip._id); setMessage(editingTrip ? 'Trip details updated.' : 'Trip created. Add your day-wise plans below.'); }
    catch (err) { setMessage(err.message); } finally { setBusy(false); }
  };
  const saveItem = async (e) => {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      if (editing) await api(`/trips/${active}/itinerary/${editing}`, { method: 'PUT', body: item });
      else await api(`/trips/${active}/itinerary`, { method: 'POST', body: item });
      setItem(blankItem); setEditing(''); await trips.reload(); setMessage('Itinerary saved.');
    } catch (err) { setMessage(err.message); } finally { setBusy(false); }
  };
  const toggleSave = async (id) => { try { await api(`/auth/saved-destinations/${id}`, { method: 'POST' }); saved.reload(); } catch (e) { setMessage(e.message); } };
  const removeTrip = async (id) => { if (!window.confirm('Delete this trip and its itinerary?')) return; try { await api(`/trips/${id}`, { method: 'DELETE' }); if (active === id) setActive(''); trips.reload(); } catch (e) { setMessage(e.message); } };
  const removeItem = async (id) => { if (!window.confirm('Remove this activity?')) return; try { await api(`/trips/${active}/itinerary/${id}`, { method: 'DELETE' }); trips.reload(); } catch (e) { setMessage(e.message); } };

  return <section className="wrap">
    <div className="between"><div><h1>My Trip Planner</h1><p className="muted">Create a trip and organise activities day by day.</p></div><Link className="btn ghost" to="/bookings">My bookings</Link></div>
    {message && <p className="notice">{message}</p>}
    <div className="two align-start">
      <div>
        <form className="panel" onSubmit={createTrip}>
          <h2>{editingTrip ? 'Edit trip' : 'Create a trip'}</h2>
          <label>Trip name<input required maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Summer in Goa" /></label>
          <label>Destination<select required value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })}><option value="">Choose destination</option>{destinations.data?.map((d) => <option value={d._id} key={d._id}>{d.name}, {d.state}</option>)}</select></label>
          <div className="inline"><label>Start date<input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label><label>End date<input type="date" min={form.startDate} required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label></div>
          <label>Travellers<input type="number" min="1" max="20" required value={form.travellers} onChange={(e) => setForm({ ...form, travellers: e.target.value })} /></label>
          <label>Trip notes<textarea rows="2" maxLength={1500} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <button className="btn" disabled={busy || !destinations.data?.length}>{busy ? 'Saving…' : editingTrip ? 'Save trip changes' : 'Create trip'}</button>{editingTrip && <button type="button" className="btn ghost" onClick={() => { setEditingTrip(''); setForm(blank); }}>Cancel</button>}
        </form>
        <h2>Saved destinations</h2>
        {!destinations.data ? <Loading error={destinations.error} /> : <div className="panel">{destinations.data.map((d) => {
          const isSaved = saved.data?.some((x) => x._id === d._id);
          return <div className="row" key={d._id}><div><b>{d.name}</b><div className="muted">{d.state} · {d.category}</div></div><button className="link" onClick={() => toggleSave(d._id)}>{isSaved ? 'Remove saved' : 'Save destination'}</button></div>;
        })}</div>}
      </div>
      <div>
        <h2>Your trips</h2>
        {!trips.data ? <Loading error={trips.error} /> : !trips.data.length ? <p className="empty">No trips yet. Create your first trip.</p> : trips.data.map((t) => <div className={`panel trip-row ${active === t._id ? 'selected' : ''}`} key={t._id}>
          <button className="trip-select" onClick={() => { setActive(t._id); setEditing(''); setEditingTrip(''); setItem(blankItem); }}><b>{t.title}</b><span className="muted">{t.destination?.name} · {day(t.startDate)} – {day(t.endDate)} · {t.travellers} traveller(s)</span><small>{t.itinerary?.length || 0} planned activities</small></button>
          <div><button className="link" onClick={() => { setEditingTrip(t._id); setActive(t._id); setForm({ title: t.title, destination: t.destination?._id || '', startDate: t.startDate.slice(0,10), endDate: t.endDate.slice(0,10), travellers: t.travellers, notes: t.notes || '' }); }}>Edit trip</button><button className="link danger" onClick={() => removeTrip(t._id)}>Delete</button></div>
        </div>)}
        {selected && <div className="panel planner-detail">
          <h2>{selected.title}</h2><p className="muted">{selected.destination?.name} · {days} day(s)</p>
          <form onSubmit={saveItem} className="planner-form">
            <h3>{editing ? 'Edit activity' : 'Add activity to itinerary'}</h3>
            <label>Day<select value={item.dayNumber} onChange={(e) => setItem({ ...item, dayNumber: Number(e.target.value) })}>{Array.from({ length: days }, (_, i) => <option key={i + 1} value={i + 1}>Day {i + 1}</option>)}</select></label>
            <label>Activity / place<input required maxLength={120} value={item.title} onChange={(e) => setItem({ ...item, title: e.target.value })} placeholder="Visit the beach" /></label>
            <div className="inline"><label>Location<input value={item.location} onChange={(e) => setItem({ ...item, location: e.target.value })} /></label><label>Time<input type="time" value={item.time} onChange={(e) => setItem({ ...item, time: e.target.value })} /></label></div>
            <label>Notes<textarea rows="2" value={item.notes} onChange={(e) => setItem({ ...item, notes: e.target.value })} /></label>
            <div className="inline"><button className="btn" disabled={busy}>{editing ? 'Update activity' : 'Add activity'}</button>{editing && <button type="button" className="btn ghost" onClick={() => { setEditing(''); setItem(blankItem); }}>Cancel edit</button>}</div>
          </form>
          <h3>Day-wise itinerary</h3>
          {Array.from({ length: days }, (_, i) => <div className="itinerary-day" key={i + 1}><b>Day {i + 1} · {day(new Date(new Date(selected.startDate).getTime() + i * 86400000))}</b>
            {(selected.itinerary || []).filter((x) => x.dayNumber === i + 1).length ? selected.itinerary.filter((x) => x.dayNumber === i + 1).map((x) => <div className="row" key={x._id}><div><b>{x.title}</b><div className="muted">{x.time} {x.location && `· ${x.location}`}</div>{x.notes && <small>{x.notes}</small>}</div><div><button className="link" onClick={() => { setEditing(x._id); setItem({ dayNumber: x.dayNumber, title: x.title, location: x.location || '', time: x.time || '', notes: x.notes || '' }); }}>Edit</button><button className="link danger" onClick={() => removeItem(x._id)}>Remove</button></div></div>) : <p className="muted">No activities planned.</p>}
          </div>)}
        </div>}
      </div>
    </div>
  </section>;
}
