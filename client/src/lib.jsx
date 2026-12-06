import { createContext, useContext, useEffect, useState, useCallback } from 'react';

export async function api(url, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

export function useFetch(url) {
  const [state, setState] = useState({ data: null, error: '', url });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    api(url)
      .then((data) => live && setState({ data, error: '', url }))
      .catch((e) => live && setState({ data: null, error: e.message, url }));
    return () => { live = false; };
  }, [url, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = state.url === url ? state : { data: null, error: '' };
  return { ...current, reload };
}

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const priceLabel = (n) => (n > 0 ? inr(n) : 'Free');

// Photo with a plain placeholder if the image cannot load.
export function Photo({ src, alt }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return <div className="scene photo-missing" role="img" aria-label={alt} />;
  return <img className="scene" src={src} alt={alt} loading="lazy" onError={() => setBad(true)} />;
}

// Spreads a destination's popular places across its itinerary, so each stop lists places to visit.
export function plan(destination, itinerary) {
  const stops = (itinerary || []).map((d) => ({ ...d, places: [] }));
  const list = destination?.attractions || [];
  if (!stops.length) return stops;
  const spread = Math.max(stops.length - 1, 1);
  list.forEach((a, j) => {
    const stop = stops[Math.min(Math.floor((j * spread) / list.length), stops.length - 1)];
    if (a.area && !stop.places.includes(a.area)) stop.places.push(a.area);
  });
  return stops;
}

export const Loading = ({ error }) => <p className={error ? 'alert' : 'muted pad'}>{error || 'Loading…'}</p>;

// Original illustrated scenery per category; an admin-supplied image URL replaces it.
const skies = { Beach: ['#ffb47a', '#ffe3b3'], Mountains: ['#6d8fd6', '#cfe0ff'], Heritage: ['#e98a8a', '#ffd9c2'], Desert: ['#f29a4a', '#ffe0a3'], Backwaters: ['#59b6a6', '#d4f2e4'], Island: ['#3fa9d8', '#c8f0ff'], City: ['#7d8bb8', '#e4e8f5'] };
export function Scene({ d }) {
  const [broken, setBroken] = useState('');
  if (!d) return <div className="scene" />;
  // The drawing is only a fallback for when a photo cannot load.
  if (d.imageUrl && broken !== d.imageUrl) return <img className="scene" src={d.imageUrl} alt={d.name} onError={() => setBroken(d.imageUrl)} />;
  const c = d.category, [a, b] = skies[c] || skies.Beach, id = `sky-${c}`;
  return (
    <svg className="scene" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Illustration of ${d.name}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect width="400" height="240" fill={`url(#${id})`} />
      <circle cx="310" cy="62" r="28" fill="#fff6d8" />
      {c === 'Mountains' && <><path d="M0 200 100 70l60 80 70-100 170 150v40H0z" fill="#3d5588" /><path d="m100 70-24 31 24-8 21 12zM230 50l-28 40 30-10 28 16z" fill="#fff" /><path d="M0 205q100-30 200 0t200-5v40H0z" fill="#1f4d3f" /></>}
      {c === 'Desert' && <><path d="M0 170q110-60 230 0t170-20v90H0z" fill="#d9822f" /><path d="M0 205q130-55 270 5t130-5v35H0z" fill="#a9581d" /><path d="M70 165v-45h18v10h14v-18h22v18h14v-10h18v45z" fill="#8c4a17" /></>}
      {c === 'Heritage' && <><path d="M60 200v-80h40v-25q30-45 60 0v25h80v-25q30-45 60 0v25h40v80z" fill="#a8443f" /><g fill="#ffd9c2">{[80, 125, 170, 215, 260, 305].map((x) => <path key={x} d={`M${x} 175v-22q9-14 18 0v22z`} />)}</g><rect y="200" width="400" height="40" fill="#6d2c33" /></>}
      {(c === 'Beach' || c === 'Island' || c === 'Backwaters') && <><rect y="150" width="400" height="90" fill={c === 'Backwaters' ? '#2c7a6b' : '#1d7fa6'} /><path d="M0 175q50-12 100 0t100 0 100 0 100 0" stroke="#fff" strokeOpacity=".5" strokeWidth="3" fill="none" /><path d={c === 'Backwaters' ? 'M110 190h170l-30 26H140zM140 190q55-55 110 0z' : 'M0 205q90-45 210 35H0z'} fill={c === 'Backwaters' ? '#6b3f1d' : '#f5d599'} /><path d="M55 205q8-60-2-100" stroke="#5a3b22" strokeWidth="7" fill="none" /><path d="M53 105q-40-20-48 12 25-15 48-12-5-35 32-34-28 8-32 34 30-18 50 8-27-12-50-8" fill="#14603c" /></>}
    </svg>
  );
}
