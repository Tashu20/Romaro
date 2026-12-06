import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Calendar from './Calendar.jsx';
import Attraction from './Attraction.jsx';
import { plan, api, useFetch, useAuth, Loading, Scene, inr, day } from '../lib.jsx';

export default function PackagePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error, reload } = useFetch(`/packages/${id}`);
  const [date, setDate] = useState('');
  const [review, setReview] = useState({ rating: 5, comment: '' });
  const [msg, setMsg] = useState('');
  if (!data) return <section className="wrap"><Loading error={error} /></section>;
  const { package: p, departures, hotels, reviews } = data;

  const send = async (e) => {
    e.preventDefault();
    try {
      await api(`/packages/${id}/reviews`, { method: 'POST', body: { ...review, rating: Number(review.rating) } });
      setMsg('Review saved.'); setReview({ rating: 5, comment: '' }); reload();
    } catch (err) { setMsg(err.message); }
  };

  return (
    <section className="wrap">
      <div className="banner"><Scene d={p.destination} /></div>
      <small className="muted">{p.destination.name}, {p.destination.state} · {p.destination.category}</small>
      <h1>{p.title}</h1>
      <p>★ {p.rating || 'New'} ({p.reviewCount} reviews) · {p.nights} nights · Best time: {p.destination.bestTime}</p>
      <div className="split">
        <div>
          <p>{p.summary}</p>
          <h2>Itinerary</h2>
          <ol className="timeline">{plan(p.destination, p.itinerary).map((d, i) => <li key={i}><b>{d.places.length ? d.places.join(' · ') : d.title}</b><p>{d.places.length ? d.title : d.details}</p></li>)}</ol>
          <h2>Popular activities and areas</h2>
          <p className="muted">Estimated price per person, paid separately from the package.</p>
          <div className="places">{(p.destination.attractions || []).map((a) => <Attraction key={a.name} a={a} destination={p.destination} />)}</div>
          <h2>Getting there</h2>
          {(p.destination.transport || []).map((t) => <div className="row" key={t.mode}><b>{t.mode}</b><span>about {inr(t.price)} per person, return</span></div>)}
          <p className="muted">Choose one at checkout, or <Link to={`/ride/${p.destination._id}`}>book transport only</Link>.</p>
          <h2>Included</h2>
          <ul>{p.inclusions.map((x) => <li key={x}>{x}</li>)}</ul>
          <h2>Hotel upgrades</h2>
          <p className="muted">Tap a hotel to see photos and details.</p>
          {hotels.map((h) => (
            <Link className="row hotel" key={h._id} to={`/hotels/${h._id}`}>
              {h.images?.[0] && <img src={h.images[0]} alt="" />}
              <div className="grow"><b>{h.name}</b> {'★'.repeat(h.stars)}<div className="muted">{h.amenities.join(', ')}</div></div>
              <span>+{inr(h.pricePerNight)} per room/night ›</span>
            </Link>
          ))}
          <h2>Reviews</h2>
          {!reviews.length && <p className="muted">No reviews yet.</p>}
          {reviews.map((r) => <div className="row" key={r._id}><div><b>{r.user?.name}</b> {'★'.repeat(r.rating)}<p>{r.comment}</p></div></div>)}
          {user && (
            <form onSubmit={send} className="panel">
              <b>Write a review</b>
              <select value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })} aria-label="Rating">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
              <textarea required maxLength={600} value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} placeholder="How was your trip?" />
              <button className="btn">Submit review</button>
              {msg && <p>{msg}</p>}
            </form>
          )}
        </div>
        <aside className="panel sticky">
          <div><strong className="price">{inr(p.price)}</strong> <span className="muted">per person + 5% GST</span></div>
          <b>Choose a departure date</b>
          <Calendar key={p._id} departures={departures} selected={date} onSelect={setDate} />
          <button className="btn wide" disabled={!date} onClick={() => navigate(`/checkout/${id}?date=${date}`)}>Book now</button>
        </aside>
      </div>
    </section>
  );
}
