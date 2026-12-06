import { useState } from 'react';
import { api, useFetch, Loading, inr, day } from '../lib.jsx';
import { Status } from './Bookings.jsx';
import { categories } from './Home.jsx';

// Field description: [key, label, type, options]
const schemas = {
  destinations: [['name', 'Name'], ['state', 'State or region'], ['country', 'Country'], ['category', 'Category', 'select', categories], ['description', 'Description', 'area'], ['bestTime', 'Best time', 'optional'], ['imageUrl', 'Image URL', 'optional'], ['attractions', 'Activities (one per line: Name | Area | Price | Photo URL)', 'acts'], ['transport', 'Transport (one per line: Mode | return fare)', 'fares']],
  hotels: [['destination', 'Destination', 'ref', 'destinations'], ['name', 'Name'], ['stars', 'Stars', 'number'], ['pricePerNight', 'Package upgrade price per room/night (₹)', 'number'], ['roomRate', 'Full room price per night (₹, 0 = automatic)', 'optnum'], ['amenities', 'Amenities (comma separated)', 'list'], ['description', 'Description', 'optional'], ['images', 'Photo URLs (comma separated)', 'list'], ['checkIn', 'Check-in time', 'optional'], ['checkOut', 'Check-out time', 'optional']],
  packages: [['destination', 'Destination', 'ref', 'destinations'], ['title', 'Title'], ['summary', 'Summary', 'area'], ['nights', 'Nights', 'number'], ['price', 'Price per person (₹)', 'number'], ['inclusions', 'Inclusions (comma separated)', 'list'], ['itinerary', 'Itinerary (one day per line: Title | Details)', 'days'], ['active', 'Visible to customers', 'check']],
  departures: [['package', 'Package', 'ref', 'packages'], ['date', 'Date', 'date'], ['seats', 'Total seats', 'number']],
};
const label = (x) => x.title || x.name || (x.date ? `${x.package?.title || ''} · ${day(x.date)} · ${x.booked}/${x.seats} booked` : x._id);

const toForm = (fields, item = {}) => Object.fromEntries(fields.map(([k, , type]) => {
  const v = item[k] ?? (k === 'country' ? 'India' : k === 'checkIn' ? '2:00 PM' : k === 'checkOut' ? '11:00 AM' : undefined);
  if (type === 'ref') return [k, v?._id || v || ''];
  if (type === 'list') return [k, (v || []).join(', ')];
  if (type === 'days') return [k, (v || []).map((d) => `${d.title} | ${d.details}`).join('\n')];
  if (type === 'acts') return [k, (v || []).map((a) => [a.name, a.area, a.price, a.image].join(' | ')).join('\n')];
  if (type === 'fares') return [k, (v || []).map((t) => `${t.mode} | ${t.price}`).join('\n')];
  if (type === 'date') return [k, v ? v.slice(0, 10) : ''];
  if (type === 'check') return [k, v ?? true];
  return [k, v ?? ''];
}));
const toBody = (fields, form) => Object.fromEntries(fields.map(([k, , type]) => {
  const v = form[k];
  if (type === 'list') return [k, v.split(',').map((s) => s.trim()).filter(Boolean)];
  if (type === 'days') return [k, v.split('\n').filter((l) => l.trim()).map((line, i) => { const [title, ...rest] = line.split('|'); return { day: i + 1, title: title.trim(), details: rest.join('|').trim() }; })];
  if (type === 'acts') return [k, v.split('\n').filter((l) => l.trim()).map((line) => { const [name, area, price, ...image] = line.split('|').map((s) => s.trim()); return { name, area, price: Number(price) || 0, image: image.join('|') }; })];
  if (type === 'fares') return [k, v.split('\n').filter((l) => l.trim()).map((line) => { const [mode, price] = line.split('|'); return { mode: mode.trim(), price: Number(price) }; })];
  if (type === 'number' || type === 'optnum') return [k, Number(v)];
  return [k, v];
}));

function Field({ spec: [key, text, type, options], form, setForm }) {
  const refs = useFetch(type === 'ref' ? `/admin/${options}` : '/config');
  const props = { value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }), required: !['optional', 'optnum', 'list', 'days', 'fares', 'acts', 'check'].includes(type) };
  let input = <input {...props} type={type === 'number' || type === 'optnum' ? 'number' : type === 'date' ? 'date' : 'text'} />;
  if (['area', 'days', 'fares', 'acts'].includes(type)) input = <textarea rows={type === 'days' || type === 'acts' ? 6 : 3} {...props} />;
  if (type === 'select') input = <select {...props}><option value="">Choose…</option>{options.map((o) => <option key={o}>{o}</option>)}</select>;
  if (type === 'ref') input = <select {...props}><option value="">Choose…</option>{Array.isArray(refs.data) && refs.data.map((o) => <option key={o._id} value={o._id}>{label(o)}</option>)}</select>;
  if (type === 'check') input = <input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />;
  return <label>{text}{input}</label>;
}

