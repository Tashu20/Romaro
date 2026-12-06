import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useFetch, Loading, inr } from '../lib.jsx';

export default function HotelPage() {
  const { id } = useParams();
  const { data, error } = useFetch(`/hotels/${id}`);
  const [shown, setShown] = useState(0);
  if (!data) return <section className="wrap"><Loading error={error} /></section>;
  const { hotel: h, packages } = data;
  const images = h.images || [];
  return (
    <section className="wrap">
      {images.length > 0 && <>
        <div className="banner tall"><img className="scene" src={images[shown] || images[0]} alt={`${h.name}, photo ${shown + 1}`} /></div>
        <div className="thumbs">
          {images.map((src, i) => <button key={src} className={i === shown ? 'on' : ''} onClick={() => setShown(i)} aria-label={`Show photo ${i + 1}`}><img src={src} alt="" /></button>)}
        </div>
        
      </>}
      <h1>{h.name}</h1>
      <p>{'★'.repeat(h.stars)} · {h.destination.name}, {h.destination.state}</p>
      <div className="split">
        <div>
          <h2>About this stay</h2>
          <p>{h.description || 'Details will be added soon.'}</p>
          <h2>Amenities</h2>
          <ul>{h.amenities.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
        <aside className="panel">
          <div><strong className="price">{inr(h.rate)}</strong> <span className="muted">per room per night</span></div>
          <Link className="btn wide" to={`/stay/${h._id}`}>Book a room</Link>
          <p className="muted">Each room fits up to 3 guests. Pick dates, guests and rooms on the next page.</p>
          <p>Check-in: {h.checkIn}<br />Check-out: {h.checkOut}</p>
          <b>Or add it to a holiday package</b>
          <p className="muted">As a package upgrade this hotel costs +{inr(h.pricePerNight)} per room per night.</p>
          {packages.map((p) => <Link key={p._id} className="btn wide" to={`/packages/${p._id}`}>{p.title}</Link>)}
        </aside>
      </div>
    </section>
  );
}
