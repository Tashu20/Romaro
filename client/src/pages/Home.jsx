import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFetch, Loading, Scene } from '../lib.jsx';
import Card from './Card.jsx';

export const categories = ['Beach', 'Mountains', 'Heritage', 'Desert', 'Backwaters', 'Island', 'City'];

const steps = [
  ['1. Pick a trip', 'Compare itineraries, hotels and dates.', '/explore', '1524850011238-e3d235c7d4c9', 'Person pointing at a map'],
  ['2. Book your seats', 'Seats are held for 15 minutes while you pay. Use code WELCOME10 for 10% off.', '/explore', '1655722723663-75b47de17a31', 'World map, passport and laptop'],
  ['3. Travel', 'Print your voucher from My trips.', '/bookings', '1514282401047-d79a71a590e8', 'Island bungalows over clear water'],
];

export default function Home() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const navigate = useNavigate();
  const { data, error } = useFetch('/packages');
  const search = (e) => { e.preventDefault(); navigate(`/explore?${new URLSearchParams({ q, category })}`); };
  return (
    <>
      <section className="hero">
        <Scene d={{ name: 'Lake and mountains in Ladakh', category: 'Mountains', imageUrl: 'https://images.unsplash.com/photo-1643138769032-34c831015c62?auto=format&fit=crop&w=1920&q=75' }} />
        <div className="wrap">
          <h1>Find your next trip, in India and abroad</h1>
          <p>Day-by-day itineraries, live seat availability and clear prices.</p>
          <form className="search" onSubmit={search}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Where do you want to go?" aria-label="Destination" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Trip type">
              <option value="">Any trip type</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
            <button className="btn">Search</button>
          </form>
        </div>
      </section>
      <section className="wrap">
        <div className="chips">{categories.map((c) => <Link key={c} to={`/explore?category=${c}`}>{c}</Link>)}</div>
        {!data ? <Loading error={error} /> : [['Popular in India', true], ['International trips', false]].map(([heading, home]) => (
          <div key={heading}>
            <h2>{heading}</h2>
            <div className="grid">{data.filter((p) => ((p.destination.country || 'India') === 'India') === home).slice(0, 6).map((p) => <Card key={p._id} p={p} />)}</div>
          </div>
        ))}
        <p className="center"><Link to="/explore" className="btn ghost">See all packages</Link></p>
        <div className="steps">
          {steps.map(([title, text, to, image, alt]) => (
            <Link key={title} to={to} className="card">
              <img src={`https://images.unsplash.com/photo-${image}?auto=format&fit=crop&w=800&q=75`} alt={alt} />
              <div className="body"><b>{title}</b><p>{text}</p></div>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