function Manage({ name }) {
  const fields = schemas[name];
  const { data, error, reload } = useFetch(`/admin/${name}`);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [message, setMessage] = useState('');
  const open = (item) => { setEditing(item?._id || 'new'); setForm(toForm(fields, item)); setMessage(''); };
  const act = async (fn) => { try { await fn(); setEditing(null); setMessage(''); reload(); } catch (e) { setMessage(e.message); } };
  const save = (e) => {
    e.preventDefault();
    act(() => api(`/admin/${name}${editing === 'new' ? '' : `/${editing}`}`, { method: editing === 'new' ? 'POST' : 'PUT', body: toBody(fields, form) }));
  };
  return (
    <>
      <button className="btn" onClick={() => open()}>+ Add new</button>
      {message && <p className="alert">{message}</p>}
      {editing && (
        <form className="panel" onSubmit={save}>
          {fields.map((spec) => <Field key={spec[0]} spec={spec} form={form} setForm={setForm} />)}
          <div className="inline"><button className="btn">Save</button><button type="button" className="btn ghost" onClick={() => setEditing(null)}>Close</button></div>
        </form>
      )}
      {!data ? <Loading error={error} /> : data.map((item) => (
        <div className="row" key={item._id}>
          <div>{label(item)} {item.active === false && <span className="tag">hidden</span>}</div>
          <div>
            <button className="link" onClick={() => open(item)}>Edit</button>
            <button className="link danger" onClick={() => window.confirm('Delete this record?') && act(() => api(`/admin/${name}/${item._id}`, { method: 'DELETE' }))}>Delete</button>
          </div>
        </div>
      ))}
    </>
  );
}

function Dashboard() {
  const { data: s, error } = useFetch('/admin/stats');
  if (!s) return <Loading error={error} />;
  const max = Math.max(1, ...s.topPackages.map((t) => t[1]));
  const csv = () => {
    const rows = [['Month', 'Confirmed booking value'], ...s.byMonth];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }));
    a.download = 'monthly-report.csv';
    a.click();
  };
  return (
    <>
      <div className="stats">
        {[['Net collected', inr(s.collected)], ['Confirmed bookings', s.confirmed], ['Registered accounts', s.users], ['Active packages', s.packages], ['Open messages', s.openMessages]].map(([k, v]) => <div className="panel" key={k}><span className="muted">{k}</span><strong>{v}</strong></div>)}
      </div>
      <h3>Top packages by confirmed value</h3>
      {!s.topPackages.length && <p className="muted">No confirmed bookings yet.</p>}
      {s.topPackages.map(([title, value]) => <div className="bar" key={title}><span>{title}</span><i style={{ width: `${(value / max) * 100}%` }} /><b>{inr(value)}</b></div>)}
      <h3>Bookings by status</h3>
      <p>{Object.entries(s.byStatus).map(([k, v]) => <span key={k}><Status s={k} /> {v} &nbsp; </span>)}</p>
      <button className="btn ghost" onClick={csv}>Download monthly report (CSV)</button>
    </>
  );
}

function List({ name, render }) {
  const { data, error, reload } = useFetch(`/admin/${name}`);
  const [message, setMessage] = useState('');
  const act = async (url, method, body) => { try { await api(`/admin/${url}`, { method, body }); setMessage(''); reload(); } catch (e) { setMessage(e.message); } };
  if (!data) return <Loading error={error} />;
  return <>{message && <p className="alert">{message}</p>}{!data.length && <p className="muted">Nothing here yet.</p>}{data.map((item) => <div className="row" key={item._id}>{render(item, act)}</div>)}</>;
}

const lists = {
  bookings: (b, act) => <>
    <div><b>{b.code}</b> · {b.package?.title || (b.kind === 'hotel' ? `Hotel: ${b.hotel?.name}` : `Transport: ${b.transport} to ${b.destination?.name}`)}<div className="muted">{b.user?.name} ({b.user?.email}) · {day(b.travelDate)} · {inr(b.price.total)}</div></div>
    <div>
      <Status s={b.status} /> <Status s={b.payment?.status || 'unpaid'} />
      {b.status === 'confirmed' && b.payment.status === 'due' && <button className="link" onClick={() => act(`bookings/${b._id}`, 'PUT', { action: 'mark_paid' })}>Mark paid</button>}
      {b.payment?.status === 'refund_pending' && <button className="link" onClick={() => act(`bookings/${b._id}`, 'PUT', { action: 'mark_refunded' })}>Mark refunded</button>}
      {['pending', 'confirmed'].includes(b.status) && <button className="link danger" onClick={() => window.confirm('Cancel with full refund?') && act(`bookings/${b._id}`, 'PUT', { action: 'cancel' })}>Cancel</button>}
    </div>
  </>,
  users: (u, act) => <>
    <div><b>{u.name}</b> <span className="tag">{u.role}</span><div className="muted">{u.email}</div></div>
    {u.role !== 'admin' && <><select aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => act(`users/${u._id}`, 'PUT', { role: e.target.value })}><option value="user">Traveller</option><option value="provider">Travel Partner</option></select><button className="link" onClick={() => act(`users/${u._id}`, 'PUT', { blocked: !u.blocked })}>{u.blocked ? 'Unblock' : 'Block'}</button></>}
  </>,
  messages: (m, act) => <>
    <div><b>{m.name}</b> ({m.email})<p>{m.message}</p></div>
    {m.handled ? <span className="tag confirmed">handled</span> : <button className="link" onClick={() => act(`messages/${m._id}`, 'PUT')}>Mark handled</button>}
  </>,
  reviews: (r, act) => <>
    <div><b>{r.user?.name}</b> on {r.package?.title} · {'★'.repeat(r.rating)}<p>{r.comment}</p></div>
    <button className="link danger" onClick={() => window.confirm('Remove this review?') && act(`reviews/${r._id}`, 'DELETE')}>Remove</button>
  </>,
};

export default function Admin() {
  const tabs = ['dashboard', 'bookings', 'packages', 'destinations', 'hotels', 'departures', 'users', 'reviews', 'messages'];
  const [tab, setTab] = useState('dashboard');
  return (
    <section className="wrap">
      <h1>Admin panel</h1>
      <div className="chips">{tabs.map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === 'dashboard' ? <Dashboard /> : schemas[tab] ? <Manage key={tab} name={tab} /> : <List key={tab} name={tab} render={lists[tab]} />}
    </section>
  );
}
