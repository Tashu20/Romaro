import { useState } from 'react';
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom';
import { api, useAuth, useFetch, Loading } from '../lib.jsx';
import Card from './Card.jsx';

export function Login() {
  const { user, login } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', role: 'user' });
  const [message, setMessage] = useState('');
  const from = useLocation().state?.from || '/';
  const bind = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  if (user) return <Navigate to={from} replace />;
  const submit = async (e) => {
    e.preventDefault(); setMessage('');
    try { login(await api(`/auth/${mode}`, { method: 'POST', body: form })); } catch (err) { setMessage(err.message); }
  };
  return (
    <section className="wrap narrow">
      <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
      <form className="panel" onSubmit={submit}>
        {mode === 'register' && <><label>Full name<input required {...bind('name')} /></label><label>Phone<input type="tel" {...bind('phone')} /></label><label>Account type<select {...bind('role')}><option value="user">Traveller</option><option value="provider">Travel Partner / Service Provider</option></select></label></>}
        <label>Email<input type="email" required autoComplete="email" {...bind('email')} /></label>
        <label>Password<input type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} {...bind('password')} /></label>
        {mode === 'login' && <div className="forgot-password"><Link to="/forgot-password">Forgot Password?</Link></div>}
        {mode === 'register' && <small className="muted">At least 8 characters with letters and numbers.</small>}
        {message && <p className="alert">{message}</p>}
        <button className="btn wide">{mode === 'login' ? 'Log in' : 'Sign up'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); }}>
          {mode === 'login' ? 'New here? Create an account' : 'Already registered? Log in'}
        </button>
      </form>
    </section>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const [info, setInfo] = useState({ name: user.name, phone: user.phone });
  const [travellers, setTravellers] = useState(user.savedTravellers || []);
  const [preferences, setPreferences] = useState({ categories: user.preferences?.categories || [], budget: user.preferences?.budget || 0 });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [message, setMessage] = useState('');
  const { data, error } = useFetch('/packages');
  const savedDestinations = useFetch('/auth/saved-destinations');
  const act = (fn) => async (e) => { e.preventDefault(); try { await fn(); } catch (err) { setMessage(err.message); } };
  const saved = data?.filter((p) => user.favourites.includes(p._id));
  return (
    <section className="wrap">
      <h1>My profile</h1>
      <p className="muted">{user.email}</p>
      {message && <p className="notice">{message}</p>}
      <div className="two">
        <form className="panel" onSubmit={act(async () => { setUser(await api('/auth/me', { method: 'PUT', body: { ...info, savedTravellers: travellers, preferences } })); setMessage('Profile and travel preferences saved.'); })}>
          <b>Details</b>
          <label>Name<input required value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></label>
          <label>Phone<input value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></label>
          <button className="btn">Save</button>
        </form>
        <form className="panel" onSubmit={act(async () => { setMessage((await api('/auth/password', { method: 'PUT', body: pw })).message); setPw({ current: '', next: '' }); })}>
          <b>Change password</b>
          <label>Current password<input type="password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
          <label>New password<input type="password" required minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
          <button className="btn">Update</button>
        </form>
      </div>
      <form className="panel" onSubmit={act(async () => { setUser(await api('/auth/me', { method: 'PUT', body: { ...info, savedTravellers: travellers, preferences } })); setMessage('Travel preferences saved.'); })}>
        <h2>Saved travellers & preferences</h2>
        {travellers.map((t, i) => <div className="inline" key={i}><input aria-label={`Traveller ${i + 1} name`} placeholder="Full name" value={t.name} onChange={(e) => setTravellers(travellers.map((x, n) => n === i ? { ...x, name: e.target.value } : x))} /><input aria-label={`Traveller ${i + 1} age`} type="number" min="1" max="110" placeholder="Age" value={t.age} onChange={(e) => setTravellers(travellers.map((x, n) => n === i ? { ...x, age: e.target.value } : x))} /><button type="button" className="link danger" onClick={() => setTravellers(travellers.filter((_, n) => n !== i))}>Remove</button></div>)}
        {travellers.length < 12 && <button type="button" className="link" onClick={() => setTravellers([...travellers, { name: '', age: '' }])}>+ Add saved traveller</button>}
        <label>Preferred travel categories<select multiple value={preferences.categories} onChange={(e) => setPreferences({ ...preferences, categories: Array.from(e.target.selectedOptions, (o) => o.value) })}><option>Beach</option><option>Mountains</option><option>Heritage</option><option>Desert</option><option>Backwaters</option><option>Island</option><option>City</option></select></label>
        <label>Preferred budget per person (₹)<input type="number" min="0" value={preferences.budget} onChange={(e) => setPreferences({ ...preferences, budget: Number(e.target.value) })} /></label>
        <button className="btn">Save travellers & preferences</button>
      </form>
      <h2>Saved destinations</h2>
      {!savedDestinations.data ? <Loading error={savedDestinations.error} /> : savedDestinations.data.length ? <div className="chips">{savedDestinations.data.map((d) => <span className="tag" key={d._id}>{d.name}, {d.state}</span>)}</div> : <p className="muted">You have not saved any destinations yet. Add them from the trip planner.</p>}
      <h2>Saved packages</h2>
      {!saved ? <Loading error={error} /> : saved.length ? <div className="grid">{saved.map((p) => <Card key={p._id} p={p} />)}</div> : <p className="muted">Tap the heart on any package to save it.</p>}
    </section>
  );
}
