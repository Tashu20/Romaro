import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch, Loading, Scene, inr } from '../lib.jsx';
import Attraction from './Attraction.jsx';

const place = (d) => `${d.name}, ${d.state}`;

// Shared layout: heading, destination search box and a filtered grid.
function Browse({ title, intro, url, destinationOf, render }) {
  const { data, error } = useFetch(url);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = data?.filter((x) => {
    const d = destinationOf(x);
    return `${d.name} ${d.state} ${d.country || 'India'}`.toLowerCase().includes(needle);
  });
  return (
    <section className="wrap">
      <h1>{title}</h1>
      <p className="muted">{intro}</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by place or country" aria-label="Search by place or country" />
      {!list ? <Loading error={error} /> : list.length
        ? <div className="grid">{list.map(render)}</div>
        : <p className="empty">Nothing found for that place.</p>}
    </section>
  );
}

export const Hotels = () => (
  <Browse title="Hotels" intro="Explore stays and add one to your trip at checkout." url="/hotels"
    destinationOf={(h) => h.destination}
    render={(h) => (
      <article className="card" key={h._id}>
        <Link to={`/hotels/${h._id}`}>
          {h.images?.[0] ? <img className="scene" src={h.images[0]} alt="" loading="lazy" /> : <Scene d={h.destination} />}
          <div className="body">
            <small>{place(h.destination)}</small>
            <h3>{h.name}</h3>
            <span>{'★'.repeat(h.stars)}</span>
            <strong>{inr(h.rate)} <span className="muted">per room per night</span></strong>
            <span className="btn">View and book</span>
          </div>
        </Link>
      </article>
    )} />
);

export const Activities = () => (
  <Browse title="Activities and popular areas" intro="Explore popular things to do with estimated prices per person (paid separately from packages)." url="/packages"
    destinationOf={(p) => p.destination}
    render={(p) => (
      <section className="group" key={p._id}>
        <h2>{place(p.destination)}</h2>
        <div className="grid">{(p.destination.attractions || []).map((a) => <Attraction key={a.name} a={a} destination={p.destination} />)}</div>
        <p><Link to={`/packages/${p._id}`}>See the {p.title} package</Link></p>
      </section>
    )} />
);

export const Transport = () => (
  <Browse title="Transport" intro="Compare return fares per person. Book transport on its own or add it to a package." url="/destinations"
    destinationOf={(d) => d}
    render={(d) => (
      <article className="card" key={d._id}>
        <Scene d={d} />
        <div className="body">
          <h3>{place(d)}</h3>
          {(d.transport || []).map((t) => (
            <div className="between" key={t.mode}>
              <span>{t.mode}</span>
              <span><b>{inr(t.price)}</b> <Link className="link" to={`/ride/${d._id}?mode=${encodeURIComponent(t.mode)}`}>Book</Link></span>
            </div>
          ))}
        </div>
      </article>
    )} />
);
